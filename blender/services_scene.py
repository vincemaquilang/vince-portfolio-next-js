"""Builds the big Services card's "Full-Stack" scene (components/ServiceModelScene.jsx).

    blender -b --factory-startup --python services_scene.py -- --glb out.glb --shade out.webp
    blender -b --factory-startup --python services_scene.py -- --render out.png --blend out.blend
"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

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


def owner(o):
    n = o.name
    if n.startswith(('code_', 'bar_')) or n in ('track', 'knob', 'send_button', 'send_label'):
        return o.parent, n
    if o.parent.name.startswith('db_layer'):
        return o.parent, o.parent.name + '_mesh'
    g = o.parent
    while g.parent is not ROOT:
        g = g.parent
    return g, g.name + '_body'


if args.render or args.blend:
    ROOT.rotation_euler.x = math.pi / 2  # stand it up for Blender
    studio((0.02, 1.02, 0), (7.3, 5.4), 0.42, -1.05)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=args.blend)
    if args.render:
        take_picture(args.render)
if args.glb:
    ROOT.rotation_euler.x = 0
    export(owner, lambda n: n.startswith(('bar_', 'code_', 'send_')) or n == 'knob')
