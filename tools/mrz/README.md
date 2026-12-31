# The SDK's MRZ reader: training

`src/mrz.ts` reads the MRZ in the browser while the camera is open: it finds the
lines at the bottom of the guide's region, straightens them, cuts each into its
44 (passport, TD3) or 30 (card, TD1) cells, and classifies each cell with a
small network (192 → 128 → 37, int8, about 30 KB embedded in `src/mrz-model.ts`)
restricted to what the position may hold (digits in dates, letters in country
codes). The capture counts a reading only when every check digit, composite
included, passes. It advises the person; the API reads the MRZ again and decides.

Nothing here ever sees a real person's document: the model ships in a public
SDK. It is trained on

- synthetic MRZs (random, check digits right) drawn in SIL OFL fonts
  (JetBrains Mono, Source Code Pro), OCR-B's plain-oval zero imitated by a
  narrowed O, on light patterned paper with decoy text above;
- published specimen passports (government specimens on Wikimedia Commons, and
  the fictitious passport of `test/fixtures/specimen.jpg`), whose MRZ is
  known, degraded again and again (tilt, perspective, blur, noise, glare,
  JPEG, low resolution).

The free OCR-B font found in some PDF libraries is marked "free non commercial
use": do not train on it.

## Retraining

    T=/tmp/mrz   # anywhere outside the repo
    FONTS="/path/JetBrainsMono-Regular.ttf /path/JetBrainsMono-Medium.ttf /path/JetBrainsMono-Bold.ttf /path/JetBrainsMono-Light.ttf /path/SourceCodePro-Regular.ttf"
    # labels.json: {"spec-xxx": {"file": "<image>", "format": "TD3", "lines": ["…", "…"]}, …}
    uv run --project tools/mrz python tools/mrz/render.py --out $T/syn --synthetic 5000 --fonts $FONTS --seed 11
    uv run --project tools/mrz python tools/mrz/render.py --out $T/spec --specimens labels.json --per-specimen 300 --skip <held-out> --seed 12
    uv run --project tools/mrz python tools/mrz/render.py --out $T/held --specimens labels.json --per-specimen 80 --only <held-out> --seed 13
    for d in syn spec held; do node --import tsx tools/mrz/cells.ts $T/$d/labels.jsonl $T/$d/cells.bin; done
    uv run --project tools/mrz python tools/mrz/train.py --train $T/syn/cells.bin $T/spec/cells.bin --test $T/held/cells.bin --out src/mrz-model.ts
    node --import tsx tools/mrz/eval.ts $T/held/labels.jsonl
    node --import tsx tools/mrz/eval.ts --format TD1 <images…>   # unlabelled images: counts only

`cells.ts` cuts cells with the SDK's own `findMrz` and `cells`, so a change to
either means cutting and training again. Check the labels: the sidecar's own
"valid" reading can be wrong where look-alikes tie on the check digit (the
Seychelles specimen's NS000004 read as N8000004), and a label line holding a
character its position cannot (a digit in a name) is left out by `cells.ts`.

"Valid" means legible, not exactly right: look-alike pairs can tie on a check
digit (ZZ ↔ 22, P ↔ F in some positions), as they do for the API's reader.
