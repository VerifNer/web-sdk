// @verifner/web: the capture flow a customer drops into a page. The page
// never sees a secret: the server opened a session and passed the browser a
// client token, and everything here uploads with that alone.
//
//   const flow = VerifNer.create({ sessionId, clientToken, apiUrl, lang: 'fr',
//     onComplete: (r) => ..., onError: (e) => ... });
//   flow.mount(document.getElementById('kyc'));
//
// The flow: welcome, document, how to prepare it, the
// camera, a check of each photo, the selfie, then sending. Every screen says
// what to do in one sentence, and every error says what to do next.
import { Camera, GUIDES, type Facing, type Guide } from './capture.js';
import type { MrzFormat } from './mrz.js';
import { loadFaceFinder, type FaceProblem } from './face.js';
import { arrowFor, Burst, pickChallenge, type Direction } from './liveness.js';
import { HeadChallenge, type HeadHint, type Turn } from './headpose.js';
import { DEFAULT_HEAD_MODEL_URL, loadHeadTracker, type HeadTracker } from './tracker.js';
import { fileToJpeg, smallJpeg, toBase64, toJpeg } from './compress.js';
import { FLIP_ILLUSTRATION, I, MARK, SELFIE_ILLUSTRATION, WELCOME_ILLUSTRATION, documentIllustration } from './icons.js';
import { NEARBY, allowedCountries, cardOf, countryName, countryOf, hasPaperCard, isVerticalCard, searchCountries, type CardKind } from './countries.js';
import { precheck, precheckMessage } from './precheck.js';
import { t, type Key, type Lang } from './i18n.js';
import type { FrameQuality } from './quality.js';
import { CSS, fontFace } from './styles.js';
import { upload } from './upload.js';
import { textOn } from './color.js';

export type { FrameQuality } from './quality.js';
export { assess, sharpness, glare, toGray, QUALITY } from './quality.js';

export type DocumentType = 'cni' | 'passport';
export { DEFAULT_HEAD_MODEL_URL } from './tracker.js';

export interface VerificationResult {
  id: string;
  verdict: 'verified' | 'review' | 'rejected';
  score: number;
  document_type: 'passport' | 'cni' | 'unknown';
  latency_ms: number;
  created_at: string;
}

/** Where the SDK loads Satoshi from by default: our capture page, with CORS open. */
/**
 * How the flow looks for an Enterprise application. Usually sent by the API
 * with the session (set in the console, Personnalisation); an explicit option
 * wins. Mirrors `Branding` in @verifner/schema.
 */
export interface Branding {
  /** #RRGGBB: buttons, progress, selection, accents. */
  color?: string | undefined;
  radius?: 'pill' | 'soft' | 'square' | undefined;
  theme?: 'light' | 'dark' | undefined;
  /** Image URL or data URL, shown on the welcome screen. */
  logo?: string | null | undefined;
  /** Titles in `color`. */
  title_color?: boolean | undefined;
  show_welcome?: boolean | undefined;
  show_progress?: boolean | undefined;
  /** The "Sécurisé par VerifNer" line. */
  show_secured?: boolean | undefined;
  /** Public name, in the consent line and on the last screen. */
  app_name?: string | undefined;
  privacy_url?: string | undefined;
  texts?: { welcome_title?: string | undefined; welcome_help?: string | undefined; start?: string | undefined } | undefined;
}

/** Screens a preview can show, without camera or network. */
export type PreviewScreen = 'welcome' | 'document' | 'prepare' | 'front' | 'review' | 'flip' | 'selfiePrep' | 'selfie' | 'sending' | 'result';
export const PREVIEW_SCREENS: PreviewScreen[] = ['welcome', 'document', 'prepare', 'front', 'review', 'flip', 'selfiePrep', 'selfie', 'sending', 'result'];

/** How long the selfie waits for a head tracker still loading before pacing the turns with the timer. */
const TRACKER_WAIT_MS = 5000;
/** Ticks around the oval in the liveness ring. */
const RING_TICKS = 64;

/** The face detector's cascade (pico.js facefinder, MIT), next to the font on the capture page. */
export const DEFAULT_FACE_MODEL_URL = 'https://cdn.verifner.com/models/facefinder';

export const DEFAULT_FONT_URL = 'https://cdn.verifner.com/fonts/Satoshi-Variable.woff2';

/** Where the round country flags (Circle Flags, MIT) are, one `<alpha-2>.svg` each, next to the font. */
export const DEFAULT_FLAGS_URL = 'https://cdn.verifner.com/flags';

export interface Options {
  sessionId: string;
  clientToken: string;
  /** Origin of the VerifNer API, e.g. https://api.verifner.com */
  apiUrl: string;
  lang?: Lang;
  /** Skip the document picker. */
  documentType?: DocumentType;
  /**
   * The issuing country picked at first, alpha-3 (`'SEN'`) or alpha-2. The
   * person can change it unless `countries` leaves only one. Default `'NER'`.
   */
  country?: string;
  /**
   * The countries the person may choose from (alpha-3 or alpha-2). Default:
   * every country. A passport is offered for each; an identity card only where
   * VerifNer reads it (Niger, Mali, Burkina Faso, Senegal, Côte d'Ivoire,
   * Ghana). With `documentType: 'cni'`, the list keeps those countries.
   */
  countries?: string[];
  /** Base URL of the round flags (`<url>/sn.svg`), or false for the country code instead. */
  flags?: string | false;
  /** Ask for a selfie (default true). */
  selfie?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  /** `card` (default) sits in your page; `fullscreen` fills the viewport, for a page of its own. */
  layout?: 'card' | 'fullscreen';
  /** URL of a woff2 to use instead of Satoshi from cdn.verifner.com, or false to inherit your page's font. */
  font?: string | false;
  /** Show the person the verdict at the end, without its reasons. Default false: they see "verification sent" and your server decides what comes next. */
  showVerdict?: boolean;
  /**
   * Documents take themselves once the view is sharp and steady (true), or the
   * person taps the shutter, which lights up once the view is right (false,
   * the default). Either way the shutter works after a few seconds.
   */
  autoCapture?: boolean;
  /**
   * Check each document photo with VerifNer's vision model on the review
   * screen and tell the person what to fix (wrong side, cut off, glare) before
   * they confirm. Advice only, never blocking. Default true.
   */
  precheck?: boolean;
  /** URL of the face detector's cascade, or false to check the selfie for light and sharpness only. */
  faceModel?: string | false;
  /**
   * Read the MRZ (the lines of <<< at the bottom of a passport's photo page or
   * a card's back) in the browser while the camera is open: the shutter lights
   * up once its check digits all pass, and a shot where they do not gets a
   * warning on the review screen. Nothing leaves the browser; the API reads the
   * MRZ again. The shutter still works after a few seconds. Default true.
   */
  mrzCheck?: boolean;
  /**
   * After the selfie, ask the person to turn their head left and right in a
   * random order and send the small frames taken meanwhile, so the API can add
   * its liveness check (a printed photo or a screen cannot follow). A ring
   * around the oval follows the head, so a small turn with the eyes on the
   * screen is enough; a few seconds. Default true; needs the selfie.
   */
  liveness?: boolean;
  /**
   * Where the head tracker behind that ring is loaded from (MediaPipe's Face
   * Landmarker, about 6 MB, fetched while the document is photographed), or
   * false to pace the head turns with a timer instead. Its folder holds
   * `vision_bundle.mjs`, `wasm/` and `face_landmarker.task`.
   */
  headModel?: string | false;
  /** Look of the flow; by default the one the API sends with the session. */
  branding?: Branding;
  /** Render one screen, inert, with no camera and no network: for the console's preview. */
  preview?: PreviewScreen;
  onComplete?: (result: VerificationResult) => void;
  onError?: (error: { code: string; message: string }) => void;
  /** Fires on each step change, for analytics. */
  onStep?: (step: Step) => void;
}

export type Step = 'intro' | 'document' | 'prepare' | 'front' | 'back' | 'selfie' | 'review' | 'uploading' | 'result' | 'error';

type Kind = 'front' | 'back' | 'selfie';
/** What the person holds: the public `DocumentType` plus the paper CNI, which the API treats as a `cni`. */
type Doc = DocumentType | 'cni_old';

export interface Flow {
  mount(el: HTMLElement): void;
  destroy(): void;
}

let cssInjected = false;
const fontsInjected = new Set<string>();

export function create(options: Options): Flow {
  const o = { lang: 'fr' as Lang, selfie: true, theme: 'auto' as const, layout: 'card' as const, showVerdict: false, autoCapture: false, precheck: true, liveness: true, mrzCheck: true, ...options };
  const api = o.apiUrl.replace(/\/$/, '');
  const T = (k: Key) => t(o.lang, k);
  let root: HTMLElement | null = null;
  let camera: Camera | null = null;
  const countries = allowedCountries(o.countries, o.documentType === 'cni');
  /** The issuing country, alpha-3: it decides which documents are offered. */
  let country: string = countries.includes(countryOf(o.country)?.code ?? '') ? countryOf(o.country)!.code : countries.includes('NER') ? 'NER' : countries[0]!;
  let docType: Doc = o.documentType ?? 'cni';
  /** What the picker offers for the current country, in the order shown. */
  const docsFor = (code: string): Doc[] => {
    const card = cardOf(code);
    const list: Doc[] = [];
    if (card && o.documentType !== 'passport') list.push('cni');
    if (card && hasPaperCard(code) && o.documentType !== 'passport') list.push('cni_old');
    if (o.documentType !== 'cni') list.push('passport');
    return list;
  };
  /** The card is held upright (Cameroon's): its own frame and pictures, and the MRZ up the back's side. */
  const vertical = () => docType === 'cni' && isVerticalCard(country);
  /** The picture of the document being photographed. */
  const pictureOf = (side: 'front' | 'back') =>
    side === 'back' ? (vertical() ? 'back_vertical' : 'back') : vertical() ? 'cni_vertical' : docType;
  /** Keep the chosen document if the country offers it, else take its first. */
  const fitDoc = () => {
    const offered = docsFor(country);
    if (!offered.includes(docType)) docType = offered[0] ?? 'passport';
  };
  fitDoc();
  const shots: Partial<Record<Kind, Blob>> = {};
  /** The head-turn challenge shown after the selfie and the frames taken during it; sent with the selfie. */
  let burst: { challenge: Direction[]; frames: Blob[] } | null = null;
  let mode: 'live' | 'test' | null = null;
  /** The org lets VerifNer keep a pseudonymised copy of the document: the person is told so. */
  let training = false;
  let brand: Branding | null = options.branding ?? null;
  const P = !!options.preview;
  let dead = false;
  // Screens the back chevron returns to; the camera and review screens are not kept.
  const history: (() => void)[] = [];
  let current: (() => void) | null = null;

  const step = (s: Step) => o.onStep?.(s);
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const svg = (markup: string, cls = '') => {
    const s = h('span', cls);
    s.innerHTML = markup;
    return s;
  };
  const iconIn = (tag: 'i' | 'span', markup: string) => {
    const e = h(tag);
    e.innerHTML = markup;
    return e;
  };

  // ── Progress: the share of the path done when a screen shows ────────────
  function path(): string[] {
    const p = brand?.show_welcome === false ? [] : ['welcome'];
    if (o.documentType !== 'passport') p.push('document');
    p.push('prepare', 'front');
    if (docType === 'cni') p.push('flip', 'back');
    if (o.selfie) p.push('selfiePrep', 'selfie');
    p.push('sending');
    return p;
  }
  const share = (key: string) => {
    const p = path();
    const i = Math.max(0, p.indexOf(key));
    return Math.round((i / (p.length - 1)) * 100);
  };

  // ── Page chrome ─────────────────────────────────────────────────────────
  interface Page {
    key: string;
    step: Step;
    title?: string;
    help?: string;
    center?: boolean;
    content?: Node[];
    foot?: Node[];
    /** Show the back chevron (default: when there is somewhere to go back to). */
    back?: boolean;
    welcome?: boolean;
  }

  function show(render: () => void, remember = true) {
    if (remember && current) history.push(current);
    current = render;
    render();
  }

  function goBack() {
    stopCamera();
    const prev = history.pop();
    if (prev) {
      current = prev;
      prev();
    }
  }

  function page(p: Page) {
    if (!root) return;
    step(p.step);
    root.classList.remove('vn-cam');
    const top = h('div', 'vn-top');
    const start = h('div', 'vn-slot');
    if (p.back ?? history.length > 0) start.append(backButton());
    const bar = h('div', 'vn-bar');
    const fill = h('div');
    fill.style.width = `${share(p.key)}%`;
    bar.append(fill);
    const end = h('div', 'vn-slot vn-end');
    if (p.welcome) {
      // The switch always shows; a test session adds its badge beside it.
      if (mode === 'test') end.append(h('span', 'vn-testchip', T('testMode')));
      end.append(langButton());
    }
    top.append(start, p.welcome ? h('div', '') : bar, end);
    if (p.welcome) (top.children[1] as HTMLElement).style.flex = '1';

    const main = h('div', `vn-main${p.center ? ' vn-center' : ''}`);
    if (p.title) main.append(h('h1', 'vn-title', p.title));
    if (p.help) main.append(h('p', 'vn-help', p.help));
    for (const n of p.content ?? []) main.append(n);

    const foot = h('div', 'vn-foot');
    for (const n of p.foot ?? []) foot.append(n);
    foot.append(secured());
    root.replaceChildren(top, main, foot);
    (root.querySelector('.vn-title') as HTMLElement | null)?.focus?.();
  }

  function backButton(dark = false) {
    const b = h('button', 'vn-iconbtn');
    b.type = 'button';
    b.setAttribute('aria-label', T('back'));
    b.innerHTML = I.back;
    if (dark) b.style.color = '#fff';
    if (!P) b.onclick = goBack;
    return b;
  }

  function langButton() {
    const b = h('button', 'vn-lang');
    b.type = 'button';
    b.innerHTML = `${I.globe}<span>${o.lang === 'fr' ? 'FR' : 'EN'}</span>`;
    b.setAttribute('aria-label', o.lang === 'fr' ? 'English' : 'Français');
    if (!P)
      b.onclick = () => {
        o.lang = o.lang === 'fr' ? 'en' : 'fr';
        current?.();
      };
    return b;
  }

  function secured() {
    const s = h('div', 'vn-secured');
    s.append(h('span', '', T('secured')), svg(MARK), h('b', '', 'VerifNer'));
    return s;
  }

  function privacy() {
    const p = h('div', 'vn-privacy');
    p.append(svg(I.shield), h('span', '', T(training ? 'privacyTraining' : 'privacy')));
    return p;
  }

  function button(label: string, onClick: () => void, primary = true, icon?: string) {
    const b = h('button', `vn-btn${primary ? ' vn-primary' : ''}`);
    b.type = 'button';
    if (icon) b.innerHTML = icon;
    b.append(h('span', '', label));
    if (!P) b.onclick = onClick;
    return b;
  }

  function buttons(...bs: HTMLButtonElement[]) {
    const row = h('div', 'vn-btns');
    row.append(...bs);
    return row;
  }

  function tips(items: [string, Key][], cls = 'vn-tips') {
    const ul = h('ul', cls);
    for (const [icon, key] of items) {
      const li = h('li');
      li.append(iconIn('i', icon), h('span', '', T(key)));
      ul.append(li);
    }
    return ul;
  }

  function illustration(markup: string) {
    const d = h('div', 'vn-illo');
    d.innerHTML = markup;
    return d;
  }

  // ── Mount and the session check ─────────────────────────────────────────
  function mount(el: HTMLElement) {
    if (!cssInjected) {
      const s = document.createElement('style');
      s.textContent = CSS;
      document.head.appendChild(s);
      cssInjected = true;
    }
    const font = o.font === undefined ? DEFAULT_FONT_URL : o.font;
    if (font && !fontsInjected.has(font)) {
      const s = document.createElement('style');
      s.textContent = fontFace(font);
      document.head.appendChild(s);
      fontsInjected.add(font);
    }
    root = h('div', 'vn-root');
    if (o.layout === 'fullscreen') root.classList.add('vn-full');
    const dark = o.theme === 'dark' || (o.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) root.classList.add('vn-dark');
    if (o.font === false) root.style.fontFamily = 'inherit';
    root.setAttribute('lang', o.lang);
    el.replaceChildren(root);
    applyBrand();
    if (P) {
      root.classList.add('vn-inpreview');
      mode = 'live';
      return renderPreview(o.preview!);
    }
    show(brand?.show_welcome === false ? firstStep() : welcome, false);
    void preflight();
  }

  /** The screen after the welcome: the document picker, or the passport tips when a passport is asked for. */
  const firstStep = () => (o.documentType === 'passport' ? prepare : chooseDocument);

  /** Colours, shapes and switches of the branding, as CSS variables and classes on the root. */
  function applyBrand() {
    if (!root) return;
    const b = brand;
    root.classList.remove('vn-branded', 'vn-r-pill', 'vn-r-soft', 'vn-r-square', 'vn-titlebrand', 'vn-noprogress', 'vn-nosecured');
    for (const v of ['--vn-acc', '--vn-acc-tint', '--vn-on-acc']) root.style.removeProperty(v);
    if (!b) return;
    if (b.theme) root.classList.toggle('vn-dark', b.theme === 'dark');
    const dark = root.classList.contains('vn-dark');
    root.classList.add('vn-branded');
    if (b.color && /^#[0-9a-f]{6}$/i.test(b.color)) {
      root.style.setProperty('--vn-acc', b.color);
      root.style.setProperty('--vn-acc-tint', b.color + (dark ? '33' : '1f'));
      root.style.setProperty('--vn-on-acc', textOn(b.color));
    }
    if (b.radius) root.classList.add(`vn-r-${b.radius}`);
    if (b.title_color) root.classList.add('vn-titlebrand');
    if (b.show_progress === false) root.classList.add('vn-noprogress');
    if (b.show_secured === false) root.classList.add('vn-nosecured');
  }

  /** One screen for the console's preview, with stand-ins for the camera and the photos. */
  function renderPreview(s: PreviewScreen) {
    if (s !== 'document' && s !== 'welcome') docType = o.documentType ?? 'cni';
    fitDoc();
    // As a standalone image, the inline illustration needs its namespace and plain colours for its variables.
    const sample = (markup: string) =>
      new Blob(
        [
          markup
            .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
            .replace(/var\(--vn-illo-1\)/g, '#ffffff')
            .replace(/var\(--vn-illo-2\)/g, '#dfe3ea')
            .replace(/var\(--vn-illo-3\)/g, '#b9c1ce')
            .replace(/var\(--vn-acc\)/g, brand?.color ?? '#2e5bff'),
        ],
        { type: 'image/svg+xml' },
      );
    switch (s) {
      case 'welcome':
        return welcome();
      case 'document':
        return chooseDocument();
      case 'prepare':
        return prepare();
      case 'front':
        return cameraScreen('front');
      case 'review':
        return review('front', sample(documentIllustration(pictureOf('front'))));
      case 'flip':
        docType = 'cni';
        return flip();
      case 'selfiePrep':
        return selfiePrep();
      case 'selfie':
        return cameraScreen('selfie');
      case 'sending':
        return void send();
      case 'result':
        return result({ id: 'vrf_preview', verdict: 'verified', score: 0.97, document_type: 'cni', latency_ms: 5200, created_at: new Date().toISOString() } as VerificationResult);
    }
  }

  async function preflight() {
    try {
      const r = await fetch(`${api}/v1/sessions/${o.sessionId}/client`, { headers: { authorization: `Bearer ${o.clientToken}` } });
      if (!r.ok) throw new Error(String(r.status));
      const s = (await r.json()) as { mode: 'live' | 'test'; status: string; training?: boolean; branding?: Branding | null };
      mode = s.mode;
      training = s.training === true;
      if (!options.branding && s.branding) {
        brand = s.branding;
        applyBrand();
      }
      if (s.status !== 'pending') return fail('session_' + s.status, 'errExpiredTitle', 'errExpired');
      if (current === welcome) {
        if (brand?.show_welcome === false) {
          current = null;
          show(firstStep(), false);
        } else if (mode === 'test' || training || brand) welcome();
      }
    } catch {
      fail('session_invalid', 'errExpiredTitle', 'errExpired');
    }
  }

  function consentNote(): HTMLElement {
    const app = brand?.app_name?.trim();
    if (app) {
      const p = h('p', 'vn-consent', T('consentBrand').replace('{app}', app) + (training ? ` ${T('trainingExtra')}` : ''));
      if (brand?.privacy_url) {
        const a = h('a', '', T('privacyPolicy')) as HTMLAnchorElement;
        a.href = brand.privacy_url;
        a.target = '_blank';
        a.rel = 'noreferrer';
        p.append(' ', a);
      }
      return p;
    }
    const p = h('p', 'vn-consent', T(training ? 'consentTraining' : 'consent'));
    if (training) {
      const a = h('a', 'vn-link', T('learnMore')) as HTMLAnchorElement;
      a.href = 'https://docs.verifner.com/reference/data-retention';
      a.target = '_blank';
      a.rel = 'noreferrer';
      p.append(' ', a);
    }
    return p;
  }

  // ── 1. Welcome ──────────────────────────────────────────────────────────
  function welcome() {
    // Decorative, drawn bare (no surface box as under the other screens' illustrations), as in the mobile SDKs.
    let logo: HTMLElement = svg(WELCOME_ILLUSTRATION, 'vn-welcomeillo');
    if (brand?.logo) {
      const img = h('img', 'vn-brandlogo');
      img.src = brand.logo;
      img.alt = brand.app_name ?? '';
      logo = img;
    } else if (brand?.app_name?.trim()) logo = h('div', 'vn-initial', brand.app_name.trim()[0]!.toUpperCase());
    const tx = brand?.texts;
    const pill = h('span', 'vn-pill');
    pill.innerHTML = I.clock;
    pill.append(h('span', '', T('duration')));
    const steps = h('div', 'vn-steps');
    const row = (icon: string, title: Key, sub: Key) => {
      const r = h('div', 'vn-steprow');
      const text = h('div');
      text.append(h('b', '', T(title)), h('span', '', T(sub)));
      r.append(iconIn('span', icon), text);
      (r.firstChild as HTMLElement).className = 'vn-stepicon';
      return r;
    };
    steps.append(row(I.card, 'stepDoc', 'stepDocSub'));
    if (o.selfie) steps.append(row(I.face, 'stepSelfie', 'stepSelfieSub'));
    page({
      key: 'welcome',
      step: 'intro',
      welcome: true,
      back: false,
      center: true,
      content: [logo, h('h1', 'vn-title', tx?.welcome_title || T('welcomeTitle')), h('p', 'vn-help', tx?.welcome_help || T('welcomeHelp')), pill, steps],
      // A session that asks for a CNI still lets the person say which card model they hold.
      foot: [consentNote(), button(tx?.start || T('start'), () => show(firstStep()))],
    });
  }

  // ── 2. Which document ───────────────────────────────────────────────────
  /** The round flag, or the alpha-2 code in a disc when flags are off or fail to load. */
  function flag(code: string) {
    const c = countryOf(code)!;
    const badge = () => h('span', 'vn-flag vn-code', c.alpha2);
    const base = o.flags === undefined ? DEFAULT_FLAGS_URL : o.flags;
    if (!base) return badge();
    const img = h('img', 'vn-flag');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = `${base.replace(/\/$/, '')}/${c.alpha2.toLowerCase()}.svg`;
    img.onerror = () => img.replaceWith(badge());
    return img;
  }

  /** The card's description: what this country's card is called, and that both sides are photographed. */
  const CARD_SUB: Record<CardKind, Key> = { ner: 'cniSub', aes: 'cniSubAes', ecowas: 'cniSubEcowas', ghana: 'cniSubGhana', cmr: 'cniSubCmr' };

  function chooseDocument() {
    fitDoc();
    const pick = countries.length > 1;
    const row = h(pick ? 'button' : 'div', `vn-select${pick ? ' vn-pick' : ''}`);
    row.append(flag(country), h('b', '', countryName(country, o.lang)));
    if (pick) {
      (row as HTMLButtonElement).type = 'button';
      row.setAttribute('aria-label', `${T('countryLabel')} : ${countryName(country, o.lang)}. ${T('countryChange')}`);
      row.append(h('span', 'vn-change', T('countryChange')));
      if (!P) row.onclick = () => show(chooseCountry);
    }
    const options = h('div');
    options.setAttribute('role', 'radiogroup');
    const opt = (dt: Doc, icon: string, title: Key, sub: Key) => {
      const b = h('button', 'vn-option');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(docType === dt));
      const text = h('span', 'vn-otext');
      text.append(h('b', '', T(title)), h('span', '', T(sub)));
      b.append(iconIn('span', icon), text, h('span', 'vn-radio'));
      (b.firstChild as HTMLElement).className = 'vn-oicon';
      b.onclick = () => {
        docType = dt;
        for (const x of options.querySelectorAll('.vn-option')) x.setAttribute('aria-checked', String(x === b));
      };
      return b;
    };
    const card = cardOf(country);
    for (const dt of docsFor(country)) {
      if (dt === 'cni') options.append(opt('cni', I.card, 'cni', CARD_SUB[card!]));
      else if (dt === 'cni_old') options.append(opt('cni_old', I.passport, 'cniOld', 'cniOldSub'));
      else options.append(opt('passport', I.passport, 'passport', 'passportSub'));
    }
    const content: Node[] = [h('div', 'vn-label', T('countryLabel')), row, h('div', 'vn-label', T('typeLabel')), options];
    // A country whose card is not read yet: say so, rather than let the person look for it.
    if (!card && o.documentType !== 'passport') content.push(h('p', 'vn-note', T('passportOnly')));
    page({
      key: 'document',
      step: 'document',
      title: T('docTitle'),
      help: T('docHelp'),
      content,
      foot: [privacy(), button(T('continue'), () => show(prepare))],
    });
  }

  /** The issuing country: a search field, the countries nearby, then all of them by name. */
  function chooseCountry() {
    const field = h('input', 'vn-search');
    field.type = 'search';
    field.placeholder = T('countrySearch');
    field.setAttribute('aria-label', T('countrySearch'));
    field.autocomplete = 'off';
    field.spellcheck = false;
    const list = h('div', 'vn-clist');
    list.setAttribute('role', 'listbox');
    const item = (code: string) => {
      const b = h('button', 'vn-country');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(code === country));
      b.append(flag(code), h('span', '', countryName(code, o.lang)));
      if (code === country) b.append(svg(I.check, 'vn-tick'));
      if (!P)
        b.onclick = () => {
          country = code;
          fitDoc();
          goBack();
        };
      return b;
    };
    const render = () => {
      const q = field.value;
      const rows: Node[] = [];
      if (!q.trim()) {
        const near = NEARBY.filter((c) => countries.includes(c));
        if (near.length && countries.length > near.length + 4) {
          rows.push(h('div', 'vn-label', T('countryNearby')), ...near.map(item), h('div', 'vn-label', T('countryAll')));
        }
      }
      const found = searchCountries(countries, q, o.lang);
      rows.push(...found.map(item));
      if (!found.length) rows.push(h('p', 'vn-note', T('countryNone')));
      list.replaceChildren(...rows);
    };
    field.oninput = render;
    render();
    page({ key: 'document', step: 'document', title: T('countryTitle'), help: T('countryHelp'), content: [field, list] });
  }

  // ── 3. How to prepare the document ──────────────────────────────────────
  function prepare() {
    const passport = docType === 'passport';
    const old = docType === 'cni_old';
    const summary = h('div', 'vn-summary');
    // The country is shown once the person has chosen it; a flow that asks for a passport never asks.
    if (o.documentType !== 'passport') {
      const c = h('div');
      c.append(flag(country), h('span', '', countryName(country, o.lang)));
      summary.append(c);
    }
    const d = h('div');
    d.append(svg(passport || old ? I.passport : I.card), h('span', '', T(passport ? 'passport' : old ? 'cniOld' : 'cni')));
    summary.append(d);
    page({
      key: 'prepare',
      step: 'prepare',
      title: T('prepTitle'),
      help: T(passport ? 'prepHelpPassport' : old ? 'prepHelpOld' : 'prepHelpCni'),
      content: [
        summary,
        illustration(documentIllustration(pictureOf('front'))),
        tips([
          [I.sun, 'tipLight'],
          // A passport or the paper card folds and is held in the hand.
          [I.flat, passport || old ? 'tipHold' : 'tipFlat'],
          [I.corners, 'tipCorners'],
          [I.sparkle, 'tipGlare'],
        ]),
        uploadTile('front'),
      ],
      foot: [button(T(passport ? 'shootPassport' : old ? 'shootOld' : 'shootFront'), () => cameraScreen('front'), true, I.camera)],
    });
  }

  /** "Upload a photo": the phone offers the gallery, the camera or files. */
  function uploadTile(kind: Kind) {
    const tile = h('button', 'vn-tile');
    tile.type = 'button';
    const text = h('span');
    text.append(h('b', '', T('uploadTile')), h('span', '', T('uploadSub')));
    tile.append(iconIn('i', I.upload), text);
    const file = filePicker(kind);
    if (!P) tile.onclick = () => file.click();
    const wrap = h('div');
    wrap.append(tile, file);
    return wrap;
  }

  function filePicker(kind: Kind) {
    const file = h('input', 'vn-file');
    file.type = 'file';
    file.accept = 'image/jpeg,image/png,image/webp,image/*';
    // `capture` makes phones open the camera and hide the gallery. A document
    // photo may come from the gallery; the selfie must be taken now.
    if (kind === 'selfie') file.setAttribute('capture', 'user');
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      stopCamera();
      try {
        review(kind, await fileToJpeg(f));
      } catch {
        fail('not_an_image', 'errFileTitle', 'errFile', () => current?.());
      }
    };
    return file;
  }

  // ── 4. Camera ───────────────────────────────────────────────────────────
  function guideFor(kind: Kind): Guide {
    return kind === 'selfie' ? GUIDES.selfie : vertical() ? GUIDES.cni_vertical : GUIDES[docType];
  }

  function cameraScreen(kind: Kind) {
    if (!root) return;
    step(kind);
    stopCamera();
    root.classList.add('vn-cam');
    const doc = kind === 'selfie' ? null : kind === 'back' ? 'back' : docType;
    const title = T(doc === null ? 'camSelfie' : doc === 'back' ? 'camBack' : doc === 'passport' ? 'camPassport' : doc === 'cni_old' ? 'camOld' : 'camFront');
    const instruction = T(
      doc === null ? 'placeFace' : doc === 'back' ? (vertical() ? 'placeBackSide' : 'placeBack') : doc === 'passport' ? 'placePassport' : doc === 'cni_old' ? 'placeOld' : vertical() ? 'placeCardUpright' : 'placeCard',
    );

    const top = h('div', 'vn-top');
    const start = h('div', 'vn-slot');
    const back = backButton(true);
    back.onclick = () => {
      stopCamera();
      current?.();
    };
    start.append(back);
    top.append(start, h('div', 'vn-camtitle', title), h('div', 'vn-slot'));

    const body = h('div', 'vn-cambody');
    const stage = h('div', 'vn-stage');
    const video = h('video');
    video.setAttribute('playsinline', 'true');
    video.muted = true;
    // The preview shows a stand-in scene instead of the camera.
    const scene = h('div', 'vn-fakecam');
    scene.innerHTML = kind === 'selfie' ? SELFIE_ILLUSTRATION : documentIllustration(pictureOf(kind === 'back' ? 'back' : 'front'));
    const frame = h('div', 'vn-frame');
    const guide = guideFor(kind);
    if (guide.oval) frame.classList.add('vn-oval');
    const cut = h('div', 'vn-cut');
    cut.style.width = `${guide.span * 100}%`;
    cut.style.aspectRatio = String(guide.ratio);
    frame.append(cut);
    stage.append(P ? scene : video, frame);
    if (kind === 'selfie') stage.classList.add('vn-mirror');
    const status = h('div', 'vn-status', T('starting'));

    const controls = h('div', 'vn-controls');
    const gallery = h('button', 'vn-side');
    gallery.type = 'button';
    gallery.append(iconIn('i', I.image), h('span', '', T('gallery')));
    const file = filePicker(kind);
    gallery.onclick = () => file.click();
    const shutter = h('button', 'vn-shutter');
    shutter.type = 'button';
    shutter.setAttribute('aria-label', T('shutter'));
    shutter.innerHTML = I.scan;
    shutter.disabled = true;
    controls.append(kind === 'selfie' ? h('span', 'vn-side') : gallery, shutter, h('span', 'vn-side'));
    body.append(stage, status, controls, file);
    root.replaceChildren(top, body);

    const setStatus = (text: string, tone: '' | 'warn' | 'ok' = '') => {
      status.textContent = text;
      status.className = `vn-status${tone ? ` vn-${tone}msg` : ''}`;
    };

    if (P) {
      setStatus(instruction);
      shutter.disabled = false;
      frame.classList.add('vn-good');
      return;
    }
    if (!Camera.supported()) {
      fail('camera_unavailable', 'errCameraTitle', 'errCamera', () => current?.());
      return;
    }
    // The side that carries the MRZ: a passport's photo page, a card's back (the paper CNI has none).
    const mrzFormat: MrzFormat | null = !o.mrzCheck ? null : kind === 'front' && docType === 'passport' ? 'TD3' : kind === 'back' && docType === 'cni' ? 'TD1' : null;
    const mrzSideways = kind === 'back' && vertical();
    let firing = false;
    const snap = async () => {
      if (firing || !camera) return;
      firing = true;
      const g = camera.grab(kind !== 'selfie');
      if (mrzFormat) {
        stopCamera();
        return review(kind, await toJpeg(g.canvas, g.width, g.height), Camera.readShot(g, mrzFormat, mrzSideways)?.valid ?? false);
      }
      if (kind === 'selfie' && o.liveness) {
        // The frontal shot is the reference; the burst that follows is measured against it.
        const selfie = await toJpeg(g.canvas, g.width, g.height);
        burst = await livenessChallenge(camera, stage, shutter, setStatus);
        stopCamera();
        return review(kind, selfie);
      }
      stopCamera();
      review(kind, await toJpeg(g.canvas, g.width, g.height));
    };
    // The shutter lights up once the view is right; after a few seconds it works regardless,
    // so a phone the checks do not get along with never blocks anyone.
    const unlockAt = Date.now() + 8000;
    camera = new Camera(video, guide, {
      onQuality: (q: FrameQuality, steady: boolean, streak: number, face?: FaceProblem | null, mrz?: boolean) => {
        // During the head turns the face leaves the frontal pose on purpose: the checks stay quiet.
        if (firing) return;
        const problem = q.problem === 'dark' ? 'dark' : (face ?? q.problem);
        frame.classList.toggle('vn-good', problem === null && mrz !== false);
        frame.classList.toggle('vn-bad', problem !== null);
        // On the MRZ's side the view is right once the MRZ reads.
        const ready = problem === null && (steady || streak >= 2) && mrz !== false;
        shutter.disabled = !ready && Date.now() < unlockAt;
        shutter.classList.toggle('vn-ready', ready);
        if (problem) return setStatus(T(problem), 'warn');
        if (kind === 'selfie') return setStatus(ready ? T('selfieReady') : T('hold'), 'ok');
        if (mrz === false) return setStatus(T('mrzHint'));
        if (o.autoCapture) {
          // Documents take themselves once the frame has been clean for a moment.
          if (steady) {
            setStatus(T('autoShot'), 'ok');
            void snap();
          } else setStatus(streak > 1 ? T('hold') : instruction, streak > 1 ? 'ok' : '');
          return;
        }
        setStatus(ready ? T('readyShoot') : T('hold'), 'ok');
      },
    });
    camera.mrz = mrzFormat;
    camera.mrzSideways = mrzSideways;
    // The head tracker is large: it downloads while the document is photographed.
    if (o.selfie && o.liveness && o.headModel !== false) void loadHeadTracker(o.headModel ?? DEFAULT_HEAD_MODEL_URL);
    if (kind === 'selfie' && o.faceModel !== false) {
      const cam = camera;
      void loadFaceFinder(o.faceModel ?? DEFAULT_FACE_MODEL_URL).then((f) => {
        if (camera === cam) cam.faces = f;
      });
    }
    shutter.onclick = () => void snap();
    const facing: Facing = kind === 'selfie' ? 'user' : 'environment';
    camera
      .start(facing)
      .then(() => setStatus(instruction))
      .catch(() => fail('camera_denied', 'errCameraTitle', 'errCamera', () => current?.()));
  }

  function stopCamera() {
    camera?.stop();
    camera = null;
  }

  type Burst_ = { challenge: Direction[]; frames: Blob[] };
  type SetStatus = (text: string, tone?: '' | 'warn' | 'ok') => void;

  /**
   * The head turns after the selfie: the ring that follows the head when the
   * tracker is there (or arrives within a few seconds), the timer otherwise,
   * or when the tracker never sees a steady face.
   */
  async function livenessChallenge(cam: Camera, stage: HTMLElement, shutter: HTMLButtonElement, setStatus: SetStatus): Promise<Burst_> {
    shutter.disabled = true;
    shutter.classList.remove('vn-ready');
    stage.querySelector('.vn-frame')?.classList.remove('vn-good', 'vn-bad');
    let tracker: HeadTracker | null = null;
    if (o.headModel !== false) {
      setStatus(T('liveWait'), '');
      tracker = await Promise.race([loadHeadTracker(o.headModel ?? DEFAULT_HEAD_MODEL_URL), new Promise<null>((r) => window.setTimeout(() => r(null), TRACKER_WAIT_MS))]);
    }
    if (tracker && camera === cam) {
      const ringed = await ringChallenge(cam, tracker, stage, setStatus);
      if (ringed) return ringed;
    }
    return challenge(cam, stage, shutter, setStatus);
  }

  /**
   * Design A of the liveness canvas: ticks around the oval, the side asked
   * filling from the ear line as the head turns and turning green once held.
   * Resolves null when the tracker never settled, so the timer takes over.
   */
  function ringChallenge(cam: Camera, tracker: HeadTracker, stage: HTMLElement, setStatus: SetStatus) {
    return new Promise<Burst_ | null>((resolve) => {
      const directions: Turn[] = pickChallenge().filter((d): d is Turn => d !== 'up');
      const run = new HeadChallenge(directions, performance.now());
      const canvas = h('canvas', 'vn-headring');
      canvas.setAttribute('aria-hidden', 'true');
      stage.append(canvas);
      const css = root ? getComputedStyle(root) : null;
      const acc = css?.getPropertyValue('--vn-acc').trim() || '#2e5bff';
      const ok = css?.getPropertyValue('--vn-ok-dot').trim() || '#22a052';
      const guide = GUIDES.selfie;
      const frames: Blob[] = [];
      const pending: Promise<void>[] = [];
      let said = '';
      const say = (text: string, tone: '' | 'warn' | 'ok') => {
        if (text !== said) setStatus((said = text), tone);
      };
      const draw = (progress: number[], current: number, finished: boolean) => {
        const w = canvas.clientWidth;
        const hh = canvas.clientHeight;
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.round(w * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(hh * dpr);
        }
        const g = canvas.getContext('2d');
        if (!g) return;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, hh);
        // The oval of .vn-cut: guide.span of the stage's width, guide.ratio wide for its height, centred.
        const rx = (w * guide.span) / 2 + 9;
        const ry = (w * guide.span) / guide.ratio / 2 + 9;
        for (let i = 0; i < RING_TICKS; i++) {
          const a = (i / RING_TICKS) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          // The preview is mirrored: the person's left is the stage's left.
          const side: Turn | null = c < -0.05 ? 'left' : c > 0.05 ? 'right' : null;
          const k = side ? directions.indexOf(side) : -1;
          const fromEar = Math.abs(Math.atan2(s, Math.abs(c))) / (Math.PI / 2);
          let color = 'rgba(255,255,255,.35)';
          if (finished || (k >= 0 && progress[k]! >= 1)) color = ok;
          else if (k === current && fromEar <= progress[k]!) color = acc;
          g.save();
          g.translate(w / 2 + rx * c, hh / 2 + ry * s);
          g.rotate(Math.atan2(ry * s, rx * c));
          g.fillStyle = color;
          g.beginPath();
          g.rect(0, -1.5, 13, 3);
          g.fill();
          g.restore();
        }
      };
      const hintText: Record<HeadHint, Key> = { face: 'liveFace', frontal: 'liveFrontal', more: 'liveMore', wrongWay: 'liveWrongWay' };
      say(T('liveIntro'), '');
      const tick = () => {
        if (camera !== cam) {
          // The screen was left (back, destroy): stop quietly, the selfie is dropped with it.
          canvas.remove();
          return;
        }
        const now = performance.now();
        let reading = { faces: 0, turn: null as number | null };
        try {
          reading = tracker.read(cam.headFrame(), now);
        } catch {
          // A tracker that throws counts as seeing nothing; the settle gives up in time.
        }
        const st = run.update(now, reading);
        if (st.capture) {
          const g = cam.grab(false);
          pending.push(smallJpeg(g.canvas, g.width, g.height).then((b) => void frames.push(b)));
        }
        const current = st.direction ? directions.indexOf(st.direction) : -1;
        draw(st.progress, current, st.phase === 'back' || (st.phase === 'done' && !st.gaveUp));
        if (st.phase === 'done') {
          if (st.gaveUp === 'settle') {
            canvas.remove();
            return resolve(null);
          }
          say(T('liveDone'), 'ok');
          void Promise.all(pending).then(() => {
            canvas.remove();
            resolve({ challenge: directions, frames });
          });
          return;
        }
        if (st.hint) say(T(hintText[st.hint]), 'warn');
        else if (st.phase === 'settle') say(T('liveIntro'), '');
        else if (st.phase === 'back') say(T('liveBack'), 'ok');
        else if (st.direction) say(T(st.direction === 'left' ? 'liveLeft' : 'liveRight'), '');
        window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    });
  }

  /**
   * The liveness challenge on the open selfie camera: an arrow and a sentence
   * per direction, a thin progress line, a small frame every few hundred
   * milliseconds. Nothing is judged here; the API reads the head pose on each
   * frame against the selfie. Resolves with what to send.
   */
  function challenge(cam: Camera, stage: HTMLElement, shutter: HTMLButtonElement, setStatus: (text: string, tone?: '' | 'warn' | 'ok') => void) {
    return new Promise<{ challenge: Direction[]; frames: Blob[] }>((resolve) => {
      const directions = pickChallenge();
      const burstRun = new Burst(directions, performance.now());
      const arrow = h('div', 'vn-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      const prog = h('div', 'vn-liveprog');
      const fill = h('i');
      prog.append(fill);
      stage.append(arrow, prog);
      stage.querySelector('.vn-frame')?.classList.remove('vn-good', 'vn-bad');
      shutter.disabled = true;
      shutter.classList.remove('vn-ready');
      setStatus(T('liveIntro'), '');
      const frames: Blob[] = [];
      const pending: Promise<void>[] = [];
      let shown: Direction | null = null;
      const timer = window.setInterval(() => {
        if (camera !== cam) {
          // The screen was left (back, destroy): stop quietly, the selfie is dropped with it.
          window.clearInterval(timer);
          return;
        }
        const s = burstRun.tick(performance.now());
        if (s.direction !== shown) {
          shown = s.direction;
          if (s.direction) {
            arrow.textContent = arrowFor(s.direction);
            arrow.className = `vn-arrow vn-${s.direction}`;
            setStatus(T(s.direction === 'left' ? 'liveLeft' : s.direction === 'right' ? 'liveRight' : 'liveUp'), '');
          }
        }
        fill.style.width = `${Math.round(s.progress * 100)}%`;
        if (s.capture) {
          const g = cam.grab(false);
          pending.push(smallJpeg(g.canvas, g.width, g.height).then((b) => void frames.push(b)));
        }
        if (s.done) {
          window.clearInterval(timer);
          setStatus(T('liveDone'), 'ok');
          void Promise.all(pending).then(() => resolve({ challenge: directions, frames }));
        }
      }, 100);
    });
  }

  // ── 5. Check the photo ──────────────────────────────────────────────────
  /** `mrzRead`: on the MRZ's side, whether the browser read it on this shot; undefined elsewhere. */
  function review(kind: Kind, blob: Blob, mrzRead?: boolean) {
    const url = URL.createObjectURL(blob);
    const shot = h('div', 'vn-shot');
    const img = h('img');
    img.src = url;
    img.alt = '';
    shot.append(img);
    const checks: [string, Key][] =
      kind === 'selfie'
        ? [
            [I.check, 'chkFace'],
            [I.check, 'chkAlone'],
            ...(burst ? [[I.check, 'chkMoved'] as [string, Key]] : []),
          ]
        : [
            [I.check, 'chkSharp'],
            [I.check, 'chkCorners'],
            [I.check, 'chkGlare'],
          ];
    const retake = button(T('retake'), () => {
      URL.revokeObjectURL(url);
      if (kind === 'selfie') burst = null;
      cameraScreen(kind);
    }, false);
    const confirm = button(T('confirm'), () => {
      URL.revokeObjectURL(url);
      shots[kind] = blob;
      next(kind);
    });
    const content: HTMLElement[] = [shot];
    if (mrzRead === false) {
      const warn = h('div', 'vn-pc vn-pc-warn');
      warn.append(iconIn('i', I.alert), h('span', '', T('mrzBad')));
      content.push(warn);
      retake.classList.add('vn-primary');
      confirm.classList.remove('vn-primary');
    }
    const side = kind === 'selfie' ? null : kind;
    const note = side && o.precheck && !P ? h('div', 'vn-pc vn-pc-wait') : null;
    if (note) {
      note.append(h('i', 'vn-pcring'), h('span', '', T('pcChecking')));
      content.push(note);
    }
    // Reminders, not results: only the photo check speaks in green or orange.
    // They read like failed checks to some people, so once the photo check
    // says the shot is fine they go away.
    const reminders = tips(checks, 'vn-tips vn-checks vn-remind');
    content.push(reminders);
    page({
      key: kind,
      step: 'review',
      back: false,
      title: T('reviewTitle'),
      help: T('reviewHelp'),
      content,
      foot: [buttons(retake, confirm)],
    });
    if (note && side) {
      void precheck({ api, sessionId: o.sessionId, token: o.clientToken, image: blob, document: docType, side }).then((r) => {
        // The person may have moved on; the note is then out of the page.
        if (!note.isConnected) return;
        if (r === null) return note.remove();
        note.className = `vn-pc ${r === 'ok' ? 'vn-pc-ok' : 'vn-pc-warn'}`;
        if (r === 'ok') reminders.remove();
        note.replaceChildren(iconIn('i', r === 'ok' ? I.check : I.alert), h('span', '', T(r === 'ok' ? 'pcOk' : precheckMessage(r, side))));
        if (r !== 'ok') {
          // Retaking becomes the suggested action; confirming still works.
          retake.classList.add('vn-primary');
          confirm.classList.remove('vn-primary');
        }
      });
    }
  }

  function next(after: Kind) {
    if (after === 'front' && docType === 'cni') return show(flip);
    if (after !== 'selfie' && o.selfie) return show(selfiePrep);
    void send();
  }

  // ── 6. Turn the card over ───────────────────────────────────────────────
  function flip() {
    page({
      key: 'flip',
      step: 'prepare',
      title: T('flipTitle'),
      help: T(vertical() ? 'flipHelpSide' : 'flipHelp'),
      content: [illustration(FLIP_ILLUSTRATION), illustration(documentIllustration(pictureOf('back'))), uploadTile('back')],
      foot: [button(T('shootBack'), () => cameraScreen('back'), true, I.camera)],
    });
  }

  // ── 7. Selfie ───────────────────────────────────────────────────────────
  function selfiePrep() {
    page({
      key: 'selfiePrep',
      step: 'prepare',
      title: T('selfieTitle'),
      help: T('selfieHelp'),
      content: [
        illustration(SELFIE_ILLUSTRATION),
        tips([
          [I.sun, 'tipFaceLight'],
          [I.glasses, 'tipNoGlasses'],
          [I.user, 'tipAlone'],
          [I.eye, 'tipLook'],
        ]),
      ],
      foot: [privacy(), button(T('takeSelfie'), () => cameraScreen('selfie'), true, I.camera)],
    });
  }

  // ── 8. Sending ──────────────────────────────────────────────────────────
  async function send() {
    history.length = 0;
    current = null;
    const bar = h('div', 'vn-progress');
    const fill = h('div');
    bar.append(fill);
    const todo = h('ul', 'vn-todo');
    const sendRow = h('li', 'vn-now');
    sendRow.append(h('i'), h('span', '', T('sendPhotos')));
    const readRow = h('li');
    readRow.append(h('i'), h('span', '', T('analyse')));
    todo.append(sendRow, readRow);
    const note = h('p', 'vn-note', '');
    const middle = h('div', 'vn-middle vn-center');
    middle.append(h('div', 'vn-spinner'), h('h1', 'vn-title', T('sending')), h('p', 'vn-help', T('sendingHelp')), bar, todo, note);
    middle.querySelector('.vn-title')!.setAttribute('style', 'margin-top:24px');
    page({ key: 'sending', step: 'uploading', back: false, content: [middle] });
    const done = (li: HTMLElement) => {
      li.className = 'vn-done';
      li.querySelector('i')!.innerHTML = I.check;
    };
    if (P) {
      fill.style.width = '100%';
      done(sendRow);
      readRow.className = 'vn-now';
      return;
    }

    const files: Record<string, Blob> = { front: shots.front! };
    if (shots.back) files.back = shots.back;
    if (shots.selfie) files.selfie = shots.selfie;
    const fields: Record<string, string> = {};
    // The API wants at least three frames; a burst cut short (a very slow phone) is simply not sent.
    if (shots.selfie && burst && burst.frames.length >= 3) {
      fields.liveness = JSON.stringify({ challenge: burst.challenge, frames: await Promise.all(burst.frames.map(toBase64)) });
    }
    try {
      const r = await upload({
        url: `${api}/v1/sessions/${o.sessionId}/verify`,
        token: o.clientToken,
        files,
        fields,
        onProgress: (f) => {
          fill.style.width = `${Math.round(f * 100)}%`;
          if (f >= 1 && sendRow.className !== 'vn-done') {
            done(sendRow);
            readRow.className = 'vn-now';
            note.textContent = '';
          }
        },
        onRetry: (_, reason) => (note.textContent = T(reason === 'busy' ? 'busy' : 'network')),
      });
      if (dead) return;
      const body = r.body as { error?: { code: string; message: string } } & VerificationResult;
      if (r.status === 201) return result(body);
      const code = body?.error?.code ?? `http_${r.status}`;
      if (code === 'unreadable' || code === 'not_an_image') return fail(code, 'errUnreadableTitle', 'errUnreadable', () => show(prepare, false));
      if (code.startsWith('session_')) return fail(code, 'errExpiredTitle', 'errExpired');
      if (code === 'insufficient_balance' || code === 'business_verification_required') return fail(code, 'errUnavailableTitle', 'errUnavailable', () => void send());
      // Still busy after about 30 s of retries: the session is open, the person can try again.
      if (code === 'service_busy') return fail(code, 'errUnavailableTitle', 'errBusy', () => void send());
      fail(code, 'errFailedTitle', 'errNetwork', () => void send());
    } catch {
      if (!dead) fail('network', 'errNetworkTitle', 'errNetwork', () => void send());
    }
  }

  // ── 9. Result ───────────────────────────────────────────────────────────
  function result(r: VerificationResult) {
    const [tone, icon, title, help]: [string, string, Key, Key] = !o.showVerdict
      ? ['ok', I.check, 'doneTitle', 'doneHelp']
      : r.verdict === 'verified'
        ? ['ok', I.check, 'verified', 'verifiedHelp']
        : r.verdict === 'review'
          ? ['warn', I.hourglass, 'review', 'reviewHint']
          : ['bad', I.alert, 'rejected', 'rejectedHelp'];
    const middle = h('div', 'vn-middle vn-center');
    const disc = h('div', `vn-disc vn-${tone}`);
    disc.innerHTML = icon;
    const app = brand?.app_name?.trim();
    const helpText = help === 'doneHelp' && app ? T('doneHelpApp').replace('{app}', app) : T(help);
    middle.append(disc, h('h1', 'vn-title', T(title)), h('p', 'vn-help', helpText));
    page({ key: 'sending', step: 'result', back: false, content: [middle] });
    const fillEl = root?.querySelector('.vn-bar div') as HTMLElement | null;
    if (fillEl) fillEl.style.width = '100%';
    if (!P) o.onComplete?.(r);
  }

  // ── 10. Errors ──────────────────────────────────────────────────────────
  function fail(code: string, title: Key, text: Key, retry?: () => void) {
    stopCamera();
    const middle = h('div', 'vn-middle vn-center');
    const disc = h('div', 'vn-disc vn-bad');
    disc.innerHTML = retry ? I.retry : I.alert;
    middle.append(disc, h('h1', 'vn-title', T(title)), h('p', 'vn-help', T(text)));
    page({
      key: 'sending',
      step: 'error',
      back: false,
      content: [middle],
      foot: retry ? [button(T('retry'), retry, true, I.retry)] : [],
    });
    const bar = root?.querySelector('.vn-bar') as HTMLElement | null;
    if (bar) bar.style.visibility = 'hidden';
    o.onError?.({ code, message: T(text) });
  }

  return {
    mount,
    destroy() {
      dead = true;
      stopCamera();
      root?.remove();
      root = null;
    },
  };
}


export const version = '0.8.0';
