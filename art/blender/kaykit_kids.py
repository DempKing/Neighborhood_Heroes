"""Build roster characters from KayKit's CC0 characters (Kay Lousberg, kaylousberg.com).

Every KayKit character shares one skeleton (Rig_Medium), so heads, bodies, arms, legs, hats
and backpacks from different characters can be mixed on one rig. Each spec picks parts by
hair style, top, bottom and accessories, then gets its own texture: the faces of every part
are moved into a fresh 2048x1024 atlas where each swatch is recolored from the spec (skin,
hair, shirt, pants, shoes...) while keeping KayKit's painted gradient, so the look stays
KayKit's and the whole character uses one material.

  node art/blender/specs.mjs all > specs.json
  KAYKIT=<clone of the KayKit collection>/assets/kaykit \
    python art/blender/kaykit_kids.py specs.json out_dir [--ids=KID-001,...] [--size=512] [--glb]

Renders <id>.png (transparent) and, with --glb, <id>.glb ready for a game engine.
"""
import bpy  # noqa: I001
import bmesh
import json
import math
import re
import os
import sys
import zlib
from pathlib import Path

import numpy as np
from mathutils import Vector

KK = Path(os.environ.get('KAYKIT', '/home/user/ext/kk-all/assets/kaykit'))
ANIM = KK / 'character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_General.glb'


def _find(name):
    hits = sorted(KK.rglob(name))
    if not hits:
        raise FileNotFoundError(f'{name} not under {KK}')
    return hits[0]


SRC = {k: f'{k}.glb' for k in ('Knight', 'Mage', 'Rogue', 'Driver', 'Survivalist', 'Protagonist_A',
                               'Protagonist_B', 'Hiker', 'Superhero', 'Helper_A', 'Helper_B',
                               'MagicalGirl', 'Farmer_A', 'Farmer_B', 'Ranger')}

# --- parts: (source, mesh name, {cell: role}) ------------------------------------------
# cells are 'rc' in KayKit's 8x4 swatch grid. 00 skin, 01 hair and 02 eyes are the same in
# every KayKit texture, so they are applied to all parts by default. 'keep' = untouched.
BASE = {'00': 'skin', '01': 'hair', '02': 'keep'}

HEADS = {
    'short': ('Knight', 'Knight_Head', {}),
    'short2': ('Helper_B', 'Helper_B_Head', {'21': 'hair'}),
    'short3': ('Driver', 'Driver_Head', {}),
    'long': ('Mage', 'Mage_Head', {}),
    'longwavy': ('Rogue', 'Rogue_Head', {'03': 'keep'}),
    'longred': ('Farmer_B', 'Farmer_B_Head', {}),
    'bob': ('Helper_A', 'Helper_A_Head', {'26': 'accent', '20': 'keep'}),
    'pigtails': ('MagicalGirl', 'MagicalGirl_Head', {'16': 'accent'}),
    'cap_pigtails': ('Protagonist_A', 'Protagonist_A_Head',
                     {'11': 'capColor', '10': 'capBrim', '04': 'keep', '03': 'keep', '34': 'keep'}),
    'cap_short': ('Protagonist_B', 'Protagonist_B_Head',
                  {'15': 'capColor', '07': 'capBrim', '04': 'keep', '31': 'keep'}),
    'beard': ('Hiker', 'Hiker_Head', {}),
    'mustache': ('Farmer_A', 'Farmer_A_Head', {}),
    'goatee': ('Ranger', 'Ranger_Head', {}),
    'grey': ('Survivalist', 'Survivalist_Head', {'23': 'keep', '27': 'keep'}),
}

TOPS = {  # body + both arms from the same source
    'jacket': ('Driver', 'Driver_Body', 'Driver_Arm{}',
               {'11': 'main', '17': 'bottom', '35': 'second', '36': 'keep', '37': 'keep'},
               {'11': 'main'}),
    'vest': ('Protagonist_B', 'Protagonist_B_Body', 'Protagonist_B_Arm{}',
             {'15': 'main', '07': 'accent', '14': 'bottom', '32': 'second', '33': 'second',
              '30': 'keep', '11': 'accent'},
             {'04': 'second', '07': 'accent'}),
    'crop': ('Protagonist_A', 'Protagonist_A_Body', 'Protagonist_A_Arm{}',
             {'11': 'main', '04': 'second', '00': 'second', '10': 'accent'},
             {'04': 'second', '11': 'main'}),
    'overalls': ('Farmer_A', 'Farmer_Body', 'Farmer_Arm{}',
                 {'11': 'bottom', '13': 'main', '03': 'keep'}, {'13': 'main'}),
    'dress': ('MagicalGirl', 'MagicalGirl_Body', 'MagicalGirl_Arm{}',
              {'14': 'main', '15': 'main', '10': 'second', '11': 'second', '16': 'accent'},
              {'10': 'second', '12': 'second', '16': 'skin'}),
    'hero': ('Superhero', 'Superhero_Body', 'Superhero_Arm{}',
             {'10': 'main', '12': 'second'}, {'10': 'main', '11': 'accent'}),
}

BOTTOMS = {  # both legs
    'shorts': ('Protagonist_B', 'Protagonist_B_Leg{}',
               {'14': 'bottom', '07': 'shoe', '04': 'sock', '15': 'sole'}),
    'shorts2': ('Protagonist_A', 'Protagonist_A_Leg{}',
                {'10': 'bottom', '11': 'shoe', '04': 'sock', '15': 'sole'}),
    'jeans': ('Driver', 'Driver_Leg{}', {'17': 'bottom', '23': 'shoe', '24': 'sole'}),
    'overalls': ('Farmer_A', 'Farmer_Leg{}', {'11': 'bottom', '10': 'shoe', '06': 'sole'}),
    'boots': ('MagicalGirl', 'MagicalGirl_Leg{}', {'11': 'sock', '13': 'keep', '17': 'shoe'}),
}

ACCS = {
    'glasses': ('Protagonist_A', 'Protagonist_A_Glasses', {'02': 'delete', '05': 'frame', '03': 'keep'}),  # 02 = dark lenses
    'backpack': ('Protagonist_A', 'Protagonist_A_Backpack',
                 {'11': 'accent', '10': 'main', '04': 'keep', '03': 'keep', '12': 'keep',
                  '34': 'keep', '35': 'keep'}),
    'cape': ('Superhero', 'Superhero_Cape', {'11': 'accent'}),
    'bucket': ('Hiker', 'Hiker_Hat', {'13': 'accent', '10': 'keep', '14': 'keep'}),
    'sunglasses': ('Driver', 'Driver_Sunglasses', {}),
}

LONG = {'long straight', 'long wavy', 'french braid', 'box braids', 'braids', 'locs'}
TIED = {'ponytail', 'headband + ponytail', 'space buns', 'twists', 'high puff', 'bun', 'pigtails'}


def pick(sp):
    """Choose parts for a spec. Returns head key, top key, bottom key, accessory keys."""
    hs, acc = sp['hairStyle'], ' '.join(sp.get('acc', []))
    adult = sp['grade'] == 99
    seed = sp.get('seed', zlib.crc32(sp['id'].encode()))
    if adult and 'beard' in acc:
        head = 'beard'
    elif adult and 'mustache' in acc:
        head = 'mustache'
    elif re.search(r'\bcap\b', acc) and hs not in LONG:
        head = 'cap_pigtails' if hs in TIED else 'cap_short'
    elif adult and hs in TIED | {'bob'}:
        head = 'bob' if hs in ('bob', 'bun') else 'longwavy'
    elif hs in LONG:
        head = ('long', 'longwavy', 'longred')[seed % 3] if 'wavy' not in hs else 'longwavy'
    elif hs == 'bob':
        head = 'bob'
    elif hs in TIED:
        head = 'pigtails'
    elif hs == 'bald' and adult:
        head = 'grey'
    else:
        head = ('short', 'short2', 'short3')[seed % 3]
    t, b = sp['top'], sp['bottom']
    if t in ('overalls',) or b == 'overall':
        top, bot = 'overalls', 'overalls'
    else:
        if b == 'skirt' and not adult:
            top = 'dress'
        elif t in ('hoodie', 'cardigan', 'track', 'windbreaker', 'longsleeve', 'labcoat', 'suit', 'tie',
                   'scrubs'):
            top = 'jacket'
        elif t == 'vest':
            top = 'crop' if not adult else 'jacket'
        else:
            top = 'vest'
        if b == 'skirt' and not adult:
            bot = 'boots'
        elif b in ('shorts', 'bball'):
            bot = 'shorts' if seed % 2 else 'shorts2'
        else:
            bot = 'jeans'
    accs = []
    if 'glasses' in acc:
        accs.append('glasses')
    if 'backpack' in acc:
        accs.append('backpack')
    if 'cape' in acc:
        accs.append('cape')
    if 'bucket hat' in acc:
        accs.append('bucket')
    return head, top, bot, accs


# --- color ------------------------------------------------------------------------------
def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])


def palette(sp):
    first = lambda k, d: (sp.get(k) or [d])[0]  # noqa: E731
    p = {
        'skin': first('skin', '#F2C9A8'), 'hair': first('hair', '#5A3A22'),
        'main': first('main', '#3F7CA8'), 'second': first('second', '#F4F1EA'),
        'accent': first('accent', '#E63946'), 'bottom': first('bottomColor', '#1D3557'),
        'shoe': first('shoeUpper', '#F7F4EA'), 'sole': first('sole', '#1D3557'),
        'sock': first('leggings', '#F7F4EA'), 'frame': '#2B2B33',
    }
    dye = sp.get('dye')
    if dye and dye.get('kind') in ('full', 'all', 'whole'):
        p['hair'] = dye['color'][0]
    p['capColor'] = p['accent']
    p['capBrim'] = p['main']
    return {k: lin(v) for k, v in p.items()}


# --- scene ------------------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.images, bpy.data.materials):
        for d in list(coll):
            coll.remove(d)


def import_src(key, cache):
    if key in cache:
        return cache[key]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(_find(SRC[key])))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    cache[key] = (new, rig)
    return cache[key]


def src_pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(img.size[1], img.size[0], 4)  # row 0 = bottom; 8-bit sRGB images give sRGB values
    c = a[..., :3]
    a[..., :3] = np.where(c <= 0.04045, c / 12.92, np.power((c + 0.055) / 1.055, 2.4))
    return a


def build(sp, size=512, outdir=None, glb=False):
    reset()
    head, top, bot, accs = pick(sp)
    pal = palette(sp)
    cache = {}
    want = []  # (obj source key, mesh name, role map)
    h = HEADS[head]
    want.append((h[0], h[1], h[2]))
    t = TOPS[top]
    want.append((t[0], t[1], t[3]))
    for side in ('Left', 'Right'):
        want.append((t[0], t[2].format(side), t[4]))
    b = BOTTOMS[bot]
    for side in ('Left', 'Right'):
        want.append((b[0], b[1].format(side), b[2]))
    for a in accs:
        want.append(ACCS[a])
    if top == 'hero' or 'cape' in accs:
        pass
    base_new, rig = import_src(t[0], cache)
    rig.name = 'KK_Rig'
    keep_objs = []
    for key, mesh, roles in want:
        new, srig = import_src(key, cache)
        ob = next((o for o in new if o.name.split('.')[0] == mesh or o.name == mesh), None)
        if ob is None:
            raise KeyError(f'{mesh} not in {key}')
        if srig is not rig:
            mw = ob.matrix_world.copy()
            pb = ob.parent_bone
            ob.parent = rig
            if ob.parent_type == 'BONE' and pb:
                ob.parent_bone = pb
            for md in ob.modifiers:
                if md.type == 'ARMATURE':
                    md.object = rig
            ob.matrix_world = mw
        keep_objs.append((ob, {**BASE, **roles}))
    keep = {o for o, _ in keep_objs} | {rig}
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)

    # --- atlas: 16x4 cells of 128x256 ------------------------------------------------
    AW, AH, CW, CH = 2048, 1024, 128, 256
    atlas = np.zeros((AH, AW, 4), np.float32)
    atlas[..., 3] = 1
    slots = {}
    pix_cache = {}

    def slot_for(img, r, c, role):
        k = (img.name, r, c, role)
        if k in slots:
            return slots[k]
        n = len(slots)
        if n >= 64:
            raise RuntimeError('atlas full')
        sr, sc_ = divmod(n, 16)
        if img.name not in pix_cache:
            pix_cache[img.name] = src_pixels(img)
        P = pix_cache[img.name]
        sh = P.shape[0] // 4
        sw = P.shape[1] // 8
        # source cell (row r from top) -> numpy rows from bottom
        y0 = P.shape[0] - (r + 1) * sh
        cell = P[y0:y0 + sh, c * sw:(c + 1) * sw, :].copy()
        if (sh, sw) != (CH, CW):
            ys = (np.arange(CH) * sh / CH).astype(int)
            xs = (np.arange(CW) * sw / CW).astype(int)
            cell = cell[ys][:, xs]
        if role != 'keep' and role in pal:
            lum = cell[..., :3] @ np.array([0.2126, 0.7152, 0.0722])
            ref = np.median(lum[:, : CW * 3 // 4]) + 1e-4
            cell[..., :3] = np.clip(pal[role][None, None, :] * (lum / ref)[..., None], 0, 1)
        ay0 = AH - (sr + 1) * CH
        atlas[ay0:ay0 + CH, sc_ * CW:(sc_ + 1) * CW] = cell
        slots[k] = (sr, sc_)
        return slots[k]

    for ob, roles in keep_objs:
        if 'delete' in roles.values():
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            uvl = bm.loops.layers.uv.active
            dead = []
            for f in bm.faces:
                cu = sum(lp[uvl].uv.x for lp in f.loops) / len(f.loops)
                cv = sum(lp[uvl].uv.y for lp in f.loops) / len(f.loops)
                if roles.get(f'{min(3, int((1 - cv) * 4))}{min(7, int(cu * 8))}') == 'delete':
                    dead.append(f)
            bmesh.ops.delete(bm, geom=dead, context='FACES')
            bm.to_mesh(ob.data)
            bm.free()
    for ob, roles in keep_objs:
        me = ob.data
        img = next(n.image for m in me.materials if m and m.use_nodes for n in m.node_tree.nodes
                   if n.type == 'TEX_IMAGE' and n.image)
        uv = me.uv_layers.active.data
        for p in me.polygons:
            us = [uv[i].uv.x for i in p.loop_indices]
            vs = [uv[i].uv.y for i in p.loop_indices]
            cu, cv = sum(us) / len(us), sum(vs) / len(vs)
            c = min(7, int(cu * 8))
            r = min(3, int((1 - cv) * 4))
            role = roles.get(f'{r}{c}', 'keep')
            sr, sc_ = slot_for(img, r, c, role)
            for i in p.loop_indices:
                u, v = uv[i].uv
                du = u * 8 - c          # 0..1 within the source cell
                dv = (1 - v) * 4 - r    # 0..1 from the cell's top
                uv[i].uv = ((sc_ + du) / 16, 1 - (sr + dv) / 4)

    img = bpy.data.images.new(f'{sp["id"]}_tex', AW, AH, alpha=True)
    img.colorspace_settings.name = 'sRGB'
    srgb = np.where(atlas[..., :3] <= 0.0031308, atlas[..., :3] * 12.92,
                    1.055 * np.power(np.clip(atlas[..., :3], 0, 1), 1 / 2.4) - 0.055)
    img.pixels.foreach_set(np.concatenate([srgb, atlas[..., 3:]], -1).ravel())
    img.pack()
    mat = bpy.data.materials.new(f'{sp["id"]}_mat')
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links
    tex = N.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Closest'
    pr = N['Principled BSDF']
    pr.inputs['Roughness'].default_value = 0.85
    L.new(tex.outputs['Color'], pr.inputs['Base Color'])
    for ob, _ in keep_objs:
        ob.data.materials.clear()
        ob.data.materials.append(mat)
        ob.name = f'{sp["id"]}_{ob.name.split("_")[-1]}'

    # --- pose -------------------------------------------------------------------------
    bpy.ops.import_scene.gltf(filepath=str(ANIM))
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    act = bpy.data.actions.get('Idle_A') or bpy.data.actions.get('Idle')
    rig.animation_data_create()
    rig.animation_data.action = act
    try:
        rig.animation_data.action_slot = act.slots[0]
    except (AttributeError, IndexError):
        pass
    if sp['grade'] == 99:
        rig.scale = (1.28, 1.28, 1.28)
    return rig, [o for o, _ in keep_objs]


def setup_render(scene, size, yaw=0.0, frame=12):
    scene.frame_set(frame)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 3.5
    d = 12
    cam.location = (d * math.sin(yaw), -d * math.cos(yaw), 1.68)
    cam.rotation_euler = (math.radians(90), 0, yaw)
    scene.camera = cam
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.92, 0.94, 0.97, 1)
    bg.inputs[1].default_value = 0.9
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(48), math.radians(8), math.radians(-28) + yaw)
    sun.data.energy = 3.2
    sun.data.angle = math.radians(8)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.device = 'CPU'
    scene.render.film_transparent = True
    scene.render.resolution_x = size
    scene.render.resolution_y = int(size * 1.25)
    scene.view_settings.view_transform = 'Standard'


def main():
    args = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else sys.argv[1:]
    opts = {a.split('=')[0][2:]: (a.split('=', 1)[1] if '=' in a else True) for a in args if a.startswith('--')}
    pos = [a for a in args if not a.startswith('--')]
    specs = json.loads(Path(pos[0]).read_text())
    out = Path(pos[1])
    out.mkdir(parents=True, exist_ok=True)
    ids = opts.get('ids')
    if ids:
        want = ids.split(',')
        specs = sorted([s for s in specs if s['id'] in want], key=lambda s: want.index(s['id']))
    size = int(opts.get('size', 512))
    yaw = math.radians(float(opts.get('yaw', 22)))
    for sp in specs:
        rig, parts = build(sp)
        print(sp['id'], sp['name'], pick(sp), sum(len(p.data.polygons) for p in parts), 'faces')
        if opts.get('glb'):
            bpy.ops.export_scene.gltf(filepath=str(out / f'{sp["id"]}.glb'), export_format='GLB',
                                      export_animations=False)
        setup_render(bpy.context.scene, size, yaw)
        bpy.context.scene.render.filepath = str(out / f'{sp["id"]}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main()
