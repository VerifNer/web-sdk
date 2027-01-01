// Scoped under .vn-root so a host page's CSS cannot leak in, and injected
// once so the SDK is a single script tag. Colours are the VerifNer console's
// design tokens; type is larger than the console's because this is
// read on a phone, often by someone doing it for the first time.

/** Satoshi, variable (300 to 900), under our own family name so a host page's Satoshi is untouched. */
export function fontFace(url: string): string {
  return `@font-face{font-family:'VN Satoshi';src:url('${url}') format('woff2');font-weight:300 900;font-style:normal;font-display:swap}`;
}

export const CSS = `
.vn-root{--vn-bg:#fff;--vn-surface:#f5f5f7;--vn-border:#e3e3e5;--vn-text:#1d1d1f;--vn-mid:#5f6168;--vn-soft:#8b8e94;--vn-acc:#2e5bff;--vn-acc-tint:#e9effd;--vn-ok:#3b7e52;--vn-ok-dot:#22a052;--vn-ok-tint:#e2f5e3;--vn-warn:#c25a1f;--vn-warn-tint:#fbe7d8;--vn-bad:#d93f37;--vn-bad-tint:#f8d9d9;
  --vn-illo-1:#fff;--vn-illo-2:#dfe3ea;--vn-illo-3:#b9c1ce;--vn-ease:cubic-bezier(.22,1,.36,1);
  font-family:'VN Satoshi','Satoshi',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:500;font-size:16px;line-height:1.5;letter-spacing:-.005em;
  -webkit-font-smoothing:antialiased;color:var(--vn-text);background:var(--vn-bg);box-sizing:border-box;width:100%;max-width:460px;margin:0 auto;
  min-height:640px;display:flex;flex-direction:column;position:relative;overflow:hidden;overflow:clip;border:1px solid var(--vn-border);border-radius:24px;box-shadow:0 8px 32px rgba(0,0,0,.06)}
.vn-root *{box-sizing:border-box}
.vn-root.vn-dark{--vn-bg:#0b0c0e;--vn-surface:#16181d;--vn-border:#262930;--vn-text:#eceef1;--vn-mid:#a4a9b3;--vn-soft:#7c828d;--vn-acc:#4d74ff;--vn-acc-tint:rgba(77,116,255,.16);--vn-ok:#4cc382;--vn-ok-dot:#2fbf7a;--vn-ok-tint:rgba(47,191,122,.16);--vn-warn:#f09a5f;--vn-warn-tint:rgba(238,123,61,.18);--vn-bad:#f26b6b;--vn-bad-tint:rgba(242,107,107,.2);
  --vn-illo-1:#1d2026;--vn-illo-2:#2e323a;--vn-illo-3:#4a505b;box-shadow:0 8px 32px rgba(0,0,0,.4)}
.vn-root.vn-full{max-width:none;min-height:100vh;min-height:100dvh;border:0;border-radius:0;box-shadow:none}
.vn-root button{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.vn-root svg{display:block}

.vn-top{display:flex;align-items:center;gap:12px;height:60px;padding:0 16px;flex-shrink:0}
.vn-top .vn-slot{width:44px;height:44px;flex-shrink:0;display:flex;align-items:center}
.vn-top .vn-slot.vn-end{width:auto;min-width:44px;justify-content:flex-end;gap:8px}
.vn-iconbtn{width:44px;height:44px;margin-left:-10px;border:0;background:none;border-radius:12px;display:flex;align-items:center;justify-content:center;cursor:pointer}
.vn-iconbtn svg{width:26px;height:26px}
.vn-iconbtn:active{background:var(--vn-surface)}
.vn-bar{flex:1;height:4px;border-radius:999px;background:var(--vn-border);overflow:hidden}
.vn-bar div{height:100%;border-radius:999px;background:var(--vn-text);transition:width .35s var(--vn-ease)}
.vn-lang{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:1px solid var(--vn-border);border-radius:999px;background:var(--vn-bg);font-size:14px;font-weight:600;cursor:pointer}
.vn-lang svg{width:17px;height:17px}
.vn-testchip{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:5px 10px;border-radius:999px;background:var(--vn-warn-tint);color:var(--vn-warn)}

.vn-main{flex:1;display:flex;flex-direction:column;padding:8px 24px 24px;animation:vn-in .32s var(--vn-ease)}
@keyframes vn-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.vn-title{font-size:27px;line-height:1.18;font-weight:700;letter-spacing:-.025em;margin:0}
.vn-help{font-size:17px;line-height:1.5;color:var(--vn-mid);margin:10px 0 0;font-weight:500}
.vn-center{text-align:center;align-items:center}
.vn-label{font-size:13px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--vn-soft);margin:28px 0 10px}

.vn-welcomeillo{display:block;width:224px;height:140px;margin:4px auto 16px}
.vn-welcomeillo svg{width:224px;height:140px}
.vn-pill{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--vn-border);font-size:15px;font-weight:600;color:var(--vn-mid);margin-top:18px}
.vn-pill svg{width:17px;height:17px}
.vn-steps{display:flex;flex-direction:column;margin:28px 0 0;text-align:left;width:100%}
.vn-steprow{display:flex;gap:16px;align-items:flex-start;position:relative;padding-bottom:22px}
.vn-steprow:last-child{padding-bottom:0}
.vn-steprow:not(:last-child)::after{content:'';position:absolute;left:23px;top:50px;bottom:4px;width:2px;background:var(--vn-border);border-radius:2px}
.vn-stepicon{width:48px;height:48px;border-radius:14px;background:var(--vn-acc-tint);color:var(--vn-acc);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.vn-stepicon svg{width:24px;height:24px}
.vn-steprow>div b{display:block;font-size:18px;font-weight:700;margin-top:2px}
.vn-steprow>div span{display:block;font-size:15.5px;color:var(--vn-mid);margin-top:2px}

.vn-select,.vn-option{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;padding:12px 18px;border-radius:14px;background:var(--vn-surface);border:1.5px solid transparent;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
.vn-select{cursor:default}
.vn-flag{width:26px;height:26px;border-radius:50%;flex-shrink:0;display:block;object-fit:cover}
.vn-flag.vn-code{display:grid;place-items:center;background:var(--vn-border);color:var(--vn-mid);font-size:10.5px;font-weight:700;letter-spacing:.02em}
.vn-select.vn-pick{cursor:pointer}
.vn-select.vn-pick:hover{border-color:var(--vn-border)}
.vn-change{font-size:14.5px;font-weight:600;color:var(--vn-acc)}
.vn-note{font-size:14.5px;line-height:1.45;color:var(--vn-mid);margin:14px 2px 0}
.vn-search{width:100%;height:52px;margin-top:22px;padding:0 16px;border-radius:14px;border:1.5px solid var(--vn-border);background:var(--vn-bg);color:var(--vn-text);font:inherit;font-size:17px;outline:none;-webkit-appearance:none;appearance:none}
.vn-search:focus{border-color:var(--vn-acc)}
.vn-clist{margin-top:4px}
.vn-clist .vn-label{margin:22px 0 4px}
.vn-country{display:flex;align-items:center;gap:14px;width:100%;min-height:54px;padding:8px 4px;border:0;border-bottom:1px solid var(--vn-border);background:none;text-align:left;cursor:pointer;font-size:17px;font-weight:600}
.vn-country span:not(.vn-flag):not(.vn-tick){flex:1;min-width:0}
.vn-country[aria-selected="true"]{color:var(--vn-acc)}
.vn-tick svg{width:22px;height:22px}
.vn-option+.vn-option{margin-top:10px}
.vn-option[aria-checked="true"]{border-color:var(--vn-acc);background:var(--vn-acc-tint)}
.vn-option .vn-oicon{width:24px;height:24px;flex-shrink:0;color:var(--vn-text)}
.vn-option .vn-oicon svg{width:24px;height:24px}
.vn-otext{flex:1;min-width:0}
.vn-otext b{display:block;font-size:17px;font-weight:700}
.vn-otext span{display:block;font-size:14.5px;color:var(--vn-mid);margin-top:1px}
.vn-radio{width:24px;height:24px;border-radius:50%;border:2px solid var(--vn-soft);flex-shrink:0;position:relative;transition:border-color .15s}
.vn-option[aria-checked="true"] .vn-radio{border-color:var(--vn-acc)}
.vn-option[aria-checked="true"] .vn-radio::after{content:'';position:absolute;inset:4px;border-radius:50%;background:var(--vn-acc)}
.vn-select b{flex:1;font-size:17px;font-weight:700}

.vn-summary{display:flex;gap:10px;margin-top:22px}
.vn-summary div{flex:1;display:flex;align-items:center;gap:10px;min-height:48px;padding:10px 14px;border-radius:12px;background:var(--vn-surface);font-size:15.5px;font-weight:600;min-width:0}
.vn-summary svg{width:22px;height:22px;flex-shrink:0}
.vn-summary .vn-flag{width:22px;height:22px}
.vn-illo{margin-top:22px;border-radius:18px;background:var(--vn-surface);padding:10px;display:flex;justify-content:center}
.vn-illo svg{width:100%;max-width:250px;height:auto}
.vn-tips{list-style:none;margin:22px 0 0;padding:0;display:flex;flex-direction:column;gap:14px}
.vn-tips li{display:flex;align-items:center;gap:14px;font-size:17px;font-weight:600}
.vn-tips li i{width:40px;height:40px;border-radius:12px;background:var(--vn-surface);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--vn-acc);font-style:normal}
.vn-tips li i svg{width:21px;height:21px}
.vn-checks li i{background:var(--vn-ok-tint);color:var(--vn-ok);border-radius:50%;width:32px;height:32px}
.vn-checks li i svg{width:18px;height:18px}
.vn-checks li{font-size:16.5px}
.vn-checks.vn-remind li{color:var(--vn-mid);font-weight:500}
.vn-checks.vn-remind li i{background:var(--vn-surface);color:var(--vn-soft)}
.vn-pc{display:flex;align-items:center;gap:12px;margin-top:16px;padding:12px 14px;border-radius:14px;font-size:15.5px;font-weight:600;line-height:1.35;animation:vn-in .25s var(--vn-ease)}
.vn-pc i{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-style:normal}
.vn-pc i svg{width:16px;height:16px}
.vn-pc-wait{background:var(--vn-surface);color:var(--vn-mid)}
.vn-pc-wait .vn-pcring{width:18px;height:18px;margin:5px;border:2.5px solid var(--vn-border);border-top-color:var(--vn-acc);animation:vn-spin .8s linear infinite}
.vn-pc-ok{background:var(--vn-ok-tint);color:var(--vn-ok)}
.vn-pc-ok i{background:var(--vn-ok);color:#fff}
.vn-pc-warn{background:var(--vn-warn-tint);color:var(--vn-warn)}
.vn-pc-warn i{background:var(--vn-warn);color:#fff}
.vn-tile{display:flex;align-items:center;gap:14px;width:100%;margin-top:14px;padding:14px 16px;border-radius:14px;border:1.5px dashed #b7b7b7;background:none;text-align:left;cursor:pointer}
.vn-dark .vn-tile{border-color:#4a505b}
.vn-tile i{width:48px;height:48px;border-radius:12px;background:var(--vn-surface);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-style:normal}
.vn-tile i svg{width:22px;height:22px}
.vn-tile>span{display:block;color:var(--vn-text)}
.vn-tile b{display:block;font-size:16.5px;font-weight:700}
.vn-tile>span>span{display:block;font-size:14px;color:var(--vn-mid);margin-top:1px}
.vn-file{display:none}

.vn-shot{margin-top:20px;border-radius:16px;overflow:hidden;background:#000;display:flex;justify-content:center}
.vn-shot img{display:block;width:100%;max-height:300px;object-fit:contain}

/* Pinned: the action stays on screen however long the page. */
.vn-foot{position:sticky;bottom:0;z-index:2;background:var(--vn-bg);padding:16px 24px 18px;flex-shrink:0;display:flex;flex-direction:column;gap:14px;box-shadow:0 -12px 16px -12px rgba(0,0,0,.08)}
.vn-dark .vn-foot{box-shadow:0 -12px 16px -12px rgba(0,0,0,.5)}
.vn-privacy{display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;color:var(--vn-mid);text-align:center}
.vn-privacy svg{width:17px;height:17px;flex-shrink:0;color:var(--vn-ok)}
.vn-consent{font-size:14px;color:var(--vn-mid);text-align:center;line-height:1.45;margin:0}
.vn-consent .vn-link{color:var(--vn-acc);font-weight:500;text-decoration:underline;white-space:nowrap}
.vn-btns{display:flex;gap:12px}
.vn-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;padding:0 18px;border-radius:14px;border:0;background:var(--vn-surface);color:var(--vn-text);font-size:17.5px;font-weight:700;cursor:pointer;transition:transform .1s,opacity .15s}
.vn-btn svg{width:21px;height:21px}
.vn-btn:active{transform:scale(.985)}
.vn-btn.vn-primary{background:var(--vn-acc);color:var(--vn-on-acc,#fff)}
.vn-shutter.vn-ready{box-shadow:0 0 0 4px var(--vn-ok-dot),0 0 0 10px rgba(34,160,82,.28);animation:vn-pulse 1.4s ease-in-out infinite}
@keyframes vn-pulse{50%{box-shadow:0 0 0 4px var(--vn-ok-dot),0 0 0 16px rgba(34,160,82,0)}}
.vn-root.vn-branded .vn-bar div{background:var(--vn-acc)}
.vn-root.vn-r-pill .vn-btn{border-radius:999px}
.vn-root.vn-r-soft :is(.vn-btn,.vn-search,.vn-select,.vn-option,.vn-tile,.vn-summary div,.vn-stepicon,.vn-tips li i){border-radius:10px}
.vn-root.vn-r-square :is(.vn-btn,.vn-search,.vn-select,.vn-option,.vn-tile,.vn-summary div,.vn-illo,.vn-stepicon,.vn-lang,.vn-pill,.vn-tips li i,.vn-shot){border-radius:4px}
.vn-root.vn-titlebrand .vn-title{color:var(--vn-acc)}
.vn-root.vn-noprogress .vn-bar{visibility:hidden}
.vn-root.vn-nosecured .vn-secured{display:none}
.vn-brandlogo{display:block;max-width:200px;max-height:64px;margin:12px auto 20px;object-fit:contain}
.vn-initial{width:56px;height:56px;border-radius:50%;margin:12px auto 20px;display:flex;align-items:center;justify-content:center;background:var(--vn-acc);color:var(--vn-on-acc,#fff);font-size:24px;font-weight:700}
.vn-consent a{color:var(--vn-acc);font-weight:500;text-decoration:underline}
.vn-root.vn-inpreview{min-height:0;height:100%;max-width:none;border:0;border-radius:0;box-shadow:none}
.vn-inpreview .vn-main{overflow:auto;animation:none}
.vn-fakecam{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 90% at 50% 40%,#3a3f4a,#15171c)}
.vn-fakecam svg{width:86%;height:auto;opacity:.9}
.vn-btn:disabled{opacity:.45;cursor:default}
.vn-secured{display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;color:var(--vn-soft);font-weight:600}
.vn-secured svg{width:15px;height:15px;color:var(--vn-text)}
.vn-secured b{color:var(--vn-text);font-weight:700;letter-spacing:-.01em}

/* Camera: full black, the guide in a 3:4 stage (the crop maths assume it). */
.vn-root.vn-cam{background:#070506;color:#fff}
.vn-cam .vn-top{color:#fff}
.vn-cam .vn-iconbtn:active{background:rgba(255,255,255,.1)}
.vn-camtitle{flex:1;text-align:center;font-size:17px;font-weight:700;color:rgba(255,255,255,.85)}
.vn-cambody{flex:1;display:flex;flex-direction:column;align-items:center;padding:0 16px}
.vn-stage{position:relative;width:100%;max-width:440px;aspect-ratio:3/4;border-radius:22px;overflow:hidden;background:#000}
.vn-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vn-stage.vn-mirror video{transform:scaleX(-1)}
.vn-frame{position:absolute;inset:0;pointer-events:none}
.vn-frame .vn-cut{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:3px solid rgba(255,255,255,.65);border-radius:16px;box-shadow:0 0 0 3000px rgba(7,5,6,.62);transition:border-color .2s}
.vn-frame.vn-oval .vn-cut{border-radius:50%;border-width:5px}
.vn-frame.vn-good .vn-cut{border-color:var(--vn-ok-dot)}
.vn-frame.vn-bad .vn-cut{border-color:#f5a524}
.vn-status{margin:16px 0 0;min-height:52px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:17px;font-weight:600;line-height:1.4;color:#fff;max-width:360px}
.vn-status.vn-warnmsg{color:#ffcf7a}
.vn-status.vn-okmsg{color:#7ee0a5}
.vn-arrow{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:64px;line-height:1;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.5);pointer-events:none;animation:vn-nudge 1.2s ease-in-out infinite}
.vn-arrow.vn-left{margin-left:-38%}.vn-arrow.vn-right{margin-left:38%}.vn-arrow.vn-up{margin-top:-42%}
@keyframes vn-nudge{0%,100%{opacity:.75}50%{opacity:1}}
.vn-headring{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.vn-liveprog{position:absolute;left:12%;right:12%;bottom:10px;height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden}
.vn-liveprog>i{display:block;height:100%;width:0;background:var(--vn-ok-dot);transition:width .12s linear}
.vn-controls{display:flex;align-items:center;justify-content:space-between;width:100%;max-width:360px;padding:14px 8px 26px}
.vn-controls .vn-side{width:56px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;font-weight:600;color:rgba(255,255,255,.7);background:none;border:0;cursor:pointer}
.vn-controls .vn-side i{width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;font-style:normal}
.vn-controls .vn-side svg{width:22px;height:22px}
.vn-root .vn-shutter{color:#0a0a0a}
.vn-shutter{width:76px;height:76px;border-radius:50%;border:4px solid rgba(255,255,255,.35);background:#fff;background-clip:padding-box;display:flex;align-items:center;justify-content:center;color:#0a0a0a;cursor:pointer;transition:transform .1s}
.vn-shutter svg{width:28px;height:28px}
.vn-shutter:active{transform:scale(.94)}
.vn-shutter:disabled{opacity:.4}
.vn-ring{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:vn-spin .8s linear infinite}

/* Sending, result, errors */
.vn-spinner{width:44px;height:44px;border-radius:50%;border:4px solid var(--vn-border);border-top-color:var(--vn-acc);animation:vn-spin .8s linear infinite;margin:0 auto}
@keyframes vn-spin{to{transform:rotate(360deg)}}
.vn-progress{height:8px;border-radius:999px;background:var(--vn-surface);overflow:hidden;margin-top:28px;width:100%}
.vn-progress div{height:100%;background:var(--vn-acc);width:0;transition:width .25s var(--vn-ease)}
.vn-todo{list-style:none;margin:24px 0 0;padding:0;display:flex;flex-direction:column;gap:14px;width:100%;text-align:left}
.vn-todo li{display:flex;align-items:center;gap:14px;font-size:16.5px;font-weight:600;color:var(--vn-soft)}
.vn-todo li i{width:28px;height:28px;border-radius:50%;border:2px solid var(--vn-border);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-style:normal}
.vn-todo li.vn-now{color:var(--vn-text)}
.vn-todo li.vn-now i{border-color:var(--vn-border);border-top-color:var(--vn-acc);animation:vn-spin .8s linear infinite}
.vn-todo li.vn-done{color:var(--vn-text)}
.vn-todo li.vn-done i{border:0;background:var(--vn-ok-tint);color:var(--vn-ok)}
.vn-todo li i svg{width:16px;height:16px}
.vn-note{font-size:15px;color:var(--vn-mid);margin-top:16px;min-height:22px;text-align:center}
.vn-disc{width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 22px}
.vn-disc svg{width:36px;height:36px}
.vn-disc.vn-ok{background:var(--vn-ok-tint);color:var(--vn-ok)}
.vn-disc.vn-warn{background:var(--vn-warn-tint);color:var(--vn-warn)}
.vn-disc.vn-bad{background:var(--vn-bad-tint);color:var(--vn-bad)}
.vn-middle{flex:1;display:flex;flex-direction:column;justify-content:center;padding-bottom:40px}
@media (prefers-reduced-motion:reduce){.vn-main{animation:none}.vn-shutter.vn-ready{animation:none}.vn-arrow{animation:none}.vn-bar div{transition:none}}
`;
