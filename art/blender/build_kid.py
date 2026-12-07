"""Builds chibi "toy" 3D characters in Blender from the game's character specs and renders sprites.

Usage (Blender as a Python module: pip install bpy):
  node art/blender/specs.mjs KID-001,KID-005 > /tmp/specs.json
  python art/blender/build_kid.py /tmp/specs.json out_dir [--views front,back] [--size 400] [--samples 48]

Each character is made of rounded, subdivided primitives (head, body, clothes, hair
clumps, sneakers) with soft clay-like materials, lit like a studio toy photo, and
rendered with an orthographic camera onto a transparent background.
"""
import json
import math
import random
import sys
from pathlib import Path

import bpy  # noqa: I001  (bpy must load first: it provides bmesh and mathutils)
import bmesh
from mathutils import Matrix, Vector


# ------------------------------------------------------------------ scene ---
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    world = bpy.data.worlds.new('W')
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.92, 0.93, 0.96, 1)
    bg.inputs[1].default_value = 0.35
    return sc


def hexcol(h, k=1.0):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB -> linear
    c = [((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c]
    return (c[0] * k, c[1] * k, c[2] * k, 1)


_mats = {}


def mat(name, color, rough=0.55, sss=0.0, gloss=0.0, alpha=1.0, emit=0.0):
    key = (name, color, rough, sss, gloss, alpha, emit)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = hexcol(color)
    p.inputs['Roughness'].default_value = rough
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (0.6, 0.25, 0.15)
        p.inputs['Subsurface Scale'].default_value = 0.02
    if gloss:
        p.inputs['Coat Weight'].default_value = gloss
        p.inputs['Coat Roughness'].default_value = 0.05
    if emit:
        p.inputs['Emission Color'].default_value = hexcol(color)
        p.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    _mats[key] = m
    return m


def smooth(ob, levels=2):
    for f in ob.data.polygons:
        f.use_smooth = True
    if levels:
        md = ob.modifiers.new('sub', 'SUBSURF')
        md.levels = levels
        md.render_levels = levels
    return ob


def link(ob, m):
    ob.data.materials.append(m)
    return ob


def ball(loc, scale, m, rot=(0, 0, 0), seg=24, ring=16, sub=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.scale = scale
    return smooth(link(ob, m), sub)


def rbox(loc, size, m, bevel=0.3, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bv = ob.modifiers.new('bv', 'BEVEL')
    bv.width = min(size) * bevel
    bv.segments = 3
    return smooth(link(ob, m), 2)


def tube(p0, p1, r0, r1, m, caps=True, sub=1):
    """A tapered rounded limb from p0 to p1."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r0, radius2=r1, depth=d.length, location=(p0 + p1) / 2)
    ob = bpy.context.object
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    obs = [smooth(link(ob, m), sub)]
    if caps:
        obs.append(ball(p0, (r0, r0, r0), m))
        obs.append(ball(p1, (r1, r1, r1), m))
    return obs


def orient_to(ob, normal):
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, -1, 0)).rotation_difference(Vector(normal).normalized())


# ------------------------------------------------------------- the head ---
class Head:
    """An ellipsoid head; helpers to put things on its surface."""

    def __init__(self, c, a, b, h):
        self.c = Vector(c)
        self.a, self.b, self.h = a, b, h

    def surf(self, x, z, out=0.0):
        """Point on the front of the head at (x, z) offsets from center, pushed out along the normal."""
        a, b, h = self.a, self.b, self.h
        t = 1 - (x / a) ** 2 - (z / h) ** 2
        y = -b * math.sqrt(max(0.0, t))
        p = self.c + Vector((x, y, z))
        n = Vector((x / a ** 2, y / b ** 2, z / h ** 2)).normalized()
        return p + n * out, n

    def at(self, theta, phi, out=0.0):
        """Point by angles (theta around Z from the front, phi up from the equator)."""
        a, b, h = self.a, self.b, self.h
        x = a * math.sin(theta) * math.cos(phi)
        y = -b * math.cos(theta) * math.cos(phi)
        z = h * math.sin(phi)
        p = self.c + Vector((x, y, z))
        n = Vector((x / a ** 2, y / b ** 2, z / h ** 2)).normalized()
        return p + n * out, n


def face(sp, H, rnd):
    skin = sp['skin']
    out = []
    eye_x, eye_z = H.a * 0.37, -H.h * 0.08
    er = H.a * 0.2
    iris_col = sp.get('eyes') or '#5A3A22'
    for d in (-1, 1):
        p, n = H.surf(d * eye_x, eye_z, -er * 0.25)
        e = ball(p, (er * 0.95, er * 0.5, er * 1.12), mat('sclera', '#ffffff', 0.25, gloss=0.6))
        orient_to(e, n)
        p2, _ = H.surf(d * eye_x, eye_z - er * 0.05, er * 0.12)
        iris = ball(p2, (er * 0.8, er * 0.32, er * 0.95), mat('iris' + iris_col, iris_col, 0.2, gloss=1.0))
        orient_to(iris, n)
        p3, _ = H.surf(d * eye_x, eye_z - er * 0.05, er * 0.2)
        pup = ball(p3, (er * 0.48, er * 0.2, er * 0.58), mat('pupil', '#120c0a', 0.15, gloss=1.0))
        orient_to(pup, n)
        # highlights
        for (hx, hz, hr) in ((-0.32, 0.38, 0.28), (0.3, -0.35, 0.11)):
            p4, _ = H.surf(d * eye_x + hx * er, eye_z + hz * er, er * 0.33)
            hl = ball(p4, (er * hr, er * 0.1, er * hr), mat('hl', '#ffffff', 0.3, emit=3.0))
            orient_to(hl, n)
        # brows
        bz = eye_z + er * 1.65
        tilt = {'angry': -0.35, 'worried': 0.35, 'sly': 0.12, 'cocked': 0.25 * d, 'high': 0.15}.get(sp.get('brow'), 0.05)
        p5, n5 = H.surf(d * eye_x, bz, 0.004)
        br = ball(p5, (er * 0.95, er * 0.22, er * 0.26), mat('brow' + sp['hair'][1], darken(sp['hair'][1], 0.2), 0.6))
        orient_to(br, n5)
        br.rotation_quaternion = br.rotation_quaternion @ Matrix.Rotation(-d * tilt, 4, 'Y').to_quaternion()
        out += [e, iris, pup, br]
        # cheeks (soft blush)
        pc, nc = H.surf(d * H.a * 0.6, eye_z - er * 1.25, 0.002)
        ck = ball(pc, (er * 0.9, er * 0.12, er * 0.55), mat('blush' + skin[2], skin[2], 0.7, alpha=0.55))
        orient_to(ck, nc)
    # nose
    pn, nn = H.surf(0, eye_z - er * 1.05, 0.0)
    nose = ball(pn, (er * 0.42, er * 0.34, er * 0.34), mat('nose' + skin[0], mix(skin[0], skin[2], 0.35), 0.5, sss=0.2))
    orient_to(nose, nn)
    # mouth: a little curved smile made of small beads
    mouth = sp.get('mouth', 'smile')
    w = er * (1.0 if mouth in ('grin', 'open') else 0.75)
    mz = eye_z - er * 2.0
    curve = {'frown': -0.25, 'flat': 0.0, 'smirk': 0.1}.get(mouth, 0.35)
    if mouth in ('grin', 'open', 'smile'):
        pm, nm = H.surf(0, mz - er * 0.1, -0.002)
        m = ball(pm, (w, er * 0.2, er * (0.38 if mouth != 'smile' else 0.26)), mat('mouth', '#6e2421', 0.4))
        orient_to(m, nm)
        pt, _ = H.surf(0, mz - er * 0.32, 0.004)
        tg = ball(pt, (w * 0.55, er * 0.1, er * 0.14), mat('tongue', '#e0707a', 0.4))
        orient_to(tg, nm)
        if not any(a.startswith('missing front tooth') for a in sp.get('acc', [])):
            pth, _ = H.surf(0, mz + er * 0.08, 0.004)
            th = ball(pth, (w * 0.7, er * 0.08, er * 0.11), mat('teeth', '#ffffff', 0.3))
            orient_to(th, nm)
    else:
        pts = []
        for i in range(9):
            t = i / 8 - 0.5
            x = t * w * 1.6
            z = mz - curve * er * 0.6 * (1 - (2 * t) ** 2) + (er * 0.3 * t if mouth == 'smirk' else 0)
            pb, _ = H.surf(x, z, 0.004)
            pts.append(pb)
        tube_curve(pts, er * 0.075, mat('lip', darken(skin[1], 0.45), 0.5))
    # ears
    for d in (-1, 1):
        pe, ne = H.at(d * math.pi * 0.5, -0.08, -H.a * 0.05)
        ear = ball(pe, (H.a * 0.1, H.a * 0.17, H.a * 0.22), mat('skin' + skin[0], skin[0], 0.5, sss=0.25))
        if any(a.startswith('star earrings') for a in sp.get('acc', [])):
            ball(pe + Vector((d * 0.01, -0.01, -H.a * 0.25)), (0.012, 0.012, 0.012), mat('gold', '#FFD23F', 0.3, gloss=1))
    return out


def tube_curve(pts, r, m):
    """A smooth rounded tube through points (mouths, brows)."""
    cd = bpy.data.curves.new('c', 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = r
    cd.bevel_resolution = 4
    cd.use_fill_caps = True
    sp = cd.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p.x, p.y, p.z, 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    ob = bpy.data.objects.new('c', cd)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob


def darken(h, t):
    return mix(h, '#1a1010', t)


def lighten(h, t):
    return mix(h, '#ffffff', t)


def mix(a, b, t):
    a, b = a.lstrip('#'), b.lstrip('#')
    ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]
    cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(ca, cb))


# ----------------------------------------------------------------- hair ---
LONG = {'long straight', 'long wavy', 'bob', 'locs', 'box braids', 'braids', 'pigtails', 'ponytail',
        'headband + ponytail', 'french braid', 'curly afro'}


def hair_cap(H, m, front_z, side_z, back_z, puff=0.035):
    """Hair shell over the skull, cut along a hairline (higher at the front)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=1, location=H.c)
    ob = bpy.context.object
    ob.scale = (H.a + puff, H.b + puff, H.h + puff * 1.4)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    kill = []
    for v in bm.verts:
        x, y, z = v.co
        ang = math.atan2(x, -y)  # 0 = front, +-pi = back
        f = (1 + math.cos(ang)) / 2  # 1 at front, 0 at back
        line = back_z + (side_z - back_z) * min(1, (1 - f) * 0 + f * 2) if f < 0.5 else side_z + (front_z - side_z) * (f - 0.5) * 2
        if z < line:
            kill.append(v)
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(me)
    bm.free()
    sol = ob.modifiers.new('sol', 'SOLIDIFY')
    sol.thickness = 0.03
    sol.offset = -1
    smooth(link(ob, m), 2)
    return ob


def clump(base, tip, width, m, bend=(0, 0, 0), flat=0.55):
    """A chunky tapered hair lock: a bent, subdivided cone."""
    base, tip = Vector(base), Vector(tip)
    d = tip - base
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=width, radius2=width * 0.08, depth=d.length,
                                    location=(base + tip) / 2)
    ob = bpy.context.object
    ob.scale = (1, flat, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    if any(bend):
        sd = ob.modifiers.new('bend', 'SIMPLE_DEFORM')
        sd.deform_method = 'BEND'
        sd.angle = bend[0]
        sd.deform_axis = 'X'
    return smooth(link(ob, m), 2)


def build_hair(sp, H, rnd, hatted):
    style = sp.get('hairStyle') or 'messy mop'
    base, shade, hi = sp['hair']
    m = mat('hair' + base, base, 0.42, gloss=0.25)
    m2 = mat('hair2' + base, mix(base, hi, 0.25), 0.42, gloss=0.25)
    dye = sp.get('dye')
    md = mat('dye' + dye['color'][0], dye['color'][0], 0.4, gloss=0.25) if dye else None
    a, h = H.a, H.h
    top = H.c + Vector((0, 0.02, h))
    if style == 'bald':
        return
    if hatted and style not in LONG:
        hair_cap(H, m, 0.05 * h, -0.15 * h, -0.45 * h, puff=0.012)
        return
    if style in ('buzz cut', 'fade'):
        hair_cap(H, mat('buzz' + base, mix(base, sp['skin'][0], 0.25 if style == 'buzz cut' else 0.0), 0.7), 0.42 * h, 0.05 * h, -0.4 * h, puff=0.008)
        return
    if style in ('curly afro', 'curly top', 'high puff', 'twists'):
        cap_front = 0.35 * h if style != 'curly afro' else 0.2 * h
        hair_cap(H, m, cap_front, -0.1 * h, -0.5 * h, puff=0.02)
        if style == 'high puff':
            pc = top + Vector((0, 0.02, h * 0.42))
            ball(pc, (a * 0.55, a * 0.5, a * 0.48), m)
            for i in range(26):
                th, ph = rnd.uniform(0, 2 * math.pi), rnd.uniform(-1.1, 1.3)
                q = pc + Vector((math.cos(th) * math.cos(ph) * a * 0.5, math.sin(th) * math.cos(ph) * a * 0.46, math.sin(ph) * a * 0.44))
                ball(q, (a * 0.13,) * 3, m if i % 2 else m2)
            return
        R = 1.38 if style == 'curly afro' else 1.1
        n = 90 if style == 'curly afro' else 55
        for i in range(n):
            th = rnd.uniform(-math.pi, math.pi)
            ph = rnd.uniform(0.15 if style != 'curly afro' else -0.55, 1.45)
            if style != 'curly afro' and abs(th) < 0.9 and ph < 0.45:
                continue
            if style == 'curly afro' and abs(th) < 1.0 and ph < 0.42:
                continue
            p, _ = H.at(th, ph, a * (R - 1) * (0.6 + 0.4 * math.cos(ph)))
            r = a * (0.17 if style == 'curly afro' else 0.14) * rnd.uniform(0.85, 1.15)
            if style == 'twists':
                p2, _ = H.at(th, ph, a * 0.32)
                clump(p, p2, a * 0.07, m if i % 2 else m2, flat=1.0)
            else:
                ball(p, (r, r, r), m if i % 2 else m2)
        return
    # shell + sculpted clumps for the straight-ish styles
    longish = style in LONG
    hair_cap(H, mat('hairdk' + base, darken(base, 0.18), 0.5), 0.3 * h, -0.2 * h if not longish else -0.4 * h, -0.55 * h if not longish else -0.7 * h, puff=0.012)
    part = {'side part': 0.35, 'cowlick': 0.35, 'long straight': -0.25, 'long wavy': -0.25, 'bob': -0.25}.get(style, 0.0)
    crown = H.c + Vector((part * a * 0.5, 0.04, h * 1.02))
    # fringe clumps sweeping down over the forehead
    n = 7
    for i in range(n):
        t = i / (n - 1) - 0.5
        if style == 'curtains' and abs(t) < 0.08:
            continue
        tx = t * a * 1.9
        drop = 0.32 if style in ('bowl cut', 'shaggy', 'messy mop') else 0.42
        tip, _ = H.surf(tx * 0.95, h * (drop - 0.08 * abs(t) * 2) + rnd.uniform(-0.03, 0.03), 0.05)
        if style == 'curtains':
            tip += Vector((math.copysign(a * 0.2, t), 0, -h * 0.05))
        base, _ = H.at(t * 0.9, 1.15, 0.05)
        base = base.lerp(crown, 0.4)
        clump(base, tip, a * rnd.uniform(0.26, 0.31), m2 if i % 2 else m, flat=0.5)
    # side clumps over the temples / ears
    for d in (-1, 1):
        for k in range(3):
            th = d * (1.15 + k * 0.32)
            b, _ = H.at(th, 0.9 - k * 0.1, 0.05)
            low = -0.25 if not longish else -0.5
            tp, _ = H.at(th * 1.02, low + rnd.uniform(-0.05, 0.05), 0.045)
            clump(b, tp, a * 0.27, m if k % 2 else m2, flat=0.5)
    # crown / top volume
    for i in range(12):
        th = -math.pi + (i + rnd.uniform(-0.3, 0.3)) * (2 * math.pi / 12)
        b, _ = H.at(th * 0.2, 1.35, 0.05)
        tp, _ = H.at(th, 0.45 + rnd.uniform(-0.1, 0.1), 0.06)
        clump(b, tp, a * 0.3, m if i % 2 else m2, flat=0.5)
    if style == 'spiky' or style == 'faux hawk' or style == 'mohawk':
        k = 7 if style == 'spiky' else 4
        for i in range(k):
            t = i / (k - 1) - 0.5
            spread = 1.4 if style == 'spiky' else 0.5
            b, _ = H.at(t * spread, 1.0 + (0.2 if style != 'spiky' else 0), 0.0)
            tp = b + Vector((t * a * 0.6, rnd.uniform(-0.03, 0.04), a * rnd.uniform(0.45, 0.6)))
            clump(b, tp, a * 0.18, m if i % 2 else m2)
    if style == 'cowlick':
        b, _ = H.at(0.2, 1.35, 0)
        clump(b, b + Vector((a * 0.25, 0, a * 0.35)), a * 0.1, m)
    if style in ('long straight', 'long wavy', 'bob', 'locs', 'box braids'):
        L = h * (0.9 if style == 'bob' else 1.9)
        for d in (-1, 1):
            for k in range(3):
                th = d * (1.35 + k * 0.45)
                b, _ = H.at(th, 0.2, 0.03)
                tp = b + Vector((d * a * (0.05 + 0.06 * k), 0.03 * k, -L))
                clump(b, tp, a * (0.26 if style != 'locs' else 0.12), m if k % 2 else m2, flat=0.6)
        # back sheet
        b, _ = H.at(math.pi, 0.4, 0.02)
        clump(b + Vector((0, 0, h * 0.2)), b + Vector((0, 0.05, -L)), a * 0.95, m, flat=0.45)
    if style in ('ponytail', 'headband + ponytail'):
        b, _ = H.at(math.pi * 0.85, 0.75, 0.0)
        clump(b, b + Vector((a * 0.45, a * 0.4, -h * 1.3)), a * 0.24, m)
        ball(b, (a * 0.09,) * 3, mat('tie', sp['accent'][0], 0.5))
    if style in ('pigtails', 'braids', 'box braids', 'french braid'):
        sides = (1,) if style == 'french braid' else (-1, 1)
        for d in sides:
            b, _ = H.at(d * 1.55, -0.15, 0.02)
            for j in range(6):
                q = b + Vector((d * a * 0.05, -0.02, -j * h * 0.22))
                ball(q, (a * 0.15, a * 0.13, a * 0.15), m if j % 2 else m2)
            ball(b + Vector((d * a * 0.05, -0.02, -6 * h * 0.22)), (a * 0.08,) * 3, mat('tie', sp['accent'][0], 0.5))
    if style == 'space buns':
        for d in (-1, 1):
            b, _ = H.at(d * 0.75, 1.05, a * 0.12)
            ball(b, (a * 0.3,) * 3, m)
    if style in ('top bun', 'bun'):
        ball(top + Vector((0, 0.03, a * 0.25)), (a * 0.34,) * 3, m)
    if style == 'headband + ponytail':
        p, n = H.at(0, 1.1, 0.03)
        hb = bpy.ops.mesh.primitive_torus_add(major_radius=a * 1.03, minor_radius=a * 0.05, location=H.c + Vector((0, 0, h * 0.45)), rotation=(math.radians(-20), 0, 0))
        smooth(link(bpy.context.object, mat('band', sp['accent'][0], 0.5)), 1)
    if dye:
        tip, _ = H.surf(-a * 0.4, h * 0.3, 0.035)
        base, _ = H.at(-0.3, 1.15, 0.03)
        clump(base, tip, a * 0.12, md)


# ----------------------------------------------------------------- body ---
def build(sp, step=0, view='front'):
    rnd = random.Random(sp.get('seed', 1))
    adult = sp.get('band') == 'adult'
    build_ = sp.get('build') or {'w': 1}
    w = build_.get('w', 1)
    belly = 1 if build_.get('belly') else 0
    acc = list(sp.get('acc') or []) + list(sp.get('props') or [])
    has = lambda p: any(a.startswith(p) for a in acc)
    skin = sp['skin']
    mskin = mat('skin' + skin[0], skin[0], 0.5, sss=0.25)
    main = (sp.get('main') or ['#E63946'])[0]
    second = (sp.get('second') or ['#F7F4EA'])[0]
    bottom_c = (sp.get('bottomColor') or ['#4A6FA5'])[0]
    top = sp.get('top') or 'tee'
    bottom = sp.get('bottom') or 'shorts'
    # proportions
    if adult:
        head_r, head_z, sh, waist_z, hip_z, legx, legr, armr = 0.2, 1.42, 0.2 * w, 0.82, 0.74, 0.085, 0.065, 0.05
    else:
        head_r, head_z, sh, waist_z, hip_z, legx, legr, armr = 0.27, 0.82, 0.165 * w, 0.35, 0.29, 0.07, 0.056, 0.047
    f = sp.get('f', 1)
    head_z *= 0.96 + (f - 1) * 0.6
    H = Head((0, 0, head_z), head_r, head_r * 0.92, head_r * 0.94)
    chin = head_z - H.h * 0.92
    long_legs = bottom in ('jeans', 'track', 'slacks', 'leggings', 'overall') or adult
    long_sleeve = top in ('longsleeve', 'hoodie', 'windbreaker', 'cardigan', 'labcoat', 'suit', 'dino') or (adult and top == 'tie')
    shirt = second if top in ('overalls', 'vest') else ('#F7F4EA' if top == 'labcoat' else ('#57CC99' if top == 'dino' else main))
    mshirt = mat('shirt' + shirt, shirt, 0.75)
    mbot = mat('bot' + bottom_c, bottom_c, 0.8)
    torso_top = chin + 0.01
    torso_h = torso_top - waist_z
    # torso: a soft rounded blob
    tz = (torso_top + waist_z) / 2
    ball((0, 0, tz), (sh * 1.0 + belly * 0.02, sh * 0.72 + belly * 0.03, torso_h * 0.62), mshirt)
    ball((0, 0, torso_top - torso_h * 0.1), (sh * 0.95, sh * 0.62, torso_h * 0.3), mshirt)
    if top == 'hoodie' or top == 'dino':
        bpy.ops.mesh.primitive_torus_add(major_radius=sh * 0.55, minor_radius=sh * 0.16, location=(0, 0.01, torso_top - 0.01))
        smooth(link(bpy.context.object, mat('hood' + shirt, darken(shirt, 0.1), 0.75)), 1)
    if top in ('tee', 'raglan', 'jersey', 'longsleeve', 'tank'):
        bpy.ops.mesh.primitive_torus_add(major_radius=sh * 0.38, minor_radius=sh * 0.07, location=(0, -0.005, torso_top - 0.005))
        smooth(link(bpy.context.object, mat('collar' + shirt, second if top == 'jersey' else darken(shirt, 0.12), 0.75)), 1)
    if top in ('polo', 'tie'):
        for d in (-1, 1):
            rbox((d * sh * 0.25, -sh * 0.55, torso_top - 0.02), (sh * 0.4, 0.015, sh * 0.25), mat('collarw', lighten(shirt, 0.6 if top == 'tie' else 0.1), 0.7), rot=(0, d * 0.5, 0))
        if top == 'tie':
            rbox((0, -sh * 0.74, tz), (sh * 0.16, 0.015, torso_h * 0.7), mat('tie' + second, second, 0.5))
    if top in ('vest', 'cardigan', 'suit', 'labcoat'):
        vc = '#F7F4EA' if top == 'labcoat' else main
        for d in (-1, 1):
            ball((d * sh * 0.5, -0.004, tz), (sh * 0.55, sh * 0.74, torso_h * 0.64), mat('vest' + vc, vc, 0.75))
    if top == 'overalls':
        rbox((0, -sh * 0.62, waist_z + torso_h * 0.3), (sh * 1.1, 0.03, torso_h * 0.6), mat('denim', '#4A6FA5', 0.8))
        for d in (-1, 1):
            tube((d * sh * 0.4, -sh * 0.62, waist_z + torso_h * 0.55), (d * sh * 0.65, -sh * 0.2, torso_top), 0.018, 0.018, mat('denim', '#4A6FA5', 0.8))
    if sp.get('pattern') == 'stripes' or (rnd.random() < 0.0):
        bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=torso_h * 0.18, location=(0, 0, tz + torso_h * 0.05))
        ob = bpy.context.object
        ob.scale = (sh * 1.02, sh * 0.74, 1)
        smooth(link(ob, mat('stripe' + second, second, 0.75)), 1)
    if top == 'jersey' or sp.get('emblem') not in (None, 'none'):
        col = second if top == 'jersey' else (sp.get('accent') or ['#FFD23F'])[0]
        p = Vector((-sh * 0.35 if top != 'jersey' else 0, -sh * 0.71, tz + torso_h * 0.12))
        ball(p, (sh * (0.16 if top != 'jersey' else 0.3), 0.008, sh * (0.16 if top != 'jersey' else 0.3)), mat('emb' + col, col, 0.6), sub=1)
    # hips / bottoms
    hip_w = sh * 0.95 + belly * 0.015
    ball((0, 0, hip_z + 0.025), (hip_w * 0.92, sh * 0.62, (waist_z - hip_z) + 0.035), mbot)
    if bottom == 'skirt':
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=hip_w * 1.4, radius2=hip_w * 0.95, depth=0.12, location=(0, 0, hip_z - 0.02))
        smooth(link(bpy.context.object, mbot), 1)
    ankle = 0.075
    hem = ankle + 0.01 if long_legs else (hip_z - 0.11 if bottom in ('shorts', 'cargo', 'bball') else hip_z - 0.05)
    for d in (-1, 1):
        lift = max(0, step * d) * 0.04
        x = d * legx
        # leg (skin) + pant leg
        tube((x, 0, hip_z), (x, 0, ankle + lift), legr, legr * 0.92, mskin)
        if bottom != 'skirt':
            tube((x, 0, hip_z + 0.01), (x, 0, hem + lift), legr * 1.22, legr * 1.18, mbot, caps=False)
        if not long_legs:
            sock = '#ffffff'
            tube((x, 0, ankle + 0.05 + lift), (x, 0, ankle + lift), legr * 0.98, legr * 0.98, mat('sock', sock, 0.85), caps=False)
            if has('lucky socks'):
                tube((x, 0, ankle + 0.035 + lift), (x, 0, ankle + 0.025 + lift), legr * 1.0, legr * 1.0, mat('sockr', '#E63946', 0.8), caps=False)
        # chunky sneaker
        upper = (sp.get('shoeUpper') or ['#F7F4EA'])[0]
        sole = (sp.get('sole') or ['#1D3557'])[0]
        if sp.get('shoe') == 'lightup':
            sole = '#7EF9FF'
        shoe_y = -0.035
        sx, sy, sz = legr * 2.15, 0.2 if not adult else 0.22, 0.08
        rbox((x + d * 0.006, shoe_y, 0.045 + lift), (sx, sy, sz), mat('shoe' + upper, upper, 0.55), bevel=0.45)
        rbox((x + d * 0.006, shoe_y - 0.006, 0.014 + lift), (sx * 1.06, sy * 1.04, 0.03), mat('sole' + sole, sole, 0.5, emit=1.5 if sp.get('shoe') == 'lightup' else 0), bevel=0.4)
        # toe cap and laces
        ball((x + d * 0.006, shoe_y - sy * 0.36, 0.03 + lift), (sx * 0.42, sy * 0.18, 0.03), mat('toe', lighten(upper, 0.35), 0.5))
        for k in range(3):
            rbox((x + d * 0.006, shoe_y - sy * 0.16 + k * 0.022, 0.085 + lift - k * 0.004), (sx * 0.5, 0.008, 0.008), mat('lace', '#ffffff', 0.6), bevel=0.4)
        if sp.get('shoe') in ('high', 'boots', 'rain'):
            tube((x, 0, 0.06 + lift), (x, 0, 0.14 + lift), legr * 1.18, legr * 1.15, mat('shoe' + upper, upper, 0.55))
    # arms (A-pose) + hands
    sy_ = torso_top - torso_h * 0.18
    for d in (-1, 1):
        swing = -step * d * 0.04
        s = Vector((d * (sh * 0.92), 0, sy_))
        hnd = Vector((d * (sh + 0.075), swing, waist_z - 0.05 if not adult else waist_z - 0.12))
        tube(s, hnd, armr, armr * 0.85, mskin)
        ball(hnd + Vector((d * 0.005, 0, -0.01)), (armr * 1.25, armr * 1.05, armr * 1.3), mskin)
        ball(hnd + Vector((-d * armr * 0.9, -armr * 0.3, 0.0)), (armr * 0.42, armr * 0.38, armr * 0.6), mskin)
        if top != 'tank':
            sleeve_end = s.lerp(hnd, 0.92 if long_sleeve else 0.42)
            sc = second if top == 'raglan' else shirt
            tube(s + Vector((0, 0, 0.005)), sleeve_end, armr * 1.5, armr * 1.35, mat('sl' + sc, sc, 0.75), caps=False)
            ball(s, (armr * 1.55,) * 3, mat('sl' + sc, sc, 0.75))
            if long_sleeve:
                tube(sleeve_end, sleeve_end + (hnd - s).normalized() * 0.012, armr * 1.42, armr * 1.42, mat('cuff' + sc, darken(sc, 0.12), 0.75), caps=False)
        if has('sweatband'):
            p = s.lerp(hnd, 0.86)
            tube(p, p + (hnd - s).normalized() * 0.03, armr * 1.18, armr * 1.18, mat('band', (sp.get('accent') or ['#3A86FF'])[0], 0.6), caps=False)
        if has('cast') and d < 0:
            tube(s.lerp(hnd, 0.5), s.lerp(hnd, 0.95), armr * 1.3, armr * 1.25, mat('cast', '#F7F4EA', 0.8))
    # head
    ball(H.c, (H.a, H.b, H.h), mskin, seg=48, ring=32)
    ball((0, 0, chin - 0.005), (0.055 if not adult else 0.05,) * 3, mskin)  # neck
    face(sp, H, rnd)
    hatted = any(x in acc for x in ('beanie', 'bucket hat', 'backwards cap', 'ball cap', 'baseball cap'))
    if sp.get('top') == 'dino':
        ball(H.c + Vector((0, 0.03, 0.02)), (H.a * 1.18, H.b * 1.18, H.h * 1.16), mat('dino', '#57CC99', 0.75))
        for i in range(5):
            th = -0.9 + i * 0.45
            p, n = H.at(th * 0.25, 0.4 + i * 0.25 if i < 3 else 0.4 + (4 - i) * 0.25, 0)
    else:
        build_hair(sp, H, rnd, hatted)
    # headwear and extras
    capc = (sp.get('main') or ['#E63946'])[0]
    accent = (sp.get('accent') or ['#E63946'])[0]
    if 'beanie' in acc:
        b = ball(H.c + Vector((0, 0.01, H.h * 0.28)), (H.a * 1.08, H.b * 1.1, H.h * 0.86), mat('beanie' + accent, accent, 0.85))
        bpy.ops.mesh.primitive_torus_add(major_radius=H.a * 1.02, minor_radius=H.a * 0.12, location=H.c + Vector((0, 0.005, H.h * 0.22)))
        ob = bpy.context.object
        ob.scale = (1, 0.93, 1)
        smooth(link(ob, mat('beanieR' + accent, darken(accent, 0.1), 0.85)), 1)
    for cap in ('backwards cap', 'ball cap', 'baseball cap'):
        if cap in acc:
            ball(H.c + Vector((0, 0.01, H.h * 0.32)), (H.a * 1.06, H.b * 1.06, H.h * 0.78), mat('cap' + capc, capc, 0.6))
            yb = 1 if cap == 'backwards cap' else -1
            rbox(H.c + Vector((0, yb * H.b * 1.05, H.h * 0.3)), (H.a * 1.1, H.b * 0.9, 0.018), mat('brim' + capc, darken(capc, 0.08), 0.6), bevel=0.45)
    if 'bucket hat' in acc:
        ball(H.c + Vector((0, 0.01, H.h * 0.4)), (H.a * 1.0, H.b * 1.0, H.h * 0.72), mat('bucket', '#C8B48A', 0.85))
        bpy.ops.mesh.primitive_cylinder_add(radius=H.a * 1.38, depth=0.02, location=H.c + Vector((0, 0, H.h * 0.42)))
        smooth(link(bpy.context.object, mat('bucket', '#C8B48A', 0.85)), 1)
    if has('glasses') or has('sport goggles'):
        for d in (-1, 1):
            p, n = H.surf(d * H.a * 0.37, -H.h * 0.08, H.a * 0.1)
            bpy.ops.mesh.primitive_torus_add(major_radius=H.a * 0.22, minor_radius=0.009, location=p)
            ob = bpy.context.object
            orient_to(ob, n)
            ob.rotation_quaternion = ob.rotation_quaternion @ Matrix.Rotation(math.pi / 2, 4, 'X').to_quaternion()
            smooth(link(ob, mat('frame', '#3A86FF' if has('sport goggles') else '#2A1E1A', 0.4)), 1)
    if has('headphones'):
        bpy.ops.mesh.primitive_torus_add(major_radius=H.a * 1.12, minor_radius=0.018, location=H.c, rotation=(0, math.pi / 2, 0))
        ob = bpy.context.object
        ob.scale = (1, 1, 1.05)
        smooth(link(ob, mat('hp', '#3A3A44', 0.5)), 1)
        for d in (-1, 1):
            ball(H.c + Vector((d * H.a * 1.05, 0, -0.01)), (0.035, 0.07, 0.08), mat('hpc' + accent, accent, 0.5))
    if has('sweatband') or has('headband'):
        bpy.ops.mesh.primitive_torus_add(major_radius=H.a * 1.04, minor_radius=H.a * 0.07, location=H.c + Vector((0, 0, H.h * 0.42)), rotation=(math.radians(-12), 0, 0))
        smooth(link(bpy.context.object, mat('hband' + accent, accent, 0.7)), 1)
    if has('giant backpack'):
        rbox((0, sh * 0.95, tz), (sh * 1.7, sh * 0.9, torso_h * 1.15), mat('pack' + accent, accent, 0.7), bevel=0.35)
        for d in (-1, 1):
            tube((d * sh * 0.6, -sh * 0.55, torso_top), (d * sh * 0.65, -sh * 0.6, waist_z + 0.02), 0.014, 0.014, mat('strap', darken(accent, 0.25), 0.7))
    if has('superhero cape'):
        rbox((0, sh * 0.8, (torso_top + hip_z) / 2 - 0.03), (sh * 2.2, 0.02, torso_h * 1.6), mat('cape', '#E63946', 0.7), bevel=0.3)
    if has('bandana') or has('scarf'):
        c = '#8E6CE6' if has('scarf') else '#E63946'
        bpy.ops.mesh.primitive_torus_add(major_radius=sh * 0.5, minor_radius=sh * 0.13, location=(0, 0, torso_top + 0.005))
        smooth(link(bpy.context.object, mat('nk' + c, c, 0.8)), 1)
    if 'beard' in acc or 'mustache' in acc:
        p, n = H.surf(0, -H.h * 0.42, 0.0)
        ball(p, (H.a * 0.28, H.a * 0.12, H.a * 0.06), mat('stache' + sp['hair'][1], sp['hair'][1], 0.6))
        if 'beard' in acc:
            ball(H.c + Vector((0, -H.b * 0.35, -H.h * 0.62)), (H.a * 0.75, H.b * 0.6, H.h * 0.45), mat('beard' + sp['hair'][0], sp['hair'][0], 0.6))
    if has('fanny pack'):
        rbox((0, -sh * 0.7, waist_z), (sh * 0.9, 0.05, 0.06), mat('fanny', '#FF7EB6', 0.6), bevel=0.45)
    if view == 'back':
        for ob in bpy.context.scene.objects:
            if ob.type == 'MESH':
                pass
    return H


# --------------------------------------------------------------- render ---
def lights_and_camera(adult, view):
    sc = bpy.context.scene
    tall = 1.95 if adult else 1.2
    cam_d = bpy.data.cameras.new('cam')
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = tall * 1.12
    cam = bpy.data.objects.new('cam', cam_d)
    sc.collection.objects.link(cam)
    sgn = -1 if view == 'front' else 1
    cam.location = (0, sgn * 6, tall * 0.53 + 6 * math.tan(math.radians(3.3)))
    cam.rotation_euler = (math.radians(90 - 3.3), 0, 0 if view == 'front' else math.pi)
    sc.camera = cam

    def area(name, loc, size, energy, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.size = size
        ld.energy = energy
        ld.color = color
        ob = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(ob)
        ob.location = loc
        d = Vector((0, 0, tall * 0.55)) - Vector(loc)
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

    k = tall / 1.15
    area('key', (-2.2 * k, sgn * 3.0 * k, 3.2 * k), 3.0 * k, 260 * k * k, (1, 0.97, 0.93))
    area('fill', (2.6 * k, sgn * 2.6 * k, 1.2 * k), 3.5 * k, 90 * k * k, (0.93, 0.96, 1))
    area('rim', (0.8 * k, -sgn * 3.0 * k, 2.8 * k), 2.0 * k, 160 * k * k)


def render(sp, path, view='front', step=0, size=400, samples=48):
    reset()
    _mats.clear()
    build(sp, step, view)
    lights_and_camera(sp.get('band') == 'adult', view)
    sc = bpy.context.scene
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 1.8)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.filepath = str(path)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[1:]
    specs = json.loads(Path(args[0]).read_text())
    out = Path(args[1])
    out.mkdir(parents=True, exist_ok=True)
    opt = {a.split('=')[0]: a.split('=')[1] for a in args[2:] if '=' in a}
    views = opt.get('--views', 'front').split(',')
    steps = [int(x) for x in opt.get('--steps', '0').split(',')]
    for sp in specs:
        for v in views:
            for st in steps:
                name = f"{sp['id']}-{v}{'' if st == 0 else ('-s' + str(st))}.png"
                render(sp, out / name, v, st, int(opt.get('--size', 400)), int(opt.get('--samples', 48)))
                print('rendered', name, flush=True)


if __name__ == '__main__':
    main()
