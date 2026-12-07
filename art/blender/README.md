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

## Cartoon look (current proposal)

`toon.py` turns any built scene into a cartoon: flat two-tone cel shading from a fixed,
camera-relative light, plus ink outlines (inverted hull). Use it with `kid3d.py`:

    KID_PROP=cartoon KID_TOON=1 KID_INK=0.007 python art/blender/kid3d.py specs.json out --views=front,back

`KID_PROP=cartoon` gives taller, less chibi proportions (about 3 heads tall instead of 2.5).
Sample sheet: `sample-cartoon.png`.

## Realistic test (`human.py`)

Builds kids on the MakeHuman base mesh with its CC0 age/ethnicity/weight targets and
game-engine rig (from github.com/makehumancommunity/mpfb2, not vendored: clone it and set
`MPFB_DATA=<clone>/src/mpfb/data`). Clothes are grown from the mesh's tights/skirt helpers and
hair is real strand curves. Without skin, eye and hair texture assets it still looks
mannequin-like, so it is only a comparison for now.

## KayKit-based characters (current proposal)

`kaykit_kids.py` builds roster characters from Kay Lousberg's CC0 KayKit characters instead of
modelling them. All KayKit characters share one skeleton, so a head (hair), body, arms, legs and
accessories (glasses, backpack, cape, bucket hat) from different characters are mixed per spec, and
every part is moved into one per-character texture whose swatches are recolored from the spec
(skin, hair, shirt, pants, shoes...). Rigged, with KayKit's animations; exports `.glb` with `--glb`.

Assets are not vendored yet. They come from public GitHub mirrors:
`github.com/KayKit-Game-Assets` (official) and `github.com/GeorgeQLe/assets-kaykit-3d-characters`
(the full collection, incl. the monthly characters). License: CC0, credit optional
("Kay Lousberg, www.kaylousberg.com").

    KAYKIT=<collection clone>/assets/kaykit python art/blender/kaykit_kids.py specs.json out --ids=KID-001,ADULT-Mom --glb

Sample sheet: `sample-kaykit.png`.
