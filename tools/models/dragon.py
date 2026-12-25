"""Ejderha, mağarası ve hazinesi. Fikir Sena'nın yatırım binası ve Rana'nın hazine ekranından gelir."""
import math
import random
import bpy
from mathutils import Matrix, Vector
from kit import (apply, ball, box, bush, cyl, mat, mesh, torus, tree)

TEAL, BELLY, WING, HORN = '#25A998', '#F0D79A', '#F0814E', '#FFF0CF'
ROCK = ['#9B8BC2', '#8878B3', '#A99ACD']


def blob(parts, material, voxel=0.022):
    """Küreleri tek, yumuşak bir gövdede birleştirir. Parça: (x, y, z, r, (sx, sy, sz))."""
    objs = [ball(x, y, z, r, material, s, 3) for x, y, z, r, s in parts]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    re = o.modifiers.new('r', 'REMESH')
    re.mode, re.voxel_size, re.use_smooth_shade = 'VOXEL', voxel, True
    sm = o.modifiers.new('s', 'SMOOTH')
    sm.factor, sm.iterations = 0.6, 12
    return o


def spike(base, tip, r, material, sides=10):
    b, t = Vector(base), Vector(tip)
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r * 0.12, depth=(t - b).length,
                                    location=(b + t) / 2, rotation=(t - b).to_track_quat('Z', 'Y').to_euler())
    o = bpy.context.object
    o.data.materials.append(material)
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


def wing(side, s, spread):
    """Kanat: kemikler ve aralarındaki zar."""
    shoulder = Vector((side * 0.13, 0.13, 0.55))
    wrist = shoulder + Vector((side * 0.3 * s, 0.1, 0.42 * s * spread))
    tips = [wrist + Vector((side * 0.42 * s, 0.05, 0.12 * s)), wrist + Vector((side * 0.5 * s, 0.03, -0.22 * s)),
            wrist + Vector((side * 0.33 * s, 0.0, -0.46 * s)), shoulder + Vector((side * 0.16 * s, 0.02, -0.2 * s))]
    membrane, bone = mat(WING, 0.6), mat('#1C8678', 0.6)
    verts, faces = [tuple(wrist)], []
    outline = []
    for a, b in zip(tips, tips[1:]):
        outline.append(a)
        outline.append((a + b) / 2 + (wrist - (a + b) / 2) * 0.24)
    outline.append(tips[-1])
    outline.append(shoulder)
    verts += [tuple(v) for v in outline]
    faces = [(0, i, i + 1) for i in range(1, len(outline))]
    o = mesh(verts, faces, membrane)
    so = o.modifiers.new('s', 'SOLIDIFY')
    so.thickness, so.offset = 0.016, 0
    spike(shoulder, wrist, 0.04 * s, mat(TEAL, 0.55))
    for t in tips[:3]:
        spike(wrist, t, 0.024 * s, bone, 8)
    spike(wrist, wrist + Vector((side * 0.02, -0.02, 0.11 * s)), 0.024 * s, mat(HORN, 0.5), 8)


def head(x, y, z, r, eyes=True):
    """Kafa -y yönüne bakar."""
    before = set(bpy.data.objects)
    skin = mat(TEAL, 0.55)
    blob([(0, 0, 0, r, (1.04, 0.95, 0.92)), (0, -r * 0.72, -r * 0.3, r * 0.66, (1.12, 0.92, 0.72)),
          (0, r * 0.2, r * 0.25, r * 0.7, (1, 1, 1))], skin, 0.018)
    ink = mat('#1D2530', 0.35)
    for s in (-1, 1):
        ex, ey, ez = s * r * 0.44, -r * 0.8, r * 0.27
        if eyes:
            ball(ex, ey, ez, r * 0.28, mat('#FFFFFF', 0.2), (0.92, 0.72, 1.08), 2)
            ball(ex * 0.93, ey - r * 0.155, ez, r * 0.165, ink, (0.9, 0.5, 1.12), 2)
        ball(s * r * 0.24, -r * 1.3, -r * 0.16, r * 0.052, ink, (1, 0.6, 0.8), 2)
        spike((s * r * 0.42, r * 0.05, r * 0.72), (s * r * 0.86, r * 0.42, r * 1.62), r * 0.17, mat(HORN, 0.5))
        spike((s * r * 0.86, r * 0.1, -r * 0.02), (s * r * 1.5, r * 0.38, r * 0.22), r * 0.17, mat(WING, 0.6), 6)
        ball(s * r * 0.72, -r * 0.7, -r * 0.2, r * 0.13, mat('#F79C7E', 0.7), (1, 0.4, 0.7), 2)
        spike((s * r * 0.3, -r * 1.2, -r * 0.52), (s * r * 0.3, -r * 1.24, -r * 0.7), r * 0.055, mat('#FFFFFF', 0.3), 6)
    for i in range(3):
        a = 0.2 + i * 0.55
        spike((0, r * 0.8 * math.sin(a), r * 0.88 * math.cos(a) + r * 0.08), (0, r * 1.25 * math.sin(a + 0.1), r * 1.3 * math.cos(a) + r * 0.1),
              r * 0.13, mat(WING, 0.6), 6)
    apply(before, Matrix.Translation((x, y, z)))


def awake(head_r=0.2, wing_s=1.0, spread=1.0, gold=False, wings=True):
    """`gold`: aynı ejderhanın tek renk altın heykeli."""
    if gold:
        before = set(bpy.data.objects)
        awake(head_r, wing_s, spread, wings=wings)
        for o in set(bpy.data.objects) - before:
            o.data.materials.clear()
            o.data.materials.append(mat('#EDB53A', 0.4, 0.25))
            if any(m.type == 'REMESH' for m in o.modifiers):
                dec = o.modifiers.new('d', 'DECIMATE')
                dec.ratio = 0.2
        return
    skin = mat(TEAL, 0.55)
    parts = [(0, 0.04, 0.36, 0.25, (1.02, 0.92, 1.28)), (0, -0.02, 0.63, 0.13, (1, 1, 1.4))]
    for s in (-1, 1):
        parts += [(s * 0.2, -0.02, 0.17, 0.15, (0.85, 1.15, 1.05)), (s * 0.21, -0.19, 0.055, 0.085, (1.0, 1.45, 0.65)),
                  (s * 0.2, -0.1, 0.48, 0.07, (0.9, 1.0, 1.5)), (s * 0.185, -0.2, 0.37, 0.055, (0.9, 1.2, 1.4))]
    path = [(0.05, 0.27, 0.14, 0.12), (0.17, 0.33, 0.1, 0.105), (0.3, 0.3, 0.08, 0.09), (0.4, 0.2, 0.07, 0.075),
            (0.455, 0.07, 0.065, 0.062), (0.46, -0.06, 0.07, 0.05), (0.43, -0.17, 0.09, 0.04)]
    parts += [(x, y, z, r, (1, 1, 1)) for x, y, z, r in path]
    blob(parts, skin)
    ball(0, -0.055, 0.35, 0.21, mat(BELLY, 0.65), (0.92, 1.0, 1.32))
    for i in range(4):
        torus(0, -0.12 - 0.015 * math.sin(i), 0.19 + i * 0.1, 0.145 - abs(i - 1.2) * 0.012, 0.006, mat('#D9BA77', 0.7), (math.radians(8), 0, 0))
    for s in (-1, 1):
        for k in (-1, 0, 1):
            spike((s * 0.21 + k * 0.045, -0.29, 0.035), (s * 0.21 + k * 0.05, -0.345, 0.015), 0.02, mat(HORN, 0.4), 8)
        if wings:
            wing(s, wing_s, spread)
    spike((0.43, -0.18, 0.09), (0.37, -0.32, 0.17), 0.075, mat(WING, 0.6), 4)
    head(0, -0.08, 0.78 + head_r * 0.35, head_r)


_coin = {}


def coin_at(x, y, z, r=0.045, rot=(0, 0, 0)):
    data = _coin.get('mesh')
    try:
        data.name
    except (AttributeError, ReferenceError):
        o = cyl(0, 0, -0.14, 1, 0.28, mat('#FFC93A', 0.28, 0.55), sides=12, bevel=0.07)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='b')
        data = _coin['mesh'] = o.data
        bpy.data.objects.remove(o)
    o = bpy.data.objects.new('coin', data)
    o.scale, o.location, o.rotation_euler = (r, r, r), (x, y, z), rot
    bpy.context.collection.objects.link(o)


def hoard(x, y, z, radius, height, n, r=0.045):
    """Koni biçiminde altın yığını."""
    rnd = random.Random(int(radius * 1000) + n)
    cyl(x, y, z, radius * 0.86, height * 0.86, mat('#E39F1F', 0.4, 0.4), 0.0, 20)
    for i in range(n):
        q = math.sqrt((i + 0.5) / n)
        a = i * 2.39996
        px, py = q * radius * math.cos(a), q * radius * math.sin(a)
        coin_at(x + px, y + py, z + (1 - q) * height * 0.92 + r * 0.25, r * rnd.uniform(0.9, 1.1),
                (rnd.uniform(-0.55, 0.55), rnd.uniform(-0.55, 0.55), 0))


def gem(x, y, z, s, color, tilt=(0.0, 0.0)):
    """Kesme mücevher: üstte taç, altta sivri uç."""
    n = 8
    rings = [(0.55, 0.32), (1.0, 0.1)]
    v = [(0, 0, -0.85), (0, 0, 0.32)]
    for rr, zz in rings:
        v += [(rr * math.cos(i * math.tau / n), rr * math.sin(i * math.tau / n), zz) for i in range(n)]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(1, 2 + i, 2 + j), (2 + i, 2 + n + i, 2 + n + j, 2 + j), (0, 2 + n + j, 2 + n + i)]
    o = mesh(v, f, mat(color, 0.12, 0.1, emit=0.06))
    o.scale, o.location, o.rotation_euler = (s, s, s), (x, y, z), (tilt[0], tilt[1], 0.3)
    return o


def crystal(x, y, z, r, h, color, lean=(0, 0), glow=0.25):
    m = mat(color, 0.15, 0.05, emit=glow)
    before = set(bpy.data.objects)
    cyl(0, 0, 0, r, h * 0.72, m, r * 0.9, 6, smooth=False)
    cyl(0, 0, h * 0.72, r * 0.9, h * 0.28, m, 0, 6, smooth=False)
    apply(before, Matrix.Translation((x, y, z)) @ Matrix.Rotation(lean[0], 4, 'X') @ Matrix.Rotation(lean[1], 4, 'Y'))


def rock(x, y, z, r, scale, seed=1, detail=2, top=None, color=0):
    rnd = random.Random(seed)
    o = ball(0, 0, 0, r, mat(ROCK[color], 0.9), detail=detail, smooth=False)
    for v in o.data.vertices:
        k = rnd.uniform(0.9, 1.1)
        v.co = Vector((v.co.x * scale[0] * k, v.co.y * scale[1] * k, max(-0.02, v.co.z * scale[2] * k)))
        if top is not None and v.co.z > top:
            v.co.z = top + rnd.uniform(-0.01, 0.01)
    o.location = (x, y, z)
    return o


def torch(x, y, z, h=0.3):
    cyl(x, y, z, 0.018, h, mat('#5A3E2B'), 0.026, 8)
    cyl(x, y, z + h, 0.034, 0.03, mat('#F2B632', 0.35, 0.5), sides=10)
    e = 1.4
    ball(x, y, z + h + 0.075, 0.04, mat('#FF9A2E', 0.5, emit=e), (1, 1, 1.5), 2)
    ball(x, y, z + h + 0.065, 0.024, mat('#FFE27A', 0.5, emit=e * 1.6), (1.2, 1.2, 1.4), 2)


def gate(x, y, z, w, h, golden):
    """Mağara ağzı, -y yönüne bakar."""
    ring = mat('#F2B632', 0.32, 0.5) if golden else mat('#CFC3B0', 0.85)
    n, d = 14, 0.32

    def arch(r_in, r_out, y0, y1, material):
        v, f = [], []
        for i in range(n + 1):
            a = math.pi * i / n
            for r, yy in ((r_in, y0), (r_out, y0), (r_out, y1), (r_in, y1)):
                v.append((x + r * math.cos(a), yy, z + h - w / 2 + r * math.sin(a)))
        for i in range(n):
            a, b = i * 4, (i + 1) * 4
            f += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 2, b + 2, b + 3, a + 3), (a + 3, b + 3, b, a)]
        mesh(v, f, material, 0.008)

    arch(w / 2, w / 2 + 0.085, y, y + d, ring)
    for s in (-1, 1):
        box(x + s * (w / 2 + 0.0425), y + d / 2, z, 0.085, d, h - w / 2, ring, 0.01)
    # İçerideki altın ışıltısı, dışarıdan içeriye doğru parlaklaşır.
    for k, (s, color, e) in enumerate(((1.0, '#3A2350', 0), (0.76, '#C65A1E', 1.0), (0.5, '#FFB62E', 2.6))):
        hw, top = w / 2 * s, h - w / 2
        v = [(x - hw, y + 0.1 - k * 0.012, z)] + [(x + hw * math.cos(math.pi * i / n), y + 0.1 - k * 0.012, z + top * s + hw * math.sin(math.pi * i / n)) for i in range(n, -1, -1)] + [(x + hw, y + 0.1 - k * 0.012, z)]
        mesh(v, [tuple(range(len(v)))][::-1], mat(color, 0.9, emit=e))
    if golden:
        gem(x, y - 0.03, z + h + 0.045, 0.085, '#E8324F', (math.radians(80), 0))


PERCH = (0.1, 0.62)


def lair(level):
    """Ejderhanın dağı. Ejderha tepedeki düzlükte oturur; seviye arttıkça kapı ve hazine büyür."""
    top = 1.42
    box(0, -0.35, -0.02, 2.3, 1.7, 0.05, mat('#C2B39A'), 0.02)
    z = 0.02
    x, y = PERCH
    rock(x, y, z, 1, (1.18, 0.95, top * 1.5), 3, 3, top)
    # Düzlüğün çimi
    pts = [(x + 0.62 * math.cos(i * math.tau / 18) * (1 + 0.1 * math.sin(3 * i)), y + 0.5 * math.sin(i * math.tau / 18) * (1 + 0.1 * math.sin(2 * i + 1)), z + top + 0.03) for i in range(18)]
    mesh(pts, [tuple(range(18))], mat('#82BB5E', 0.95))
    rock(1.05, 0.35, z, 0.42, (1, 1, 1.9), 5, 2, None, 2)
    rock(-0.95, 0.75, z, 0.45, (1, 1, 1.9), 8, 2, None, 1)
    rock(0.75, 1.3, z, 0.5, (1, 1, 2.0), 11, 2, None, 0)
    rock(1.15, -0.25, z, 0.22, (1, 1, 1.1), 14, 2, None, 1)
    tree(1.12, 0.36, z + 0.72, 1.1, 'pine')
    tree(-0.98, 0.72, z + 0.76, 1.25, 'pine')
    tree(-1.2, 0.2, z, 1.2, 'pine')
    gw, gh = (0.5, 0.62) if level < 3 else (0.62, 0.78)
    gate(-0.12, -0.42, z, gw, gh, level >= 4)
    n, r, h = [(6, 0.14, 0.04), (30, 0.2, 0.12), (55, 0.27, 0.18), (90, 0.34, 0.25), (130, 0.4, 0.34)][level - 1]
    hoard(0.58, -0.66, z, r, h, n, 0.05)
    if level >= 3:
        hoard(-0.82, -0.62, z, r * 0.75, h * 0.75, n // 2, 0.05)
        gem(0.42, -0.98, z + 0.07, 0.07, '#E8324F', (0.5, 0.2))
        gem(0.95, -0.62, z + 0.07, 0.06, '#3E7BFA', (-0.4, 0.3))
    if level >= 2:
        for px in (-0.62, 0.36):
            torch(px, -0.62, z, 0.4)
    if level >= 4:
        for px, py, c in ((1.05, -0.62, '#53C7F0'), (0.93, -0.75, '#7FDBFF'), (-1.02, -0.25, '#C46BE8'), (-1.1, -0.4, '#DB93F5')):
            crystal(px, py, z, 0.075, 0.45, c, (0.15, 0.1))
    if level == 5:
        gem(0.65, -0.72, z + 0.36, 0.08, '#35C98B', (0.4, 0.1))
        gem(-0.75, -0.72, z + 0.24, 0.07, '#9B59E8', (0.5, 0.2))
    if level < 3:
        bush(-0.95, -0.75, z, 1.3)
        bush(-0.8, -0.9, z, 1.0, '#FFD34E')


# Hareketli ejderha: her parça kendi ekleminin çevresinde döner. (ad, çizim, eklem)
HEAD_AT = (0, -0.05, 0.78)


def _torso():
    skin = mat(TEAL, 0.55)
    parts = [(0, 0.04, 0.36, 0.25, (1.02, 0.92, 1.28)), (0, -0.02, 0.63, 0.13, (1, 1, 1.4))]
    for s in (-1, 1):
        parts += [(s * 0.2, -0.02, 0.17, 0.15, (0.85, 1.15, 1.05)), (s * 0.21, -0.19, 0.055, 0.085, (1.0, 1.45, 0.65)),
                  (s * 0.2, -0.1, 0.48, 0.07, (0.9, 1.0, 1.5)), (s * 0.185, -0.2, 0.37, 0.055, (0.9, 1.2, 1.4))]
    blob(parts, skin)
    ball(0, -0.055, 0.35, 0.21, mat(BELLY, 0.65), (0.92, 1.0, 1.32))
    for i in range(4):
        torus(0, -0.12 - 0.015 * math.sin(i), 0.19 + i * 0.1, 0.145 - abs(i - 1.2) * 0.012, 0.006, mat('#D9BA77', 0.7), (math.radians(8), 0, 0))
    for s in (-1, 1):
        for k in (-1, 0, 1):
            spike((s * 0.21 + k * 0.045, -0.29, 0.035), (s * 0.21 + k * 0.05, -0.345, 0.015), 0.02, mat(HORN, 0.4), 6)


def _tail():
    path = [(0.0, 0.2, 0.16, 0.13), (0.09, 0.29, 0.13, 0.12), (0.19, 0.33, 0.1, 0.105), (0.3, 0.3, 0.08, 0.09), (0.4, 0.2, 0.07, 0.075),
            (0.455, 0.07, 0.065, 0.062), (0.46, -0.06, 0.07, 0.05), (0.43, -0.17, 0.09, 0.04)]
    # Boncuk boncuk görünmesin diye aralar da doldurulur.
    fine = [tuple(p + (q - p) * k / 4 for p, q in zip(a, b)) for a, b in zip(path, path[1:]) for k in range(4)] + [path[-1]]
    blob([(x, y, z, r, (1, 1, 1)) for x, y, z, r in fine], mat(TEAL, 0.55), 0.016)
    spike((0.43, -0.18, 0.09), (0.37, -0.32, 0.17), 0.075, mat(WING, 0.6), 4)


def _eyes(r, closed):
    x, y, z = HEAD_AT[0], HEAD_AT[1] - 0.03, HEAD_AT[2] + r * 0.35
    ink = mat('#1D2530', 0.35)
    for s in (-1, 1):
        ex, ey, ez = x + s * r * 0.44, y - r * 0.8, z + r * 0.27
        if closed:
            ball(ex, ey, ez, r * 0.285, mat(TEAL, 0.55), (0.95, 0.74, 1.08), 2)
            for i in range(-3, 4):
                a = i * 0.28
                ball(ex + r * 0.2 * math.sin(a), ey - r * 0.2 * math.cos(a) * 0.98, ez - r * 0.02 - r * 0.09 * math.cos(a * 1.4), r * 0.035, ink, detail=1)
        else:
            ball(ex, ey, ez, r * 0.28, mat('#FFFFFF', 0.2), (0.92, 0.72, 1.08), 2)
            ball(ex - s * r * 0.03, ey - r * 0.155, ez, r * 0.165, ink, (0.9, 0.5, 1.12), 2)
            ball(ex - s * r * 0.03 - r * 0.05, ey - r * 0.235, ez + r * 0.075, r * 0.05, mat('#FFFFFF', 0.2, emit=0.6), detail=1)


DRAGON = [('body', _torso, (0, 0, 0)), ('tail', _tail, (0.0, 0.2, 0.16)),
          ('head', lambda: head(HEAD_AT[0], HEAD_AT[1] - 0.03, HEAD_AT[2] + 0.07, 0.2, eyes=False), HEAD_AT),
          ('eyes_open', lambda: _eyes(0.2, False), HEAD_AT), ('eyes_closed', lambda: _eyes(0.2, True), HEAD_AT),
          ('wing_l', lambda: wing(-1, 1.15, 1.0), (-0.13, 0.13, 0.55)), ('wing_r', lambda: wing(1, 1.15, 1.0), (0.13, 0.13, 0.55))]
