"""
Training images for the SDK's MRZ reader (src/mrz.ts): documents with an MRZ
at the bottom, photographed badly on purpose, and the lines they carry.

Two sources:
  - synthetic pages: random but well-formed MRZs (check digits right) drawn
    character by character in openly licensed fonts (SIL OFL), on light
    patterned paper with decoy text above;
  - specimens: published specimen documents whose MRZ is known (labels JSON:
    {name: {file, format, lines}}), degraded again and again.

Never real people's documents: the model ships inside a public SDK.

    uv run --project tools/mrz python tools/mrz/render.py \
        --out <dir> --synthetic 3000 --specimens labels.json --per-specimen 150 \
        --fonts <font.ttf> [<font.ttf> ...] [--skip spec-nld,spec-syc]

Writes <dir>/<n>.jpg and <dir>/labels.jsonl ({file, format, lines}).
"""
import argparse, json, os, random, string
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W73 = [7, 3, 1]


def check(s: str) -> str:
    v = lambda c: 0 if c == '<' else (ord(c) - 48 if c.isdigit() else ord(c) - 55)
    return str(sum(v(c) * W73[i % 3] for i, c in enumerate(s)) % 10)


def rnd(chars: str, n: int) -> str:
    return ''.join(random.choice(chars) for _ in range(n))


def date() -> str:
    return f"{random.randint(0, 99):02d}{random.randint(1, 12):02d}{random.randint(1, 28):02d}"


def name_field(n: int) -> str:
    parts = [rnd(string.ascii_uppercase, random.randint(2, 10)) for _ in range(random.randint(1, 4))]
    s = parts[0] + '<<' + '<'.join(parts[1:]) if len(parts) > 1 else parts[0]
    return (s + '<' * n)[:n]


def doc_number(n: int) -> str:
    s = rnd(string.ascii_uppercase + string.digits, random.randint(6, n)) if random.random() < 0.6 else rnd(string.digits, random.randint(6, n))
    return (s + '<' * n)[:n]


def optional(n: int) -> str:
    if random.random() < 0.5:
        return '<' * n
    s = rnd(string.digits + string.ascii_uppercase, random.randint(1, n))
    return (s + '<' * n)[:n]


def td3() -> list[str]:
    l1 = ('P' + random.choice('<<<OD') + rnd(string.ascii_uppercase, 3) + name_field(39))[:44]
    num = doc_number(9)
    nat = rnd(string.ascii_uppercase, 3)
    dob, exp = date(), date()
    sex = random.choice('MFX<')
    opt = optional(14)
    opt_c = '<' if opt == '<' * 14 and random.random() < 0.5 else check(opt)
    l2 = num + check(num) + nat + dob + check(dob) + sex + exp + check(exp) + opt + opt_c
    l2 += check(l2[0:10] + l2[13:20] + l2[21:43])
    return [l1, l2]


def td1() -> list[str]:
    code = random.choice(['I<', 'ID', 'IR', 'A<', 'C<', 'AC'])
    state = rnd(string.ascii_uppercase, 3)
    if random.random() < 0.25:
        # A long number (the AES card's 17 digits): 9 here, the rest and its check digit in the optional field.
        full = rnd(string.digits, random.randint(10, 17))
        rest = full[9:] + check(full)
        l1 = (code + state + full[:9] + '<' + rest + '<' * 15)[:30]
    else:
        num = doc_number(9)
        l1 = code + state + num + check(num) + optional(15)
    dob, exp = date(), date()
    l2 = dob + check(dob) + random.choice('MFX<') + exp + check(exp) + rnd(string.ascii_uppercase, 3) + optional(11)
    l2 += check(l1[5:30] + l2[0:7] + l2[8:15] + l2[18:29])
    return [l1, l2, name_field(30)]


def paper(w: int, h: int) -> np.ndarray:
    base = np.array([random.randint(190, 250) for _ in range(3)], np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = np.ones((h, w, 3), np.float32) * base
    # Guilloche-like waves in a light tint.
    for _ in range(random.randint(0, 6)):
        f = random.uniform(0.01, 0.08)
        ph = random.uniform(0, 6.3)
        amp = random.uniform(4, 30)
        y0 = random.uniform(0, h)
        tint = np.array([random.uniform(-40, 0) for _ in range(3)], np.float32)
        d = np.abs(yy - (y0 + amp * np.sin(xx * f + ph)))
        img += (d < random.uniform(0.6, 1.8))[..., None] * tint
    img += np.random.normal(0, random.uniform(0, 4), img.shape)
    return np.clip(img, 0, 255).astype(np.uint8)


def draw_mrz(fonts: list[str], fmt: str) -> tuple[np.ndarray, list[str]]:
    lines = td3() if fmt == 'TD3' else td1()
    n = len(lines[0])
    ratio = 125 / 88 if fmt == 'TD3' else 85.6 / 54
    W = random.randint(420, 1500)
    H = int(W / ratio)
    img = Image.fromarray(paper(W, H))
    d = ImageDraw.Draw(img)
    pitch = W * random.uniform(0.86, 0.93) / n
    font_path = random.choice(fonts)
    # OCR-B capitals are about 0.95 of the pitch high.
    size = max(6, int(pitch * random.uniform(1.15, 1.4)))
    font = ImageFont.truetype(font_path, size)
    ink = tuple(random.randint(0, 70) for _ in range(3))
    # Decoy text above the MRZ: labels and values of the visual zone.
    small = ImageFont.truetype(random.choice(fonts), max(6, int(size * random.uniform(0.5, 0.9))))
    for k in range(random.randint(2, 7)):
        y = random.uniform(0.05, 0.5) * H
        x = random.uniform(0.3, 0.6) * W
        d.text((x, y), ' '.join(rnd(string.ascii_uppercase + string.ascii_lowercase, random.randint(3, 9)) for _ in range(random.randint(1, 3))), font=small, fill=ink)
    # A portrait-like block on the left.
    if random.random() < 0.7:
        g = random.randint(40, 160)
        d.rectangle([W * 0.04, H * 0.15, W * 0.3, H * 0.62], fill=(g, g + random.randint(-20, 20), g))
    line_gap = pitch * random.uniform(1.45, 1.85)
    left = W * random.uniform(0.03, 0.08)
    bottom = H - pitch * random.uniform(0.8, 1.6)
    top = bottom - line_gap * (len(lines) - 1) - pitch
    for li, line in enumerate(lines):
        y = top + li * line_gap
        for ci, c in enumerate(line):
            x = left + ci * pitch
            if c == '0' and random.random() < 0.6:
                # OCR-B's zero is a plain oval, narrower than its O; these fonts dot or slash theirs.
                o = Image.new('L', (int(size * 2), int(size * 2)), 0)
                ImageDraw.Draw(o).text((0, 0), 'O', font=font, fill=255)
                box = o.getbbox()
                if box:
                    o = o.crop(box)
                    o = o.resize((max(1, int(o.width * 0.78)), o.height))
                    cx = x + (box[0] + box[2]) / 2
                    img.paste(Image.new('RGB', o.size, ink), (int(cx - o.width / 2), int(y + box[1])), o)
            else:
                d.text((x, y), c, font=font, fill=ink)
    return np.array(img)[:, :, ::-1].copy(), lines


def degrade(img: np.ndarray, width: int) -> np.ndarray:
    h, w = img.shape[:2]
    # A table around the document, as the guide's margin leaves it.
    m = int(w * random.uniform(0.0, 0.08))
    table = np.full((h + 2 * m, w + 2 * m, 3), random.randint(30, 200), np.uint8)
    table[m:m + h, m:m + w] = img
    img = table
    h, w = img.shape[:2]
    # Tilt and a little perspective.
    a = random.uniform(-4, 4)
    src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    j = lambda: random.uniform(-0.03, 0.03) * w
    dst = np.float32([[j(), j()], [w + j(), j()], [w + j(), h + j()], [j(), h + j()]])
    M = cv2.getPerspectiveTransform(src, dst)
    R = np.vstack([cv2.getRotationMatrix2D((w / 2, h / 2), a, 1.0), [0, 0, 1]])
    img = cv2.warpPerspective(img, R @ M, (w, h), borderMode=cv2.BORDER_REPLICATE)
    # Resolution: to the capture's width, sometimes through a lower one first.
    scale = width / w
    if random.random() < 0.3:
        lo = scale * random.uniform(0.5, 0.9)
        img = cv2.resize(img, (max(8, int(w * lo)), max(8, int(h * lo))), interpolation=cv2.INTER_AREA)
    img = cv2.resize(img, (width, max(8, int(h * scale))), interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
    # Uneven light, a glare spot, contrast.
    hh, ww = img.shape[:2]
    yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    light = 1 + random.uniform(-0.25, 0.25) * (xx / ww - 0.5) + random.uniform(-0.25, 0.25) * (yy / hh - 0.5)
    f = img.astype(np.float32) * light[..., None]
    if random.random() < 0.2:
        cx, cy, r = random.uniform(0, ww), random.uniform(0, hh), random.uniform(0.05, 0.25) * ww
        f += 120 * np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))[..., None]
    c = random.uniform(0.6, 1.15)
    f = (f - 128) * c + 128 + random.uniform(-25, 25)
    img = np.clip(f, 0, 255).astype(np.uint8)
    # Focus, motion, noise, compression.
    s = random.choice([0, 0, 0.6, 0.9, 1.2, 1.6, 2.0])
    if s:
        img = cv2.GaussianBlur(img, (0, 0), s)
    if random.random() < 0.15:
        k = random.randint(3, 6)
        ker = np.zeros((k, k), np.float32)
        ker[k // 2, :] = 1 / k
        img = cv2.filter2D(img, -1, ker)
    img = np.clip(img.astype(np.int16) + np.random.normal(0, random.uniform(0, 9), img.shape).astype(np.int16), 0, 255).astype(np.uint8)
    q = random.randint(35, 95)
    return cv2.imdecode(cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, q])[1], cv2.IMREAD_COLOR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--synthetic', type=int, default=0)
    ap.add_argument('--specimens')
    ap.add_argument('--per-specimen', type=int, default=0)
    ap.add_argument('--skip', default='')
    ap.add_argument('--only', default='')
    ap.add_argument('--fonts', nargs='*', default=[])
    ap.add_argument('--seed', type=int, default=1)
    a = ap.parse_args()
    random.seed(a.seed)
    np.random.seed(a.seed)
    os.makedirs(a.out, exist_ok=True)
    out = open(os.path.join(a.out, 'labels.jsonl'), 'w')
    k = 0

    def emit(img, fmt, lines, source):
        nonlocal k
        f = os.path.join(a.out, f'{k:05d}.jpg')
        cv2.imwrite(f, img, [cv2.IMWRITE_JPEG_QUALITY, 95])
        out.write(json.dumps({'file': f, 'format': fmt, 'lines': lines, 'source': source}) + '\n')
        k += 1

    for i in range(a.synthetic):
        fmt = 'TD3' if i % 2 == 0 else 'TD1'
        img, lines = draw_mrz(a.fonts, fmt)
        emit(degrade(img, random.randint(360, 1400)), fmt, lines, 'synthetic')
    if a.specimens:
        skip = set(filter(None, a.skip.split(',')))
        only = set(filter(None, a.only.split(',')))
        for name, s in json.load(open(a.specimens)).items():
            if name in skip or (only and name not in only):
                continue
            src = cv2.imread(s['file'])
            for _ in range(a.per_specimen):
                emit(degrade(src, random.randint(360, 1400)), s['format'], s['lines'], name)
    out.close()
    print(k, 'images')


if __name__ == '__main__':
    main()
