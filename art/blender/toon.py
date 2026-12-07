"""Cartoon look for any built scene: flat cel shading (two tones from a fixed light) plus ink outlines.

Shading is emission driven by the surface normal, so lamps don't matter and every frame
gets the same crisp light/shadow split. Outlines use the inverted-hull trick (a flipped,
slightly larger shell that only shows around silhouettes), which Cycles renders reliably.
"""
import bpy  # noqa: I001
import math

from mathutils import Vector

INK = (0.035, 0.02, 0.02, 1.0)


def _base_source(p):
    inp = p.inputs['Base Color']
    if inp.is_linked:
        return inp.links[0].from_socket
    return tuple(inp.default_value)


def toon_material(m, light, shadow_tint=(0.74, 0.7, 0.86), rim=True):
    if m is None or not m.use_nodes or m.get('toon'):
        return
    N, L = m.node_tree.nodes, m.node_tree.links
    p = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None)
    out = next((n for n in N if n.type == 'OUTPUT_MATERIAL'), None)
    if p is None or out is None:
        return
    emit_strength = p.inputs['Emission Strength'].default_value
    alpha = p.inputs['Alpha'].default_value
    src = _base_source(p)
    geo = N.new('ShaderNodeNewGeometry')
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = light
    L.new(geo.outputs['Normal'], dot.inputs[0])
    ramp = N.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.interpolation = 'EASE'
    cr.elements[0].position = 0.12
    cr.elements[0].color = (*shadow_tint, 1)
    cr.elements[1].position = 0.17
    cr.elements[1].color = (1, 1, 1, 1)
    hi = cr.elements.new(0.93)
    hi.color = (1, 1, 1, 1)
    hi2 = cr.elements.new(0.985)
    hi2.color = (1.1, 1.1, 1.1, 1)
    bias = N.new('ShaderNodeMath')
    bias.operation = 'ADD'
    bias.inputs[1].default_value = 0.3
    L.new(dot.outputs['Value'], bias.inputs[0])
    L.new(bias.outputs[0], ramp.inputs['Fac'])
    mul = N.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    if isinstance(src, tuple):
        mul.inputs['A'].default_value = src
    else:
        L.new(src, mul.inputs['A'])
    L.new(ramp.outputs['Color'], mul.inputs['B'])
    col = mul.outputs['Result']
    if rim:
        # thin light rim on the shadow side's silhouette, a common cartoon touch
        lw = N.new('ShaderNodeLayerWeight')
        lw.inputs['Blend'].default_value = 0.2
        gt = N.new('ShaderNodeMath')
        gt.operation = 'GREATER_THAN'
        gt.inputs[1].default_value = 0.82
        L.new(lw.outputs['Facing'], gt.inputs[0])
        sh = N.new('ShaderNodeMath')
        sh.operation = 'LESS_THAN'
        sh.inputs[1].default_value = 0.0
        L.new(dot.outputs['Value'], sh.inputs[0])
        both = N.new('ShaderNodeMath')
        both.operation = 'MULTIPLY'
        L.new(gt.outputs[0], both.inputs[0])
        L.new(sh.outputs[0], both.inputs[1])
        scl = N.new('ShaderNodeMath')
        scl.operation = 'MULTIPLY'
        scl.inputs[1].default_value = 0.35
        L.new(both.outputs[0], scl.inputs[0])
        rm = N.new('ShaderNodeMix')
        rm.data_type = 'RGBA'
        rm.blend_type = 'SCREEN'
        L.new(scl.outputs[0], rm.inputs['Factor'])
        L.new(col, rm.inputs['A'])
        rm.inputs['B'].default_value = (1.0, 0.95, 0.9, 1)
        col = rm.outputs['Result']
    em = N.new('ShaderNodeEmission')
    L.new(col, em.inputs['Color'])
    shader = em.outputs[0]
    if emit_strength > 0.5 and not p.inputs['Emission Color'].is_linked:  # catchlights stay pure
        for lk in list(em.inputs['Color'].links):
            L.remove(lk)
        em.inputs['Color'].default_value = p.inputs['Emission Color'].default_value
    if alpha < 0.999:
        tr = N.new('ShaderNodeBsdfTransparent')
        mx = N.new('ShaderNodeMixShader')
        mx.inputs['Fac'].default_value = alpha
        L.new(tr.outputs[0], mx.inputs[1])
        L.new(em.outputs[0], mx.inputs[2])
        shader = mx.outputs[0]
    for lk in list(out.inputs['Surface'].links):
        L.remove(lk)
    L.new(shader, out.inputs['Surface'])
    m['toon'] = True


def ink_material():
    m = bpy.data.materials.get('INK')
    if m:
        return m
    m = bpy.data.materials.new('INK')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    for n in list(N):
        if n.type != 'OUTPUT_MATERIAL':
            N.remove(n)
    out = N['Material Output']
    geo = N.new('ShaderNodeNewGeometry')
    tr = N.new('ShaderNodeBsdfTransparent')
    em = N.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = INK
    mx = N.new('ShaderNodeMixShader')
    L.new(geo.outputs['Backfacing'], mx.inputs['Fac'])
    L.new(em.outputs[0], mx.inputs[1])
    L.new(tr.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    return m


def toonify(yaw=0.0, line=0.0035, skip_outline=lambda ob: False, thin=lambda ob: 1.0):
    """Convert the current scene. yaw = camera yaw (radians) so the light stays camera-relative."""
    sc = bpy.context.scene
    # curves (hair strands, laces, brows...) become meshes so they can carry outlines
    bpy.ops.object.select_all(action='DESELECT')
    curves = [o for o in sc.objects if o.type == 'CURVE']
    for o in curves:
        o.select_set(True)
    if curves:
        bpy.context.view_layer.objects.active = curves[0]
        bpy.ops.object.convert(target='MESH')
    lv = Vector((-0.42, -0.9, 0.5))
    lv.rotate(__import__('mathutils').Euler((0, 0, yaw)))
    light = tuple(lv.normalized())
    for m in bpy.data.materials:
        toon_material(m, light)
    ink = ink_material()
    for ob in list(sc.objects):
        if ob.type != 'MESH' or skip_outline(ob):
            continue
        dims = max(ob.dimensions)
        if dims < 0.004:
            continue
        ob.data.materials.append(ink)
        so = ob.modifiers.new('ink', 'SOLIDIFY')
        so.thickness = -line * thin(ob)
        so.offset = 1.0
        so.use_flip_normals = True
        so.use_rim = False
        so.material_offset = len(ob.data.materials) - 1
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.cycles.samples = min(sc.cycles.samples, 24)
    for o in [o for o in sc.objects if o.type == 'LIGHT']:
        o.hide_render = True
    if sc.world:
        sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    sc.cycles.max_bounces = 2
    sc.cycles.transparent_max_bounces = 16
    return math.degrees(yaw)
