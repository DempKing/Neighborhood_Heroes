"""Modular chibi character kit for Blender 5.x, built from primitives only.

Run:  blender -b -P chibi_kit.py      (or paste into the Text Editor and press Run Script)

Every part is a separate object whose origin sits at the character root (the bottom of the
feet, world origin), so swapping a part is: set its location to (0, 0, 0) and hide the other
variant. The script is idempotent: it deletes everything named "chibi_*" (objects, meshes,
materials, curves, lights, cameras) in its own scene before rebuilding.

Edit CFG below and re-run. All sizes are in metres; the assembled kid is about 1 m tall.
"""
import bpy  # noqa: I001  (bpy first: the standalone bpy module provides bmesh/mathutils)
import bmesh
import math
import random

from mathutils import Euler, Matrix, Vector

# =============================================================================
# CONFIG: every dimension, colour and offset lives here
# =============================================================================
CFG = {
    "scene_name": "chibi_kit_scene",
    "collection": "chibi_kit",
    "output": "/tmp/chibi_kit_preview.png",
    "render": {
        "engine": "CYCLES",          # "CYCLES" works everywhere; "BLENDER_EEVEE" is faster with a GPU
        "samples": 48,
        "resolution": (1920, 1080),
        "denoise": True,
        "view_transform": "Standard",
        "look": "None",
        "background": (0.9, 0.92, 0.95),
        "lights": {"key": 1100, "fill": 450, "rim": 800, "top": 220},
    },
    # mesh density (keeps the assembled character under ~8k triangles)
    "seg": {"head": (22, 12), "small": (10, 6), "tiny": (6, 4),
            "limb": 10, "torso": 16, "hair_cap": (14, 9), "spike": 5, "torus": (16, 5)},
    "colors": {
        "skin": (0.98, 0.76, 0.6),
        "skin_shade": (0.93, 0.66, 0.53),
        "blush": (0.98, 0.55, 0.55),
        "eye": (0.04, 0.035, 0.035),
        "eye_shine": (1.0, 1.0, 1.0),
        "brow": (0.16, 0.11, 0.09),
        "mouth": (0.55, 0.16, 0.15),
        "white": (0.95, 0.95, 0.93),
        "navy": (0.10, 0.17, 0.38),
        "orange": (0.95, 0.42, 0.10),
        "black": (0.05, 0.05, 0.06),
        "gold": (0.85, 0.62, 0.18),
        "red": (0.85, 0.16, 0.14),
        "green": (0.24, 0.58, 0.24),
        "dark_green": (0.08, 0.20, 0.10),
        "grey": (0.45, 0.47, 0.50),
        "shorts": (0.07, 0.07, 0.09),
        "sock": (0.96, 0.96, 0.94),
        "stage": (0.97, 0.97, 0.98),
    },
    "materials": {   # roughness / subsurface per material key (others default to 0.6 / 0)
        "skin": {"roughness": 0.55, "subsurface": 0.12},
        "skin_shade": {"roughness": 0.6, "subsurface": 0.1},
        "eye": {"roughness": 0.08, "coat": 1.0},
        "eye_shine": {"roughness": 0.2, "emission": 1.5},
        "gold": {"roughness": 0.3, "metallic": 0.8},
        "ball_white": {"roughness": 0.45},
    },
    "body": {
        "torso_bottom": 0.25, "torso_top": 0.49, "torso_rx": 0.13, "torso_ry": 0.092,
        "neck_r": 0.05, "neck_top": 0.53,
        "head_r": 0.215, "head_scale": (1.06, 0.97, 1.0), "head_lift": 0.8,   # head centre = neck_top + head_r*lift
        "shoulder_z": 0.455, "shoulder_in": 0.012,
        "arm_r": 0.037, "arm_len": 0.19, "arm_spread_deg": 14.0, "hand_r": 0.043,
        "hip_z": 0.27, "leg_x": 0.058, "leg_r": 0.047, "ankle_z": 0.078,
    },
    "face": {
        "eye_th": 0.43, "eye_ph": -0.12, "eye_size": (0.042, 0.016, 0.054),
        "brow_ph": 0.2, "brow_th": (0.28, 0.56), "brow_r": 0.008,
        "blush_th": 0.62, "blush_ph": -0.34, "blush_size": (0.036, 0.008, 0.022),
        "mouth_ph": -0.42, "mouth_R": 0.028, "mouth_r": 0.0065,
        "nose_ph": -0.26, "nose_r": 0.011,
        "ear_size": (0.032, 0.026, 0.045),
    },
    "hair": [
        {"name": "chibi_hair_01", "label": "spiky swoop", "color": (0.06, 0.06, 0.08), "style": "spiky", "seed": 3},
        {"name": "chibi_hair_02", "label": "messy crop", "color": (0.36, 0.20, 0.10), "style": "messy", "seed": 7},
        {"name": "chibi_hair_03", "label": "side part", "color": (0.42, 0.20, 0.66), "style": "sidepart", "seed": 11},
    ],
    "jerseys": [
        {"name": "chibi_jersey_home", "body": "white", "sleeve": "navy", "trim": "orange", "number": "navy"},
        {"name": "chibi_jersey_away", "body": "navy", "sleeve": "white", "trim": "orange", "number": "white"},
        {"name": "chibi_jersey_club", "body": "black", "sleeve": "black", "trim": "gold", "number": "gold"},
    ],
    "jersey": {"pad": 0.014, "sleeve_len": 0.085, "number": "07", "number_size": 0.085, "number_z": 0.37},
    "shorts": {"name": "chibi_shorts", "color": "shorts", "stripe": "white", "pad": 0.008, "length": 0.095},
    "shoes": [
        {"name": "chibi_shoes_classic", "upper": "navy", "sole": "white", "accent": "orange", "lugs": False},
        {"name": "chibi_shoes_trail", "upper": "green", "sole": "dark_green", "accent": "black", "lugs": True},
    ],
    "shoe": {"length": 0.17, "width": 0.098, "sole_h": 0.03, "upper_h": 0.055, "toe_out": 0.02},
    "accessories": ["cap", "glasses", "scarf", "ball", "backpack", "medal", "crown"],
    # assembled default outfit (the centre character)
    "default": {"hair": "chibi_hair_01", "jersey": "chibi_jersey_home", "shoes": "chibi_shoes_classic"},
    # kit layout: object name -> (x, z) target centre in the front view; variants yaw toward the camera
    "layout": {
        "side_view_x": 0.62,
        "float_yaw_deg": 24.0,
        "slots": {
            "chibi_hair_02": (-1.45, 1.2), "chibi_hair_03": (-0.85, 1.2),
            "chibi_shoes_trail": (-1.15, 0.55),
            "chibi_jersey_away": (1.3, 1.15), "chibi_jersey_club": (1.75, 1.15),
            "chibi_shorts_spare": (1.52, 0.55),
            "chibi_acc_cap": (-1.68, -0.27), "chibi_acc_glasses": (-1.12, -0.27), "chibi_acc_scarf": (-0.56, -0.27),
            "chibi_acc_ball": (0.0, -0.27), "chibi_acc_backpack": (0.56, -0.27), "chibi_acc_medal": (1.12, -0.27),
            "chibi_acc_crown": (1.68, -0.27),
        },
        "camera": {"ortho_scale": 3.9, "center_z": 0.55, "elevation_deg": 6.0},
    },
}

C = CFG["colors"]
B = CFG["body"]
SEG = CFG["seg"]


# =============================================================================
# CLEANUP (idempotent)
# =============================================================================
def get_scene():
    sc = bpy.data.scenes.get(CFG["scene_name"]) or bpy.data.scenes.new(CFG["scene_name"])
    for ob in list(sc.objects):
        if ob.name.startswith("chibi_"):
            bpy.data.objects.remove(ob, do_unlink=True)
    for ob in list(bpy.data.objects):
        if ob.name.startswith("chibi_"):
            bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.lights, bpy.data.cameras):
        for d in list(coll):
            if d.name.startswith("chibi_") and d.users == 0:
                coll.remove(d)
    old = bpy.data.collections.get(CFG["collection"])
    if old:
        bpy.data.collections.remove(old)
    kit = bpy.data.collections.new(CFG["collection"])
    sc.collection.children.link(kit)
    return sc, kit


# =============================================================================
# MATERIALS
# =============================================================================
_MATS = {}


def to_linear(c):
    """CFG colours are sRGB (what a colour picker shows); shaders want linear."""
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def mat(key, color=None):
    """Principled BSDF material keyed by colour name (or explicit key + colour)."""
    if key in _MATS:
        return _MATS[key]
    col = to_linear(color if color is not None else C[key])
    m = bpy.data.materials.new("chibi_mat_" + key)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    opt = CFG["materials"].get(key, {})
    p.inputs["Base Color"].default_value = (*col, 1.0)
    p.inputs["Roughness"].default_value = opt.get("roughness", 0.6)
    p.inputs["Metallic"].default_value = opt.get("metallic", 0.0)
    if opt.get("subsurface"):
        p.inputs["Subsurface Weight"].default_value = opt["subsurface"]
        p.inputs["Subsurface Radius"].default_value = (1.0, 0.4, 0.25)
        p.inputs["Subsurface Scale"].default_value = 0.02
    if opt.get("coat"):
        p.inputs["Coat Weight"].default_value = opt["coat"]
        p.inputs["Coat Roughness"].default_value = 0.05
    if opt.get("emission"):
        p.inputs["Emission Color"].default_value = (*col, 1.0)
        p.inputs["Emission Strength"].default_value = opt["emission"]
    m.diffuse_color = (*col, 1.0)
    _MATS[key] = m
    return m


# =============================================================================
# PART BUILDER: accumulates primitives into one mesh object
# =============================================================================
def mtx(loc=(0, 0, 0), rot=None, scale=(1, 1, 1)):
    if rot is None:
        R = Matrix.Identity(4)
    elif isinstance(rot, Matrix):
        R = rot.to_4x4()
    else:
        R = Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
    S = Matrix.Diagonal((*scale, 1.0))
    return Matrix.Translation(Vector(loc)) @ R @ S


def align_z(direction):
    """Rotation matrix taking +Z onto `direction`."""
    return Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized()).to_matrix().to_4x4()


class Part:
    def __init__(self, name):
        self.name = name
        self.verts, self.faces, self.fmat, self.fsmooth, self.mats = [], [], [], [], []

    def _mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _take(self, bm, m, smooth, matrix=None, keep=None):
        if matrix is not None:
            bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts)
        if keep is not None:
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context="VERTS")
        off = len(self.verts)
        bm.verts.index_update()
        self.verts += [v.co.copy() for v in bm.verts]
        mi = self._mi(m)
        for f in bm.faces:
            self.faces.append([off + v.index for v in f.verts])
            self.fmat.append(mi)
            self.fsmooth.append(smooth)
        bm.free()

    # --- primitives -----------------------------------------------------------
    def sphere(self, loc, r, m, seg=None, rot=None, smooth=True, keep=None):
        u, v = seg or SEG["small"]
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
        rr = r if isinstance(r, (tuple, list)) else (r, r, r)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*rr, 1.0)), verts=bm.verts)
        if keep is not None:  # keep() is evaluated in the sphere's local, scaled frame
            bmesh.ops.delete(bm, geom=[vv for vv in bm.verts if not keep(vv.co)], context="VERTS")
        self._take(bm, m, smooth, mtx(loc, rot))

    def ico(self, loc, r, m, sub=2, smooth=False):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        self._take(bm, m, smooth, mtx(loc))

    def cyl(self, p0, p1, r0, m, r1=None, seg=None, smooth=True, scale_xy=(1, 1), cap=True):
        p0, p1 = Vector(p0), Vector(p1)
        d = p1 - p0
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg or SEG["limb"],
                              radius1=r0, radius2=r1 if r1 is not None else r0, depth=d.length)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((scale_xy[0], scale_xy[1], 1, 1)), verts=bm.verts)
        self._take(bm, m, smooth, Matrix.Translation((p0 + p1) / 2) @ align_z(d))

    def capsule(self, p0, p1, r, m, seg=None, r1=None):
        r1 = r if r1 is None else r1
        s = seg or SEG["limb"]
        self.cyl(p0, p1, r, m, r1=r1, seg=s, cap=False)
        self.sphere(p0, r, m, (s, max(6, s // 2 + 1)))
        self.sphere(p1, r1, m, (s, max(6, s // 2 + 1)))

    def cone(self, base, tip, r, m, seg=None, smooth=False):
        self.cyl(base, tip, r, m, r1=0.0, seg=seg or SEG["spike"], smooth=smooth)

    def cube(self, loc, size, m, bevel=0.0, bseg=2, rot=None, smooth=True):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*size, 1.0)), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type="OFFSET", segments=bseg,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
        self._take(bm, m, smooth, mtx(loc, rot))

    def torus(self, loc, R, r, m, seg=None, arc=(0.0, 360.0), rot=None, scale=(1, 1, 1), smooth=True):
        """Ring in the local XY plane; arc in degrees (partial rings are open)."""
        su, sv = seg or SEG["torus"]
        full = abs(arc[1] - arc[0]) >= 359.9
        n_u = su if full else su + 1
        bm = bmesh.new()
        rows = []
        for i in range(n_u):
            a = math.radians(arc[0] + (arc[1] - arc[0]) * i / (su if not full else su))
            ca, sa = math.cos(a), math.sin(a)
            row = []
            for j in range(sv):
                b = 2 * math.pi * j / sv
                rr = R + r * math.cos(b)
                row.append(bm.verts.new((rr * ca * scale[0], rr * sa * scale[1], r * math.sin(b) * scale[2])))
            rows.append(row)
        for i in range(n_u if full else n_u - 1):
            a_, b_ = rows[i], rows[(i + 1) % n_u]
            for j in range(sv):
                bm.faces.new((a_[j], b_[j], b_[(j + 1) % sv], a_[(j + 1) % sv]))
        if not full:
            for row in (rows[0], rows[-1]):
                bm.faces.new(row)
        self._take(bm, m, smooth, mtx(loc, rot))

    def text(self, body, loc, size, m, depth=0.004, rot=(90, 0, 0)):
        sc = bpy.context.scene   # evaluate in the active scene (a fresh scene has no depsgraph yet)
        cu = bpy.data.curves.new("chibi_tmp_text", "FONT")
        cu.body = body
        cu.size = size
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        cu.extrude = depth
        cu.resolution_u = 2
        ob = bpy.data.objects.new("chibi_tmp_text", cu)
        sc.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bm = bmesh.new()
        bm.from_mesh(me)
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.curves.remove(cu)
        bpy.data.meshes.remove(me)
        self._take(bm, m, False, mtx(loc, rot))

    # --- finish ---------------------------------------------------------------
    def build(self, kit):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        for mm in self.mats:
            me.materials.append(mm)
        me.polygons.foreach_set("material_index", self.fmat)
        me.polygons.foreach_set("use_smooth", self.fsmooth)
        me.validate()
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        kit.objects.link(ob)
        return ob


# =============================================================================
# SHARED GEOMETRY HELPERS
# =============================================================================
def head_frame():
    r = B["head_r"]
    sx, sy, sz = B["head_scale"]
    c = Vector((0.0, 0.0, B["neck_top"] + r * B["head_lift"]))
    return c, Vector((r * sx, r * sy, r * sz))


def head_point(th, ph, out=0.0):
    """Point and normal on the head ellipsoid. th: around Z from the front (+ = character's left), ph: up."""
    c, R = head_frame()
    p = Vector((R.x * math.sin(th) * math.cos(ph), -R.y * math.cos(th) * math.cos(ph), R.z * math.sin(ph)))
    n = Vector((p.x / R.x ** 2, p.y / R.y ** 2, p.z / R.z ** 2)).normalized()
    return c + p + n * out, n


def face_rot(n):
    """Rotation taking local -Y (the 'front' of flattened face features) onto normal n."""
    return Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()


def arm_points(side):
    a = math.radians(B["arm_spread_deg"])
    sh = Vector((side * (B["torso_rx"] - B["shoulder_in"]), 0.0, B["shoulder_z"]))
    d = Vector((side * math.sin(a), 0.0, -math.cos(a)))
    return sh, d, sh + d * B["arm_len"]


def torso_shape(part, m, pad, z0, z1, seg=None):
    """Rounded chibi torso: slightly tapered elliptical tube with soft domed ends."""
    rx, ry = B["torso_rx"] + pad, B["torso_ry"] + pad
    s = seg or SEG["torso"]
    part.cyl((0, 0, z0 + 0.03), (0, 0, z1 - 0.035), 1.0, m, r1=0.93, seg=s, scale_xy=(rx, ry), cap=False)
    part.sphere((0, 0, z0 + 0.03), (rx, ry, 0.05), m, (s, 7))
    part.sphere((0, 0, z1 - 0.035), (rx * 0.93, ry * 0.93, 0.055), m, (s, 7))


# =============================================================================
# PARTS
# =============================================================================
def build_body(kit):
    p = Part("chibi_body")
    sk = mat("skin")
    torso_shape(p, sk, 0.0, B["torso_bottom"], B["torso_top"])
    c, R = head_frame()
    p.cyl((0, 0, B["torso_top"] - 0.04), (0, 0, c.z - R.z * 0.6), B["neck_r"], sk, seg=SEG["limb"])
    return p.build(kit)


def build_head(kit):
    p = Part("chibi_head")
    F = CFG["face"]
    sk, eye, shine = mat("skin"), mat("eye"), mat("eye_shine")
    c, R = head_frame()
    # head: a sphere with a slightly fuller cheek/jaw
    p.sphere(c, tuple(R), sk, SEG["head"])
    for s in (-1, 1):
        q, n = head_point(s * 0.55, -0.42, -0.03)
        p.sphere(q, (0.07, 0.06, 0.06), sk, SEG["tiny"])
        q, n = head_point(s * math.pi / 2, -0.05, -0.006)
        p.sphere(q, F["ear_size"], sk, SEG["small"])
        # eyes: glossy dark ovals following the face curve, with two catchlights
        q, n = head_point(s * F["eye_th"], F["eye_ph"], -0.006)
        p.sphere(q, F["eye_size"], eye, SEG["small"], rot=face_rot(n))
        up = Vector((0, 0, 1))
        side = n.cross(up).normalized() * s
        p.sphere(q + n * 0.012 + up * 0.02 - side * 0.012, 0.012, shine, SEG["tiny"])
        p.sphere(q + n * 0.011 - up * 0.018 + side * 0.012, 0.0055, shine, SEG["tiny"])
        # brows
        a0, _ = head_point(s * F["brow_th"][0], F["brow_ph"], 0.006)
        a1, _ = head_point(s * F["brow_th"][1], F["brow_ph"] + 0.03, 0.006)
        p.capsule(a0, a1, F["brow_r"], mat("brow"), seg=6)
        # blush
        q, n = head_point(s * F["blush_th"], F["blush_ph"], -0.004)
        p.sphere(q, F["blush_size"], mat("blush"), SEG["tiny"], rot=face_rot(n))
    q, n = head_point(0, F["nose_ph"], -0.004)
    p.sphere(q, F["nose_r"], mat("skin_shade"), SEG["tiny"])
    q, n = head_point(0, F["mouth_ph"], 0.0)
    Rm = F["mouth_R"]
    p.torus(q + Vector((0, 0, Rm * 0.55)), Rm, F["mouth_r"], mat("mouth"), seg=(12, 6), arc=(205, 335),
            rot=face_rot(n) @ mtx(rot=(90, 0, 0)))
    return p.build(kit)


def hair_cap(p, m, front=0.18, back=-0.55, grow=1.07):
    """Low-poly scalp shell: the head ellipsoid cut along a hairline (high at the front, low at the back)."""
    c, R = head_frame()

    def keep(v):
        yn = v.y / (R.y * grow)          # -1 front .. +1 back
        line = front + (back - front) * (yn + 1) / 2
        return v.z / (R.z * grow) > line
    p.sphere(c + Vector((0, 0.006, 0.006)), tuple(x * grow for x in R), m, SEG["hair_cap"], smooth=False, keep=keep)


def spike(p, m, th, ph, length, radius, lean=(0, 0, 0), out_w=1.0, up_w=0.6):
    base, n = head_point(th, ph, -0.01)
    d = (n * out_w + Vector((0, 0, up_w)) + Vector(lean)).normalized()
    p.cone(base, base + d * length, radius, m)


def build_hair(kit, spec):
    p = Part(spec["name"])
    m = mat("hair_" + spec["name"], spec["color"])
    rnd = random.Random(spec["seed"])
    style = spec["style"]
    if style == "spiky":          # spiky swoop: tall back/top spikes, fringe swept to one side
        hair_cap(p, m, 0.22, -0.5)
        for i in range(16):
            th = -2.6 + 5.2 * i / 15
            ph = rnd.uniform(0.45, 1.0)
            spike(p, m, th, ph, rnd.uniform(0.13, 0.19), rnd.uniform(0.06, 0.075),
                  lean=(0, 0.35, 0.15), up_w=0.9)
        for i in range(5):  # crown
            spike(p, m, rnd.uniform(-1.2, 1.6), rnd.uniform(1.15, 1.45), rnd.uniform(0.1, 0.14), 0.07,
                  lean=(0, 0.3, 0.4), up_w=1.0)
        for i in range(6):
            t = i / 5
            spike(p, m, -0.7 + 1.3 * t, 0.42 + rnd.uniform(-0.03, 0.04), rnd.uniform(0.12, 0.15), 0.06,
                  lean=(0.55, -0.15, -0.9), out_w=0.7, up_w=0.0)
        for s in (-1, 1):
            for k in range(3):
                spike(p, m, s * (1.2 + 0.35 * k), 0.15, 0.11, 0.055, lean=(0, 0.2, -1.0), out_w=0.6, up_w=0.0)
    elif style == "messy":        # messy crop: many short tufts pointing every which way
        hair_cap(p, m, 0.25, -0.45)
        for i in range(30):
            th = rnd.uniform(-math.pi, math.pi)
            ph = rnd.uniform(0.25, 1.35)
            if abs(th) < 0.9 and ph < 0.45:
                continue
            spike(p, m, th, ph, rnd.uniform(0.07, 0.11), rnd.uniform(0.05, 0.065),
                  lean=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.2)), up_w=0.3)
        for i in range(7):
            th = -0.85 + 1.7 * i / 6
            spike(p, m, th, 0.4, rnd.uniform(0.09, 0.12), 0.055, lean=(rnd.uniform(-0.3, 0.3), -0.2, -1.0),
                  out_w=0.5, up_w=0.0)
    else:                         # side part: big locks swept from a part line toward one side
        hair_cap(p, m, 0.2, -0.6, grow=1.09)
        part_th = 0.45
        for i in range(9):
            t = i / 8
            base, n = head_point(part_th - 0.05 * i, 1.05 - 0.5 * t, -0.005)
            tip, _ = head_point(-0.4 - 1.4 * t, 0.25 - 0.1 * t, 0.045)
            p.cone(base, tip, 0.075 - 0.003 * i, m)
        for i in range(6):
            base, n = head_point(part_th + 0.15 + 0.32 * i, 1.0 - 0.06 * i, -0.005)
            tip, _ = head_point(part_th + 0.55 + 0.32 * i, 0.15, 0.04)
            p.cone(base, tip, 0.07, m)
        for i in range(8):
            th = math.pi - 1.4 + 2.8 * i / 7
            base, n = head_point(th, 0.9, 0.0)
            tip, _ = head_point(th, -0.35, 0.03)
            p.cone(base, tip, 0.075, m)
    return p.build(kit)


def build_arm(kit, side):
    p = Part("chibi_arm_" + ("L" if side > 0 else "R"))
    sk = mat("skin")
    sh, d, wr = arm_points(side)
    p.capsule(sh, wr, B["arm_r"], sk, r1=B["arm_r"] * 0.92)
    hc = wr + d * B["hand_r"] * 0.8
    p.sphere(hc, (B["hand_r"], B["hand_r"] * 0.8, B["hand_r"] * 1.05), sk, SEG["small"])
    p.sphere(hc + Vector((-side * B["hand_r"] * 0.7, -B["hand_r"] * 0.45, B["hand_r"] * 0.15)),
             B["hand_r"] * 0.38, sk, SEG["tiny"])
    return p.build(kit)


def build_leg(kit, side):
    p = Part("chibi_leg_" + ("L" if side > 0 else "R"))
    x = side * B["leg_x"]
    p.capsule((x, 0, B["hip_z"]), (x, 0, B["ankle_z"]), B["leg_r"], mat("skin"))
    # sock with a ribbed band
    p.cyl((x, 0, B["ankle_z"] - 0.01), (x, 0, B["ankle_z"] + 0.055), B["leg_r"] + 0.005, mat("sock"))
    p.torus((x, 0, B["ankle_z"] + 0.05), B["leg_r"] + 0.006, 0.006, mat("sock"), seg=(16, 5))
    return p.build(kit)


def build_jersey(kit, spec):
    J = CFG["jersey"]
    p = Part(spec["name"])
    mb, ms, mt, mn = mat(spec["body"]), mat(spec["sleeve"]), mat(spec["trim"]), mat(spec["number"])
    pad = J["pad"]
    torso_shape(p, mb, pad, B["torso_bottom"] + 0.015, B["torso_top"] + 0.012)
    # V-neck collar + hem trim
    c, R = head_frame()
    p.torus((0, -0.004, B["torso_top"] - 0.012), B["neck_r"] + 0.012, 0.011, mt, rot=(-12, 0, 0),
            scale=(1.15, 1.0, 1.0))
    for s in (-1, 1):  # V notch strokes
        a = Vector((s * 0.05, -(B["torso_ry"] + pad) * 0.78, B["torso_top"] - 0.02))
        b = Vector((0.0, -(B["torso_ry"] + pad) * 0.98, B["torso_top"] - 0.075))
        p.capsule(a, b, 0.009, mt, seg=6)
    # sleeves (raglan colour) with trim cuffs
    for s in (-1, 1):
        sh, d, wr = arm_points(s)
        end = sh + d * J["sleeve_len"]
        p.sphere(sh + Vector((-s * 0.01, 0, 0.004)), B["arm_r"] + 0.024, ms, SEG["small"])
        p.cyl(sh, end, B["arm_r"] + 0.022, ms, r1=B["arm_r"] + 0.019)
        p.torus(end, B["arm_r"] + 0.019, 0.007, mt, seg=(16, 5), rot=align_z(d))
    p.text(J["number"], (0, -(B["torso_ry"] + pad) - 0.004, J["number_z"]), J["number_size"], mn, depth=0.0)
    return p.build(kit)


def build_shorts(kit, name="chibi_shorts"):
    S = CFG["shorts"]
    p = Part(name)
    m, ms = mat(S["color"]), mat(S["stripe"])
    pad = S["pad"]
    rx, ry = B["torso_rx"] + pad, B["torso_ry"] + pad
    top = B["torso_bottom"] + 0.06
    p.cyl((0, 0, B["hip_z"] - 0.02), (0, 0, top), 1.0, m, seg=SEG["torso"], scale_xy=(rx, ry), cap=False)
    p.sphere((0, 0, B["hip_z"] - 0.02), (rx, ry, 0.05), m, (SEG["torso"], 7))
    p.torus((0, 0, top), 1.0, 0.012, m, seg=(SEG["torso"], 5), scale=(rx, ry, 1.0))
    for s in (-1, 1):
        x = s * B["leg_x"]
        bot = B["hip_z"] - S["length"]
        p.cyl((x, 0, B["hip_z"]), (x * 1.08, 0, bot), B["leg_r"] + 0.022, m, r1=B["leg_r"] + 0.026)
        p.torus((x * 1.08, 0, bot), B["leg_r"] + 0.026, 0.006, m, seg=(16, 5))
        p.capsule((s * (rx + 0.002), 0, top - 0.01), (s * (B["leg_x"] + B["leg_r"] + 0.027), 0, bot + 0.01), 0.006, ms, seg=6)
    return p.build(kit)


def build_shoes(kit, spec):
    Sh = CFG["shoe"]
    p = Part(spec["name"])
    mu, ms, ma = mat(spec["upper"]), mat(spec["sole"]), mat(spec["accent"])
    L, W = Sh["length"], Sh["width"]
    for s in (-1, 1):
        x = s * B["leg_x"] * 1.05
        y = -Sh["toe_out"]
        p.cube((x, y, Sh["sole_h"] / 2), (W, L, Sh["sole_h"]), ms, bevel=0.012, bseg=2)
        p.sphere((x, y + 0.008, Sh["sole_h"] + Sh["upper_h"] * 0.42), (W * 0.47, L * 0.47, Sh["upper_h"]), mu, SEG["small"])
        p.sphere((x, y - L * 0.3, Sh["sole_h"] + 0.012), (W * 0.42, L * 0.2, 0.03), ms, SEG["small"])     # toe cap
        p.torus((x, 0.008, Sh["sole_h"] + Sh["upper_h"] * 0.78), B["leg_r"] + 0.008, 0.01, ma, seg=(14, 5))  # collar
        for k in range(3):                                                                                       # laces
            p.cube((x, y - 0.03 - k * 0.02, Sh["sole_h"] + Sh["upper_h"] * 0.8 - k * 0.011), (W * 0.42, 0.008, 0.008), ms, bevel=0.003, bseg=1)
        p.torus((x + s * W * 0.47, y + 0.01, Sh["sole_h"] + 0.028), 0.035, 0.0055, ma, seg=(12, 5), arc=(190, 350),
                rot=(0, 90, 0), scale=(1.0, 1.6, 1.0))                                                           # side swoosh
        if spec["lugs"]:
            for i in range(4):
                for j in (-1, 1):
                    p.cube((x + j * W * 0.25, y - L * 0.36 + i * L * 0.24, -0.004), (0.028, 0.03, 0.01), ma, bevel=0.003, bseg=1)
    return p.build(kit)


def build_accessory(kit, kind):
    p = Part("chibi_acc_" + kind)
    c, R = head_frame()
    if kind == "cap":
        g = 1.13
        p.sphere(c + Vector((0, 0.01, 0.02)), (R.x * g, R.y * g, R.z * g), mat("navy"), (20, 12),
                 keep=lambda v: v.z > -1e-4)
        rim = 0.02                                   # the crown is cut flat at this height above the head centre
        p.cyl(c + Vector((0, -R.y * 0.95, rim)), c + Vector((0, -R.y * 0.95, rim + 0.009)), 0.13, mat("navy"), seg=20,
              scale_xy=(0.9, 0.85))
        p.sphere(c + Vector((0, 0.01, R.z * g + 0.025)), 0.018, mat("white"), SEG["tiny"])
    elif kind == "glasses":
        mg = mat("black")
        for s in (-1, 1):
            q, n = head_point(s * CFG["face"]["eye_th"], CFG["face"]["eye_ph"], 0.022)
            p.torus(q, 0.05, 0.0065, mg, seg=(20, 6), rot=(90, 0, 0))
            e, _ = head_point(s * 1.35, CFG["face"]["eye_ph"] + 0.08, 0.01)
            p.capsule(q + Vector((s * 0.05, 0, 0)), e, 0.005, mg, seg=6)
        a, _ = head_point(-0.18, CFG["face"]["eye_ph"] + 0.05, 0.03)
        b, _ = head_point(0.18, CFG["face"]["eye_ph"] + 0.05, 0.03)
        p.capsule(a, b, 0.005, mg, seg=6)
    elif kind == "scarf":
        mr = mat("red")
        z = B["torso_top"] - 0.005
        p.torus((0, 0, z), B["neck_r"] + 0.03, 0.028, mr, seg=(20, 8), scale=(1.15, 1.0, 1.0))
        p.cube((0.04, -B["torso_ry"] - 0.04, z - 0.09), (0.05, 0.022, 0.15), mr, bevel=0.01, rot=(8, 0, -8))
        p.cube((0.01, -B["torso_ry"] - 0.05, z - 0.07), (0.05, 0.022, 0.11), mat("white"), bevel=0.01, rot=(-4, 0, 14))
    elif kind == "ball":
        r = 0.11
        cen = Vector((0.0, -0.32, r))
        p.ico(cen, r, mat("ball_white", C["white"]), sub=2)
        phi = (1 + 5 ** 0.5) / 2
        for v in [(0, 1, phi), (0, -1, phi), (0, 1, -phi), (0, -1, -phi), (1, phi, 0), (-1, phi, 0), (1, -phi, 0),
                  (-1, -phi, 0), (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1)]:
            n = Vector(v).normalized()
            p.sphere(cen + n * r * 0.96, (0.04, 0.04, 0.012), mat("black"), SEG["tiny"],
                     rot=Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4(), smooth=False)
    elif kind == "backpack":
        mb, mo = mat("navy"), mat("orange")
        y = B["torso_ry"] + 0.07
        p.cube((0, y, 0.37), (0.2, 0.1, 0.22), mb, bevel=0.03, bseg=3)
        p.cube((0, y + 0.055, 0.33), (0.13, 0.03, 0.1), mb, bevel=0.012, bseg=2)
        p.cube((0, y + 0.072, 0.37), (0.1, 0.006, 0.01), mo, bevel=0.002, bseg=1)
        for s in (-1, 1):
            p.torus((s * 0.075, 0.0, B["shoulder_z"] - 0.09), B["torso_ry"] + 0.025, 0.012, mb, seg=(16, 5),
                    arc=(75, 285), rot=(0, 90, 0), scale=(1.45, 1.0, 1.0))
    elif kind == "medal":
        mg = mat("gold")
        z = B["torso_top"] - 0.03
        p.torus((0, -0.012, z), B["neck_r"] + 0.032, 0.007, mat("navy"), seg=(20, 5), rot=(-12, 0, 0), scale=(1.25, 1.1, 1.0))
        for s in (-1, 1):
            p.cube((s * 0.022, -B["torso_ry"] - 0.03, z - 0.06), (0.025, 0.008, 0.08), mat("navy"), bevel=0.003, rot=(0, s * 20, 0))
        cen = Vector((0, -B["torso_ry"] - 0.035, z - 0.115))
        p.cyl(cen + Vector((0, 0.006, 0)), cen - Vector((0, 0.006, 0)), 0.04, mg, seg=20)
        p.cone(cen - Vector((0, 0.006, 0)), cen - Vector((0, 0.018, 0)), 0.024, mg, seg=5)
    elif kind == "crown":
        mg = mat("gold")
        z = c.z + R.z * 0.9
        p.cyl((0, 0, z), (0, 0, z + 0.05), 0.11, mg, seg=20, cap=False, smooth=False)
        p.torus((0, 0, z), 0.11, 0.008, mg, seg=(20, 5), smooth=False)
        for i in range(5):
            a = i / 5 * math.tau
            base = Vector((math.sin(a) * 0.11, -math.cos(a) * 0.11, z + 0.045))
            p.cone(base, base + Vector((0, 0, 0.07)), 0.03, mg, seg=4)
            p.sphere(base + Vector((0, 0, 0.075)), 0.011, mg, SEG["tiny"])
            p.sphere(Vector((math.sin(a) * 0.112, -math.cos(a) * 0.112, z + 0.025)), 0.012, mat("red"), SEG["tiny"])
    return p.build(kit)


# =============================================================================
# LAYOUT, LIGHTS, CAMERA, RENDER
# =============================================================================
def centre_local(ob):
    pts = [Vector(v) for v in ob.bound_box]
    return sum(pts, Vector()) / 8


def float_to(ob, x, z, yaw_deg):
    ob.rotation_euler = (0, 0, math.radians(yaw_deg))
    cw = ob.rotation_euler.to_matrix() @ centre_local(ob)
    ob.location = Vector((x, 0.0, z)) - Vector((cw.x, 0.0, cw.z))


def tri_count(objs):
    n = 0
    for ob in objs:
        ob.data.calc_loop_triangles()
        n += len(ob.data.loop_triangles)
    return n


def setup_render(sc, kit):
    Rc = CFG["render"]
    sc.render.engine = Rc["engine"]
    if Rc["engine"] == "CYCLES":
        sc.cycles.samples = Rc["samples"]
        sc.cycles.use_denoising = Rc["denoise"]
        sc.cycles.device = "CPU"
    sc.render.resolution_x, sc.render.resolution_y = Rc["resolution"]
    sc.render.film_transparent = False
    sc.view_settings.view_transform = Rc["view_transform"]
    try:
        sc.view_settings.look = Rc["look"]
    except TypeError:
        pass
    w = bpy.data.worlds.get("chibi_world") or bpy.data.worlds.new("chibi_world")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*to_linear(Rc["background"]), 1.0)
    bg.inputs["Strength"].default_value = 1.0
    Lc = CFG["layout"]["camera"]
    cam_d = bpy.data.cameras.new("chibi_camera")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = Lc["ortho_scale"]
    cam = bpy.data.objects.new("chibi_camera", cam_d)
    kit.objects.link(cam)
    el = math.radians(Lc["elevation_deg"])
    cam.location = (0.0, -12 * math.cos(el), Lc["center_z"] + 12 * math.sin(el))
    cam.rotation_euler = (math.pi / 2 - el, 0, 0)
    sc.camera = cam
    tgt = Vector((0, 0, 0.5))

    def area(name, az, elv, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new("chibi_light_" + name, "AREA")
        ld.energy, ld.size, ld.color = energy, size, color
        ob = bpy.data.objects.new("chibi_light_" + name, ld)
        kit.objects.link(ob)
        a, e = math.radians(az), math.radians(elv)
        ob.location = tgt + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * 6
        ob.rotation_euler = (tgt - ob.location).to_track_quat("-Z", "Y").to_euler()
    E = Rc["lights"]
    area("key", -35, 40, E["key"], 4.0, (1.0, 0.96, 0.9))
    area("fill", 45, 15, E["fill"], 5.0, (0.9, 0.95, 1.0))
    area("rim", 170, 45, E["rim"], 3.0)
    area("top", 0, 88, E["top"], 5.0)


def main():
    sc, kit = get_scene()
    _MATS.clear()
    built = {}
    built["chibi_body"] = build_body(kit)
    built["chibi_head"] = build_head(kit)
    for spec in CFG["hair"]:
        built[spec["name"]] = build_hair(kit, spec)
    for s in (1, -1):
        ob = build_arm(kit, s)
        built[ob.name] = ob
        ob = build_leg(kit, s)
        built[ob.name] = ob
    for spec in CFG["jerseys"]:
        built[spec["name"]] = build_jersey(kit, spec)
    built["chibi_shorts"] = build_shorts(kit)
    built["chibi_shorts_spare"] = build_shorts(kit, "chibi_shorts_spare")
    for spec in CFG["shoes"]:
        built[spec["name"]] = build_shoes(kit, spec)
    for kind in CFG["accessories"]:
        ob = build_accessory(kit, kind)
        built[ob.name] = ob

    D = CFG["default"]
    assembled = [built[n] for n in ("chibi_body", "chibi_head", "chibi_arm_L", "chibi_arm_R", "chibi_leg_L", "chibi_leg_R",
                                    "chibi_shorts", D["hair"], D["jersey"], D["shoes"])]
    print("chibi kit: assembled character = %d triangles" % tri_count(assembled))

    # stage disc under the main character
    st = Part("chibi_stage")
    sx = CFG["layout"]["side_view_x"]
    st.cyl((sx / 2, 0, -0.02), (sx / 2, 0, -0.001), 0.36, mat("stage"), seg=48, scale_xy=(1.0 + sx / 0.72, 1.0))
    st.build(kit)

    # side view: linked duplicates of the assembled character, turned 90 degrees
    L = CFG["layout"]
    piv = bpy.data.objects.new("chibi_view_side", None)
    kit.objects.link(piv)
    piv.location = (L["side_view_x"], 0, 0)
    piv.rotation_euler = (0, 0, math.radians(90))
    for ob in assembled:
        dup = ob.copy()
        dup.name = "chibi_view_side_" + ob.name[6:]
        kit.objects.link(dup)
        dup.parent = piv
    # float the variants around the character
    for name, (x, z) in L["slots"].items():
        if name in built:
            float_to(built[name], x, z, L["float_yaw_deg"])
    # anything not worn and not slotted (e.g. an extra variant added in CFG) goes on a spare row
    used = {o.name for o in assembled} | set(L["slots"])
    spare = [o for n, o in built.items() if n not in used]
    for i, ob in enumerate(spare):
        float_to(ob, -1.9 + i * 0.6, 1.85, L["float_yaw_deg"])

    setup_render(sc, kit)
    sc.render.filepath = CFG["output"]
    sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True, scene=sc.name)
    print("chibi kit: preview written to", CFG["output"])


if __name__ == "__main__":
    main()
