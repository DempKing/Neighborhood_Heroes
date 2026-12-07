# Blender toy-style characters (prototype)

`build_kid.py` builds each character in Blender from the same spec the 2D art
uses (skin, hair style and color, eyes, build, outfit, accessories) out of
rounded, subdivided shapes, then renders a transparent sprite with a studio
light setup. About 7 seconds per frame on 4 CPU cores.

```
python3 -m venv .blender && .blender/bin/pip install bpy     # Blender 5.x as a Python module
node art/blender/specs.mjs KID-001,KID-018 > /tmp/specs.json  # or "all"
.blender/bin/python art/blender/build_kid.py /tmp/specs.json out --views=front,back --steps=-1,0,1 --size=400 --samples=48
```

`prototype.png`: first test renders (7 roster kids, a back view, two teachers).
Not used by the game yet.
