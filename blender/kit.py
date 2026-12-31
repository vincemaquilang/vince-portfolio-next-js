"""Shared Blender tools for the website's 3D models: soft plastic materials, rounded shapes,
studio render and the web export. Importing it starts from an empty scene.

Everything is laid out in three.js space (x right, y up, z to the viewer), so names,
positions and axes in the GLB match the website code one to one.
"""
import argparse
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ap = argparse.ArgumentParser()
ap.add_argument('--render', help='picture to save (.png)')
ap.add_argument('--blend')
ap.add_argument('--glb')
ap.add_argument('--shade', help='baked soft shading for the GLB (.webp)')
ap.add_argument('--shade-size', type=int, default=2048)
ap.add_argument('--shade-samples', type=int, default=32)
ap.add_argument('--samples', type=int, default=96)
ap.add_argument('--width', type=int, default=1200)
ap.add_argument('--height', type=int, default=960)
ap.add_argument('--only', help='build and render just this card')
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
    """bm is a bmesh or a finished mesh."""
    me = bm
    if isinstance(bm, bmesh.types.BMesh):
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


def ball(name, mat, parent, r, at=(0, 0, 0), scale=(1, 1, 1), u=20, v=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r, matrix=Matrix.Diagonal((*scale, 1)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
    return finish(name, bm, mat, parent, at)


def lathe(name, mat, parent, profile, at=(0, 0, 0), rot=(0, 0, 0), seg=24):
    """Spin (radius, y) points around the y axis, listed from bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append([bm.verts.new((r * math.cos(a), y, -r * math.sin(a))) for a in (i / seg * math.tau for i in range(seg))])
    for lo, hi in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            quad = [lo[i % len(lo)], lo[j % len(lo)], hi[j % len(hi)], hi[i % len(hi)]]
            bm.faces.new(list(dict.fromkeys(quad)))
    return finish(name, bm, mat, parent, at, rot)


def curve_points(points, step=8, closed=False):
    """Smooth (Catmull-Rom) path through points."""
    p = [Vector(q) for q in points]
    n = len(p)
    get = (lambda i: p[i % n]) if closed else (lambda i: p[i] if 0 <= i < n else (p[0] * 2 - p[1] if i < 0 else p[-1] * 2 - p[-2]))
    out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2)
        for k in range(step):
            t = k / step
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return out if closed else out + [p[-1]]


def tube(name, mat, parent, points, r, closed=False, step=8, seg=10, at=(0, 0, 0), rot=(0, 0, 0), flat=1.0):
    """Round cable along points; open ends are domed. The path is exported as userData.path."""
    path = curve_points(points, step, closed) if step else [Vector(q) for q in points]
    n = len(path)
    ahead = lambda i: (path[(i + 1) % n] - path[i - 1] if closed else path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
    side = ahead(0).orthogonal().normalized() if abs(ahead(0).z) > 0.9 else ahead(0).cross(Vector((0, 0, 1))).normalized()
    stops = []
    for i in range(n):
        t = ahead(i)
        side = (side - t * side.dot(t)).normalized()
        stops.append((path[i], side.copy(), t.cross(side), r))
    if not closed:
        dome = [(math.cos(a), math.sin(a)) for a in (math.pi / 2 * k / 3 for k in (1, 2))]
        (p0, s0, u0, _), (p1, s1, u1, _) = stops[0], stops[-1]
        stops = [(p0 - ahead(0) * r * o, s0, u0, r * c) for c, o in reversed(dome)] + stops + [(p1 + ahead(n - 1) * r * o, s1, u1, r * c) for c, o in dome]
    bm = bmesh.new()
    rings = []
    for c, s, u, rad in stops:
        ring = []
        for k in range(seg):
            a = k / seg * math.tau
            v = s * math.cos(a) * rad + u * math.sin(a) * rad
            ring.append(bm.verts.new((c.x + v.x, c.y + v.y, (c.z + v.z) * 1 if flat == 1 else c.z + v.z * flat)))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((a[k], a[j], b[j], b[k]))
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = finish(name, bm, mat, parent, at, rot)
    o['path'] = [round(v, 4) for q in path[::2] + ([] if closed or n % 2 else [path[-1]]) for v in q]
    return o


def soften(points, r, seg=5):
    """Round the corners of a polygon. r is one radius or one per corner."""
    out = []
    n = len(points)
    for i, p in enumerate(points):
        ri = r[i] if isinstance(r, (list, tuple)) else r
        p, a, b = Vector(p), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        if ri <= 0:
            out.append(tuple(p))
            continue
        s, e = p + (a - p).normalized() * ri, p + (b - p).normalized() * ri
        for k in range(seg + 1):
            t = k / seg
            out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t ** 2))
    return out


def plate(name, mat, parent, outlines, d, b=0.02, at=(0, 0, 0), rot=(0, 0, 0)):
    """Flat shape with any outline and a soft rim. A second outline inside the first is a hole."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth, cu.offset, cu.bevel_resolution = max(d / 2 - b, 0), b, -b, 2
    for line in outlines if isinstance(outlines[0][0], (list, tuple)) else [outlines]:
        sp = cu.splines.new('POLY')
        sp.points.add(len(line) - 1)
        for q, (x, y) in zip(sp.points, line):
            q.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new('tmp', cu)
    scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(name, bm, mat, parent, at, rot)


# ---------- studio render ----------
def view_space(v):  # three.js point -> Blender point
    return Vector((v[0], -v[2], v[1]))


def use_gpu():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    scene.render.engine = 'CYCLES'
    prefs.compute_device_type = 'CUDA'  # OptiX needs NVIDIA driver 575+
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'CUDA'
    scene.cycles.device = 'GPU'


def world_light(color, strength):
    world = scene.world = bpy.data.worlds.new('world')
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = color, strength


def studio(centre, frame, pitch, floor, fov=24):
    """Lights, floor shadow and a camera that fits frame = (width, height) around centre."""
    world_light(linear('#fff8f0'), 0.5)

    def area(at, size, watts, color):
        li = bpy.data.lights.new('light', 'AREA')
        li.shape, li.size, li.energy, li.color = 'DISK', size, watts, linear(color)[:3]
        o = bpy.data.objects.new('light', li)
        scene.collection.objects.link(o)
        o.location = view_space(at)
        o.rotation_euler = (view_space((0, 1, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()

    area((-4.5, 7.5, 6), 3.2, 760, '#fff8ef')
    area((6, 3, 6), 5, 110, '#fff4ea')
    area((3, 6, -6), 3, 330, '#ffe6cc')
    cam = bpy.data.cameras.new('camera')
    cam.sensor_fit, cam.angle = 'VERTICAL', math.radians(fov)
    co = scene.camera = bpy.data.objects.new('camera', cam)
    scene.collection.objects.link(co)
    t = math.tan(cam.angle / 2)
    dist = max(frame[1] / 2 / t, frame[0] / 2 / t / (args.width / args.height))
    co.location = view_space((centre[0], centre[1] + dist * math.sin(pitch), centre[2] + dist * math.cos(pitch)))
    co.rotation_euler = (view_space(centre) - co.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=30, location=view_space((0, floor, 0)))
    bpy.context.object.is_shadow_catcher = True
    use_gpu()
    scene.cycles.samples, scene.cycles.use_denoising = args.samples, True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = args.width, args.height
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode = 'PNG', 'RGBA'


def take_picture(path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------- web export: one mesh per moving part, vertex colours, one shared shading texture ----------
def export(owner, moves, before_export=None):
    """owner(object) -> (group, mesh name) it is merged into. moves(name): the part moves, so it
    leaves no baked shading on what is behind it."""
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
        if 'Color' not in me.color_attributes:
            ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
            ca.data.foreach_set('color', list(color) * len(me.vertices))
        n = bpy.data.objects.new(name + '.piece', me)
        scene.collection.objects.link(n)
        n.rotation_mode, n.parent = 'ZYX', g
        if name == o.name:
            n.location, n.rotation_euler = o.location, o.rotation_euler
            if 'path' in o:
                n['path'] = o['path']
        parts.setdefault(name, []).append(n)
    pieces = {o for group_ in parts.values() for o in group_}
    for o in [o for o in scene.objects if o.type == 'MESH' and o not in pieces]:
        bpy.data.objects.remove(o)
    out = []
    for name, group_ in parts.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in group_:
            o.select_set(True)
        view.objects.active = group_[0]
        if len(group_) > 1:
            bpy.ops.object.join()
        group_[0].name = group_[0].data.name = name
        out.append(group_[0])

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
        world_light((1, 1, 1, 1), 1)
        use_gpu()
        scene.cycles.samples = args.shade_samples
        moving = [o for o in out if moves(o.name)]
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

    if before_export:
        before_export()
    bpy.ops.object.select_all(action='DESELECT')
    for o in scene.objects:
        if o in out or o.type == 'EMPTY':
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=args.glb, export_format='GLB', use_selection=True, export_yup=False, export_apply=False, export_extras=True,
        export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
        export_draco_position_quantization=13, export_draco_normal_quantization=9, export_draco_texcoord_quantization=11,
        export_draco_color_quantization=10)
