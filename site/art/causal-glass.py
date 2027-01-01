"""What the glass on the home page shows for causal-layers: the garden on the sea floor, without the page around it.

    ~/blender/bin/python site/art/causal-glass.py     (needs only numpy and pillow, and the pictures in place/)
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

HOME = Path(__file__).parent.parent / "causal-layers"; NAME = "doctor-other"; made = json.loads((HOME / "place/dives.json").read_text())[NAME]
read = lambda part, how: np.asarray(Image.open(HOME / f"place/{NAME}-{part}.webp").convert(how), float) / 255
t = read("clear", "L")[..., None]; h, w = t.shape[:2]; v = np.linspace(0, 1, h)[:, None, None]
c = read("sky", "RGB") ** 2 * made["white"]["sky"] * 1.35 + read("sun", "RGB") ** 2 * made["white"]["sun"] * 2.5 * np.array((1, .95, .82))
left = t ** np.array((.9, .55, .5)); x = np.linspace(-1, 1, w)[None, :, None]; glow = np.exp(-((x - .35) ** 2 * 2.2 + (v + .12) ** 2 * 9))
water = np.array((.10, .62, .74)) * (1 - v) + np.array((.03, .30, .40)) * v + glow * np.array((.7, .9, .8)); c = c * left + water * (1 - left)
c = np.clip(1 - np.exp(-1.25 * c), 0, 1) ** (1 / 2.05); m = c.mean(-1, keepdims=True); c = np.clip(m + (c - m) * 1.3, 0, 1); c = np.clip(c + (c - .5) * .18, 0, 1)
i = Image.fromarray((c * 255).astype(np.uint8)); wide = round(h * 1.4); i.crop((w - wide, 0, w, h)).resize((1400, 1000), Image.LANCZOS).save(HOME / "glass.webp", quality=82, method=6)
