# How the worlds are made

Some lenses show a place that looks real. A Python script builds each one from scanned things and renders it with Blender. The
browser gets a few pictures and adds up their light, so a lamp can go on and off and still light the right stones.

```bash
python -m venv ~/blender && ~/blender/bin/pip install bpy numpy pillow   # Blender as a Python package, 1 GB
~/blender/bin/python site/art/<lens>.py /tmp/look 640 360 8               # a quick look
```

- `kit.py` has what all of them share: things, surfaces and skies from [Poly Haven](https://polyhaven.com/license) (CC0), a
  camera, one picture for each light, and how far away everything is. Downloads stay in `~/.cache/open-futures-art`.
- One script for each lens. `causal-layers` has two: one for the surface, and `causal-dives.py` for the things of each dive. It ends with what it writes to `site/<lens>/place/`.
- The pool of `futures-wheel` has its own viewer, `site/futures-wheel/pool.ts`, because the browser draws its water.
- `site/shared/plate.ts` shows the pictures. Its first comment says how.
- Only our renders are in this repository. **Nothing in a picture is evidence.**
