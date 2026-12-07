"""Kid characters built on the MakeHuman base mesh (CC0 assets from github.com/makehumancommunity/mpfb2).

The base mesh is shaped with MakeHuman's own morph targets (age, gender, ethnicity, weight, face
details), rigged with its game-engine skeleton and weights, dressed with clothes grown from its
tights/skirt helper meshes, and rendered in Cycles.

  MPFB_DATA=/path/to/mpfb2/src/mpfb/data python art/blender/human.py specs.json out_dir \
      [--style=realistic|cartoon] [--views=front,back] [--steps=0] [--size=600] [--samples=64] [--turn=0]

specs.json is a list of character specs from art/blender/specs.mjs.
"""
import bpy  # noqa: F401  (must load before mathutils/bmesh)
import bmesh
import gzip
import json
import math
import os
import random
import sys
from pathlib import Path

from mathutils import Matrix, Quaternion, Vector

DATA = Path(os.environ.get('MPFB_DATA', '/tmp/mpfb2/src/mpfb/data'))
_CACHE = {}


# ------------------------------------------------------------ base mesh ---
def load_base():
    if 'base' in _CACHE:
        return _CACHE['base']
    verts, uvs, faces = [], [], []
    group = None
    for line in open(DATA / '3dobjs' / 'base.obj'):
        if line.startswith('v '):
            _, x, y, z = line.split()
            verts.append((float(x), float(y), float(z)))
        elif line.startswith('vt '):
            _, u, v = line.split()[:3]
            uvs.append((float(u), float(v)))
        elif line.startswith('g '):
            group = line.split()[1]
        elif line.startswith('f '):
            vi, ti = [], []
            for tok in line.split()[1:]:
                p = tok.split('/')
                vi.append(int(p[0]) - 1)
                ti.append(int(p[1]) - 1 if len(p) > 1 and p[1] else -1)
            faces.append((group, vi, ti))
    groups = {}
    for g, vi, _ in faces:
        groups.setdefault(g, set()).update(vi)
    _CACHE['base'] = (verts, uvs, faces, groups)
    return _CACHE['base']


def target(rel):
    if rel in _CACHE:
        return _CACHE[rel]
    out = []
    with gzip.open(DATA / 'targets' / (rel + '.target.gz'), 'rt') as fh:
        for line in fh:
            if line[:1].isdigit():
                p = line.split()
                out.append((int(p[0]), float(p[1]), float(p[2]), float(p[3])))
    _CACHE[rel] = out
    return out


def interp(v, parts):
    """Weights for a macro slider value, MakeHuman style: [(name, w), ...]."""
    for lo, hi, a, b in parts:
        if v <= hi:
            t = (v - lo) / (hi - lo)
            return [(a, 1 - t), (b, t)]
    return [(parts[-1][3], 1.0)]


def macro_weights(age_years, gender, race, muscle=0.5, weight=0.5):
    if age_years <= 11:
        a = (age_years - 1) / 10 * 0.1875
    elif age_years <= 25:
        a = 0.1875 + (age_years - 11) / 14 * 0.3125
    else:
        a = 0.5 + (age_years - 25) / 65 * 0.5
    ages = interp(a, [(0, 0.1875, 'baby', 'child'), (0.1875, 0.5, 'child', 'young'), (0.5, 1, 'young', 'old')])
    genders = [('female', 1 - gender), ('male', gender)]
    muscles = interp(muscle, [(0, 0.5, 'minmuscle', 'averagemuscle'), (0.5, 1, 'averagemuscle', 'maxmuscle')])
    weights = interp(weight, [(0, 0.5, 'minweight', 'averageweight'), (0.5, 1, 'averageweight', 'maxweight')])
    out = []
    for g, gw in genders:
        for ag, aw in ages:
            for rc, rw in race.items():
                out.append((f'macrodetails/{rc}-{g}-{ag}', gw * aw * rw))
            for m, mw in muscles:
                for w, ww in weights:
                    out.append((f'macrodetails/universal-{g}-{ag}-{m}-{w}', gw * aw * mw * ww))
                    if ag != 'baby':
                        out.append((f'macrodetails/proportions/{g}-{ag}-{m}-{w}-idealproportions', gw * aw * mw * ww * 0.6))
    return [(t, w) for t, w in out if w > 1e-4 and (DATA / 'targets' / (t + '.target.gz')).exists()]


def shaped_coords(mods):
    verts = load_base()[0]
    co = [list(v) for v in verts]
    for rel, w in mods:
        if not w:
            continue
        for i, dx, dy, dz in target(rel):
            c = co[i]
            c[0] += dx * w
            c[1] += dy * w
            c[2] += dz * w
    # MakeHuman: decimetres, Y up  ->  Blender: metres, Z up, facing -Y
    return [Vector((x * 0.1, -z * 0.1, y * 0.1)) for x, y, z in co]


def side_target(name, value):
    """'eyes/{s}-eye-scale' with value -> both sides, incr/decr chosen by sign."""
    out = []
    for s in ('l', 'r'):
        n = name.format(s=s)
        out.append((n + ('-incr' if value > 0 else '-decr'), abs(value)))
    return out


def pm(name, value, pos='incr', neg='decr'):
    return [(f'{name}-{pos if value > 0 else neg}', abs(value))] if value else []


# ---------------------------------------------------------------- mesh ---
def make_mesh(name, co, groups_wanted, faces, uvs, mat_for_group):
    """One object from the faces of the wanted groups; keeps ALL vertices so base indices (weights) hold."""
    me = bpy.data.meshes.new(name)
    fl = [(g, vi, ti) for g, vi, ti in faces if g in groups_wanted]
    me.from_pydata([tuple(c) for c in co], [], [vi for _, vi, _ in fl])
    uvl = me.uv_layers.new(name='UV')
    k = 0
    for poly, (_, _, ti) in zip(me.polygons, fl):
        for j, li in enumerate(poly.loop_indices):
            if ti[j] >= 0:
                uvl.data[li].uv = uvs[ti[j]]
        k += 1
    mats = []
    for poly, (g, _, _) in zip(me.polygons, fl):
        m = mat_for_group(g)
        if m.name not in [x.name for x in mats]:
            mats.append(m)
            me.materials.append(m)
        poly.material_index = [x.name for x in mats].index(m.name)
        poly.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def drop_loose(ob):
    """Delete loose verts AFTER binding (vertex groups follow the verts)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


# ----------------------------------------------------------------- rig ---
def build_rig(co, groups):
    rig = json.loads((DATA / 'rigs' / 'standard' / 'rig.game_engine.json').read_text())
    W = json.loads((DATA / 'rigs' / 'standard' / 'weights.game_engine.json').read_text())['weights']

    def pos(spec):
        idx = groups[spec['cube_name']] if spec['strategy'] == 'CUBE' else spec['vertex_indices']
        v = Vector()
        for i in idx:
            v += co[i]
        return v / len(idx)

    arm = bpy.data.armatures.new('rig')
    ob = bpy.data.objects.new('rig', arm)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name, b in rig.items():
        eb = arm.edit_bones.new(name)
        eb.head = pos(b['head'])
        eb.tail = pos(b['tail'])
        eb.roll = b['roll']
    for name, b in rig.items():
        if b['parent']:
            arm.edit_bones[name].parent = arm.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob, W


def bind(ob, rig, W):
    for bone, pairs in W.items():
        vg = ob.vertex_groups.new(name=bone)
        for i, w in pairs:
            vg.add([i], w, 'REPLACE')
    md = ob.modifiers.new('arm', 'ARMATURE')
    md.object = rig
    ob.parent = rig


def aim(rig, bone, direction, amount=1.0):
    """Rotate a pose bone so its rest direction swings toward `direction` (armature space)."""
    pb = rig.pose.bones[bone]
    b = pb.bone
    cur = (b.tail_local - b.head_local).normalized()
    q = cur.rotation_difference(Vector(direction).normalized())
    q = Quaternion().slerp(q, amount)
    rest = b.matrix_local.to_quaternion()
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = rest.inverted() @ q @ rest


def turn(rig, bone, axis, deg):
    pb = rig.pose.bones[bone]
    rest = pb.bone.matrix_local.to_quaternion()
    q = Quaternion(Vector(axis), math.radians(deg))
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = pb.rotation_quaternion @ (rest.inverted() @ q @ rest)


def pose(rig, step=0):
    bpy.context.view_layer.update()
    for d, s in (('l', 1), ('r', -1)):
        aim(rig, f'upperarm_{d}', (s * 0.2, 0.02 * step * s, -1))
        turn(rig, f'lowerarm_{d}', (1, 0, 0), -8 - (6 if step * s > 0 else 0))
        turn(rig, f'hand_{d}', (0, 0, 1), s * 8)
        aim(rig, f'thigh_{d}', (s * 0.03, -0.35 * step * s, -1))
        if step:
            turn(rig, f'calf_{d}', (1, 0, 0), 14 if step * s < 0 else 4)
        for f in ('index', 'middle', 'ring', 'pinky'):
            for k in (1, 2, 3):
                turn(rig, f'{f}_0{k}_{d}', (1, 0, 0), -12)
    bpy.context.view_layer.update()


# ------------------------------------------------------------ materials ---
_M = {}


def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple([((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c] + [1.0])


def mixhex(a, b, t):
    ca = [int(a.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    cb = [int(b.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(ca, cb))


def mat(key, color, rough=0.6, sss=0.0, coat=0.0, sheen=0.0, spec=0.5, alpha=1.0, emit=0.0, bump=0.0, bumpscale=300):
    k = key
    if k in _M:
        return _M[k]
    m = bpy.data.materials.new(k)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = spec
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
        p.inputs['Subsurface Scale'].default_value = 0.01
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.08
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen
    if emit:
        p.inputs['Emission Color'].default_value = hexrgb(color)
        p.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    if bump:
        N, L = m.node_tree.nodes, m.node_tree.links
        tc = N.new('ShaderNodeTexCoord')
        nz = N.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = bumpscale
        nz.inputs['Detail'].default_value = 2
        L.new(tc.outputs['Object'], nz.inputs['Vector'])
        bn = N.new('ShaderNodeBump')
        bn.inputs['Strength'].default_value = bump
        bn.inputs['Distance'].default_value = 0.0015
        L.new(nz.outputs['Fac'], bn.inputs['Height'])
        L.new(bn.outputs['Normal'], p.inputs['Normal'])
    _M[k] = m
    return m


def skin_mat(skin, style):
    base = skin[0]
    m = mat('skin' + base + style, base, 0.5 if style == 'realistic' else 0.6, sss=0.25 if style == 'realistic' else 0.1,
            spec=0.4, bump=0.05 if style == 'realistic' else 0.0, bumpscale=900)
    # rosy cheeks/lips/ears via the MakeHuman face-region textures (greyscale masks)
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N['Principled BSDF']
    if not any(n.type == 'TEX_IMAGE' for n in N):
        col = hexrgb(base)
        prev = None
        lip = mixhex(skin[2] if len(skin) > 2 else '#C9735A', '#5a1f1f', 0.25)
        for tex, tint, amt in (('mpfb_lips.jpg', lip, 0.7), ('mpfb_ears.jpg', '#E58A8A', 0.15),
                               ('mpfb_fingernails.jpg', '#F4C7C0', 0.4)):
            f = DATA / 'textures' / tex
            if not f.exists():
                continue
            im = N.new('ShaderNodeTexImage')
            im.image = bpy.data.images.load(str(f), check_existing=True)
            im.image.colorspace_settings.name = 'Non-Color'
            mx = N.new('ShaderNodeMix')
            mx.data_type = 'RGBA'
            mx.blend_type = 'MIX'
            mul = N.new('ShaderNodeMath')
            mul.operation = 'MULTIPLY'
            mul.inputs[1].default_value = amt
            L.new(im.outputs['Color'], mul.inputs[0])
            L.new(mul.outputs[0], mx.inputs['Factor'])
            if prev is None:
                mx.inputs['A'].default_value = col
            else:
                L.new(prev.outputs['Result'], mx.inputs['A'])
            mx.inputs['B'].default_value = hexrgb(mixhex(base, tint, 0.6)) if tex != 'mpfb_fingernails.jpg' else hexrgb(mixhex(base, '#FFE4DE', 0.5))
            prev = mx
        if prev is not None:
            L.new(prev.outputs['Result'], p.inputs['Base Color'])
    return m



def pattern_mat(key, color, second, pattern):
    """Fabric with an optional procedural print (camo, stripes, dots, plaid, tie-dye)."""
    m = mat(key, color, 0.85, sheen=0.5, spec=0.3, bump=0.25, bumpscale=600)
    if not pattern or getattr(m, '_pat', False):
        return m
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    if pattern in ('camo', 'tiedye'):
        nz = N.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 9 if pattern == 'camo' else 4
        nz.inputs['Detail'].default_value = 2
        L.new(tc.outputs['Object'], nz.inputs['Vector'])
        ramp = N.new('ShaderNodeValToRGB')
        cr = ramp.color_ramp
        cr.interpolation = 'CONSTANT' if pattern == 'camo' else 'LINEAR'
        cols = ['#4F6C28', '#6E8B3D', '#2F4A1E', '#8A9A5B'] if pattern == 'camo' else ['#FF7EB6', '#FFD23F', '#3A86FF', '#57CC99']
        cr.elements[0].color = hexrgb(cols[0])
        cr.elements[1].position = 0.62
        cr.elements[1].color = hexrgb(cols[3])
        for i, c in enumerate(cols[1:3]):
            e = cr.elements.new(0.44 + i * 0.09)
            e.color = hexrgb(c)
        L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
        L.new(ramp.outputs['Color'], p.inputs['Base Color'])
        return m
    fac = None
    if pattern in ('stripes', 'plaid'):
        acc = None
        for axis in (('Z',) if pattern == 'stripes' else ('X', 'Z')):
            w = N.new('ShaderNodeTexWave')
            w.bands_direction = axis
            w.inputs['Scale'].default_value = 9.0
            L.new(tc.outputs['Object'], w.inputs['Vector'])
            r = N.new('ShaderNodeMath')
            r.operation = 'GREATER_THAN'
            r.inputs[1].default_value = 0.62
            L.new(w.outputs['Fac'], r.inputs[0])
            if acc is None:
                acc = r
            else:
                mx = N.new('ShaderNodeMath')
                mx.operation = 'MAXIMUM'
                L.new(acc.outputs[0], mx.inputs[0])
                L.new(r.outputs[0], mx.inputs[1])
                acc = mx
        fac = acc.outputs[0]
    elif pattern == 'dots':
        v = N.new('ShaderNodeTexVoronoi')
        v.inputs['Scale'].default_value = 22
        v.inputs['Randomness'].default_value = 0.0
        L.new(tc.outputs['Object'], v.inputs['Vector'])
        r = N.new('ShaderNodeMath')
        r.operation = 'LESS_THAN'
        r.inputs[1].default_value = 0.22
        L.new(v.outputs['Distance'], r.inputs[0])
        fac = r.outputs[0]
    if fac is not None:
        mx = N.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        mx.inputs['A'].default_value = hexrgb(color)
        mx.inputs['B'].default_value = hexrgb(second)
        L.new(fac, mx.inputs['Factor'])
        L.new(mx.outputs['Result'], p.inputs['Base Color'])
    return m


def eye_mat(iris):
    """Eyeball: sclera, iris with a darker rim and lighter centre, pupil; facing -Y in object space."""
    k = 'eye' + iris
    if k in _M:
        return _M[k]
    m = mat(k, '#F4F1EC', 0.25, coat=1.0, spec=0.6)
    N, L = m.node_tree.nodes, m.node_tree.links
    p = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sep.inputs[0])
    # radial distance from the visual axis (object Y)
    cx = N.new('ShaderNodeCombineXYZ')
    L.new(sep.outputs['X'], cx.inputs['X'])
    L.new(sep.outputs['Z'], cx.inputs['Y'])
    ln = N.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    L.new(cx.outputs[0], ln.inputs[0])
    front = N.new('ShaderNodeMath')
    front.operation = 'LESS_THAN'
    front.inputs[1].default_value = 0.0
    L.new(sep.outputs['Y'], front.inputs[0])
    ramp = N.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    dark = mixhex(iris, '#0a0604', 0.55)
    light = mixhex(iris, '#ffffff', 0.18)
    stops = [(0.0, '#050304'), (0.21, '#050304'), (0.225, light), (0.36, iris), (0.47, dark), (0.5, '#3a2a26'), (0.535, '#F4F1EC'), (1.0, '#F4F1EC')]
    cr.elements[0].position, cr.elements[0].color = stops[0][0], hexrgb(stops[0][1])
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], hexrgb(stops[-1][1])
    for pos_, c in stops[1:-1]:
        e = cr.elements.new(pos_)
        e.color = hexrgb(c)
    L.new(ln.outputs['Value'], ramp.inputs['Fac'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs['A'].default_value = hexrgb('#F4F1EC')
    L.new(front.outputs[0], mx.inputs['Factor'])
    L.new(ramp.outputs['Color'], mx.inputs['B'])
    L.new(mx.outputs['Result'], p.inputs['Base Color'])
    return m


def hair_mat(sp, style):
    base, shade, hi = sp.get('hair') or ['#7A4A2A', '#573219', '#A9774E']
    dye = sp.get('dye')
    k = 'hair' + base + str(dye) + style
    if k in _M:
        return _M[k]
    m = bpy.data.materials.new(k)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    for n in list(N):
        if n.type != 'OUTPUT_MATERIAL':
            N.remove(n)
    out = N['Material Output']
    hb = N.new('ShaderNodeBsdfHairPrincipled')
    hb.parametrization = 'COLOR'
    hb.inputs['Roughness'].default_value = 0.32
    hb.inputs['Radial Roughness'].default_value = 0.4
    hb.inputs['Coat'].default_value = 0.1
    hi_ = N.new('ShaderNodeHairInfo')
    ramp = N.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].color = hexrgb(shade)
    cr.elements[1].position = 1.0
    cr.elements[1].color = hexrgb(hi)
    e = cr.elements.new(0.35)
    e.color = hexrgb(base)
    L.new(hi_.outputs['Intercept'], ramp.inputs['Fac'])
    col = ramp.outputs['Color']
    # per-strand random brightness
    rnd = N.new('ShaderNodeMix')
    rnd.data_type = 'RGBA'
    rnd.blend_type = 'MULTIPLY'
    rr = N.new('ShaderNodeMapRange')
    rr.inputs['To Min'].default_value = 0.0
    rr.inputs['To Max'].default_value = 0.35
    L.new(hi_.outputs['Random'], rr.inputs['Value'])
    L.new(rr.outputs['Result'], rnd.inputs['Factor'])
    L.new(col, rnd.inputs['A'])
    rnd.inputs['B'].default_value = hexrgb(shade)
    col = rnd.outputs['Result']
    if dye:
        at = N.new('ShaderNodeAttribute')
        at.attribute_name = 'dye'
        fac = at.outputs['Fac']
        if dye.get('kind') == 'tips':
            gt = N.new('ShaderNodeMath')
            gt.operation = 'GREATER_THAN'
            gt.inputs[1].default_value = 0.62
            L.new(hi_.outputs['Intercept'], gt.inputs[0])
            fac = gt.outputs[0]
        dm = N.new('ShaderNodeMix')
        dm.data_type = 'RGBA'
        L.new(fac, dm.inputs['Factor'])
        L.new(col, dm.inputs['A'])
        dm.inputs['B'].default_value = hexrgb(dye['color'][0])
        col = dm.outputs['Result']
    L.new(col, hb.inputs['Color'])
    L.new(hb.outputs[0], out.inputs['Surface'])
    _M[k] = m
    return m


# -------------------------------------------------------------- regions ---
def dominant_bones(W, n):
    best, bw = [None] * n, [0.0] * n
    for bone, pairs in W.items():
        for i, w in pairs:
            if w > bw[i]:
                bw[i], best[i] = w, bone
    return best


def along(rig, bone, p):
    b = rig.data.bones[bone]
    ax = b.tail_local - b.head_local
    return (p - b.head_local).dot(ax) / ax.length_squared


def garment(name, co, faces, uvs, keep, m, offset, thick=0.003, wrinkle=0.0015, rig=None, W=None, snap=None):
    """A clothing shell from helper faces whose vertices all pass keep(i); snap(i, p) straightens hems."""
    fl = [f for f in faces if all(keep(i) for i in f[1])]
    if not fl:
        return None
    pos = list(co)
    if snap:
        use = {}
        for _, vi, _ in fl:
            for a, b in zip(vi, vi[1:] + vi[:1]):
                e = (min(a, b), max(a, b))
                use[e] = use.get(e, 0) + 1
        edge_v = {i for e, n in use.items() if n == 1 for i in e}
        for i in edge_v:
            q = snap(i, co[i])
            if q is not None:
                pos[i] = q
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(c) for c in pos], [], [vi for _, vi, _ in fl])
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if rig:
        bind(ob, rig, W)
    drop_loose(ob)
    sub = ob.modifiers.new('sub', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    d = ob.modifiers.new('off', 'DISPLACE')
    d.strength = offset
    d.mid_level = 0.0
    if wrinkle:
        tx = bpy.data.textures.new(name + 'w', 'CLOUDS')
        tx.noise_scale = 0.05
        d2 = ob.modifiers.new('wr', 'DISPLACE')
        d2.texture = tx
        d2.texture_coords = 'OBJECT'
        d2.strength = wrinkle
    so = ob.modifiers.new('thick', 'SOLIDIFY')
    so.thickness = thick
    so.offset = 1.0
    so.use_even_offset = False
    so.use_quality_normals = True
    sub2 = ob.modifiers.new('sub2', 'SUBSURF')
    sub2.levels = sub2.render_levels = 1
    return ob


# ----------------------------------------------------------------- hair ---
class Head:
    def __init__(self, co, groups, dom, eyes):
        hv = [co[i] for i in groups['body'] if dom[i] == 'head']
        self.top = max(v.z for v in hv)
        self.eye_z = (eyes[0][0].z + eyes[1][0].z) / 2
        c = Vector()
        for v in hv:
            c += v
        c /= len(hv)
        self.c = Vector((0.0, c.y + 0.004, self.eye_z + (self.top - self.eye_z) * 0.12))
        self.r = self.top - self.c.z
        self.eyes = eyes

    def sph(self, p):
        d = p - self.c
        return math.atan2(d.x, -d.y), math.asin(max(-1, min(1, d.z / max(d.length, 1e-6))))

    def rel(self, p):
        return (p.z - self.eye_z) / self.r


def hairline(ath, front=0.62, side=0.38, back=-0.6):
    pts = [(0, front), (0.75, front - 0.05), (1.25, side + 0.06), (1.5, side), (1.8, side - 0.08), (2.35, (side + back) / 2 - 0.05), (math.pi, back)]
    for (a0, v0), (a1, v1) in zip(pts, pts[1:]):
        if ath <= a1:
            t = (ath - a0) / (a1 - a0)
            return v0 + (v1 - v0) * t
    return back


def scalp_roots(co, faces, hd, n, rnd, line, dom):
    """Area-weighted random points (with normals) on body faces above the hairline."""
    tris = []
    for g, vi, _ in faces:
        if g != 'body' or dom[vi[0]] not in ('head', 'neck_01'):
            continue
        cen = sum((co[i] for i in vi), Vector()) / len(vi)
        th, _ = hd.sph(cen)
        if hd.rel(cen) < line(abs(th)) or cen.y < hd.eyes[0][0].y - 0.03:
            continue
        for k in range(1, len(vi) - 1):
            a, b, c = co[vi[0]], co[vi[k]], co[vi[k + 1]]
            area = (b - a).cross(c - a).length / 2
            if area > 0:
                tris.append((a, b, c, area))
    tot = sum(t[3] for t in tris)
    out = []
    acc = []
    s = 0
    for t in tris:
        s += t[3]
        acc.append(s)
    import bisect
    for _ in range(n):
        a, b, c, _a = tris[min(len(tris) - 1, bisect.bisect(acc, rnd.random() * tot))]
        u, v = rnd.random(), rnd.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        nrm = (b - a).cross(c - a).normalized()
        if nrm.dot(p - Vector((0, 0, p.z)) + Vector((0, 0, 0.3))) < 0:
            nrm = -nrm
        out.append((p, nrm))
    return out


def grow(bvh, root, nrm, L, segs, flow, stiff=0.6, grav=0.0, off=0.004, lift=0.4, rnd=None):
    p = root + nrm * off * 0.5
    d = (nrm * lift + flow(root, nrm)).normalized()
    pts = [p.copy()]
    seg = L / segs
    for k in range(segs):
        f = flow(p, nrm)
        d = (d * stiff + f * (1 - stiff) + Vector((0, 0, -grav))).normalized()
        p = p + d * seg
        loc, n2, _, dist = bvh.find_nearest(p)
        if loc is not None:
            side = (p - loc).dot(n2)
            if side < off:
                p = loc + n2 * off
                d = (d - n2 * d.dot(n2)).normalized() if (d - n2 * d.dot(n2)).length > 1e-6 else d
        pts.append(p.copy())
    return pts


def children(guides, roots, rnd, clump=0.7, kink=0.0, kink_freq=8.0, frizz=0.002, bvh=None, off=0.003):
    """Interpolated strands: each root follows its nearest guide, pulled together toward the tip (clumps)."""
    from mathutils.kdtree import KDTree
    kd = KDTree(len(guides))
    for i, g in enumerate(guides):
        kd.insert(g[0], i)
    kd.balance()
    out = []
    guides = [g if len(g) > 1 else [g[0], g[0] + Vector((0, 0, 0.001))] for g in guides]
    for root, nrm in roots:
        _, gi, _ = kd.find(root)
        g = guides[gi]
        delta = root - g[0]
        n = len(g)
        ph0 = rnd.random() * math.tau
        amp = kink * rnd.uniform(0.7, 1.2)
        jit = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))) * frizz
        pts = []
        for k, q in enumerate(g):
            t = k / max(1, n - 1)
            p = q + delta * (1 - clump * t ** 0.8) + jit * t
            if amp:
                tang = (g[min(n - 1, k + 1)] - g[max(0, k - 1)]).normalized()
                a1 = tang.orthogonal().normalized()
                a2 = tang.cross(a1)
                ang = ph0 + t * kink_freq * math.tau
                p += (a1 * math.cos(ang) + a2 * math.sin(ang)) * amp * min(1, t * 4)
            if bvh is not None and k:
                loc, n2, _, _ = bvh.find_nearest(p)
                if loc is not None and (p - loc).dot(n2) < off:
                    p = loc + n2 * off
            pts.append(p)
        out.append(pts)
    return out


def curves_object(name, strands, m, r_root=0.00045, r_tip=0.00012, attrs=None):
    hc = bpy.data.hair_curves.new(name)
    hc.add_curves([len(s) for s in strands])
    flat = [c for s in strands for p in s for c in p]
    hc.position_data.foreach_set('vector', flat)
    rad = hc.attributes.new('radius', 'FLOAT', 'POINT')
    rr = []
    for s in strands:
        n = len(s)
        rr += [r_root + (r_tip - r_root) * (k / max(1, n - 1)) for k in range(n)]
    rad.data.foreach_set('value', rr)
    for an, vals in (attrs or {}).items():
        a = hc.attributes.new(an, 'FLOAT', 'CURVE')
        a.data.foreach_set('value', vals)
    hc.materials.append(m)
    ob = bpy.data.objects.new(name, hc)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def tangent(v, n):
    t = v - n * v.dot(n)
    return t.normalized() if t.length > 1e-6 else t


def groom(sp, hd, co, faces, dom, bvh, rnd, m, dense=1.0):
    style = sp.get('hairStyle') or 'messy mop'
    if style == 'bald':
        return []
    c, R = hd.c, hd.r
    obs = []
    dye = sp.get('dye')

    def horiz(p):
        h = Vector((p.x - c.x, p.y - c.y, 0))
        return h.normalized() if h.length > 1e-6 else Vector((0, 1, 0))

    def emit(line, n_guides, n_kids, L, flow, stiff=0.6, grav=0.0, off=0.0045, lift=0.4, clump=0.6, kink=0.0,
             kink_freq=6, frizz=0.0015, segs=12, trim=None, lenf=None, r_root=0.00045, name='hair'):
        guides_r = scalp_roots(co, faces, hd, n_guides, rnd, line, dom)
        guides = []
        for root, nrm in guides_r:
            Lg = L * (lenf(root) if lenf else 1.0) * rnd.uniform(0.9, 1.1)
            g = grow(bvh, root, nrm, Lg, segs, flow, stiff, grav, off, lift)
            if trim:
                g = trim(g)
            guides.append(g)
        roots = scalp_roots(co, faces, hd, int(n_kids * dense), rnd, line, dom)
        st = children(guides, roots, rnd, clump, kink, kink_freq, frizz, bvh, off * 0.6)
        st = [s for s in st if len(s) >= 2]
        dyev = None
        if dye:
            if dye.get('kind') == 'streak':
                dyev = [1.0 if (-0.55 < hd.sph(s[0])[0] < -0.2 and hd.rel(s[0]) > 0.3) else 0.0 for s in st]
            else:
                dyev = [1.0] * len(st)
        obs.append(curves_object(name, st, m, r_root=r_root, attrs={'dye': dyev} if dyev else None))
        return guides

    def to_point(P, near=0.012):
        def flow(p, n):
            return tangent(P - p, (p - c).normalized()) * 1.0
        def trim(g):
            out = []
            for q in g:
                out.append(q)
                if (q - P).length < near:
                    break
            return out
        return flow, trim

    line_std = lambda a: hairline(a)  # noqa: E731
    fringe_front = {'bowl cut': 0.45, 'shaggy': 0.42, 'messy mop': 0.42, 'curtains': 0.45, 'side part': 0.55, 'cowlick': 0.5}
    # ---- short/medium cuts and long hair: fall outward/down from the crown, fringe forward
    if style in ('messy mop', 'shaggy', 'bowl cut', 'curtains', 'side part', 'cowlick', 'bob', 'long straight', 'long wavy'):
        long_ = style in ('long straight', 'long wavy')
        L = {'bowl cut': 0.085, 'messy mop': 0.095, 'shaggy': 0.11, 'curtains': 0.1, 'side part': 0.08, 'cowlick': 0.075,
             'bob': 0.16, 'long straight': 0.34, 'long wavy': 0.32}[style]
        part_th = 0.45 if style == 'side part' else (0.0 if style in ('curtains', 'long straight', 'long wavy', 'bob') else None)

        def flow(p, n):
            th, _ = hd.sph(p)
            rel = hd.rel(p)
            down = tangent(Vector((0, 0, -1)), n)
            if abs(th) < 0.9 and rel > 0.3:  # front: fringe or swept to the sides
                if part_th is not None:
                    side = 1 if th > part_th else -1
                    v = Vector((side, -0.5, -0.7 if style != 'side part' else -0.3))
                else:
                    v = Vector((math.sin(th) * 0.4, -1, -0.9))
                return tangent(v, n)
            if long_ and hd.rel(p) < 0.1:
                return (horiz(p) * 0.12 + Vector((0, 0, -1))).normalized()
            return (horiz(p) * 0.35 + down * 0.9).normalized()

        cut = hd.eye_z + R * fringe_front.get(style, 0.5)

        def trim(g):
            if long_ or style == 'bob':
                lim = 0.05 if style != 'bob' else hd.eye_z - R * 0.9
                return [q for q in g if q.z > lim] or g[:2]
            out = []
            for q in g:
                th, _ = hd.sph(q)
                limit = cut if abs(th) < 0.9 else (hd.eye_z - R * (0.15 if abs(th) < 2.0 else 0.6))
                if q.z < limit and len(out) > 2:
                    break
                out.append(q)
            return out
        emit(line_std, 260, 16000 if not long_ else 22000, L, flow, stiff=0.55 if not long_ else 0.35, grav=0.45 if long_ else 0.12,
             off=0.0055 if not long_ else 0.007, lift=0.6, clump=0.65 if style in ('shaggy', 'messy mop') else 0.45,
             kink=0.006 if style == 'long wavy' else 0.0, kink_freq=2.5, frizz=0.002 if style != 'messy mop' else 0.004,
             segs=14 if not long_ else 22, trim=trim)
        if style == 'cowlick':
            P = c + Vector((0.02, 0.01, R * 1.02))
            st = [[P + Vector((0, 0, 0)), P + Vector((0.004, -0.006, 0.018)), P + Vector((0.012, -0.012, 0.026))]]
            obs.append(curves_object('cowlick', [[q + Vector((rnd.gauss(0, 0.002), rnd.gauss(0, 0.002), 0)) for q in st[0]] for _ in range(250)], m))
    elif style in ('spiky', 'mohawk', 'faux hawk'):
        mid = style != 'spiky'
        emit(lambda a: hairline(a, 0.6, 0.38, -0.55), 200, 14000 if mid else 9000, 0.012 if not mid else 0.006,
             lambda p, n: tangent(Vector((0, 0.3, -1)), n), stiff=0.4, off=0.002, clump=0.1, segs=5, frizz=0.001, name='base')

        def flow(p, n):
            return ((p - c).normalized() + Vector((0, -0.25, 0.9))).normalized()

        def keep_mid(a):
            return hairline(a, 0.6, 0.5, -0.4)
        width = 0.028 if style == 'mohawk' else 0.045
        g_line = keep_mid
        n_g = 120 if style == 'spiky' else 24
        guides_r = [r for r in scalp_roots(co, faces, hd, n_g * (1 if not mid else 4), rnd, g_line, dom) if not mid or abs(r[0].x) < width]
        guides = [grow(bvh, root, nrm, (0.036 if style == 'spiky' else 0.05) * rnd.uniform(0.7, 1.15), 8, flow, 0.8, 0.0, 0.004, 1.0) for root, nrm in guides_r]
        roots = [r for r in scalp_roots(co, faces, hd, int(14000 * dense), rnd, g_line, dom) if not mid or abs(r[0].x) < width * 1.1]
        st = children(guides, roots, rnd, clump=0.93, frizz=0.0008, bvh=bvh, off=0.003)
        dyev = [1.0 if dye and (dye.get('kind') != 'streak' or (-0.55 < hd.sph(s[0])[0] < -0.2)) else 0.0 for s in st] if dye else None
        obs.append(curves_object('hair', st, m, attrs={'dye': dyev} if dyev else None))
    elif style in ('buzz cut', 'fade'):
        emit(lambda a: hairline(a, 0.6, 0.38, -0.55), 300, 22000, 0.007, lambda p, n: tangent(Vector((0, 0.3, -1)), n),
             stiff=0.4, off=0.0015, clump=0.0, segs=4, frizz=0.0008, lift=0.5, r_root=0.0004)
        if style == 'fade':
            def flow(p, n):
                return tangent(Vector((0, -1, 0.5)), n)
            emit(lambda a: hairline(a, 0.6, 0.62, 0.45) if a < 2.2 else 9, 200, 9000, 0.03, flow, stiff=0.7, off=0.003,
                 clump=0.35, segs=8, lift=1.0, kink=0.0025, kink_freq=4, name='top')
    elif style in ('curly afro', 'curly top', 'twists', 'locs', 'box braids'):
        if style == 'curly top':
            emit(lambda a: hairline(a, 0.6, 0.38, -0.55), 200, 12000, 0.006, lambda p, n: tangent(Vector((0, 0.3, -1)), n),
                 stiff=0.4, off=0.0015, clump=0.0, segs=4, frizz=0.0008, name='sides')
            emit(lambda a: hairline(a, 0.58, 0.6, 0.35) if a < 2.4 else 9, 160, 12000, 0.06, lambda p, n: (p - c).normalized(),
                 stiff=0.9, off=0.006, clump=0.55, kink=0.006, kink_freq=4.5, segs=12, lift=1.0, frizz=0.003)
        elif style == 'curly afro':
            emit(lambda a: hairline(a, 0.58, 0.36, -0.5), 260, 26000, 0.085, lambda p, n: ((p - c).normalized() + Vector((0, 0, 0.25))).normalized(),
                 stiff=0.92, off=0.006, clump=0.5, kink=0.0075, kink_freq=5.5, segs=14, lift=1.0, frizz=0.004)
        else:
            L = 0.07 if style == 'twists' else 0.24

            def flow(p, n):
                return (horiz(p) * 0.6 + Vector((0, 0, -1)) * 0.5).normalized()
            emit(lambda a: hairline(a, 0.58, 0.36, -0.55), 70 if style != 'box braids' else 110, 15000, L, flow,
                 stiff=0.6, grav=0.15 if style == 'twists' else 0.4, off=0.006, clump=0.96, kink=0.0028, kink_freq=9,
                 segs=16, lift=0.9, frizz=0.0005, r_root=0.0007)
    elif style in ('ponytail', 'headband + ponytail', 'top bun', 'bun', 'high puff', 'space buns', 'pigtails', 'braids', 'french braid'):
        if style in ('top bun', 'bun', 'high puff'):
            ties = [c + Vector((0, 0.012, R * 1.0))]
        elif style == 'space buns':
            ties = [c + Vector((s * R * 0.62, 0.0, R * 0.78)) for s in (-1, 1)]
        elif style in ('pigtails', 'braids'):
            ties = [c + Vector((s * R * 0.9, R * 0.2, -R * 0.05)) for s in (-1, 1)]
        else:
            ties = [c + Vector((0, R * 0.98, R * 0.1))]
        for ti, P in enumerate(ties):
            if len(ties) > 1:
                side = 1 if P.x > 0 else -1
                line = lambda a, _s=side: hairline(a, 0.6, 0.38, -0.6)  # noqa: E731
            else:
                line = lambda a: hairline(a, 0.6, 0.38, -0.6)  # noqa: E731
            flow, trim = to_point(P)
            roots_all = scalp_roots(co, faces, hd, int(16000 * dense / len(ties)), rnd, line, dom)
            if len(ties) > 1:
                roots_all = [r for r in roots_all if (r[0].x > c.x) == (P.x > c.x)]
            gr = roots_all[:200]
            guides = [trim(grow(bvh, r, n, (P - r).length * 1.5, 14, flow, 0.3, 0.0, 0.004, 0.2)) for r, n in gr]
            st = children(guides, roots_all, rnd, clump=0.85, frizz=0.0008, bvh=bvh, off=0.003)
            obs.append(curves_object(f'pulled{ti}', st, m))
            tie_c = (sp.get('accent') or ['#E63946'])[0]
            # tail / bun / puff from the tie point
            if style in ('top bun', 'bun', 'space buns'):
                rb = 0.034 if style != 'space buns' else 0.028
                st = []
                for k in range(int(5000 * dense)):
                    ax = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
                    u = ax.orthogonal().normalized()
                    v = ax.cross(u)
                    r_ = rb * rnd.uniform(0.6, 1.0)
                    a0 = rnd.random() * math.tau
                    pts = [P + Vector((0, 0, rb * 0.7)) + (u * math.cos(a0 + j * 0.35) + v * math.sin(a0 + j * 0.35)) * r_ for j in range(12)]
                    st.append(pts)
                obs.append(curves_object(f'bun{ti}', st, m))
            elif style == 'high puff':
                gs = []
                cen = P + Vector((0, 0, 0.035))
                for k in range(160):
                    d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)) * 0.8 + 0.1)).normalized()
                    gs.append([cen + d * (0.005 + 0.05 * j / 10) * 1.0 for j in range(11)])
                rts = []
                for k in range(int(12000 * dense)):
                    d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)) * 0.8 + 0.1)).normalized()
                    rts.append((cen + d * 0.005, d))
                st = children(gs, rts, rnd, clump=0.5, kink=0.007, kink_freq=5, frizz=0.004)
                obs.append(curves_object('puff', st, m, attrs={'dye': [1.0] * len(st)} if dye else None))
                tie = [P + Vector((math.cos(a) * 0.022, math.sin(a) * 0.022, 0.012)) for a in [j / 16 * math.tau for j in range(17)]]
                obs.append(curves_object('tie', [tie], mat('tie' + tie_c, tie_c, 0.5), r_root=0.005, r_tip=0.005))
            else:
                braid = style in ('braids', 'french braid')
                Lt = 0.2 if style in ('ponytail', 'headband + ponytail') else 0.16
                gs = []
                outward = Vector((P.x - c.x, P.y - c.y, 0)).normalized()
                for k in range(60):
                    d0 = (outward * 0.6 + Vector((rnd.gauss(0, 0.15), rnd.gauss(0, 0.15), -0.2))).normalized()
                    pts = [P.copy()]
                    p, d = P.copy(), d0
                    for j in range(16):
                        d = (d + Vector((0, 0, -0.32))).normalized()
                        p = p + d * Lt / 16
                        loc, n2, _, _ = bvh.find_nearest(p)
                        if loc is not None and (p - loc).dot(n2) < 0.01:
                            p = loc + n2 * 0.01
                        pts.append(p.copy())
                    gs.append(pts)
                rts = [(P + Vector((rnd.gauss(0, 0.006), rnd.gauss(0, 0.006), rnd.gauss(0, 0.006))), outward) for _ in range(int(7000 * dense))]
                st = children(gs, rts, rnd, clump=0.6 if not braid else 0.2, kink=0.004 if not braid else 0.009,
                              kink_freq=2 if not braid else 7, frizz=0.002)
                obs.append(curves_object(f'tail{ti}', st, m))
                tie = [P + (outward * 0.004) + Vector((0, 0, 0)) + (Vector((0, 0, 1)) * math.cos(a) + outward.cross(Vector((0, 0, 1))) * math.sin(a)) * 0.012
                       for a in [j / 16 * math.tau for j in range(17)]]
                obs.append(curves_object(f'tie{ti}', [tie], mat('tie' + tie_c, tie_c, 0.5), r_root=0.0045, r_tip=0.0045))
        if style == 'headband + ponytail':
            hb_c = (sp.get('accent') or ['#E63946'])[0]
            pts = []
            for k in range(15):
                a = -2.0 + k * 4.0 / 14
                d = Vector((math.sin(a), -math.cos(a), 0.0))
                q = c + d * R + Vector((0, 0, R * (0.55 + 0.35 * (abs(a) / 2.0) ** 2)))
                loc, n2, _, _ = bvh.find_nearest(q)
                pts.append(loc + n2 * 0.0075)
            obs.append(curves_object('headband', [pts], mat('hb' + hb_c, hb_c, 0.45, sheen=0.3), r_root=0.0038, r_tip=0.0038))
    return obs


# ----------------------------------------------------------------- face ---
def eye_centers(co, groups):
    out = []
    for g in ('helper-l-eye', 'helper-r-eye'):
        vs = [co[i] for i in groups[g]]
        cen = sum(vs, Vector()) / len(vs)
        out.append((cen, max((v - cen).length for v in vs)))
    return out


def build_eyes(sp, eyes, scale=1.0):
    m = eye_mat(sp.get('eyes') or '#5B3A24')
    look = {'aside': 0.25, 'up': 0.0}.get(sp.get('eyeMod'), 0.0)
    for cen, r in eyes:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=r * 0.97 * scale, location=cen)
        ob = bpy.context.object
        ob.rotation_euler = (0, 0, math.radians(18 * look))
        for f in ob.data.polygons:
            f.use_smooth = True
        ob.data.materials.append(m)


def build_brows(sp, eyes, bvh, rnd, base_col):
    mood = sp.get('brow') or 'level'
    bc = mixhex(base_col[0], '#140c08', 0.45)
    m = hair_mat({'hair': [bc, mixhex(bc, '#000000', 0.3), bc]}, 'brow')
    strands = []
    for cen, r in eyes:
        s = 1 if cen.x > 0 else -1
        for k in range(260):
            u = rnd.random()
            inner = {'angry': -0.35, 'worried': 0.3, 'soft': 0.12, 'sly': -0.1, 'cocked': 0.0}.get(mood, 0.0)
            raise_ = 0.3 if (mood == 'cocked' and s > 0) or (mood == 'sly' and s < 0) else 0.0
            z = cen.z + r * (1.55 + 0.28 * math.sin(math.pi * min(1, u * 1.2)) + inner * (1 - u) ** 1.5 + raise_)
            z += rnd.gauss(0, r * 0.09 * (1.2 - 0.7 * u))
            x = cen.x + s * r * (-0.85 + 2.05 * u)
            hit, nrm, _, _ = bvh.ray_cast(Vector((x, cen.y - 0.2, z)), Vector((0, 1, 0)))
            if hit is None:
                continue
            d = tangent(Vector((s, 0, 0.35 - 0.6 * u if u > 0.15 else 0.9)), nrm)
            L = r * rnd.uniform(0.45, 0.7)
            strands.append([hit + nrm * 0.0006, hit + nrm * 0.0012 + d * L * 0.5, hit + nrm * 0.0014 + d * L])
    curves_object('brows', strands, m, r_root=0.00026, r_tip=0.00008)


# ---------------------------------------------------------------- build ---
LONGISH = ('long straight', 'long wavy', 'bob', 'ponytail', 'headband + ponytail', 'pigtails', 'braids', 'box braids', 'french braid', 'space buns', 'top bun', 'bun', 'high puff')


def lum(h):
    c = hexrgb(h)
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def build(sp, step=0, style='realistic', dense=1.0):
    from mathutils.bvhtree import BVHTree
    rnd = random.Random(sp.get('seed', 7))
    verts, uvs, faces, groups = load_base()
    hstyle = sp.get('hairStyle') or 'messy mop'
    gender = rnd.uniform(0.15, 0.4) if hstyle in LONGISH else rnd.uniform(0.6, 0.9)
    L_ = lum(sp['skin'][0])
    afr = max(0.0, min(1.0, (0.32 - L_) / 0.25))
    rest = 1 - afr
    a_ = rnd.uniform(0.15, 0.5) * rest
    race = {'african': afr + 0.05, 'asian': a_ + 0.05, 'caucasian': rest - a_ + 0.05}
    bw = (sp.get('build') or {}).get('w', 1.0)
    mods = macro_weights(8.5, gender, race, muscle=0.5, weight=max(0.2, min(0.85, 0.5 + (bw - 1.0) * 2.2)))
    smile = {'grin': 0.9, 'open': 0.8, 'smirk': 0.55, 'small': 0.35}.get(sp.get('mouth'), 0.4)
    mods += [('mouth/mouth-angles-up', smile)]
    mods += side_target('eyes/{s}-eye-scale', 0.55)
    if style == 'cartoon':
        mods += side_target('eyes/{s}-eye-scale', 0.9) + [('head/head-scale-vert-incr', 0.35), ('head/head-scale-horiz-incr', 0.3),
                                                           ('head/head-scale-depth-incr', 0.25), ('head/head-round', 0.5)]
    co = shaped_coords(mods)
    minz = min(co[i].z for i in groups['body'])
    co = [c - Vector((0, 0, minz)) for c in co]
    rig, W = build_rig(co, groups)
    dom = dominant_bones(W, len(co))
    armw = [0.0] * len(co)
    for bn, pairs in W.items():
        if bn.startswith(('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
            for i, w in pairs:
                armw[i] += w
    eyes = eye_centers(co, groups)
    hd = Head(co, groups, dom, eyes)

    skin = skin_mat(sp['skin'], style)
    body = make_mesh('body', co, {'body'}, faces, uvs, lambda g: skin)
    bind(body, rig, W)
    drop_loose(body)
    sub = body.modifiers.new('sub', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    lash = mat('lash', '#1a1210', 0.5)
    lashes = make_mesh('lashes', co, {'helper-l-eyelashes-1', 'helper-r-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-2'},
                       faces, uvs, lambda g: lash)
    bind(lashes, rig, W)
    drop_loose(lashes)
    for side_teeth, g in (('t', 'helper-upper-teeth'), ('b', 'helper-lower-teeth')):
        t = make_mesh(g, co, {g}, faces, uvs, lambda g_: mat('teeth', '#F2EEE6', 0.3))
        bind(t, rig, W)
        drop_loose(t)
    build_eyes(sp, eyes)

    # --- clothes
    B = rig.data.bones
    wz = B['spine_01'].head_local.z
    neck_z = B['neck_01'].head_local.z
    top = sp.get('top') or 'tee'
    bottom = sp.get('bottom') or 'shorts'
    main = (sp.get('main') or ['#E63946'])[0]
    second = (sp.get('second') or ['#F7F4EA'])[0]
    botc = (sp.get('bottomColor') or ['#4A6FA5'])[0]
    long_sleeve = top in ('longsleeve', 'hoodie', 'windbreaker', 'cardigan', 'labcoat', 'suit', 'dino', 'raglan')
    if 'rolled-up sleeves' in (sp.get('acc') or []):
        long_sleeve = False
    sleeve = 0.0 if top == 'tank' else 0.48
    shirt_c = second if top in ('vest', 'overalls') else main
    pat = sp.get('pattern') if top not in ('vest', 'overalls') else None

    def in_shirt(i):
        b, p = dom[i], co[i]
        if b is None or b.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'thigh', 'calf', 'foot', 'ball', 'head')):
            return False
        if b == 'neck_01':
            return p.z < neck_z + 0.012
        if b.startswith('upperarm'):
            return long_sleeve or along(rig, b, p) < sleeve
        if b.startswith('lowerarm'):
            return long_sleeve and along(rig, b, p) < (0.97 if top != 'raglan' else 0.9)
        if b == 'pelvis':
            return p.z > wz - 0.055
        return True
    tights = [f for f in faces if f[0] == 'helper-tights']

    def snapper(cuts, zcuts=None):
        def f(i, p):
            b = dom[i] or ''
            for pre, t in cuts.items():
                if b.startswith(pre):
                    tt = along(rig, b, p)
                    if abs(tt - t) < 0.2:
                        bb = rig.data.bones[b]
                        return p + (bb.tail_local - bb.head_local) * (t - tt)
            for pre, z in (zcuts or {}).items():
                if b.startswith(pre) and abs(p.z - z) < 0.04:
                    return Vector((p.x, p.y, z))
            return None
        return f
    arm_cut = {'lowerarm': 0.97 if top != 'raglan' else 0.9} if long_sleeve else {'upperarm': sleeve}
    shirt_snap = snapper(arm_cut, {'pelvis': wz - 0.055})
    if top == 'raglan':
        mshirt = pattern_mat('shirt' + main + str(pat), main, second, pat)
        msleeve = pattern_mat('sleeve' + second, second, main, None)
        sh = garment('shirt', co, [f for f in tights if not any(dom[i] and dom[i].startswith(('upperarm', 'lowerarm')) for i in f[1])],
                     uvs, in_shirt, mshirt, 0.007, rig=rig, W=W, snap=shirt_snap)
        garment('sleeves', co, [f for f in tights if any(dom[i] and dom[i].startswith(('upperarm', 'lowerarm')) for i in f[1])],
                uvs, in_shirt, msleeve, 0.007, rig=rig, W=W, snap=shirt_snap)
    else:
        garment('shirt', co, tights, uvs, in_shirt, pattern_mat('shirt' + shirt_c + str(pat), shirt_c, second, pat), 0.007, rig=rig, W=W, snap=shirt_snap)
    # ribbed collar closes the gap between the shirt shell and the neck
    zc = neck_z + 0.012
    ring_v = [co[i] for i in groups['body'] if abs(co[i].z - zc) < 0.008]
    if ring_v:
        cx_ = sum((v for v in ring_v), Vector()) / len(ring_v)
        pts = []
        for k in range(33):
            a = k / 32 * math.tau
            d = Vector((math.sin(a), -math.cos(a), 0))
            rmax = max(((v - cx_).to_2d().dot(d.to_2d()) for v in ring_v), default=0.04)
            pts.append(Vector((cx_.x, cx_.y, zc - 0.004)) + d * (rmax + 0.0045))
        collar_c = main if top != 'raglan' else second
        curves_object('collar', [pts], mat('collar' + collar_c, collar_c, 0.85, sheen=0.5), r_root=0.0042, r_tip=0.0042)
    if top == 'vest':
        def in_vest(i):
            b = dom[i]
            return in_shirt(i) and not (b or '').startswith(('upperarm', 'lowerarm')) and not (co[i].y < -0.02 and abs(co[i].x) < 0.025)
        garment('vest', co, tights, uvs, in_vest, pattern_mat('vest' + main, main, second, None), 0.012, thick=0.004, rig=rig, W=W)

    long_legs = bottom in ('jeans', 'track', 'slacks', 'leggings', 'overall')
    if bottom == 'skirt':
        sk = [f for f in faces if f[0] == 'helper-skirt']
        garment('skirt', co, sk, uvs, lambda i: True, pattern_mat('skirt' + botc, botc, second, None), 0.004, thick=0.004, rig=rig, W=W)
        legc = (sp.get('leggings') or [None])[0]
    short_len = {'shorts': 0.62, 'cargo': 0.7, 'bball': 0.72}.get(bottom, 0.6)

    def in_pants(i):
        b, p = dom[i], co[i]
        if armw[i] > 0.05:
            return False
        if b in ('pelvis', 'spine_01'):
            return p.z < wz + 0.02
        if b and b.startswith('thigh'):
            return long_legs or along(rig, b, p) < short_len
        if b and b.startswith('calf'):
            return long_legs and along(rig, b, p) < 0.94
        return False
    if bottom != 'skirt':
        garment('pants', co, tights, uvs, in_pants, pattern_mat('pants' + botc, botc, second, None), 0.0045,
                wrinkle=0.002 if long_legs else 0.0015, rig=rig, W=W,
                snap=snapper({'calf': 0.94} if long_legs else {'thigh': short_len}, {'pelvis': wz + 0.02, 'spine_01': wz + 0.02}))
    else:
        def in_shorts(i):
            b, p = dom[i], co[i]
            return (b in ('pelvis', 'spine_01') and p.z < wz) or (b or '').startswith('thigh') and along(rig, b, p) < 0.25
        garment('under', co, tights, uvs, in_shorts, pattern_mat('pants' + botc, botc, second, None), 0.003, rig=rig, W=W)
    shoe_hi = sp.get('shoe') == 'high'
    up = (sp.get('shoeUpper') or ['#F7F4EA'])[0]
    sole = (sp.get('sole') or ['#F7F4EA'])[0]
    if not long_legs:
        sock_c = '#F7F4EA'

        def in_sock(i):
            b = dom[i]
            if armw[i] > 0.05:
                return False
            return (b or '').startswith('calf') and along(rig, b, co[i]) > (0.72 if shoe_hi else 0.84)
        garment('socks', co, tights, uvs, in_sock, mat('sock', sock_c, 0.9, sheen=0.6, bump=0.3, bumpscale=900), 0.002, wrinkle=0.0005, rig=rig, W=W,
                snap=snapper({'calf': 0.72 if shoe_hi else 0.84}))

    def in_shoe(i):
        b = dom[i] or ''
        if armw[i] > 0.05:
            return False
        return b.startswith(('foot', 'ball')) or (b.startswith('calf') and along(rig, b, co[i]) > (0.9 if shoe_hi else 0.97))
    garment('shoes', co, tights, uvs, in_shoe, mat('shoe' + up, up, 0.55, sheen=0.2, bump=0.15), 0.011, thick=0.004, wrinkle=0.001, rig=rig, W=W,
            snap=snapper({'calf': 0.9 if shoe_hi else 0.97}))

    def in_sole(i):
        b = dom[i] or ''
        if armw[i] > 0.05:
            return False
        return b.startswith(('foot', 'ball')) and co[i].z < 0.024
    garment('sole', co, tights, uvs, in_sole, mat('sole' + sole, sole, 0.5), 0.0145, thick=0.006, wrinkle=0, rig=rig, W=W)

    # --- hair (head does not move in these poses, so groom on the rest mesh)
    body_faces = [vi for g, vi, _ in faces if g == 'body']
    bvh = BVHTree.FromPolygons([tuple(c) for c in co], body_faces)
    hm = hair_mat(sp, style)
    groom(sp, hd, co, faces, dom, bvh, rnd, hm, dense)
    build_brows(sp, eyes, bvh, rnd, sp.get('hair') or ['#5a3a22', '#3a2010', '#7a5a3a'])

    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='POSE')
    pose(rig, step)
    bpy.ops.object.mode_set(mode='OBJECT')
    return hd


# ---------------------------------------------------------------- scene ---
def setup_scene(view, size, samples, turn_deg, height):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 1.6)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = height * 1.06
    yaw = math.radians(turn_deg) + (math.pi if view == 'back' else 0)
    el = math.radians(4)
    dist = 6
    tgt = Vector((0, 0, height * 0.47))
    if os.environ.get('KID_ZOOM'):
        cam.data.ortho_scale = 0.42
        tgt = Vector((0, 0, 0.93))
    cam.location = tgt + Vector((math.sin(yaw) * math.cos(el) * dist, -math.cos(yaw) * math.cos(el) * dist, math.sin(el) * dist))
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.75, 0.8, 0.9, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.45

    def area(name, az, elv, energy, size_=2.0, color=(1, 1, 1)):
        l_ = bpy.data.lights.new(name, 'AREA')
        l_.energy = energy
        l_.size = size_
        l_.color = color
        o = bpy.data.objects.new(name, l_)
        sc.collection.objects.link(o)
        a = math.radians(az) + yaw
        e = math.radians(elv)
        o.location = tgt + Vector((math.sin(a) * math.cos(e) * 4, -math.cos(a) * math.cos(e) * 4, math.sin(e) * 4))
        o.rotation_euler = (tgt - o.location).to_track_quat('-Z', 'Y').to_euler()
    area('key', -35, 35, 520, 2.5, (1.0, 0.96, 0.9))
    area('fill', 50, 10, 180, 3.0, (0.9, 0.95, 1.0))
    area('rim', 160, 40, 420, 1.5)
    area('top', 0, 85, 120, 3.0)
    eye = bpy.data.lights.new('eye', 'POINT')
    eye.energy = 6
    eye.shadow_soft_size = 0.02
    eo = bpy.data.objects.new('eye', eye)
    sc.collection.objects.link(eo)
    eo.location = Vector((math.sin(yaw - 0.3) * 0.9, -math.cos(yaw - 0.3) * 0.9, 1.1))


def render_one(sp, path, view='front', step=0, size=600, samples=64, turn_deg=0, style='realistic'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _M.clear()
    build(sp, step, style)
    setup_scene(view, size, samples, turn_deg, float(os.environ.get('KID_FRAME', 1.2)))
    sc = bpy.context.scene
    sc.render.filepath = str(path)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[1:]
    specs = json.loads(Path(args[0]).read_text())
    out = Path(args[1])
    out.mkdir(parents=True, exist_ok=True)
    opt = dict(a.split('=', 1) for a in args[2:] if '=' in a)
    style = opt.get('--style', 'realistic')
    for sp in specs:
        for v in opt.get('--views', 'front').split(','):
            for st in [int(x) for x in opt.get('--steps', '0').split(',')]:
                name = f"{sp['id']}-{v}{'' if st == 0 else f'-s{st}'}.png"
                render_one(sp, out / name, v, st, int(opt.get('--size', 600)), int(opt.get('--samples', 64)),
                           float(opt.get('--turn', 0)), style)
                print('rendered', name, flush=True)


if __name__ == '__main__':
    main()
