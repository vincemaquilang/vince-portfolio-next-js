"""Builds the five smaller Services cards (components/serviceCards3D.js): AI, automation,
frontend, domain and cloud.

    blender -b --factory-startup --python services_cards.py -- --glb out.glb --shade out.webp
    blender -b --factory-startup --python services_cards.py -- --render out.png [--only cloud]

--render saves one picture with the cards side by side. Each card is a group named card_<name>,
about 5 x 4.6 units around its own centre. Everything a group holds is merged into one mesh,
except the names in SOLO, so give parts that move their own group (and list it in MOVING).
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
from mathutils import Euler  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

M['bar'] = material('bar', '#45444c', 0.5)
M['silver'] = material('silver', '#aaa6ab', 0.5)
M['leaf'] = material('leaf', '#46a13c', 0.42)
M['glow'] = material('glow', '#ff9d1c', 0.4, 0.55)
M['ridge'] = material('ridge', '#63606a', 0.5)

ORDER = ['ai', 'automation', 'frontend', 'domain', 'cloud']
SPACING = 20  # keeps the cards from shading each other while baking
SOLO = set()  # meshes the website needs one by one
MOVING = set()  # groups and meshes that move, so they leave no baked shade behind
ROOT = group('root', None)
CARDS = {}
PI = math.pi


def solo(o, moving=False):
    SOLO.add(o.name)
    if moving:
        MOVING.add(o.name)
    return o


def mover(name, parent, at=(0, 0, 0), rot=(0, 0, 0)):
    MOVING.add(name)
    return group(name, parent, at, rot)


def place(at, rot, p):
    """Point p of a group at `at`, turned by `rot`, in the parent's space."""
    return Vector(at) + Euler(rot, 'ZYX').to_matrix() @ Vector(p)


def circle(r, n=28):
    return [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau)) for i in range(n)]


def pills(prefix, mat, parent, x, y, z, w, n, gap, h=0.13, d=0.07):
    for i in range(n):
        slab(f'{prefix}_line_{i}', mat, parent, w, h, d, h / 2, 0.028, (x, y - i * gap, z), seg=5, bseg=3)


def picture(prefix, parent, w, h, z=0.0, d=0.09):
    """Orange image placeholder: two hills and a sun."""
    slab(prefix + '_photo', 'orange', parent, w, h, d, 0.07, 0.03, (0, 0, z), seg=5, bseg=3)
    s = min(w / 1.6, h / 0.8)
    hills = [(-0.62, -0.3), (0.62, -0.3), (0.3, 0.02), (0.16, -0.08), (-0.14, 0.2)]
    plate(prefix + '_hills', 'light', parent, soften([(x * s, y * s) for x, y in hills], 0.05 * s, 3), 0.05, 0.014, (0, 0, z + d / 2 + 0.015))
    disc(prefix + '_sun', 'light', parent, 0.09 * s, 0.05, 0.015, (0.42 * s, 0.2 * s, z + d / 2 + 0.015), seg=5)


def window(name, parent, at, rot, w=1.95, h=1.6, d=0.36, bar=0.42):
    """Browser window: charcoal title bar with three lights on a cream page."""
    g = group(name, parent, at, rot)
    y = h / 2 - bar
    plate(name + '_page', 'cream', g, soften([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, y), (-w / 2, y)], [0.17, 0.17, 0, 0], 6), d, 0.045)
    plate(name + '_bar', 'bar', g, soften([(-w / 2, y), (w / 2, y), (w / 2, h / 2), (-w / 2, h / 2)], [0, 0, 0.17, 0.17], 6), d, 0.045)
    for i, c in enumerate(('red', 'amber', 'green')):
        disc(f'{name}_{c}', c, g, 0.075, 0.07, 0.028, (-w / 2 + 0.24 + i * 0.21, h / 2 - bar / 2, d / 2 + 0.015), seg=6)
    return g


def tick(name, mat, parent, s, z, r=0.075):
    """Check mark."""
    return tube(name, mat, parent, [(-0.3 * s, 0.0, z), (-0.08 * s, -0.22 * s, z), (0.33 * s, 0.22 * s, z)], r * s, step=0, seg=8)


# ---------- AI: a brain with glowing links ----------
def brain_lobe(name, parent, centre, radii, seed, tris, waves=9.6, depth=0.17, flat=0.62):
    """Ellipsoid with folds: they follow the zero lines of random waves that all have the same length."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    n = len(me.vertices)
    p = np.empty(n * 3)
    me.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3)
    c, r = np.array(centre), np.array(radii)
    q = p * r
    q[:, 1] = np.where(q[:, 1] < 0, q[:, 1] * flat, q[:, 1])
    normal = p / r
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    q += c
    rng = np.random.default_rng(seed)
    k = rng.normal(size=(48, 3))
    k *= waves / np.linalg.norm(k, axis=1, keepdims=True)
    f = np.cos(q @ k.T + rng.uniform(0, math.tau, 48)).sum(axis=1) / math.sqrt(24)
    fold = np.tanh(np.abs(f) * 2.4) ** 0.6
    q += normal * ((fold - 1) * depth)[:, None]
    me.vertices.foreach_set('co', q.ravel())
    lit = np.clip((fold - 0.25) / 0.6, 0, 1)[:, None]
    back = np.clip((q[:, 0] + 0.2) / 1.6, 0, 1)[:, None]
    skin = np.array(linear('#f6dcc6')) * (1 - back) + np.array(linear('#c9b3a5')) * back
    color = np.array(linear('#8d6a55')) * (1 - lit) + skin * lit
    color[:, 3] = 1
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', color.ravel())
    tmp = bpy.data.objects.new('tmp', me)
    scene.collection.objects.link(tmp)
    tmp.modifiers.new('less', 'DECIMATE').ratio = tris / (len(me.polygons))
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps), preserve_all_data_layers=True, depsgraph=deps)
    assert len(out.vertices), name + ' came out empty'
    bpy.data.objects.remove(tmp)
    return finish(name, out, 'brain', parent)


def build_ai(card):
    m = M['brain'] = material('brain', '#f0d9c4', 0.45)
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Color'
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    m.node_tree.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])

    brain = mover('brain', card, (0.05, 0.2, 0), (0.06, 0.3, 0))
    lobes = [
        brain_lobe('lobe_near', brain, (0, 0.05, 0.42), (1.6, 1.16, 0.74), 4, 4200),
        brain_lobe('lobe_far', brain, (0, 0.05, -0.42), (1.6, 1.16, 0.74), 9, 1500),
        brain_lobe('temple_near', brain, (-0.2, -0.52, 0.62), (0.98, 0.44, 0.44), 15, 1400, flat=1),
        brain_lobe('temple_far', brain, (-0.2, -0.52, -0.62), (0.98, 0.44, 0.44), 21, 400, flat=1),
    ]
    # little brain at the back: stacked dark ridges
    for i in range(5):
        y = -0.5 - i * 0.13
        w = math.sqrt(max(0.05, 1 - ((y + 0.72) / 0.42) ** 2))
        ball(f'ridge_{i}', 'ridge', brain, 1, (0.98, y, 0), (0.64 * w, 0.1, 0.78 * w), 24, 8)
    tube('stem', 'cream', brain, [(0.35, -0.55, 0), (0.45, -1.0, 0), (0.68, -1.5, 0)], 0.19, seg=14)

    verts, faces = [], []
    for o in lobes:
        base = len(verts)
        verts += [v.co[:] for v in o.data.vertices]
        faces += [[base + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(verts, faces)

    def surface(x, y, lift):
        hit, normal, *_ = tree.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)))
        if hit is None:
            hit, normal, *_ = tree.find_nearest(Vector((x, y, 0.4)))
        return hit + Vector((x * 0.25, y * 0.25, 1)).normalized() * lift

    spots = [(0.02, 1.0), (-0.42, 0.8), (-1.08, 0.42), (-0.66, 0.2), (-1.26, -0.24), (-0.78, -0.32),
             (0.42, 0.55), (0.82, 0.72), (1.1, 0.26), (0.3, -0.1), (0.66, -0.56), (1.36, -0.12)]
    sizes = [0.09, 0.11, 0.1, 0.085, 0.09, 0.1, 0.12, 0.09, 0.11, 0.145, 0.13, 0.07]
    for i, ((x, y), r) in enumerate(zip(spots, sizes)):
        solo(ball(f'node_{i}', 'glow', brain, r, surface(x, y, 0.04), u=14, v=9))
    links = [(0, 1), (1, 2), (2, 4), (1, 6), (0, 6), (6, 7), (7, 8), (6, 9), (3, 5), (2, 3), (4, 5), (5, 9), (9, 8), (9, 10), (8, 11), (10, 11)]
    for i, (a, b) in enumerate(links):
        p, q = Vector(spots[a]), Vector(spots[b])
        path = [surface(*p.lerp(q, k / 9), 0.02) for k in range(10)]
        solo(tube(f'wire_{i}', 'glow', brain, path, 0.021, step=0, seg=6))

    for i, (x, y, z, s, c) in enumerate([
        (-1.5, 1.45, 0.2, 0.4, 'cream'), (1.45, 1.5, -0.2, 0.52, 'amber'), (2.05, 0.45, 0.3, 0.38, 'bar'), (-2.1, -0.15, 0.3, 0.33, 'amber'),
        (-1.75, -0.95, 0.5, 0.42, 'bar'), (-0.95, -1.5, 0.6, 0.38, 'amber'), (1.7, -1.25, 0.5, 0.4, 'cream')]):
        solo(slab(f'cube_{i}', c, card, s, s, s, 0.07, 0.06, (x, y, z), (0.45, 0.75, 0.0), seg=4, bseg=3), True)
    for i, (x, y, z, r, c) in enumerate([
        (-0.6, 1.72, 0.2, 0.14, 'cream'), (0.7, 1.55, 0.3, 0.075, 'bar'), (-2.0, 0.72, 0.2, 0.085, 'orange'), (1.95, 1.05, 0.1, 0.1, 'cream'),
        (2.0, -0.45, 0.4, 0.11, 'orange'), (0.95, -1.75, 0.4, 0.11, 'orange'), (-1.4, -1.55, 0.5, 0.075, 'bar')]):
        solo(ball(f'orb_{i}', c, card, r, (x, y, z), u=14, v=9), True)


# ---------- automation: windows joined by cables ----------
def gear_outline(teeth=8, inner=0.19, outer=0.27):
    out = []
    for i in range(teeth):
        a = i / teeth * math.tau
        for da, r in ((-0.24, inner), (-0.15, outer), (0.15, outer), (0.24, inner)):
            out.append((r * math.cos(a + da), r * math.sin(a + da)))
    return soften(out, 0.025, 2)


def build_automation(card):
    turn = (0, 0.36, 0)
    a, b, c = (-1.45, 1.12, 0), (-1.45, -1.12, 0), (1.42, 0.02, 0.2)
    wa, wb, wc = window('win_a', card, a, turn), window('win_b', card, b, turn), window('win_c', card, c, turn)
    photo = group('photo_a', wa, (-0.47, -0.22, 0.2))
    picture('a', photo, 0.66, 0.66)
    pills('a', 'silver', wa, 0.42, 0.0, 0.2, 0.76, 3, 0.21)
    slab('b_cube', 'orange', wb, 0.42, 0.42, 0.42, 0.05, 0.04, (-0.47, -0.22, 0.22), (0.5, 0.78, 0), seg=4, bseg=3)
    pills('b', 'silver', wb, 0.42, 0.0, 0.2, 0.76, 3, 0.21)
    done = mover('check', wc, (-0.45, -0.22, 0.2))
    disc('check_disc', 'leaf', done, 0.36, 0.1, 0.035, seg=10)
    tick('check_tick', 'light', done, 0.62, 0.075, 0.09)
    pills('c', 'silver', wc, 0.45, 0.0, 0.2, 0.72, 3, 0.21)

    gear_at, arrow_at = (0.36, 1.5, 0.1), (0.36, -1.42, 0.1)
    for name, at in (('gear', gear_at), ('arrow', arrow_at)):
        badge = group(name + '_badge', card, at, turn)
        disc(name + '_rim', 'orange', badge, 0.5, 0.24, 0.07, seg=14)
        disc(name + '_face', 'cream', badge, 0.38, 0.06, 0.025, (0, 0, 0.125), seg=12)
        icon = mover(name, badge, (0, 0, 0.17))
        if name == 'gear':
            plate('gear_wheel', 'bar', icon, [gear_outline(), circle(0.085, 16)], 0.08, 0.02)
        else:
            pts = [(-0.25, -0.075), (0.0, -0.075), (0.0, -0.2), (0.27, 0.0), (0.0, 0.2), (0.0, 0.075), (-0.25, 0.075)]
            plate('arrow_shape', 'bar', icon, soften(pts, 0.03, 3), 0.08, 0.02)

    runs = [
        ('cable_0', [place(a, turn, (0.95, 0.28, 0)), (-0.35, 1.5, -0.2), (gear_at[0] - 0.48, 1.52, 0.1)], 'start'),
        ('cable_1', [(gear_at[0] + 0.48, 1.48, 0), (1.12, 1.32, 0.05), place(c, turn, (-0.22, 0.78, 0))], 'end'),
        ('cable_2', [place(b, turn, (0.95, 0.22, 0)), (-0.3, -1.0, -0.2), (-0.2, -1.36, 0), (arrow_at[0] - 0.46, -1.42, 0.1)], 'start'),
        ('cable_3', [(arrow_at[0] + 0.48, -1.42, 0), (1.12, -1.36, 0.05), place(c, turn, (0.02, -0.78, 0))], 'end'),
    ]
    for name, points, plug in runs:
        solo(tube(name, 'bar', card, points, 0.07, seg=10))
        path = curve_points(points)
        p, q = (path[0], path[2]) if plug == 'start' else (path[-1], path[-3])
        way = (q - p).normalized()
        tube(name + '_plug', 'orange', card, [p - way * 0.02, p + way * 0.1], 0.15, step=0, seg=14)
        tube(name + '_collar', 'cream', card, [p + way * 0.16, p + way * 0.24], 0.115, step=0, seg=14)


# ---------- frontend: one page on three screens ----------
def build_frontend(card):
    def block(device, i, parent, at):
        return mover(f'block_{device}_{i}', parent, at)

    def tile(prefix, parent, w, h, mat):
        slab(prefix + '_tile', mat, parent, w, h, 0.1, 0.07, 0.03, seg=5, bseg=3)

    def lamps(prefix, parent, x, y, z, r, gap):
        for i, c in enumerate(('red', 'amber', 'green')):
            disc(f'{prefix}_{c}', c, parent, r, 0.06, 0.02, (x + i * gap, y, z), seg=6)

    mon = group('monitor', card, (-0.55, 0.62, -0.5), (0, 0.36, 0))
    slab('mon_frame', 'bar', mon, 3.45, 2.5, 0.32, 0.18, 0.06)
    slab('mon_chin', 'cream', mon, 3.45, 0.5, 0.34, 0.17, 0.06, (0, -1.16, 0))
    slab('mon_page', 'cream', mon, 3.15, 1.62, 0.05, 0.07, 0.015, (0, -0.02, 0.155))
    lamps('mon', mon, -1.45, 1.0, 0.17, 0.085, 0.24)
    slab('mon_neck', 'cream', mon, 0.72, 0.62, 0.16, 0.05, 0.04, (0, -1.6, -0.1))
    slab('mon_foot', 'cream', mon, 1.5, 0.95, 0.12, 0.16, 0.045, (0, -1.92, 0.02), (-PI / 2, 0, 0))
    b = block('monitor', 0, mon, (-0.62, 0.25, 0.22))
    picture('m0', b, 1.72, 0.86)
    b = block('monitor', 1, mon, (0.93, 0.25, 0.21))
    pills('m1', 'silver', b, 0, 0.27, 0, 1.06, 3, 0.27, 0.17)
    for i, c in enumerate(('silver', 'orange', 'silver')):
        tile(f'm{i + 2}', block('monitor', i + 2, mon, (-1.0 + i * 1.0, -0.54, 0.21)), 0.88, 0.4, c)

    tab = group('tablet', card, (1.62, -0.12, 0.55), (0, 0.3, -0.09))
    slab('tab_frame', 'bar', tab, 1.66, 2.2, 0.22, 0.17, 0.055)
    slab('tab_page', 'cream', tab, 1.42, 1.62, 0.05, 0.07, 0.015, (0, -0.14, 0.105))
    lamps('tab', tab, -0.58, 0.87, 0.12, 0.065, 0.18)
    b = block('tablet', 0, tab, (0, 0.3, 0.17))
    picture('t0', b, 1.22, 0.62)
    b = block('tablet', 1, tab, (0, -0.2, 0.16))
    pills('t1', 'silver', b, 0, 0.1, 0, 1.2, 2, 0.21, 0.14)
    for i, c in enumerate(('silver', 'orange')):
        tile(f't{i + 2}', block('tablet', i + 2, tab, (-0.32 + i * 0.64, -0.64, 0.16)), 0.56, 0.4, c)

    pho = group('phone', card, (0.12, -1.18, 1.25), (0, 0.24, 0.07))
    slab('pho_frame', 'bar', pho, 1.0, 1.95, 0.2, 0.2, 0.055)
    slab('pho_page', 'cream', pho, 0.84, 1.55, 0.05, 0.09, 0.015, (0, -0.08, 0.095))
    slab('pho_notch', 'bar', pho, 0.36, 0.1, 0.05, 0.045, 0.015, (0, 0.8, 0.095), seg=5)
    b = block('phone', 0, pho, (0, 0.38, 0.15))
    picture('p0', b, 0.72, 0.46)
    b = block('phone', 1, pho, (0, -0.08, 0.15))
    pills('p1', 'silver', b, 0, 0.09, 0, 0.7, 2, 0.19, 0.12)
    for i, c in enumerate(('silver', 'orange')):
        tile(f'p{i + 2}', block('phone', i + 2, pho, (-0.19 + i * 0.38, -0.52, 0.15)), 0.33, 0.38, c)


# ---------- domain: a connected globe and a web address ----------
def build_domain(card):
    R = 1.72

    def on_globe(lat, lon, r=R):
        a, o = math.radians(lat), math.radians(lon)
        return Vector((r * math.cos(a) * math.sin(o), r * math.sin(a), r * math.cos(a) * math.cos(o)))

    tilt = group('globe', card, (-0.55, 0.1, 0), (0.22, 0, 0.16))
    spin = mover('spin', tilt)
    ball('globe_ball', 'cream', spin, R, u=48, v=30)
    for lat in (-50, -18, 18, 50):
        tube(f'lat_{lat}', 'bar', spin, [on_globe(lat, o, R + 0.004) for o in range(0, 360, 10)], 0.026, True, 0, 6)
    for lon in range(0, 180, 45):
        ring = [on_globe(a if a <= 90 else 180 - a, lon + 22 + (0 if a <= 90 else 180), R + 0.004) for a in range(-90, 270, 10)]
        tube(f'lon_{lon}', 'bar', spin, ring, 0.026, True, 0, 6)
    spots = [(78, 0), (50, -50), (20, -72), (24, 12), (42, 52), (-14, -46), (-24, 24), (-56, -6),
             (12, 112), (-32, 95), (38, 150), (-12, 178), (14, -128), (-42, -140)]
    for i, (lat, lon) in enumerate(spots):
        ball(f'pin_{i}', 'orange', spin, 0.125, on_globe(lat, lon, R + 0.03), u=14, v=9)
    routes = [(0, 4), (1, 3), (3, 4), (1, 2), (2, 5), (5, 3), (5, 7), (6, 8), (4, 10), (8, 9), (10, 11), (11, 12), (12, 2), (13, 12), (7, 9), (0, 1)]
    for i, (a, b) in enumerate(routes):
        p, q = on_globe(*spots[a], 1), on_globe(*spots[b], 1)
        path = []
        for k in range(11):
            v = p.slerp(q, k / 10)
            path.append(v * (R + 0.03 + 0.1 * math.sin(k / 10 * PI)))
        solo(tube(f'route_{i}', 'orange', spin, path, 0.036, step=0, seg=6))

    site = window('site', card, (1.45, -0.72, 1.55), (0, 0.3, 0.12), 2.0, 1.62, 0.32)
    link = mover('link', site, (0.02, -0.2, 0.2), (0, 0, PI / 4))
    for i, x in enumerate((-0.2, 0.2)):
        loop = [(x + sx * 0.13 + 0.165 * math.cos(t), 0.165 * math.sin(t), 0.05 + 0.05 * i)
                for sx, start in ((1, -PI / 2), (-1, PI / 2)) for t in (start + k / 7 * PI for k in range(8))]
        tube(f'chain_{i}', 'orange', link, loop, 0.075, True, 0, 10)


# ---------- cloud: servers, shield and a rocket ----------
def build_cloud(card):
    puffs = [(-0.95, 0.0, 0.0, 0.78), (-0.1, 0.42, -0.1, 1.02), (0.8, 0.12, 0, 0.82), (-1.55, -0.22, 0, 0.52), (1.42, -0.22, 0, 0.55),
             (0.15, -0.15, 0.4, 0.72), (-0.65, -0.18, 0.4, 0.62)]
    bm = bmesh.new()
    for x, y, z, r in puffs:
        bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r, matrix=Matrix.Translation((x, y, z)))
    me = bpy.data.meshes.new('tmp')
    bm.to_mesh(me)
    bm.free()

    def through(me, *mods):
        tmp = bpy.data.objects.new('tmp', me)
        scene.collection.objects.link(tmp)
        for kind, props in mods:
            mod = tmp.modifiers.new(kind, kind)
            for k, v in props.items():
                setattr(mod, k, v)
        bpy.context.view_layer.update()
        out = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(tmp)
        return out

    me = through(me, ('REMESH', {'mode': 'VOXEL', 'voxel_size': 0.055}))
    for v in me.vertices:  # flat underside
        v.co.y = max(v.co.y, -0.56)
    me = through(me, ('SMOOTH', {'factor': 0.5, 'iterations': 7}), ('DECIMATE', {'ratio': 0.16}))
    cloud = group('cloud', card, (-0.45, 1.0, -0.1))
    finish('cloud_puff', me, 'cream', cloud)

    shield = mover('shield', card, (0.72, 0.72, 1.0), (0, 0.12, 0))
    line = [(0, 0.8), (0.66, 0.54), (0.66, -0.08), (0.4, -0.52), (0, -0.84), (-0.4, -0.52), (-0.66, -0.08), (-0.66, 0.54)]
    plate('shield_rim', 'orange', shield, soften(line, 0.14, 5), 0.24, 0.06)
    plate('shield_face', 'bar', shield, soften([(x * 0.78, y * 0.78) for x, y in line], 0.11, 5), 0.08, 0.025, (0, 0, 0.11))
    mark = mover('shield_check', shield, (0, 0, 0.19))
    tick('shield_tick', 'light', mark, 0.95, 0, 0.09)

    for side, x in (('l', -1.3), ('r', 0.55)):
        s = group('server_' + side, card, (x, -1.42, 0.2), (0, 0.45, 0))
        flat = (-PI / 2, 0, 0)
        slab(f'{side}_box', 'bar', s, 1.16, 1.06, 0.92, 0.17, 0.05, rot=flat)
        slab(f'{side}_top', 'cream', s, 1.2, 1.1, 0.24, 0.18, 0.07, (0, 0.5, 0), flat)
        slab(f'{side}_base', 'cream', s, 1.42, 1.32, 0.18, 0.2, 0.06, (0, -0.52, 0), flat)
        slab(f'{side}_tab', 'orange', s, 0.6, 0.12, 0.06, 0.055, 0.02, (0, -0.52, 0.66), seg=5)
        for i in range(3):
            slab(f'{side}_bay_{i}', 'silver', s, 0.64, 0.17, 0.06, 0.08, 0.025, (-0.14, 0.22 - i * 0.24, 0.54), seg=5, bseg=3)
            solo(ball(f'led_{side}_{i}', 'light' if i == 1 else 'amber', s, 0.062, (0.38, 0.22 - i * 0.24, 0.55), u=12, v=8))
        solo(tube(f'cable_{side}', 'orange', card, [(x, -0.85, 0.2), (x, -0.4, 0.2), (x * 0.45 - 0.3, -0.2, 0.05), (x * 0.45 - 0.3, 0.6, -0.05)], 0.09, seg=12))

    rocket = mover('rocket', card, (1.92, 1.35, 0.55), (0, 0, -0.5))
    lathe('hull', 'cream', rocket, [(0, -0.5), (0.2, -0.5), (0.27, -0.44), (0.345, -0.15), (0.35, 0.1), (0.31, 0.36), (0.235, 0.58)])
    lathe('nose', 'orange', rocket, [(0.24, 0.56), (0.245, 0.6), (0.16, 0.8), (0.07, 0.93), (0, 0.96)])
    lathe('nozzle', 'bar', rocket, [(0, -0.64), (0.17, -0.64), (0.2, -0.6), (0.23, -0.48), (0, -0.48)])
    ring = [(0.15 * math.cos(t), 0.15 * math.sin(t), 0) for t in (k / 20 * math.tau for k in range(20))]
    tube('port_ring', 'orange', rocket, ring, 0.05, True, 0, 8, (0, 0.14, 0.335))
    disc('port_glass', 'dark', rocket, 0.13, 0.05, 0.02, (0, 0.14, 0.335), seg=7)
    fin = soften([(0.24, 0.02), (0.52, -0.22), (0.56, -0.62), (0.26, -0.42)], 0.09, 4)
    for i, a in enumerate((0, PI, PI / 2)):
        plate(f'fin_{i}', 'orange', rocket, fin, 0.11, 0.035, rot=(0, a, 0))
    flame = mover('flame', rocket, (0, -0.62, 0))
    solo(lathe('fire', 'glow', flame, [(0, -0.62), (0.07, -0.42), (0.15, -0.2), (0.16, -0.08), (0.1, 0.0), (0, 0.0)], seg=16), True)
    steam = group('steam', card, (1.5, 0.12, 0.35))
    for i, (x, y, z, r) in enumerate([(0, 0, 0, 0.3), (0.32, -0.02, 0.05, 0.24), (-0.28, -0.06, 0.06, 0.2), (0.14, 0.2, -0.05, 0.22), (0.12, -0.12, 0.2, 0.2)]):
        ball(f'steam_{i}', 'cream', steam, r, (x, y, z), u=18, v=11)


BUILD = {'ai': build_ai, 'automation': build_automation, 'frontend': build_frontend, 'domain': build_domain, 'cloud': build_cloud}
FIT = {  # size and shift that centre each model in the same view
    'ai': (0.98, 0, 0.02), 'automation': (0.98, 0, 0), 'frontend': (0.9, -0.02, 0.3), 'domain': (0.9, -0.2, 0.08), 'cloud': (0.85, -0.12, -0.1)}
for i, name in enumerate(ORDER):
    if args.only in (None, name):
        size, x, y = FIT[name]
        CARDS[name] = group('card_' + name, ROOT, (i * SPACING, 0, 0))
        inner = group('fit_' + name, CARDS[name], (x, y, 0))
        inner.scale = (size, size, size)
        BUILD[name](inner)


def owner(o):
    return (o.parent, o.name) if o.name in SOLO else (o.parent, o.parent.name + '_mesh')


def moves(name):
    return name in MOVING or name.removesuffix('_mesh') in MOVING


if args.render:
    ROOT.rotation_euler.x = PI / 2  # stand it up for Blender
    studio((0, 0, 0), (5.3, 4.7), 0.3, -2.15)
    sheet = []
    for name, card in CARDS.items():
        for other in CARDS.values():
            other.location.x = 0 if other is card else 200
        one = args.render.replace('.png', f'-{name}.png')
        take_picture(one)
        img = bpy.data.images.load(one)
        sheet.append(np.array(img.pixels[:], dtype=np.float32).reshape(args.height, args.width, 4))
        os.remove(one)
    px = np.concatenate(sheet, axis=1)
    alpha = px[:, :, 3:]
    px[:, :, :3] = px[:, :, :3] * alpha + np.array([1, 0.98, 0.95]) * (1 - alpha)
    px[:, :, 3] = 1
    out = bpy.data.images.new('sheet', px.shape[1], px.shape[0])
    out.pixels.foreach_set(px.ravel())
    out.file_format = 'PNG'
    out.save(filepath=args.render)
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)
if args.glb:
    ROOT.rotation_euler.x = 0

    def together():
        for card in CARDS.values():
            card.location.x = 0

    export(owner, moves, together)
