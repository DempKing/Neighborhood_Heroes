"""Stylized 3D kids for Neighborhood Heroes, built in Blender from the game's character specs.

The body is one continuous mesh grown from a skeleton (Skin modifier + subdivision),
clothes are fitted shells grown from the same skeleton, hair is made of tapered curve
strands that wrap the skull, and fabric patterns are procedural materials.

  node art/blender/specs.mjs KID-001,KID-018 > /tmp/specs.json
  python art/blender/kid3d.py /tmp/specs.json out_dir [--views=front,back] [--size=600] [--samples=64] [--turn=0]
"""
import bpy  # noqa: I001  (bpy first: it provides bmesh and mathutils)
import json
import math
import os
import random
import sys
from pathlib import Path

from mathutils import Vector

# ---------------------------------------------------------------- colors ---


def srgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def lin(h):
    return tuple([((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in srgb(h)] + [1.0])


def mix(a, b, t):
    ca, cb = srgb(a), srgb(b)
    return '#' + ''.join(f'{round((x + (y - x) * t) * 255):02x}' for x, y in zip(ca, cb))


def darken(h, t):
    return mix(h, '#140c0a', t)


def lighten(h, t):
    return mix(h, '#ffffff', t)


# ------------------------------------------------------------- materials ---
_M = {}


def material(key, color, rough=0.6, sss=0.0, coat=0.0, sheen=0.0, pattern=None, pat2=None, bump=0.0, emit=0.0, alpha=1.0):
    k = (key, color, rough, sss, coat, sheen, pattern, pat2, bump, emit, alpha)
    if k in _M:
        return _M[k]
    m = bpy.data.materials.new(key)
    nt = m.node_tree if m.node_tree else None
    if nt is None:
        m.use_nodes = True
        nt = m.node_tree
    N, L = nt.nodes, nt.links
    p = N['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(color)
    p.inputs['Roughness'].default_value = rough
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.2)
        p.inputs['Subsurface Scale'].default_value = 0.03
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.08
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen
        p.inputs['Sheen Tint'].default_value = lin(lighten(color, 0.5))
    if emit:
        p.inputs['Emission Color'].default_value = lin(color)
        p.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    tc = None
    if pattern or bump:
        tc = N.new('ShaderNodeTexCoord')
    if pattern:
        c2 = lin(pat2 or '#F7F4EA')
        if pattern == 'stripes':
            w = N.new('ShaderNodeTexWave')
            w.wave_type = 'BANDS'
            w.bands_direction = 'Z'
            w.inputs['Scale'].default_value = 9.0
            w.inputs['Distortion'].default_value = 0
            L.new(tc.outputs['Object'], w.inputs['Vector'])
            ramp = N.new('ShaderNodeValToRGB')
            ramp.color_ramp.interpolation = 'CONSTANT'
            ramp.color_ramp.elements[0].color = lin(color)
            ramp.color_ramp.elements[1].position = 0.62
            ramp.color_ramp.elements[1].color = c2
            L.new(w.outputs['Fac'], ramp.inputs['Fac'])
            L.new(ramp.outputs['Color'], p.inputs['Base Color'])
        elif pattern == 'plaid':
            mixn = N.new('ShaderNodeMix')
            mixn.data_type = 'RGBA'
            mixn.inputs['A'].default_value = lin(color)
            mixn.inputs['B'].default_value = lin(darken(color, 0.45))
            acc = None
            for axis in ('X', 'Z'):
                w = N.new('ShaderNodeTexWave')
                w.bands_direction = axis
                w.inputs['Scale'].default_value = 7.0
                w.inputs['Distortion'].default_value = 0
                L.new(tc.outputs['Object'], w.inputs['Vector'])
                r = N.new('ShaderNodeMath')
                r.operation = 'GREATER_THAN'
                r.inputs[1].default_value = 0.7
                L.new(w.outputs['Fac'], r.inputs[0])
                if acc is None:
                    acc = r
                else:
                    mx = N.new('ShaderNodeMath')
                    mx.operation = 'MAXIMUM'
                    L.new(acc.outputs[0], mx.inputs[0])
                    L.new(r.outputs[0], mx.inputs[1])
                    acc = mx
            L.new(acc.outputs[0], mixn.inputs['Factor'])
            L.new(mixn.outputs['Result'], p.inputs['Base Color'])
        elif pattern in ('dots', 'camo', 'tiedye'):
            if pattern == 'dots':
                v = N.new('ShaderNodeTexVoronoi')
                v.inputs['Scale'].default_value = 16
                v.inputs['Randomness'].default_value = 0.0
                L.new(tc.outputs['Object'], v.inputs['Vector'])
                r = N.new('ShaderNodeMath')
                r.operation = 'LESS_THAN'
                r.inputs[1].default_value = 0.22
                L.new(v.outputs['Distance'], r.inputs[0])
                fac = r.outputs[0]
                ca, cb = lin(color), c2
            else:
                nz = N.new('ShaderNodeTexNoise')
                nz.inputs['Scale'].default_value = 7 if pattern == 'camo' else 3
                nz.inputs['Detail'].default_value = 2
                L.new(tc.outputs['Object'], nz.inputs['Vector'])
                ramp = N.new('ShaderNodeValToRGB')
                cr = ramp.color_ramp
                cr.interpolation = 'CONSTANT' if pattern == 'camo' else 'LINEAR'
                cols = ['#4F6C28', '#6E8B3D', '#2F4A1E', '#8A9A5B'] if pattern == 'camo' else ['#FF7EB6', '#FFD23F', '#3A86FF', '#57CC99']
                cr.elements[0].color = lin(cols[0])
                cr.elements[1].position = 0.75
                cr.elements[1].color = lin(cols[3])
                for i, c in enumerate(cols[1:3]):
                    e = cr.elements.new(0.42 + i * 0.16)
                    e.color = lin(c)
                L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
                L.new(ramp.outputs['Color'], p.inputs['Base Color'])
                fac = None
            if fac is not None:
                mixn = N.new('ShaderNodeMix')
                mixn.data_type = 'RGBA'
                mixn.inputs['A'].default_value = ca
                mixn.inputs['B'].default_value = cb
                L.new(fac, mixn.inputs['Factor'])
                L.new(mixn.outputs['Result'], p.inputs['Base Color'])
    if bump:
        nz = N.new('ShaderNodeTexNoise')
        nz.inputs['Scale'].default_value = 260
        nz.inputs['Detail'].default_value = 1
        L.new(tc.outputs['Object'], nz.inputs['Vector'])
        b = N.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        b.inputs['Distance'].default_value = 0.002
        L.new(nz.outputs['Fac'], b.inputs['Height'])
        L.new(b.outputs['Normal'], p.inputs['Normal'])
    _M[k] = m
    return m


# ------------------------------------------------------------ primitives ---
def finish(ob, m, sub=2):
    for f in getattr(ob.data, 'polygons', []):
        f.use_smooth = True
    if sub:
        s = ob.modifiers.new('sub', 'SUBSURF')
        s.levels = s.render_levels = sub
    if m:
        ob.data.materials.append(m)
    return ob


def sphere(loc, r, m, seg=32, ring=20, sub=1, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    ob = bpy.context.object
    ob.scale = r if isinstance(r, (tuple, list)) else (r, r, r)
    if rot is not None:
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = rot
    return finish(ob, m, sub)


def skin_mesh(name, verts, edges, radii, m, sub=2, root=0):
    """A smooth organic mesh grown along a skeleton (verts/edges), radius (rx, ry) per vertex."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], edges, [])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    sk = ob.modifiers.new('skin', 'SKIN')
    sk.use_smooth_shade = True
    sk.branch_smoothing = 0.6
    data = me.skin_vertices[0].data
    for i, r in enumerate(radii):
        data[i].radius = r if isinstance(r, (tuple, list)) else (r, r)
        data[i].use_root = i == root
    s = ob.modifiers.new('sub', 'SUBSURF')
    s.levels = s.render_levels = sub
    me.materials.append(m)
    return ob


def strand(points, radii, m, flat=1.0):
    """A tapered tube along points (hair clumps, brows, lashes, laces)."""
    cd = bpy.data.curves.new('s', 'CURVE')
    cd.dimensions = '3D'
    cd.bevel_depth = 1.0
    cd.bevel_resolution = 5
    cd.use_fill_caps = True
    sp = cd.splines.new('NURBS')
    sp.points.add(len(points) - 1)
    for i, (p, r) in enumerate(zip(points, radii)):
        sp.points[i].co = (p[0], p[1], p[2], 1)
        sp.points[i].radius = r
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(points))
    sp.resolution_u = 10
    ob = bpy.data.objects.new('s', cd)
    bpy.context.scene.collection.objects.link(ob)
    if flat != 1.0:
        ob.scale = (1, 1, 1)
    ob.data.materials.append(m)
    return ob


# ------------------------------------------------------------------ head ---
class Head:
    def __init__(self, c, rx, ry, rz):
        self.c, self.rx, self.ry, self.rz = Vector(c), rx, ry, rz

    def point(self, th, ph, out=0.0):
        """Surface point: th = angle around Z from the front (+ = character's left/screen right), ph = up from equator."""
        x = self.rx * math.sin(th) * math.cos(ph)
        y = -self.ry * math.cos(th) * math.cos(ph)
        z = self.rz * math.sin(ph)
        n = Vector((x / self.rx ** 2, y / self.ry ** 2, z / self.rz ** 2)).normalized()
        return self.c + Vector((x, y, z)) + n * out, n

    def front(self, x, z, out=0.0):
        t = 1 - (x / self.rx) ** 2 - (z / self.rz) ** 2
        y = -self.ry * math.sqrt(max(0.0, t))
        n = Vector((x / self.rx ** 2, y / self.ry ** 2, z / self.rz ** 2)).normalized()
        return self.c + Vector((x, y, z)) + n * out, n


def build_head(sp, H, mskin):
    # skull: a sphere with fuller cheeks and a soft small chin
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=1, location=(0, 0, 0))
    ob = bpy.context.object
    me = ob.data
    for v in me.vertices:
        x, y, z = v.co
        cheek = math.exp(-((z + 0.35) ** 2) / 0.08) * (1 if y < 0.2 else 0.5)
        v.co.x = x * (1 + 0.07 * cheek)
        v.co.y = y * (1 - 0.06 * max(0, -y) * (1 if z > -0.3 else 0.6))  # flatter face plane
        if z < -0.55:
            v.co.x *= 1 - (abs(z) - 0.55) * 0.35  # tapering chin
    ob.location = H.c
    ob.scale = (H.rx, H.ry, H.rz)
    finish(ob, mskin, 1)
    return ob


def build_face(sp, H, rnd):
    skin = sp['skin']
    acc = sp.get('acc') or []
    eye_x, eye_z = H.rx * 0.34, -H.rz * 0.08
    er = H.rx * 0.205
    iris_c = darken(sp.get('eyes') or '#5A3A22', 0.42)
    lid_c = darken(skin[1], 0.55)
    for d in (-1, 1):
        x = d * eye_x
        # eyeball, set into the face
        p, n = H.front(x, eye_z, -er * 0.38)
        q = Vector((0, -1, 0)).rotation_difference(n)
        sphere(p, (er, er * 0.72, er * 1.12), material('sclera', '#FBFAF7', 0.15, coat=1.0), rot=q, seg=40, ring=24)
        # iris + pupil as lenses on the eyeball
        p2, _ = H.front(x + d * er * 0.02, eye_z - er * 0.06, er * 0.18)
        sphere(p2, (er * 0.9, er * 0.3, er * 1.02), material('iris' + iris_c, iris_c, 0.2, coat=1.0), rot=q)
        p3, _ = H.front(x + d * er * 0.02, eye_z - er * 0.08, er * 0.26)
        sphere(p3, (er * 0.52, er * 0.2, er * 0.6), material('pupil', '#0d0807', 0.15, coat=1.0), rot=q)
        # catchlights
        for hx, hz, hr in ((-0.3, 0.36, 0.26), (0.28, -0.4, 0.1)):
            p4, _ = H.front(x + hx * er, eye_z + hz * er, er * 0.34)
            sphere(p4, (er * hr, er * 0.08, er * hr), material('catch', '#ffffff', 0.2, emit=4.0), rot=q, sub=0, seg=16, ring=10)
        # upper eyelid: a skin shell over the top of the eye with a dark lash line
        pts, rads = [], []
        for i in range(7):
            t = i / 6
            a = math.pi * (1.05 - 1.1 * t)
            px = x + math.cos(a) * er * 1.08
            pz = eye_z + math.sin(a) * er * 1.18 * (0.9 if 0 < t < 1 else 0.6)
            pp, _ = H.front(px, pz, er * 0.12)
            pts.append(pp)
            rads.append(er * (0.09 if 0.15 < t < 0.85 else 0.05))
        strand(pts, rads, material('lash', lid_c, 0.5))
        # outer lash flick
        p5, _ = H.front(x + d * er * 1.05, eye_z + er * 0.55, er * 0.12)
        p6, _ = H.front(x + d * er * 1.32, eye_z + er * 0.78, er * 0.14)
        strand([p5, (p5 + p6) / 2, p6], [er * 0.07, er * 0.05, er * 0.02], material('lash', lid_c, 0.5))
        # eyebrow: a soft tapered arc
        brow = sp.get('brow') or 'soft'
        tilt = {'angry': -0.4, 'worried': 0.45, 'sly': 0.15, 'cocked': (0.35 if d > 0 else 0), 'high': 0.2, 'level': 0}.get(brow, 0.08)
        bz = eye_z + er * 1.75
        bpts = []
        for i in range(4):
            t = i / 3
            bx = x - d * er * 0.85 + d * t * er * 1.75
            lift = math.sin(t * math.pi) * er * 0.22 + (t - 0.5) * tilt * er * (1 if d > 0 else 1)
            bp, _ = H.front(bx, bz + lift, er * 0.05)
            bpts.append(bp)
        bc = darken((sp.get('hair') or ['#4A2E1F', '#2F1C12'])[1], 0.15)
        strand(bpts, [er * 0.12, er * 0.15, er * 0.13, er * 0.07], material('brow' + bc, bc, 0.7))
        # blush
        pc, nc = H.front(d * H.rx * 0.6, eye_z - er * 1.35, er * 0.02)
        sphere(pc, (er * 0.95, er * 0.12, er * 0.6), material('blush' + skin[2], skin[2], 0.8, alpha=0.4),
               rot=Vector((0, -1, 0)).rotation_difference(nc), sub=1)
    # nose: a small soft button
    pn, nn = H.front(0, eye_z - er * 1.05, -er * 0.12)
    sphere(pn, (er * 0.46, er * 0.4, er * 0.36), material('nose' + skin[0], mix(skin[0], skin[2], 0.25), 0.45, sss=0.3),
           rot=Vector((0, -1, 0)).rotation_difference(nn))
    # mouth
    mouth = sp.get('mouth') or 'smile'
    mz = eye_z - er * 2.05
    w = er * (1.05 if mouth in ('grin', 'open') else 0.8)
    if mouth in ('grin', 'open', 'smile'):
        hgt = er * (0.55 if mouth != 'smile' else 0.38)
        pm, nm = H.front(0, mz - hgt * 0.4, -er * 0.16)
        q = Vector((0, -1, 0)).rotation_difference(nm)
        sphere(pm, (w, er * 0.2, hgt), material('mouth', '#5c1f1d', 0.5), rot=q)
        pt, _ = H.front(0, mz - hgt * 0.7, -er * 0.06)
        sphere(pt, (w * 0.6, er * 0.15, hgt * 0.32), material('tongue', '#E36F78', 0.4), rot=q)
        if not any(a.startswith('missing front tooth') for a in acc):
            pth, _ = H.front(0, mz - hgt * 0.08, -er * 0.05)
            sphere(pth, (w * 0.75, er * 0.12, hgt * 0.26), material('teeth', '#ffffff', 0.25), rot=q)
        # upper lip line
        lp = [H.front(t * w * 1.05, mz + abs(t) * er * 0.12 - (0.0 if abs(t) > 0.8 else 0), er * 0.04)[0] for t in (-1, -0.5, 0, 0.5, 1)]
        strand(lp, [er * 0.05, er * 0.06, er * 0.06, er * 0.06, er * 0.05], material('lip' + skin[1], darken(skin[1], 0.35), 0.5))
    else:
        curve = {'frown': -0.3, 'flat': 0.0, 'smirk': 0.15, 'small': 0.3, 'half': 0.25}.get(mouth, 0.3)
        lp = []
        for i in range(5):
            t = i / 4 - 0.5
            z = mz - curve * er * 0.5 * (1 - (2 * t) ** 2) + (er * 0.35 * t if mouth == 'smirk' else 0)
            lp.append(H.front(t * w * 1.6, z, er * 0.04)[0])
        strand(lp, [er * 0.05, er * 0.08, er * 0.09, er * 0.08, er * 0.05], material('lip' + skin[1], darken(skin[1], 0.4), 0.5))
    # freckles
    if any(a.startswith('freckles') for a in acc):
        for d in (-1, 1):
            for fx, fz in ((0.5, -1.3), (0.62, -1.2), (0.56, -1.5), (0.7, -1.45)):
                pf, nf = H.front(d * H.rx * fx, eye_z + fz * er, er * 0.01)
                sphere(pf, (er * 0.07, er * 0.03, er * 0.07), material('freckle', darken(skin[1], 0.2), 0.6), sub=0, seg=10, ring=6)
    # ears
    for d in (-1, 1):
        pe, ne = H.point(d * math.pi / 2, -0.12, -H.rx * 0.04)
        sphere(pe, (H.rx * 0.11, H.rx * 0.17, H.rx * 0.22), material('skin' + skin[0], skin[0], 0.45, sss=0.35))
        pi_, _ = H.point(d * math.pi / 2, -0.12, H.rx * 0.05)
        sphere(pi_, (H.rx * 0.05, H.rx * 0.1, H.rx * 0.13), material('earin' + skin[0], mix(skin[0], skin[2], 0.35), 0.5, sss=0.3))
        if any(a.startswith('star earrings') for a in acc):
            sphere(pe + Vector((d * 0.004, -0.004, -H.rx * 0.26)), 0.011, material('gold', '#FFD23F', 0.25, coat=1))
        if any(a.startswith('hearing aids') for a in acc):
            sphere(pe + Vector((d * H.rx * 0.06, H.rx * 0.08, H.rx * 0.05)), (0.012, 0.02, 0.03), material('aid', '#FF7EB6', 0.4))


# ------------------------------------------------------------------ hair ---
LONG = {'long straight', 'long wavy', 'bob', 'locs', 'box braids', 'braids', 'pigtails', 'ponytail',
        'headband + ponytail', 'french braid', 'curly afro'}


def arc_path(H, a, b, n=6, lift0=0.02, lift1=0.03, bulge=0.04):
    """Points over the skull from angle pair a=(th,ph) to b, hugging the surface with an outward arc."""
    pts = []
    for i in range(n):
        t = i / (n - 1)
        th = a[0] + (b[0] - a[0]) * t
        ph = a[1] + (b[1] - a[1]) * t
        out = lift0 + (lift1 - lift0) * t + bulge * math.sin(math.pi * t)
        pts.append(H.point(th, ph, out)[0])
    return pts


def lock(H, a, b, width, m, rnd, tipcurl=0.0, n=6, lift=0.02, bulge=0.03):
    pts = arc_path(H, a, b, n, lift, lift + 0.01, bulge)
    if tipcurl:
        tip = pts[-1]
        prev = pts[-2]
        d = (tip - prev).normalized()
        pts.append(tip + d * width * 0.8 + Vector((0, -tipcurl, tipcurl * 0.6)))
    k = len(pts)
    radii = [width * (0.8 + 0.2 * math.sin(math.pi * min(1, i / (k - 1) * 1.6))) * (1 - 0.72 * (i / (k - 1)) ** 3) for i in range(k)]
    return strand(pts, radii, m)


def build_hair(sp, H, rnd, hatted):
    style = sp.get('hairStyle') or 'messy mop'
    base, shade, hi = sp.get('hair') or ['#7A4A2A', '#573219', '#A9774E']
    ma = material('hairA' + base, base, 0.38, coat=0.3, sheen=0.2)
    mb = material('hairB' + base, mix(base, hi, 0.3), 0.36, coat=0.3, sheen=0.2)
    mdk = material('hairD' + base, darken(base, 0.1), 0.45, coat=0.2)
    pick = lambda i: ma if i % 3 else mb  # noqa: E731
    dye = sp.get('dye')
    mdy = material('dye' + dye['color'][0], dye['color'][0], 0.38, coat=0.3) if dye else None
    R = H.rx
    if style == 'bald':
        return
    # dark base cap under the strands so no scalp shows between them
    def cap(front_ph, back_ph, out=0.006, color=None):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=96, radius=1, location=H.c)
        ob = bpy.context.object
        ob.scale = (H.rx + out, H.ry + out, H.rz + out)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        kill = []
        for v in bm.verts:
            x, y, z = v.co
            ang = abs(math.atan2(x, -y)) / math.pi  # 0 front .. 1 back
            ph = math.asin(max(-1, min(1, z / (H.rz + out))))
            line = front_ph + (back_ph - front_ph) * min(1, ang * 1.6)
            if ph < line:
                kill.append(v)
        bmesh.ops.delete(bm, geom=kill, context='VERTS')
        bm.to_mesh(ob.data)
        bm.free()
        return finish(ob, color or mdk, 1)

    if hatted and style not in LONG:
        cap(0.3, -0.5)
        return
    if style in ('buzz cut', 'fade'):
        cap(0.62 if style == 'fade' else 0.55, -0.55 if style == 'buzz cut' else -0.2,
            0.008, material('buzz' + base, mix(base, sp['skin'][0], 0.3 if style == 'buzz cut' else 0.05), 0.75, bump=0.6))
        if style == 'fade':
            for i in range(9):
                th = -1.1 + i * 0.275
                lock(H, (th * 0.4, 1.35), (th, 0.62), R * 0.18, pick(i), rnd, lift=0.012, bulge=0.012)
        return
    if style in ('curly afro', 'curly top', 'high puff', 'twists', 'locs'):
        cap(0.55 if style != 'curly afro' else 0.45, -0.5 if style != 'locs' else -0.6)
        if style == 'high puff':
            c = H.c + Vector((0, 0.03, H.rz * 1.25))
            sphere(c, (R * 0.55, R * 0.5, R * 0.45), mdk)
            for i in range(70):
                u, v = rnd.uniform(0, 2 * math.pi), rnd.uniform(-1.2, 1.4)
                p = c + Vector((math.cos(u) * math.cos(v) * R * 0.5, math.sin(u) * math.cos(v) * R * 0.46, math.sin(v) * R * 0.42))
                sphere(p, R * rnd.uniform(0.09, 0.13), pick(i), seg=16, ring=10)
            strand([H.point(-0.5, 1.1, 0.01)[0], H.point(0, 1.18, 0.02)[0], H.point(0.5, 1.1, 0.01)[0]], [R * 0.05] * 3,
                   material('scrunchie', (sp.get('accent') or ['#FF7EB6'])[0], 0.6))
            return
        if style in ('twists', 'locs'):
            n = 26 if style == 'twists' else 22
            for i in range(n):
                th = -math.pi + (i + 0.5) * 2 * math.pi / n
                if style == 'twists':
                    a = (th * 0.25, 1.35)
                    b = (th, 0.55 if abs(th) < 1.2 else 0.1)
                    lock(H, a, b, R * 0.1, pick(i), rnd, lift=0.02, bulge=0.05)
                else:
                    top_ = H.point(th * 0.6, 1.05, 0.01)[0]
                    mid = H.point(th, 0.2 if abs(th) > 1.0 else 0.65, 0.04)[0]
                    if abs(th) < 1.0:
                        bot = mid + Vector((math.sin(th) * R * 0.3, 0, -R * 0.1))
                    else:
                        bot = mid + Vector((math.sin(th) * R * 0.15, 0.02, -R * 1.6))
                    strand([top_, mid, bot], [R * 0.08, R * 0.08, R * 0.06], pick(i))
            return
        # curls
        big = style == 'curly afro'
        n = 150 if big else 115
        for i in range(n):
            th = rnd.uniform(-math.pi, math.pi)
            ph = rnd.uniform(0.25 if not big else -0.5, 1.5)
            if abs(th) < (1.0 if big else 0.95) and ph < (0.5 if big else 0.55):
                continue
            out = (R * (0.42 if big else 0.1)) * (0.55 + 0.45 * math.cos(ph)) + R * 0.06
            p, _ = H.point(th, ph, out)
            r = R * rnd.uniform(0.11, 0.15) * (1.25 if big else 1)
            sphere(p, r, pick(i), seg=16, ring=10)
            if big:
                sphere(H.point(th, ph, out * 0.5)[0], r * 1.2, mdk, seg=12, ring=8, sub=0)
        return

    longish = style in LONG
    cap(0.78, -0.35 if not longish else -0.7)
    part = {'side part': 0.45, 'cowlick': 0.4, 'long straight': -0.35, 'long wavy': -0.35, 'bob': -0.35,
            'ponytail': 0.0, 'headband + ponytail': 0.0}.get(style, None)
    crown = (part if part is not None else 0.0, 1.38)
    # fringe locks: from crown/part down over the forehead
    fringe_ph = {'bowl cut': 0.28, 'shaggy': 0.3, 'messy mop': 0.32, 'curtains': 0.42, 'spiky': 0.55, 'mohawk': 0.7,
                 'faux hawk': 0.6}.get(style, 0.45)
    nf = 7
    for i in range(nf):
        t = i / (nf - 1) - 0.5
        th = t * 1.9
        if style == 'curtains':
            th = t * 1.9 + math.copysign(0.25, t)
        a = (crown[0] * 0.6 + th * 0.2, crown[1] - 0.05)
        b = (th + (part or 0) * -0.15 * (1 - abs(t)), fringe_ph + rnd.uniform(-0.05, 0.05) - abs(t) * 0.15)
        if style in ('ponytail', 'headband + ponytail', 'pigtails', 'braids', 'box braids', 'french braid', 'space buns'):
            b = (th * 1.05, 0.55 - abs(t) * 0.25)  # pulled back: short sweep only
        lock(H, a, b, R * rnd.uniform(0.22, 0.27), pick(i), rnd, tipcurl=R * 0.03 if style in ('shaggy', 'messy mop', 'cowlick') else 0, bulge=0.035)
    # sides and back
    side_end = -0.35 if not longish else -0.55
    for d in (-1, 1):
        for k in range(4):
            th = d * (1.2 + k * 0.42)
            lock(H, (th * 0.75, 1.3), (th, side_end + rnd.uniform(-0.05, 0.08)), R * 0.2, pick(k + d), rnd, bulge=0.04)
    for k in range(9):
        th = math.pi + (k - 4) * 0.3
        lock(H, (th, 1.2), (th, side_end + rnd.uniform(-0.04, 0.04)), R * 0.24, pick(k), rnd, lift=0.02, bulge=0.03)
    for k in range(7):  # second layer over the back of the crown
        th = math.pi + (k - 3) * 0.4
        lock(H, (th, 1.52), (th + rnd.uniform(-0.06, 0.06), 0.55), R * 0.22, pick(k + 2), rnd, lift=0.03, bulge=0.035)
    # top volume
    for k in range(6):
        th = -1.3 + k * 0.52
        lock(H, (crown[0], 1.45), (th, 0.9), R * 0.2, pick(k + 1), rnd, lift=0.035, bulge=0.04)
    if style in ('spiky', 'mohawk', 'faux hawk'):
        if style == 'spiky':
            for row, (ph0, n_, lean, ln) in enumerate(((0.85, 8, -0.35, 0.62), (1.25, 7, 0.05, 0.7), (0.55, 9, 0.55, 0.5))):
                for i in range(n_):
                    t = i / (n_ - 1) - 0.5
                    th = t * (2.3 if row != 2 else 3.4) + (math.pi if row == 2 else 0)
                    b0, nn = H.point(th, ph0 - abs(t) * 0.25, -0.01)
                    up = Vector((0, 0, 1))
                    d = (nn * 0.9 + up * 0.8 + Vector((0, lean * 0.6, 0))).normalized()
                    tip = b0 + d * R * ln * rnd.uniform(0.85, 1.15)
                    mid = b0.lerp(tip, 0.5) + Vector((0, 0, R * 0.04))
                    strand([b0, mid, tip], [R * 0.24, R * 0.14, R * 0.012], pick(i + row))
        k_ = 0 if style == 'spiky' else 5
        for i in range(k_):
            t = i / (k_ - 1) - 0.5
            spread = 1.5 if style == 'spiky' else 0.45
            b0 = H.point(t * spread, 0.95 + (0.25 if style != 'spiky' else 0) - abs(t) * 0.2, 0.0)[0]
            tip = b0 + Vector((t * R * 0.55, rnd.uniform(-0.02, 0.03), R * rnd.uniform(0.42, 0.58)))
            strand([b0, b0.lerp(tip, 0.5) + Vector((0, -0.01, 0)), tip], [R * 0.17, R * 0.1, R * 0.01], pick(i))
    if style == 'cowlick':
        b0 = H.point(0.3, 1.4, 0)[0]
        strand([b0, b0 + Vector((R * 0.1, -0.01, R * 0.3)), b0 + Vector((R * 0.3, -0.02, R * 0.28))], [R * 0.08, R * 0.05, R * 0.01], ma)
    if style in ('long straight', 'long wavy', 'bob', 'box braids'):
        L_ = H.rz * (0.95 if style == 'bob' else 2.2)
        for d in (-1, 1):
            for k in range(4):
                th = d * (1.25 + k * 0.45)
                start = H.point(th * 0.8, 0.9, 0.02)[0]
                over = H.point(th, -0.1, 0.05)[0]
                wav = (0.04 if style == 'long wavy' else 0.0)
                end = over + Vector((d * R * (0.1 + 0.05 * k), 0.02 * k, -L_))
                mid = over.lerp(end, 0.5) + Vector((d * wav, 0, 0))
                strand([start, over, mid, end], [R * 0.2, R * 0.24, R * 0.22, R * 0.04], pick(k))
    if style in ('ponytail', 'headband + ponytail'):
        b0 = H.point(math.pi, 0.75, 0.04)[0]
        tail = [b0, b0 + Vector((R * 0.25, R * 0.35, -R * 0.4)), b0 + Vector((R * 0.35, R * 0.45, -R * 1.2)), b0 + Vector((R * 0.25, R * 0.3, -R * 1.7))]
        strand(tail, [R * 0.22, R * 0.3, R * 0.22, R * 0.02], ma)
        sphere(b0, R * 0.1, material('tie' + (sp.get('accent') or ['#E63946'])[0], (sp.get('accent') or ['#E63946'])[0], 0.5))
    if style in ('pigtails', 'braids', 'box braids', 'french braid'):
        sides = (1,) if style == 'french braid' else (-1, 1)
        for d in sides:
            b0 = H.point(d * (1.6 if style != 'french braid' else 2.7), -0.15 if style != 'pigtails' else 0.3, 0.05)[0]
            if style == 'pigtails':
                strand([b0, b0 + Vector((d * R * 0.35, 0.02, -R * 0.2)), b0 + Vector((d * R * 0.5, 0.04, -R * 0.75))], [R * 0.2, R * 0.24, R * 0.03], ma)
            else:
                for j in range(7):
                    sphere(b0 + Vector((d * R * 0.03 * (j % 2), 0, -j * R * 0.2)), (R * 0.13, R * 0.12, R * 0.13), pick(j), seg=20, ring=12)
            sphere(b0 + Vector((0, 0, -R * (0.05 if style == 'pigtails' else 1.4))), R * 0.075,
                   material('tie' + (sp.get('accent') or ['#3A86FF'])[0], (sp.get('accent') or ['#3A86FF'])[0], 0.5))
    if style == 'space buns':
        for d in (-1, 1):
            c = H.point(d * 0.75, 1.0, R * 0.16)[0]
            sphere(c, R * 0.3, mdk)
            for j in range(6):
                a = j / 6 * 2 * math.pi
                strand([c + Vector((math.cos(a) * R * 0.28, math.sin(a) * R * 0.1, R * 0.05)), c + Vector((0, 0, R * 0.3))], [R * 0.1, R * 0.02], pick(j))
    if style in ('top bun', 'bun'):
        c = H.c + Vector((0, 0.02, H.rz * 1.18))
        sphere(c, R * 0.33, ma)
    if style == 'headband + ponytail':
        pts = [H.point(th, 0.55 + 0.25 * math.cos(th * 0.5), 0.03)[0] for th in (-1.7, -0.9, 0, 0.9, 1.7)]
        strand(pts, [R * 0.06] * 5, material('hb' + (sp.get('accent') or ['#E63946'])[0], (sp.get('accent') or ['#E63946'])[0], 0.5))
    if dye:
        lock(H, (crown[0] - 0.3, 1.3), (-0.45, fringe_ph + 0.05), R * 0.16, mdy, rnd, lift=0.05)


# ------------------------------------------------------------------ body ---
PROP = {'leg': 1.0, 'torso': 1.0, 'head': 1.0, 'arm': 1.0, 'tall': 1.0}
if os.environ.get('KID_PROP') == 'cartoon':
    PROP = {'leg': 1.42, 'torso': 1.18, 'head': 0.86, 'arm': 1.25, 'tall': 1.22}


def build(sp, step=0):
    rnd = random.Random(sp.get('seed', 7))
    adult = sp.get('band') == 'adult'
    bw = (sp.get('build') or {}).get('w', 1.0)
    belly = 1 if (sp.get('build') or {}).get('belly') else 0
    acc = list(sp.get('acc') or []) + list(sp.get('props') or [])
    has = lambda p: any(a.startswith(p) for a in acc)  # noqa: E731
    skin = sp['skin']
    mskin = material('skin' + skin[0], skin[0], 0.45, sss=0.35)
    main = (sp.get('main') or ['#E63946'])[0]
    second = (sp.get('second') or ['#F7F4EA'])[0]
    botc = (sp.get('bottomColor') or ['#4A6FA5'])[0]
    accent = (sp.get('accent') or ['#FFD23F'])[0]
    top = sp.get('top') or 'tee'
    bottom = sp.get('bottom') or 'shorts'
    f = sp.get('f', 1.0)
    S = 1.55 if adult else 1.0  # body scale (adults are taller, their heads relatively smaller)
    hs = 0.82 if adult else 1.0
    # ---- skeleton (kid units: ground at 0, ~1.0 tall)
    leg_len = (0.22 * PROP['leg'] if not adult else 0.6) * f
    ankle_z = 0.07 * S
    knee_z = ankle_z + leg_len * 0.5
    hip_z = ankle_z + leg_len
    pelvis_z = hip_z + 0.03 * S
    torso = (0.2 * PROP['torso'] if not adult else 0.44) * f
    chest_z = pelvis_z + torso * 0.72
    neck_z = pelvis_z + torso
    W = (0.128 if not adult else 0.15) * bw
    D = (0.095 if not adult else 0.1) * (1 + belly * 0.15)
    sh_x = W * 1.02
    lx = W * 0.5
    head_r = (0.245 * PROP['head'] if not adult else 0.165) * hs
    H = Head((0, -0.005, neck_z + head_r * 0.82), head_r * 1.03, head_r * 0.95, head_r)
    arm_r = 0.042 * (S ** 0.7) * (0.9 + 0.1 * bw)
    leg_r = 0.054 * (S ** 0.7) * (0.85 + 0.15 * bw)
    swing = lambda d: -step * d * 0.05  # noqa: E731

    def arm_pts(d):
        sh = Vector((d * sh_x, 0, chest_z + 0.01))
        A = S * (PROP['arm'] if not adult else 1.0)
        el = Vector((d * (sh_x + 0.04 * A), swing(d) * 0.5, chest_z - 0.11 * A))
        wr = Vector((d * (sh_x + 0.06 * A), swing(d), chest_z - 0.215 * A))
        return sh, el, wr

    def leg_pts(d):
        lift = max(0.0, step * d) * 0.035
        hp = Vector((d * lx, 0, hip_z + lift * 0.3))
        kn = Vector((d * lx * 1.05, -lift * 0.6, knee_z + lift))
        an = Vector((d * lx * 1.08, 0, ankle_z + lift))
        return hp, kn, an

    # ---- body (one skin mesh)
    V, E, R_ = [], [], []

    def add(p, r, parent=None):
        V.append(Vector(p))
        R_.append(r)
        i = len(V) - 1
        if parent is not None:
            E.append((parent, i))
        return i

    pel = add((0, 0, pelvis_z), (W * 0.98, D * 0.95))
    bel = add((0, 0, pelvis_z + torso * 0.35), (W * (1.0 + belly * 0.12), D * (1.05 + belly * 0.15)), pel)
    che = add((0, 0, chest_z), (W * 1.02, D * 0.95), bel)
    nck = add((0, 0, neck_z), (0.042 * S ** 0.6, 0.04 * S ** 0.6), che)
    add((0, -0.005, neck_z + 0.03), (0.04 * S ** 0.6, 0.038 * S ** 0.6), nck)
    for d in (-1, 1):
        sh, el, wr = arm_pts(d)
        a0 = add(sh, (arm_r * 1.1, arm_r * 1.1), che)
        a1 = add(el, (arm_r * 0.95, arm_r * 0.95), a0)
        a2 = add(wr, (arm_r * 0.85, arm_r * 0.8), a1)
        dirv = (wr - el).normalized()
        palm = add(wr + dirv * arm_r * 1.3, (arm_r * 1.25, arm_r * 0.75), a2)
        add(wr + dirv * arm_r * 2.6, (arm_r * 1.05, arm_r * 0.65), palm)
        th0 = add(wr + dirv * arm_r * 1.0 + Vector((-d * arm_r * 0.9, -arm_r * 0.4, 0)), (arm_r * 0.38, arm_r * 0.38), palm)
        add(wr + dirv * arm_r * 1.9 + Vector((-d * arm_r * 1.25, -arm_r * 0.7, 0)), (arm_r * 0.3, arm_r * 0.3), th0)
        hp, kn, an = leg_pts(d)
        l0 = add(hp, (leg_r * 1.2, leg_r * 1.2), pel)
        l1 = add(kn, (leg_r * 0.95, leg_r * 0.95), l0)
        add(an, (leg_r * 0.8, leg_r * 0.8), l1)
    skin_mesh('body', V, E, R_, mskin, root=pel)

    # ---- clothes: fitted shells along the same bones
    pad = 0.02 * S ** 0.5
    long_sleeve = top in ('longsleeve', 'hoodie', 'windbreaker', 'cardigan', 'labcoat', 'suit', 'dino') or (adult and top in ('tie',))
    shirt_c = second if top in ('overalls', 'vest') else ('#F7F4EA' if top == 'labcoat' else ('#57CC99' if top == 'dino' else main))
    pattern = sp.get('pattern') if top not in ('overalls', 'vest', 'labcoat') else None
    mshirt = material('shirt' + shirt_c + str(pattern), shirt_c, 0.8, sheen=0.4, pattern=pattern, pat2=second, bump=0.25)
    Vs, Es, Rs = [], [], []

    def adds(p, r, parent=None):
        Vs.append(Vector(p))
        Rs.append(r)
        i = len(Vs) - 1
        if parent is not None:
            Es.append((parent, i))
        return i

    hem_z = pelvis_z - (0.075 if top not in ('labcoat',) else 0.25) * S
    s0 = adds((0, 0, hem_z), (W * 1.1 + pad * 1.3, D * 1.08 + pad * 1.3))
    s1 = adds((0, 0, pelvis_z + torso * 0.35), (W * (1.0 + belly * 0.12) + pad * 1.2, D * (1.05 + belly * 0.15) + pad * 1.2), s0)
    s2 = adds((0, 0, chest_z), (W * 1.02 + pad, D * 0.95 + pad), s1)
    adds((0, 0, neck_z - 0.012), (0.05 * S ** 0.6 + pad * 0.6, 0.048 * S ** 0.6 + pad * 0.6), s2)
    if top != 'tank':
        for d in (-1, 1):
            sh, el, wr = arm_pts(d)
            a0 = adds(sh, (arm_r * 1.1 + pad * 1.4, arm_r * 1.1 + pad * 1.4), s2)
            if long_sleeve:
                a1 = adds(el, (arm_r * 0.95 + pad * 1.1, arm_r * 0.95 + pad * 1.1), a0)
                adds(wr - (wr - el).normalized() * 0.01, (arm_r * 0.9 + pad * 1.2, arm_r * 0.88 + pad * 1.2), a1)
            else:
                adds(sh.lerp(el, 0.62), (arm_r * 1.05 + pad * 1.5, arm_r * 1.05 + pad * 1.5), a0)
    skin_mesh('shirt', Vs, Es, Rs, mshirt, root=s0)
    # bottoms
    mbot = material('bot' + botc, botc, 0.85, sheen=0.3, bump=0.35 if bottom in ('jeans', 'overall') else 0.2)
    Vb, Eb, Rb = [], [], []

    def addb(p, r, parent=None):
        Vb.append(Vector(p))
        Rb.append(r)
        i = len(Vb) - 1
        if parent is not None:
            Eb.append((parent, i))
        return i

    long_legs = bottom in ('jeans', 'track', 'slacks', 'leggings', 'overall') or (adult and bottom != 'skirt')
    b0 = addb((0, 0, pelvis_z + torso * 0.42), (W * 1.0 + pad * 0.9, D * 1.0 + pad * 0.9))
    b1 = addb((0, 0, pelvis_z - 0.01), (W * 1.02 + pad * 1.6, D * 0.98 + pad * 1.6), b0)
    if bottom == 'skirt':
        addb((0, 0, hip_z - 0.07 * S), (W * 1.45, D * 1.35), b1)
    else:
        for d in (-1, 1):
            hp, kn, an = leg_pts(d)
            l0 = addb(hp, (leg_r * 1.25 + pad * 1.6, leg_r * 1.25 + pad * 1.6), b1)
            if long_legs:
                l1 = addb(kn, (leg_r * 1.0 + pad * 1.6, leg_r * 1.0 + pad * 1.6), l0)
                addb(an + Vector((0, 0, 0.012)), (leg_r * 0.95 + pad * 1.8, leg_r * 0.95 + pad * 1.8), l1)
            else:
                short_t = (0.92 if bottom in ('shorts', 'cargo') else 1.05) * (0.85 if PROP['leg'] > 1 else 1.0)
                addb(hp.lerp(kn, short_t), (leg_r * 1.15 + pad * 2.0, leg_r * 1.15 + pad * 2.0), l0)
    skin_mesh('bottoms', Vb, Eb, Rb, mbot, root=b0)
    # waistband line, pockets, stripes
    if bottom in ('track', 'bball'):
        for d in (-1, 1):
            hp, kn, an = leg_pts(d)
            end = an if long_legs else hp.lerp(kn, 1.0)
            strand([Vector((d * (W + pad * 1.3), 0, pelvis_z)), hp + Vector((d * (leg_r * 1.25 + pad * 1.4), 0, 0)), end + Vector((d * (leg_r * 1.05 + pad * 1.6), 0, 0))],
                   [0.007 * S] * 3, material('stripeW', '#F7F4EA', 0.7))
    # socks
    if not long_legs:
        for d in (-1, 1):
            hp, kn, an = leg_pts(d)
            sk = skin_mesh('sock', [an + Vector((0, 0, 0.055 * S)), an], [(0, 1)], [(leg_r * 0.9, leg_r * 0.9), (leg_r * 0.85, leg_r * 0.85)],
                           material('sock', '#F7F4EA', 0.9, sheen=0.5, bump=0.4), sub=2)
            if has('lucky socks'):
                strand([an + Vector((-leg_r, 0, 0.04 * S)), an + Vector((0, -leg_r, 0.04 * S)), an + Vector((leg_r, 0, 0.04 * S))], [0.006] * 3, material('sockR', '#E63946', 0.7))
            if has('knee pads'):
                sphere(kn + Vector((0, -leg_r * 0.6, 0)), (leg_r * 1.1, leg_r * 0.6, leg_r * 1.0), material('kp', '#3A3A44', 0.6))
            if has('band-aid') and d < 0:
                sphere(kn + Vector((0, -leg_r * 0.85, -0.01)), (leg_r * 0.6, leg_r * 0.15, leg_r * 0.3), material('bandaid', '#F2C79A', 0.6))
    # ---- shoes: chunky sneakers grown along heel -> toe
    upper = (sp.get('shoeUpper') or ['#F7F4EA'])[0]
    sole = (sp.get('sole') or ['#1D3557'])[0]
    lightup = sp.get('shoe') == 'lightup'
    high = sp.get('shoe') in ('high', 'boots', 'rain')
    for d in (-1, 1):
        hp, kn, an = leg_pts(d)
        lift = an.z - ankle_z
        x = an.x + d * 0.006
        L = 0.18 * S ** 0.6
        heel = Vector((x, 0.035 * S ** 0.6, 0.045 * S ** 0.6 + lift))
        mid = Vector((x, -0.02, 0.05 * S ** 0.6 + lift))
        toe = Vector((x, -L + 0.045, 0.038 * S ** 0.6 + lift))
        wdt = leg_r * 1.35
        vs = [heel, mid, toe]
        rr = [(wdt * 0.95, 0.038 * S ** 0.6), (wdt * 1.05, 0.044 * S ** 0.6), (wdt * 1.0, 0.034 * S ** 0.6)]
        es = [(0, 1), (1, 2)]
        if high:
            vs.append(Vector((an.x, 0.01, ankle_z + 0.075 * S + lift)))
            rr.append((leg_r * 1.15, leg_r * 1.15))
            es.append((1, 3))
        skin_mesh('shoe', vs, es, rr, material('shoe' + upper, upper, 0.45, coat=0.2))
        # sole: a flattened slab with a lip
        sv = [heel + Vector((0, 0.008, -0.03 * S ** 0.6)), mid + Vector((0, 0, -0.036 * S ** 0.6)), toe + Vector((0, -0.01, -0.026 * S ** 0.6))]
        skin_mesh('sole', sv, [(0, 1), (1, 2)], [(wdt * 1.05, 0.016), (wdt * 1.12, 0.016), (wdt * 1.08, 0.016)],
                  material('sole' + sole + str(lightup), '#7EF9FF' if lightup else sole, 0.5, emit=2.0 if lightup else 0))
        # toe cap + laces + side swoosh-free stripe
        sphere(toe + Vector((0, -0.006, -0.004)), (wdt * 0.85, 0.03, 0.022 * S ** 0.6), material('toe' + upper, lighten(upper, 0.3), 0.5))
        for k in range(3):
            p = mid.lerp(toe, 0.1 + k * 0.22) + Vector((0, 0, 0.03 * S ** 0.6 - k * 0.004))
            strand([p + Vector((-wdt * 0.45, 0, 0)), p + Vector((0, -0.004, 0.005)), p + Vector((wdt * 0.45, 0, 0))], [0.0055] * 3, material('lace', '#FFFFFF', 0.7))
    # ---- head
    build_head(sp, H, mskin)
    build_face(sp, H, rnd)
    hatted = any(x in acc for x in ('beanie', 'bucket hat', 'backwards cap', 'ball cap', 'baseball cap'))
    if top == 'dino':
        sphere(H.c + Vector((0, 0.03, 0.01)), (H.rx * 1.2, H.ry * 1.22, H.rz * 1.18), material('dino', '#57CC99', 0.8, sheen=0.4))
        for i in range(5):
            p = H.point(0, 0.6 + i * 0.35 if i < 3 else 1.3 + (i - 2) * 0.4, H.rx * 0.2)[0] if i < 3 else H.point(math.pi, 1.6 - (i - 2) * 0.5, H.rx * 0.2)[0]
            strand([p, p + Vector((0, 0, H.rx * 0.18))], [H.rx * 0.1, 0.002], material('spike', '#FFD23F', 0.6))
    else:
        build_hair(sp, H, rnd, hatted)
    # ---- shirt details
    if top in ('tee', 'raglan', 'jersey', 'longsleeve', 'tank'):
        ring = [Vector((math.sin(a) * (0.05 * S ** 0.6 + pad), -math.cos(a) * (0.048 * S ** 0.6 + pad), neck_z - 0.012)) for a in [i / 12 * 2 * math.pi for i in range(13)]]
        strand(ring, [0.009 * S ** 0.6] * 13, material('collar' + shirt_c, second if top == 'jersey' else darken(shirt_c, 0.1), 0.8, sheen=0.4))
    if top in ('hoodie', 'dino'):
        ring = [Vector((math.sin(a) * 0.075 * S ** 0.6, -math.cos(a) * 0.07 * S ** 0.6 + 0.02, neck_z - 0.008)) for a in [i / 12 * 2 * math.pi for i in range(13)]]
        strand(ring, [0.022 * S ** 0.6] * 13, material('hood' + shirt_c, darken(shirt_c, 0.06), 0.8, sheen=0.4))
        for d in (-1, 1):
            p = Vector((d * 0.02, -D - pad * 1.5, neck_z - 0.03))
            strand([p, p + Vector((0, -0.004, -0.05))], [0.004, 0.004], material('string', '#F7F4EA', 0.7))
    if top in ('polo', 'tie'):
        for d in (-1, 1):
            p = Vector((d * 0.028 * S ** 0.6, -0.04 * S ** 0.6, neck_z - 0.005))
            sphere(p + Vector((0, -0.005, -0.012)), (0.03 * S ** 0.6, 0.008, 0.02 * S ** 0.6), material('collarW', lighten(shirt_c, 0.85 if top == 'tie' else 0.15), 0.7),
                   rot=Vector((0, -1, 0)).rotation_difference(Vector((d * 0.6, -1, -0.3)).normalized()))
        if top == 'tie':
            strand([Vector((0, -D - pad * 1.6, neck_z - 0.02)), Vector((0, -D * 1.1 - pad * 1.6, chest_z - 0.04)), Vector((0, -D * 1.12 - pad * 1.6, pelvis_z + torso * 0.25))],
                   [0.012 * S ** 0.6, 0.02 * S ** 0.6, 0.006], material('tie' + second, second, 0.5))
    if top in ('vest', 'cardigan', 'suit', 'labcoat', 'overalls'):
        vc = '#4A6FA5' if top == 'overalls' else ('#F7F4EA' if top == 'labcoat' else main)
        mv = material('outer' + vc, vc, 0.8, sheen=0.3, bump=0.3)
        if top == 'overalls':
            sphere(Vector((0, -D - pad * 1.6, pelvis_z + torso * 0.3)), (W * 0.72, 0.014, torso * 0.3), mv)
            for d in (-1, 1):
                strand([Vector((d * W * 0.55, -D - pad * 2.0, pelvis_z + torso * 0.5)), Vector((d * W * 0.62, -D * 0.85 - pad * 2.2, chest_z + 0.02)), Vector((d * W * 0.6, 0, neck_z - 0.01))], [0.011] * 3, mv)
                sphere(Vector((d * W * 0.55, -D - pad * 2.6, pelvis_z + torso * 0.5)), 0.009, material('btn', '#FFD23F', 0.3, coat=1))
        else:
            for d in (-1, 1):
                pts = [Vector((d * 0.03, -D - pad * 1.5, neck_z - 0.015)), Vector((d * W * 0.45, -D - pad * 1.9, chest_z - 0.03)), Vector((d * W * 0.5, -D - pad * 1.8, hem_z + 0.01))]
                strand(pts, [0.012 * S ** 0.6, W * 0.42, W * 0.48], mv)
    if (sp.get('emblem') or 'none') != 'none' and top in ('tee', 'raglan', 'longsleeve', 'tank', 'hoodie') and not pattern:
        p = Vector((-W * 0.4, -D - pad * 1.3, chest_z - 0.03))
        sphere(p, (0.022 * S ** 0.6, 0.004, 0.022 * S ** 0.6), material('emb' + accent, accent, 0.5), sub=1)
    if top == 'jersey':
        p = Vector((0, -D - pad * 1.3, chest_z - 0.04))
        sphere(p, (0.035, 0.004, 0.04), material('emb' + second, second, 0.5), sub=1)
    # ---- accessories
    if has('giant backpack'):
        skin_mesh('pack', [Vector((0, D + 0.06, pelvis_z + torso * 0.25)), Vector((0, D + 0.065, chest_z + 0.02))], [(0, 1)],
                  [(W * 0.95, 0.06), (W * 0.9, 0.055)], material('pack' + accent, accent, 0.6, sheen=0.3))
        for d in (-1, 1):
            strand([Vector((d * W * 0.55, D * 0.2, neck_z - 0.01)), Vector((d * W * 0.6, -D - pad * 2.2, chest_z - 0.02)), Vector((d * W * 0.62, -D * 0.6 - pad, pelvis_z + 0.02))],
                   [0.012] * 3, material('strap', darken(accent, 0.3), 0.6))
    if has('superhero cape'):
        skin_mesh('cape', [Vector((0, D + 0.02, neck_z - 0.02)), Vector((0, D + 0.05, pelvis_z)), Vector((0, D + 0.07, hip_z - 0.08))], [(0, 1), (1, 2)],
                  [(W * 0.9, 0.006), (W * 1.25, 0.006), (W * 1.45, 0.006)], material('cape', '#E63946', 0.6, sheen=0.5))
    if has('bandana') or has('scarf'):
        c = '#8E6CE6' if has('scarf') else '#E63946'
        ring = [Vector((math.sin(a) * 0.06 * S ** 0.6, -math.cos(a) * 0.055 * S ** 0.6, neck_z - 0.005)) for a in [i / 12 * 2 * math.pi for i in range(13)]]
        strand(ring, [0.02] * 13, material('nk' + c, c, 0.8, sheen=0.4))
        if has('scarf'):
            strand([Vector((0.03, -0.06, neck_z - 0.01)), Vector((0.035, -0.075, chest_z - 0.04)), Vector((0.03, -0.075, pelvis_z + 0.05))], [0.02, 0.02, 0.018], material('nk' + c, c, 0.8))
    if has('sweatband'):
        for d in (-1, 1):
            sh, el, wr = arm_pts(d)
            p = el.lerp(wr, 0.8)
            skin_mesh('wb', [p, p + (wr - el).normalized() * 0.02], [(0, 1)], [(arm_r * 1.2, arm_r * 1.2)] * 2, material('wb' + accent, accent, 0.8, sheen=0.5))
    if has('friendship bracelets'):
        sh, el, wr = arm_pts(1)
        for k, c in enumerate(('#FF7EB6', '#57CC99', '#FFD23F')):
            p = el.lerp(wr, 0.88 - k * 0.04)
            skin_mesh('fb', [p, p + (wr - el).normalized() * 0.006], [(0, 1)], [(arm_r * 1.08, arm_r * 1.08)] * 2, material('fb' + c, c, 0.6))
    if has('cast'):
        sh, el, wr = arm_pts(-1)
        skin_mesh('cast', [el.lerp(wr, 0.2), wr], [(0, 1)], [(arm_r * 1.3, arm_r * 1.3), (arm_r * 1.2, arm_r * 1.2)], material('cast', '#F7F4EA', 0.85))
    if has('fanny pack'):
        sphere(Vector((0, -D - 0.03, pelvis_z + 0.005)), (W * 0.7, 0.03, 0.035), material('fanny', '#FF7EB6', 0.6))
    if 'whistle' in acc:
        strand([Vector((-0.03, -D, neck_z)), Vector((0, -D - 0.02, chest_z - 0.03)), Vector((0.03, -D, neck_z))], [0.003] * 3, material('lan', '#E63946', 0.6))
    # headwear
    capc = main
    if 'beanie' in acc:
        sphere(H.c + Vector((0, 0.01, H.rz * 0.28)), (H.rx * 1.09, H.ry * 1.1, H.rz * 0.9), material('beanie' + accent, accent, 0.9, sheen=0.5, bump=0.8))
        ring = [H.c + Vector((math.sin(a) * H.rx * 1.08, -math.cos(a) * H.ry * 1.09, H.rz * 0.25)) for a in [i / 16 * 2 * math.pi for i in range(17)]]
        strand(ring, [H.rx * 0.11] * 17, material('beanieR' + accent, darken(accent, 0.1), 0.9, sheen=0.5, bump=0.8))
    for capn in ('backwards cap', 'ball cap', 'baseball cap'):
        if capn in acc:
            sphere(H.c + Vector((0, 0.01, H.rz * 0.32)), (H.rx * 1.07, H.ry * 1.08, H.rz * 0.8), material('cap' + capc, capc, 0.6, sheen=0.2))
            yb = 1 if capn == 'backwards cap' else -1
            sphere(H.c + Vector((0, yb * H.ry * 1.05, H.rz * 0.3)), (H.rx * 0.75, H.ry * 0.5, 0.012), material('brim' + capc, darken(capc, 0.1), 0.6))
            sphere(H.c + Vector((0, 0, H.rz * 1.1)), H.rx * 0.07, material('capB' + capc, darken(capc, 0.1), 0.6))
    if 'bucket hat' in acc:
        sphere(H.c + Vector((0, 0.01, H.rz * 0.42)), (H.rx * 1.02, H.ry * 1.02, H.rz * 0.72), material('bucket', '#C8B48A', 0.85, bump=0.5))
        skin_mesh('brim', [H.c + Vector((0, 0, H.rz * 0.36)), H.c + Vector((0, 0, H.rz * 0.38))], [(0, 1)], [(H.rx * 1.42, H.ry * 1.42)] * 2, material('bucket', '#C8B48A', 0.85, bump=0.5), sub=2)
    if has('glasses') or has('sport goggles'):
        fc = '#3A86FF' if has('sport goggles') else '#2A1E1A'
        for d in (-1, 1):
            cx, cz = d * H.rx * 0.36, -H.rz * 0.1
            ring = [H.front(cx + math.cos(a) * H.rx * 0.24, cz + math.sin(a) * H.rx * 0.24, H.rx * 0.1)[0] for a in [i / 16 * 2 * math.pi for i in range(17)]]
            strand(ring, [0.0065] * 17, material('frame' + fc, fc, 0.4, coat=0.5))
    if has('eye patch'):
        p, n = H.front(H.rx * 0.36, -H.rz * 0.1, H.rx * 0.06)
        sphere(p, (H.rx * 0.26, H.rx * 0.06, H.rx * 0.25), material('patch', '#1a1414', 0.5), rot=Vector((0, -1, 0)).rotation_difference(n))
        strand([H.point(-1.6, 0.35, 0.01)[0], H.point(-0.6, 0.38, 0.03)[0], H.front(H.rx * 0.36, H.rz * 0.1, H.rx * 0.07)[0], H.point(1.6, -0.05, 0.01)[0]], [0.005] * 4, material('patch', '#1a1414', 0.5))
    if has('headphones'):
        pts = [H.point(th, 0.0 if abs(th) > 1.4 else 1.0 * math.cos(th * 0.9) + 0.3, 0.04)[0] for th in (-1.57, -1.0, -0.5, 0, 0.5, 1.0, 1.57)]
        pts = [H.c + Vector((math.sin(a) * H.rx * 1.12, 0.0, math.cos(a) * H.rz * 1.12)) for a in [(-90 + i * 30) * math.pi / 180 for i in range(7)]]
        strand(pts, [0.012] * 7, material('hp', '#3A3A44', 0.5))
        for d in (-1, 1):
            sphere(H.c + Vector((d * H.rx * 1.08, 0, -0.005)), (0.03, 0.055, 0.065), material('hpc' + accent, accent, 0.5, coat=0.4))
    if has('sweatband') or has('headband'):
        ring = [H.c + Vector((math.sin(a) * H.rx * 1.05, -math.cos(a) * H.ry * 1.06, H.rz * (0.48 + 0.08 * math.cos(a)))) for a in [i / 16 * 2 * math.pi for i in range(17)]]
        strand(ring, [H.rx * 0.08] * 17, material('hb' + accent, accent, 0.8, sheen=0.5, bump=0.6))
    if 'beard' in acc or 'mustache' in acc:
        hc = (sp.get('hair') or ['#4A2E1F'])[0]
        p, n = H.front(0, -H.rz * 0.42, H.rx * 0.02)
        strand([H.front(-H.rx * 0.22, -H.rz * 0.5, 0.004)[0], p, H.front(H.rx * 0.22, -H.rz * 0.5, 0.004)[0]], [0.012, 0.02, 0.012], material('stache' + hc, hc, 0.6))
        if 'beard' in acc:
            pts = [H.point(th, -0.25 - 0.55 * math.cos(th * 0.8), 0.01)[0] for th in (-1.45, -0.9, -0.4, 0, 0.4, 0.9, 1.45)]
            strand(pts, [0.02, 0.035, 0.045, 0.05, 0.045, 0.035, 0.02], material('beard' + hc, hc, 0.6, sheen=0.3))
    return H


# --------------------------------------------------------------- render ---
def setup_scene(sp, view, size, samples, turn, bg):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = not bg
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Punchy'
    except TypeError:
        pass
    world = bpy.data.worlds.new('W')
    sc.world = world
    nt = world.node_tree if world.node_tree else None
    if nt is None:
        world.use_nodes = True
        nt = world.node_tree
    nt.nodes['Background'].inputs[0].default_value = (0.82, 0.85, 0.9, 1)
    nt.nodes['Background'].inputs[1].default_value = 0.55
    adult = sp.get('band') == 'adult'
    tall = 1.75 if adult else 1.12 * PROP['tall']
    cd = bpy.data.cameras.new('cam')
    cd.type = 'ORTHO'
    cd.ortho_scale = tall * 1.06
    cam = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(cam)
    ang = math.radians(turn) + (0 if view == 'front' else math.pi)
    dist = 8
    el = math.radians(4)
    cam.location = (math.sin(ang) * dist * math.cos(el), -math.cos(ang) * dist * math.cos(el), tall * 0.5 + dist * math.sin(el))
    cam.rotation_euler = (math.pi / 2 - el, 0, ang)
    sc.camera = cam
    k = tall

    def area(name, az, elv, size_, energy, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.size = size_ * k
        ld.energy = energy * k * k
        ld.color = color
        ob = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(ob)
        a = ang + math.radians(az)
        r = 4 * k
        ob.location = (math.sin(a) * r * math.cos(math.radians(elv)), -math.cos(a) * r * math.cos(math.radians(elv)), tall * 0.5 + r * math.sin(math.radians(elv)))
        d = Vector((0, 0, tall * 0.55)) - ob.location
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

    area('key', -38, 38, 2.6, 520, (1.0, 0.96, 0.9))
    area('fill', 45, 12, 3.5, 160, (0.9, 0.95, 1.0))
    area('rim', 160, 40, 1.6, 420, (1.0, 0.98, 0.95))
    area('top', 0, 85, 3.0, 120)
    if bg:
        bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
        fl = bpy.context.object
        fl.data.materials.append(material('floor', '#D6DAE2', 0.9))
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 1.6)


def render_one(sp, path, view='front', step=0, size=600, samples=64, turn=0, bg=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _M.clear()
    build(sp, step)
    setup_scene(sp, view, size, samples, turn, bg)
    if os.environ.get('KID_TOON'):
        sys.path.insert(0, str(Path(__file__).parent))
        import toon
        toon.toonify(math.radians(turn) + (0 if view == 'front' else math.pi), line=float(os.environ.get('KID_INK', 0.006)))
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
    for sp in specs:
        for v in opt.get('--views', 'front').split(','):
            for st in [int(x) for x in opt.get('--steps', '0').split(',')]:
                name = f"{sp['id']}-{v}{'' if st == 0 else f'-s{st}'}.png"
                render_one(sp, out / name, v, st, int(opt.get('--size', 600)), int(opt.get('--samples', 64)),
                           float(opt.get('--turn', 0)), opt.get('--bg', '0') == '1')
                print('rendered', name, flush=True)


if __name__ == '__main__':
    main()
