"""Builds the Services "Full-Stack" scene in Blender.

    blender -b --factory-startup --python services_scene.py -- --glb out.glb --shade out.webp
    blender -b --factory-startup --python services_scene.py -- --render out.png --blend out.blend

Everything is laid out in three.js space (x right, y up, z to the viewer). ROOT is turned
90 degrees only for viewing and rendering in Blender, and reset for the GLB export, so node
names, positions and axes in the GLB match the website code one to one.
"""
import argparse
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ap = argparse.ArgumentParser()
ap.add_argument('--render')
ap.add_argument('--blend')
ap.add_argument('--glb')
ap.add_argument('--shade', help='baked soft shading for the GLB (.webp)')
ap.add_argument('--shade-size', type=int, default=2048)
ap.add_argument('--shade-samples', type=int, default=32)
ap.add_argument('--samples', type=int, default=96)
ap.add_argument('--width', type=int, default=1200)
ap.add_argument('--height', type=int, default=960)
ap.add_argument('--border', help='x0,y0,x1,y1 in 0..1 from the bottom left: render only this part')
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------- materials ----------
def linear(hex_color):
    c = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


def material(name, color, rough=0.5, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = linear(color)
    p.inputs['Roughness'].default_value = rough
    if glow:
        p.inputs['Emission Color'].default_value = linear(color)
        p.inputs['Emission Strength'].default_value = glow
    m.diffuse_color = linear(color)
    return m


M = {
    'cream': material('cream', '#f3e6d9', 0.48),
    'inset': material('inset', '#dcc7b2', 0.6),
    'orange': material('orange', '#f2720c', 0.42),
    'amber': material('amber', '#f7a21b', 0.42),
    'red': material('red', '#ee4b22', 0.42),
    'green': material('green', '#2fae45', 0.42),
    'dark': material('dark', '#3b3a40', 0.55),
    'key': material('key', '#45444b', 0.6),
    'panel': material('panel', '#232328', 0.35),
    'side': material('side', '#313138', 0.5),
    'grey': material('grey', '#a39d99', 0.5),
    'metal': material('metal', '#b9b0a8', 0.35),
    'light': material('light', '#efe8e0', 0.45),
    'code_orange': material('code_orange', '#f2720c', 0.4, 0.25),
    'code_amber': material('code_amber', '#f7a21b', 0.4, 0.25),
    'code_light': material('code_light', '#efe8e0', 0.4, 0.2),
    'code_grey': material('code_grey', '#8f8a88', 0.45, 0.08),
    'track': material('track', '#f2720c', 0.45),
    'send': material('send', '#f2720c', 0.42),
    'led': material('led', '#f7a21b', 0.4, 0.6),
}


# ---------- shapes ----------
def slab_into(bm, w, h, d, r, b=0.03, at=(0, 0, 0), seg=8, bseg=4):
    """Rounded slab facing +z: corner radius r, soft rim b."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    b = min(b, d / 2 - 1e-4, r * 0.98)
    cx, cy, inner = w / 2 - r, h / 2 - r, r - b
    line = []  # (centre x, centre y, outward x, outward y) around the outline
    for q, (x, y) in enumerate(((cx, cy), (-cx, cy), (-cx, -cy), (cx, -cy))):
        for i in range(seg + 1):
            a = (q + i / seg) * math.pi / 2
            line.append((x, y, math.cos(a), math.sin(a)))
    at_edge = lambda k: (k[0] + r * k[2], k[1] + r * k[3])
    line = [k for i, k in enumerate(line) if math.dist(at_edge(k), at_edge(line[i - 1])) > 2e-4]
    turns = [(1, i / bseg * math.pi / 2) for i in range(bseg + 1)]
    turns += [(-1, f) for _, f in reversed(turns)]
    rings = [[bm.verts.new((x + c * (inner + b * math.sin(f)) + at[0], y + v * (inner + b * math.sin(f)) + at[1],
                            side * (d / 2 - b + b * math.cos(f)) + at[2])) for x, y, c, v in line] for side, f in turns]
    n = len(line)
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1][::-1])
    for up, dn in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((up[i], dn[i], dn[j], up[j]))


def group(name, parent, at=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.empty_display_size = 0.2
    o.rotation_mode = 'ZYX'  # same turn order as three.js 'XYZ'
    o.location, o.rotation_euler, o.parent = at, rot, parent
    return o


def finish(name, bm, mat, parent, at=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M[mat])
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.rotation_mode = 'ZYX'
    o.location, o.rotation_euler, o.parent = at, rot, parent
    wn = o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    wn.weight, wn.keep_sharp = 100, True
    return o


def slab(name, mat, parent, w, h, d, r, b=0.03, at=(0, 0, 0), rot=(0, 0, 0), origin=(0, 0, 0), **kw):
    """origin shifts the shape against its pivot, e.g. (w/2, 0, 0) to grow from the left edge."""
    bm = bmesh.new()
    slab_into(bm, w, h, d, r, b, origin, **kw)
    return finish(name, bm, mat, parent, at, rot)


def disc(name, mat, parent, r, h, b=0.03, at=(0, 0, 0), rot=(0, 0, 0), seg=14, **kw):
    return slab(name, mat, parent, r * 2, r * 2, h, r, b, at, rot, seg=seg, **kw)


def cut(target, w, h, d, r, at, rot=(0, 0, 0), b=0.012):
    """Press a rounded recess into target."""
    c = slab('cut', 'inset', target.parent, w, h, d, r, b, at, rot)
    c.modifiers.clear()
    c.matrix_parent_inverse = Matrix()
    m = target.modifiers.new('recess', 'BOOLEAN')
    m.operation, m.solver, m.object = 'DIFFERENCE', 'EXACT', c
    target.modifiers.move(len(target.modifiers) - 1, len(target.modifiers) - 2)  # before the normals
    CUTTERS.append(c)


CUTTERS = []
ROOT = group('root', None)

# ---------- laptop ----------
laptop = group('laptop', ROOT, (0.2, -0.35, 0.1), (0, -0.5, 0))
deck = group('deck', laptop, rot=(-math.pi / 2, 0, 0))  # x right, y back, z up
base = slab('base', 'cream', deck, 3.3, 2.24, 0.2, 0.22, 0.065, bseg=6)
cut(base, 2.92, 1.1, 0.08, 0.07, (0, 0.33, 0.1))
cut(base, 1.14, 0.62, 0.03, 0.08, (0, -0.66, 0.1))
slab('well', 'inset', deck, 2.9, 1.08, 0.01, 0.06, 0.003, (0, 0.33, 0.063))
slab('trackpad', 'grey', deck, 1.11, 0.59, 0.02, 0.065, 0.007, (0, -0.66, 0.09))
rows = [[1] * 14, [1.5] + [1] * 11 + [1.5], [1.75] + [1] * 10 + [2.25], [2.25] + [1] * 9 + [2.75],
        [1, 1, 1.25, 6.25, 1.25, 1, 1, 1.25]]
bm = bmesh.new()
for j, row in enumerate(rows):
    x = -1.4
    for u in row:
        slab_into(bm, u * 0.2 - 0.03, 0.17, 0.085, 0.04, 0.02, (x + u * 0.1, 0.73 - j * 0.2, 0.108), seg=3, bseg=2)
        x += u * 0.2
finish('keys', bm, 'key', deck)
for i, (y, w) in enumerate(((0.62, 0.2), (0.34, 0.13), (0.1, 0.13))):
    slab(f'port_{i}', 'dark', deck, w, 0.055, 0.02, 0.027, 0.004, (1.647, y, -0.005), (math.pi / 2, math.pi / 2, 0))
bm = bmesh.new()
for sx in (-1, 1):
    for sy in (-1, 1):
        slab_into(bm, 0.26, 0.26, 0.05, 0.13, 0.015, (sx * 1.36, sy * 0.86, -0.115), seg=6, bseg=2)
finish('feet', bm, 'dark', deck)

lid = group('lid', deck, (0, 1.05, 0.08), (math.pi / 2 - 0.3, 0, 0))
slab('hinge', 'dark', lid, 0.13, 0.13, 2.5, 0.064, 0.02, (0, 0.0, -0.01), (0, math.pi / 2, 0), seg=6)
slab('shell', 'cream', lid, 3.3, 2.2, 0.13, 0.22, 0.05, (0, 1.12, 0), bseg=6)
slab('bezel', 'dark', lid, 3.14, 2.04, 0.05, 0.16, 0.018, (0, 1.12, 0.052))
slab('screen', 'panel', lid, 2.94, 1.82, 0.02, 0.1, 0.007, (0, 1.1, 0.075))
slab('sidebar', 'side', lid, 0.3, 1.46, 0.02, 0.05, 0.007, (-1.27, 0.97, 0.083))
slab('tabbar', 'side', lid, 1.1, 0.17, 0.02, 0.05, 0.007, (0.05, 1.87, 0.083))
disc('webcam', 'panel', lid, 0.02, 0.01, 0.003, (0, 2.075, 0.078), seg=5)
for i, c in enumerate(('red', 'amber', 'green')):
    disc(f'light_{c}', c, lid, 0.05, 0.05, 0.02, (-1.3 + i * 0.16, 1.87, 0.1), seg=6)
bm = bmesh.new()
for i in range(7):
    slab_into(bm, 0.076, 0.076, 0.03, 0.037, 0.011, (-1.27, 1.57 - i * 0.19, 0.1), seg=5, bseg=2)
finish('sidebar_icons', bm, 'grey', lid)

O, A, L, G = 'code_orange', 'code_amber', 'code_light', 'code_grey'
CODE = [(0, (0.7, O)), (0, (0.44, O), (0.5, L)), (0.12, (0.3, A), (0.58, G), (0.5, G)),
        (0.12, (0.38, L), (0.32, A), (0.82, O)), (0.24, (0.62, A), (0.7, G)), (0.24, (0.7, G)),
        (0.12, (0.42, O), (0.55, L), (0.6, A)), (0, (0.34, O))]
for j, (indent, *bits) in enumerate(CODE):
    x = -0.98 + indent
    for k, (w, c) in enumerate(bits):
        slab(f'code_{j}_{k}', c, lid, w, 0.098, 0.06, 0.048, 0.024, (x, 1.6 - j * 0.175, 0.108), origin=(w / 2, 0, 0), seg=5, bseg=3)
        x += w + 0.07

# ---------- database ----------
db = group('db', ROOT, (-2.6, 0.05, 0.35))
flat = (-math.pi / 2, 0, 0)
for i in range(5):
    layer = group(f'db_layer_{i}', db, (0, i * 0.265, 0))
    if i % 2:
        disc(f'db_ring_{i}', 'orange', layer, 0.61, 0.24, 0.05, rot=flat, seg=18)
        continue
    disc(f'db_disc_{i}', 'cream', layer, 0.7, 0.37, 0.1, rot=flat, seg=18, bseg=6)
    for k, (a, w, m) in enumerate(((0.02, 0.24, 'dark'), (0.34, 0.075, 'led'), (0.5, 0.075, 'grey'))):
        slab(f'db_slot_{i}_{k}', m, layer, w, 0.075, 0.05, 0.036, 0.012,
             (0.685 * math.sin(a), 0, 0.685 * math.cos(a)), (0, a, 0), seg=5, bseg=3)

# ---------- chart ----------
chart = group('chart', ROOT, (-1.95, 2.45, -0.35), (0.04, 0.32, 0))
slab('chart_card', 'cream', chart, 1.6, 1.25, 0.16, 0.22, 0.055, bseg=6)
for i, (h, c) in enumerate(((0.3, 'red'), (0.5, 'amber'), (0.68, 'dark'), (0.9, 'orange'))):
    slab(f'bar_{i}', c, chart, 0.23, h, 0.16, 0.075, 0.045, (-0.51 + i * 0.34, -0.45, 0.13), origin=(0, h / 2, 0), bseg=5)

# ---------- form ----------
form = group('form', ROOT, (2.45, 2.0, -0.35), (0.04, -0.38, 0))
form_card = slab('form_card', 'cream', form, 1.5, 1.4, 0.16, 0.22, 0.055, bseg=6)
for i, y in enumerate((0.4, 0.06)):
    slab(f'field_{i}', 'grey', form, 1.12, 0.24, 0.09, 0.118, 0.038, (0, y, 0.105), bseg=5)
send = group('send', form, (0.2, -0.36, 0.13))
slab('send_button', 'send', send, 0.7, 0.31, 0.14, 0.152, 0.055, bseg=5)
slab('send_label', 'light', send, 0.3, 0.055, 0.02, 0.026, 0.006, (0, 0, 0.072), seg=5)

# ---------- switch ----------
toggle = group('toggle', ROOT, (2.6, 0.5, 0.75), (-0.06, -0.38, 0))
tbase = slab('toggle_base', 'cream', toggle, 1.24, 0.68, 0.22, 0.34, 0.08, bseg=6, seg=14)
cut(tbase, 0.98, 0.46, 0.12, 0.229, (0, 0, 0.11), b=0.02)
slab('track', 'track', toggle, 0.965, 0.445, 0.05, 0.22, 0.012, (0, 0, 0.065), seg=12)
disc('knob', 'cream', toggle, 0.2, 0.2, 0.06, (0.25, 0, 0.17), bseg=6)

for c in CUTTERS:
    c.hide_render = True
    c.hide_set(True)
print('objects', len([o for o in scene.objects if o.type == 'MESH']) - len(CUTTERS))


# ---------- output ----------
def view_space(v):  # three.js point -> Blender point
    return Vector((v[0], -v[2], v[1]))


def area(name, at, look, size, watts, color):
    li = bpy.data.lights.new(name, 'AREA')
    li.shape, li.size, li.energy, li.color = 'DISK', size, watts, linear(color)[:3]
    o = bpy.data.objects.new(name, li)
    scene.collection.objects.link(o)
    o.location = view_space(at)
    o.rotation_euler = (view_space(look) - o.location).to_track_quat('-Z', 'Y').to_euler()


ROOT.rotation_euler.x = math.pi / 2

if args.render or args.blend:
    world = bpy.data.worlds.new('studio')
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = linear('#fff8f0'), 0.5
    area('key', (-4.5, 7.5, 6), (0, 1, 0), 3.2, 760, '#fff8ef')
    area('fill', (6, 3, 6), (0.5, 1, 0), 5, 110, '#fff4ea')
    area('rim', (3, 6, -6), (0, 1.2, 0), 3, 330, '#ffe6cc')

    cam = bpy.data.cameras.new('camera')
    cam.sensor_fit, cam.angle = 'VERTICAL', math.radians(24)
    co = bpy.data.objects.new('camera', cam)
    scene.collection.objects.link(co)
    scene.camera = co
    centre, pitch = (0.02, 1.02, 0), 0.42
    t = math.tan(cam.angle / 2)
    dist = max(5.4 / 2 / t, 7.3 / 2 / t / (args.width / args.height))
    co.location = view_space((centre[0], centre[1] + dist * math.sin(pitch), centre[2] + dist * math.cos(pitch)))
    co.rotation_euler = (view_space(centre) - co.location).to_track_quat('-Z', 'Y').to_euler()

    bpy.ops.mesh.primitive_plane_add(size=30, location=view_space((0, -1.05, 0)))
    bpy.context.object.is_shadow_catcher = True

    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    device = 'CPU'
    for kind in ('CUDA',):  # OptiX needs NVIDIA driver 575+
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device, device = 'GPU', kind
                break
        except TypeError:
            pass
    print('render device', device)
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

if args.border:
    scene.render.use_border = scene.render.use_crop_to_border = True
    (scene.render.border_min_x, scene.render.border_min_y,
     scene.render.border_max_x, scene.render.border_max_y) = map(float, args.border.split(','))
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)
if args.render:
    scene.render.filepath = args.render
    bpy.ops.render.render(write_still=True)


# ---------- web export: one mesh per moving part, vertex colours, one shared shading texture ----------
def owner(o):
    """(parent group, name) of the mesh this object becomes part of."""
    n = o.name
    if n.startswith(('code_', 'bar_')) or n in ('track', 'knob', 'send_button', 'send_label'):
        return o.parent, n
    if o.parent.name.startswith('db_layer'):
        return o.parent, o.parent.name + '_mesh'
    g = o.parent
    while g.parent is not ROOT:
        g = g.parent
    return g, g.name + '_body'


if args.glb:
    ROOT.rotation_euler.x = 0
    view = bpy.context.view_layer
    view.update()
    deps = bpy.context.evaluated_depsgraph_get()

    clay = bpy.data.materials.new('clay')
    clay.use_nodes = True
    nodes = clay.node_tree.nodes
    vc = nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = 0.5
    clay.node_tree.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    parts = {}
    for o in [o for o in scene.objects if o.type == 'MESH' and o not in CUTTERS]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(deps), preserve_all_data_layers=True, depsgraph=deps)
        g, name = owner(o)
        pivot = o.matrix_world if g is o.parent and name == o.name else g.matrix_world
        me.transform(pivot.inverted() @ o.matrix_world)
        color = o.data.materials[0].diffuse_color[:]
        me.materials.clear()
        me.materials.append(clay)
        ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        ca.data.foreach_set('color', list(color) * len(me.vertices))
        n = bpy.data.objects.new(name + '.piece', me)
        scene.collection.objects.link(n)
        n.rotation_mode, n.parent = 'ZYX', g
        if name == o.name:
            n.location, n.rotation_euler = o.location, o.rotation_euler
        parts.setdefault(name, []).append(n)
    for o in [o for o in scene.objects if o.type == 'MESH' and not o.name.split('.')[1:2] == ['piece']]:
        bpy.data.objects.remove(o)
    out = []
    for name, pieces in parts.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in pieces:
            o.select_set(True)
        view.objects.active = pieces[0]
        if len(pieces) > 1:
            bpy.ops.object.join()
        pieces[0].name = pieces[0].data.name = name
        out.append(pieces[0])

    for o in out:
        o.select_set(True)
    view.objects.active = out[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(75), island_margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    print('meshes', len(out), 'triangles', sum(len(p.vertices) - 2 for o in out for p in o.data.polygons),
          'vertices', sum(len(o.data.vertices) for o in out))

    if args.shade:
        img = bpy.data.images.new('shade', args.shade_size, args.shade_size)
        img.generated_color = (1, 1, 1, 1)
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = img
        nodes.active = tex
        world = bpy.data.worlds.new('white')
        world.use_nodes = True
        bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
        bg.inputs[0].default_value, bg.inputs[1].default_value = (1, 1, 1, 1), 1
        scene.world = world
        scene.render.engine = 'CYCLES'
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'CUDA'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'CUDA'
        scene.cycles.device = 'GPU'
        scene.cycles.samples = args.shade_samples
        # Bars, code lines, the button and the knob move, so they leave no shading on what is behind them
        moving = [o for o in out if o.name.startswith(('bar_', 'code_', 'send_')) or o.name == 'knob']
        for baking_moving in (False, True):
            for o in out:
                o.hide_render = o in moving and not baking_moving
                o.select_set((o in moving) == baking_moving)
            view.objects.active = next(o for o in out if (o in moving) == baking_moving)
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=8, margin_type='EXTEND', use_clear=not baking_moving)
        # The website adds live shadows on top, so keep this gentle. It also stops the black of
        # hidden, covered faces from bleeding into visible edges.
        px = np.empty(len(img.pixels), dtype=np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)
        px[:, :3] = 0.42 + 0.58 * np.clip(px[:, :3], 0, 1)
        img.pixels.foreach_set(px.ravel())
        img.update()
        img.file_format = 'WEBP'
        img.save(filepath=args.shade, quality=88)

    bpy.ops.object.select_all(action='DESELECT')
    for o in scene.objects:
        if o in out or o.type == 'EMPTY':
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=args.glb, export_format='GLB', use_selection=True, export_yup=False, export_apply=False,
        export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_draco_position_quantization=13, export_draco_normal_quantization=9, export_draco_texcoord_quantization=11,
        export_draco_color_quantization=10)
