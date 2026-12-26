"""Seçilebilen avatarlar: python avatars.py ÇIKTI [ad ...]   (bkz. README.md)

Köylü ve ejderhayla aynı yöntem: karakter parça parça çizilir, her karede parçalar eklemlerinden döndürülür.
Kareler tek resimde yan yana durur, uygulama bunları sırayla gösterir (`src/shared/avatar`).

Noktalar `curves.py` düzenindedir: x yana, f öne, z yukarı; 440 birim bir boydur, ayakların altı sıfırdır.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402
import bake  # noqa: E402
import kit  # noqa: E402
import portrait  # noqa: E402
from curves import K, at, ball, lump, mix, paint, shell, spline, surface, tube  # noqa: E402
from dragon import blob  # noqa: E402
from kit import mat, mesh  # noqa: E402

FRAMES, COLUMNS = 32, 8
WIDTH, HEIGHT = 420, 560
# Karakterler ekranda tek başına durur; yüzleri görünsün diye kamera köydekinden alçaktır.
TURN, TILT = math.radians(18), math.radians(9)
VIEW = Vector((math.sin(TURN) * math.cos(TILT), -math.cos(TURN) * math.cos(TILT), math.sin(TILT)))
SPAN, GROUND = 1.1, 0.95
FACE, FACE_SPAN, FACE_GROUND = 384, 0.46, 2.12

# Eklemler: omuz, dirsek, bilek, kalça, diz, ayak bileği (sağ taraf; sol tarafta x eksi olur)
ARM = 50
SHOULDER, ELBOW, WRIST = (ARM, 0, 250), (ARM, 0, 204), (ARM, 0, 162)
HIP, KNEE, ANKLE = (24, 0, 152), (24, 0, 86), (24, 0, 24)
NECK, WAIST = (0, 0, 284), (0, 0, 152)


def rgb(color):
    return kit._srgb(color)


# --- Malzeme ve şekiller ------------------------------------------------------------------------

def fabric(rough=0.85, scale=70, depth=0.2):
    """Rengini köşelerden alan, ince dokulu kumaş. Doku parçayla birlikte döner."""
    key = ('fabric', rough, scale, depth)
    if key not in kit._materials:
        m = bpy.data.materials.new('m')
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        tint, where, grain, bump = (nodes.new(f'ShaderNode{n}') for n in ('Attribute', 'TexCoord', 'TexNoise', 'Bump'))
        shade = nodes['Principled BSDF']
        tint.attribute_name = 'tint'
        shade.inputs['Roughness'].default_value = rough
        grain.inputs['Scale'].default_value = scale
        grain.inputs['Detail'].default_value = 4
        bump.inputs['Strength'].default_value = depth
        bump.inputs['Distance'].default_value = 0.006
        links.new(tint.outputs['Color'], shade.inputs['Base Color'])
        links.new(where.outputs['Object'], grain.inputs['Vector'])
        links.new(grain.outputs[0], bump.inputs['Height'])
        links.new(bump.outputs[0], shade.inputs['Normal'])
        kit._materials[key] = m
    return kit._materials[key]


def skin_of(color, glow=0.0):
    """`glow`: gölgede kalan yüzün kararmaması için hafif ışık."""
    m = mat(color, 0.52, emit=glow)
    shade = m.node_tree.nodes['Principled BSDF']
    shade.inputs['Subsurface Weight'].default_value = 0.12
    shade.inputs['Subsurface Scale'].default_value = 0.03
    return m


def loft(rings, color, material=None, sides=96, steps=8, fold=0.0, seed=0, pleats=(0, 0.0), square=1.0, thick=2.0, caps=False):
    """Üst üste halkalardan geçen kumaş. Halka: (x, f, z, yarı en, yarı derinlik). `color`: renk ya da `color(x, f, z)`.
    `fold`: kırışık miktarı, `pleats`: (sayı, derinlik) aşağı indikçe açılan pileler."""
    path = spline(rings, steps)
    last = len(path) - 1
    verts, tint = [], []
    plain = None if callable(color) else rgb(color)
    for i, (x, f, z, rx, rf) in enumerate(path):
        for j in range(sides):
            a = math.tau * j / sides
            c, s = (math.copysign(abs(v) ** square, v) for v in (math.cos(a), math.sin(a)))
            wrinkle = fold * (noise.noise(Vector((c * 2, s * 2, z / 26 + seed * 7.3))) + 0.6 * noise.noise(Vector((c * 4.5, s * 4.5, z / 13 + seed * 3.1))))
            wrinkle += pleats[1] * (i / last) * math.cos(pleats[0] * a + 0.8)
            p = (x + rx * c * (1 + wrinkle), f + rf * s * (1 + wrinkle), z)
            verts.append(at(*p))
            tint.append(plain or color(*p))
    faces = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(last) for j in range(sides)]
    if caps:
        faces += [tuple(range(sides)), tuple(last * sides + j for j in range(sides))]
    o = mesh(verts, faces, material or fabric(), smooth=True)
    paint(o, tint)
    if thick and not caps:
        rim = o.modifiers.new('s', 'SOLIDIFY')
        rim.thickness, rim.offset = thick * K, 0
    return o


def on(tree, x, z, lift=0.0):
    """Yüzün önünde (x, z) noktası ve yüzeyin yönü."""
    hit, normal, _, _ = tree.ray_cast(at(x, 200, z), Vector((0, 1, 0)))
    if hit is None:
        hit, normal, _, _ = tree.find_nearest(at(x, 40, z))
    if normal.y > 0:
        normal = -normal
    spot = hit + normal * lift * K
    return (spot.x / K, -spot.y / K, spot.z / K), normal


def line_on(tree, points, material, lift=0.6):
    """Yüze yapışan çizgi: (x, z, yarıçap)."""
    tube([(*on(tree, x, z, lift)[0], r) for x, z, r in points], material, 4, 2)


def patch_on(tree, half, top, low, color, lift, material=None):
    """Yüze oturan yama; `top(u)` ve `low(u)` kenarlarının yüksekliği, u -1 ile 1 arasındadır."""
    def point(u, v):
        u = u * 2 - 1
        spot, _ = on(tree, u * half, low(u) + (top(u) - low(u)) * v, lift)
        return at(*spot)
    shell(point, 24, 8, material or fabric(0.4, 30, 0), lambda u, v: rgb(color))


# --- Baş ----------------------------------------------------------------------------------------

def face(skin, ears=True, glow=0.0):
    """Boyun, baş, burun ve kulaklar. Yüzey ağacını döner."""
    flesh = skin_of(skin, glow)
    parts = [lump(0, -4, 352, 58, (0.96, 1, 1)), lump(0, 8, 324, 44, (0.98, 0.97, 0.92)), lump(0, 25, 300, 18, (1.2, 0.95, 0.8))]
    parts += [lump(s * 22, 24, 321, 23) for s in (-1, 1)]
    tree = surface(blob(parts, flesh, 0.0085))
    tube([(0, -4, 256, 17), (0, -3, 280, 16), (0, 0, 300, 17)], flesh, 8, 2)
    tip, _ = on(tree, 0, 328, 1.5)
    ball(tip[0] * K, -tip[1] * K, tip[2] * K, 7.4 * K, flesh, (1.05, 0.95, 0.88), 2)
    if ears:
        for s in (-1, 1):
            ball(s * 57 * K, 3 * K, 334 * K, 12 * K, flesh, (0.5, 0.85, 1.2), 2)
    return tree


def eyes_open(tree, iris, lashes=1.3, z=339):
    for s in (-1, 1):
        spot, normal = on(tree, s * 21, z)
        turn = (0, 0, math.atan2(normal.x, -normal.y))
        p = Vector(at(*spot))

        def dot(r, lift, color, shape, rough=0.25, shift=(0, 0), glow=0.0):
            q = p + normal * lift * K + Vector((shift[0] * K, 0, shift[1] * K))
            ball(*q, r * K, mat(color, rough, emit=glow), shape, 2, turn)

        dot(10.4, -2.4, '#FFFFFF', (0.88, 0.48, 1.06))
        dot(7.6, 0.6, iris, (0.9, 0.36, 1.02), shift=(-s * 0.6, -0.3))
        dot(4.4, 1.9, '#1B1210', (0.9, 0.42, 1.0), 0.15, (-s * 0.6, -0.3))
        dot(1.9, 3.3, '#FFFFFF', (1, 0.6, 1), 0.2, (-2.6, 3.0), 0.7)
        arc = [(s * 21 + dx, z + 9.6 - (dx / 10.5) ** 2 * 6, lashes * (1 if abs(dx) < 10 else 0.6)) for dx in (-10.5, -5, 0, 5, 10.5)]
        line_on(tree, arc, mat('#2A1A16', 0.6), 1.9)


def eyes_closed(tree, z=339):
    for s in (-1, 1):
        line_on(tree, [(s * 21 + dx, z - 3 + (dx / 10) ** 2 * 5, 1.7) for dx in (-10, -5, 0, 5, 10)], mat('#2A1A16', 0.6), 0.7)


def brows(tree, color, thick=2.6, z=358, slope=0.0):
    for s in (-1, 1):
        line_on(tree, [(s * 11, z - slope, thick * 0.8), (s * 20, z + 4, thick), (s * 32, z - 1, thick * 0.45)], mat(color, 0.8), 0.8)


def smile(tree, width=13, z=311, curve=5.0, color='#A24F45'):
    line_on(tree, [(u * width, z + abs(u) ** 1.8 * curve, 1.7 - abs(u) * 0.7) for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)], mat(color, 0.55), 0.5)


def grin(tree, width=17, z=315, curve=4.5, drop=11):
    """Dişleri görünen gülüş."""
    def top(u):
        return z + abs(u) ** 1.8 * curve
    patch_on(tree, width, top, lambda u: top(u) - drop * max(0, 1 - u * u) ** 0.7, '#5E1F1E', 0.5)
    patch_on(tree, width * 0.9, lambda u: top(u) - 0.6, lambda u: top(u) - 0.6 - drop * 0.6 * max(0, 1 - u * u) ** 0.7, '#FFFDF7', 1.0)
    line_on(tree, [(u * width, top(u) - drop * max(0, 1 - u * u) ** 0.7, 1.1) for u in (-1, -0.75, -0.4, 0, 0.4, 0.75, 1)], mat('#C98F78', 0.5), 0.3)
    line_on(tree, [(u * width, top(u), 1.1) for u in (-1, -0.5, 0, 0.5, 1)], mat('#9C5A4A', 0.5), 0.5)


def scalp(tones):
    ball(0, 12 * K, 362 * K, 61 * K, mat(tones[1], 0.6), (1.0, 1.0, 1.0), 3)


def mane(tones, length, seed, part=0.0, thick=9.0, wave=0.0, flare=0.0, rows=15, front=30, open_=70):
    """Ortadan ayrılıp yanlara düşen saç. `length`: uçların yüksekliği, `front`: ayrımın alında başladığı,
    `open_`: en öndeki tutamın yanda düştüğü açı (derece)."""
    rnd = random.Random(seed)
    scalp(tones)
    center, reach = Vector((0, -12, 362)), 64
    for s in (-1, 1):
        for layer in range(2):
            for k in range(rows):
                u = (k + 0.5 * layer) / (rows - 0.5)
                up, out = math.radians(front + (168 - front) * u), math.radians(open_ + (179 - open_) * u ** 0.8 + rnd.uniform(-2, 2))
                root, side = Vector((0, math.cos(up), math.sin(up))), Vector((s * math.sin(out), math.cos(out), 0))
                r0, low = thick * rnd.uniform(0.85, 1.15), length + rnd.uniform(-6, 6) + layer * 10
                points = []
                for t, size in ((0.0, 0.85), (0.3, 0.95), (0.65, 1.05), (1.0, 1.0)):
                    p = center + root.slerp(side, t) * (reach + layer * 1.6)
                    points.append((p.x + part * (1 - t), p.y, p.z, r0 * size))
                for t, size in ((0.34, 0.95), (0.7, 0.78), (0.93, 0.42), (1.0, 0.05)):
                    z = center.z + (low - center.z) * t
                    curl = wave * math.sin(t * 5 + k * 1.1) + flare * t ** 3
                    p = center + side * (reach + 1 + layer * 1.6 + curl)
                    points.append((p.x, p.y, z, r0 * size))
                tube(points, mat(tones[rnd.randrange(len(tones))], 0.5), 5, 2)


def quiff(tones, seed):
    """Yanları kısa, önü yukarı ve yana taranmış saç."""
    rnd = random.Random(seed)
    scalp(tones)
    tone = lambda: mat(tones[rnd.randrange(len(tones))], 0.5)
    center = Vector((0, -12, 362))
    # Alından enseye giden, önde kabaran ve yana yatan tutamlar
    for layer in range(2):
        for k in range(9 - layer):
            across = math.radians((k - (8 - layer) / 2) * 12.5 + rnd.uniform(-2, 2))
            puff = math.cos(across * 1.3) * (1 - layer * 0.25)
            points = []
            for up, high, sweep, size in ((20, -1, 0, 7), (32, 11, 3, 11), (52, 17, 9, 12), (80, 12, 13, 11), (108, 6, 12, 9.5), (134, 1, 9, 3)):
                a = math.radians(up + layer * 9 + abs(math.degrees(across)) * 0.12)
                r = 61 + high * puff + layer * 3 + 1.6 * math.sin(up / 13 + k * 1.7)
                p = center + Vector((math.sin(across), math.cos(across) * math.cos(a), math.cos(across) * math.sin(a))) * r
                points.append((p.x + sweep, p.y, p.z, size))
            tube(points, tone(), 6, 2)
    for s in (-1, 1):
        for row in range(4):
            for k in range(12):
                out = math.radians(62 + k * 10.4 + rnd.uniform(-2, 2))
                top = 34 - row * 15
                if out < math.radians(84) and row > 1:
                    continue
                points = []
                for drop, size in ((0, 6), (12, 7), (25, 4.5), (33, 0.5)):
                    rise = max(-0.85, min(0.95, (top - drop) / 62))
                    r = 62.5 * math.sqrt(1 - rise * rise) if rise > 0 else 62.5 - (rise * 8) ** 2 * 0.3
                    a = out + drop / 90
                    points.append((s * r * math.sin(a), center.y + r * math.cos(a), center.z + top - drop, size))
                tube(points, tone(), 4, 2)


def wrap(tree, color, seed):
    """Yüzü çevreleyen ve çenenin altından geçen başörtüsü."""
    cloth = fabric(0.78, 55, 0.12)
    center = Vector((0, -6, 346))

    def edge(b):
        """Yüz açıklığının kenarı; yüzün biraz önünde durur."""
        up = math.sin(b)
        x, z = 43.5 * math.cos(b) * (1 - 0.1 * max(0, -up)), center.z + up * (38 if up > 0 else 59)
        f = center.y + math.sqrt(max(0, 62 ** 2 - x * x - (z - center.z) ** 2))
        hit, _, _, _ = tree.ray_cast(at(x, 200, z), Vector((0, 1, 0)))
        return Vector((x, max(f, -hit.y / K + 1.5) if hit else f, z))

    def point(u, v):
        b = math.tau * u
        rim = edge(b)
        side = Vector((rim.x, 0, rim.z - center.z)).normalized()
        start = math.asin(min(0.98, math.hypot(rim.x, rim.z - center.z) / 62))
        angle = start + (math.pi - start) * v
        fold = 1 + 0.02 * noise.noise(Vector((math.cos(b) * 2.4, math.sin(b) * 2.4, v * 5 + seed))) * min(1, v * 6)
        p = center + (Vector((0, 1, 0)) * math.cos(angle) + side * math.sin(angle)) * (62 + 6 * min(1, v * 3.2) ** 0.7) * fold
        p = p.lerp(rim, max(0, 1 - v / 0.22) ** 2)
        way = p - center
        cheek = tree.ray_cast(at(*center), Vector((way.x, -way.y, way.z)).normalized())[3] or 0
        p = center + way.normalized() * max(way.length, cheek / K + 2)
        return at(p.x, p.y, p.z)

    shell(point, 120, 48, cloth, lambda u, v: rgb(color))
    tube([(*edge(math.tau * i / 40), 3.0) for i in range(41)], mat(color, 0.8), 4, 1)


def collar(color, gap, low, high, material=None, dip=0.0, fold=0.0, thick=2.4):
    """Önü açık yaka. `gap`: öndeki açıklığın yarısı (derece), `low` ve `high`: (yarı en, yarı derinlik, z).
    `dip`: uçların öne doğru ne kadar sarktığı."""
    def point(u, v):
        a = math.radians(gap + (360 - 2 * gap) * u)
        end = max(0, 1 - min(u, 1 - u) / 0.22) ** 2
        rx, rf, z = (low[i] + (high[i] - low[i]) * v for i in range(3))
        crease = 1 + fold * noise.noise(Vector((math.sin(a) * 3, math.cos(a) * 3, v * 2)))
        return at(rx * math.sin(a) * crease, rf * math.cos(a) * crease + end * dip * 0.25, z - end * dip)
    o = shell(point, 72, 10, material or fabric(0.8, 60, 0.1), lambda u, v: rgb(color))
    o.modifiers.new('s', 'SOLIDIFY').thickness = thick * K
    return o


# --- Kollar, bacaklar, ayakkabılar ---------------------------------------------------------------

def hand(s, skin, curl=4.0, spread=0.25):
    """Aşağı sarkan el: avuç öne, baş parmak dışa bakar."""
    flesh = skin_of(skin)
    x, _, z = s * WRIST[0], 0, WRIST[2]
    blob([lump(x, 0, z + 2, 9, (0.95, 0.85, 1)), lump(x, 1, z - 9, 11.5, (1, 0.62, 1.05))], flesh, 0.0065)
    for j in (-1.5, -0.5, 0.5, 1.5):
        long = 17 - abs(j - s * 0.3) * 2.2
        a = (x + j * 5.4, 1, z - 15)
        tube([(*a, 4.3), (a[0] + j * 5.4 * spread * 0.5, 1 + curl * 0.45, z - 16 - long * 0.55, 4.1), (a[0] + j * 5.4 * spread, 1 + curl * 1.5, z - 16 - long, 3.3), (a[0] + j * 5.4 * spread, 1 + curl * 1.8, z - 17 - long, 0.6)],
             flesh, 4, 2)
    tube([(x + s * 6, 2, z - 3, 4.8), (x + s * 13, 4 + curl * 0.3, z - 10, 4.5), (x + s * (16 + spread * 6), 5 + curl * 0.8, z - 18, 3.4), (x + s * (16 + spread * 7), 5 + curl, z - 20, 0.6)], flesh, 4, 2)


def bare(s, skin, top, low, r0, r1):
    x = s * ARM
    tube([(x, 0, top, r0), (x, 0, (top + low) / 2, (r0 + r1) / 2 + 0.4), (x, 0, low, r1)], skin_of(skin), 8, 2)
    ball(x * K, 0, top * K, r0 * K, skin_of(skin), (1, 1, 1), 2)


def dome(x, z, r):
    """Eklemi örten yarım küre halkaları; parça dönünce de boşluk kalmaz."""
    return [(x, 0, z + r * math.sin(a), max(0.4, r * math.cos(a)), max(0.4, r * math.cos(a))) for a in (math.radians(d) for d in (90, 72, 50, 25, 0))]


def sleeve(s, color, joint, low, r0, r1, seed, fold=0.08, material=None):
    x = s * ARM
    loft([*dome(x, joint, r0), (x, 0, (joint + low) / 2, (r0 + r1) / 2, (r0 + r1) / 2), (x, 0, low, r1, r1)], color, material, 56, 6, fold, seed, thick=2.4)


def cuff(s, color, z, r, height=6, material=None):
    x = s * ARM
    loft([(x, 0, z + height, r, r), (x, 0, z + height * 0.5, r * 1.06, r * 1.06), (x, 0, z, r, r)], color, material, 48, 4, thick=2.6)


def band(s, color, z, r, thick=2.2, dial=None):
    """Bileklik ya da saat. `dial`: kadranın rengi."""
    x = s * ARM
    tube([(x + r * math.cos(a), r * math.sin(a), z, thick) for a in (math.tau * i / 16 for i in range(17))], mat(color, 0.4), 4, 1)
    if dial:
        ball((x + s * 2) * K, (r + 1) * K, z * K, 6.5 * K, mat(color, 0.35), (1, 0.42, 1), 2)
        ball((x + s * 2) * K, (r + 2.4) * K, z * K, 5 * K, mat(dial, 0.15), (1, 0.42, 1), 2)


def trouser_top(s, color, r0, r1, seed, material=None):
    x = s * 24
    loft([(x * 0.8, 0, 168, r0 * 0.72, r0 * 0.85), (x * 0.9, 0, 150, r0 * 0.88, r0), (x, 0, 128, r0 * 0.95, r0), (x, 0, 106, (r0 + r1) / 2, (r0 + r1) / 2 * 1.03), (x, 0, 86, r1, r1)], color, material, 72, 8, 0.045, seed)


def trouser_low(s, color, r0, r1, hem, seed, material=None, fold=0.09):
    x = s * 24
    loft([*dome(x, 86, r0 * 0.99), (x, -1, (86 + hem) / 2, (r0 + r1) / 2, (r0 + r1) / 2), (x, 1, hem + 8, r1 * 1.02, r1 * 1.06), (x, 2, hem, r1, r1 * 1.05)], color, material, 72, 8, fold, seed)


def sneaker(s, color, sole, laces=None):
    x = s * 24
    blob([lump(x, -4, 15, 13, (0.92, 1, 1)), lump(x, 8, 13, 12.5, (0.98, 1.2, 0.9)), lump(x, 24, 10.5, 11.5, (1.12, 1.2, 0.82)), lump(x, -1, 26, 10.5, (0.95, 1, 1))], mat(color, 0.6), 0.0065)
    loft([(x, 10, 0.5, 12.6, 29), (x, 10, 2, 14.2, 31), (x, 10, 6, 14, 30.5), (x, 10, 8, 12.4, 28)], sole, fabric(0.6, 40, 0.05), 56, 3, square=0.86, caps=True)
    if laces:
        for i in range(3):
            tube([(x - 7, 12 + i * 5, 21 - i * 2.4, 1.1), (x, 14 + i * 5, 23.2 - i * 2.8, 1.3), (x + 7, 12 + i * 5, 21 - i * 2.4, 1.1)], mat(laces, 0.7), 4, 1)


def torso(color, seed, hem=134, chest=54, waist=52, hip=58, depth=35, fold=0.05, neck=20, material=None, sides=96, pleats=(0, 0.0)):
    return loft([(0, 0, hem, hip, depth + 5), (0, 0, 164, (hip + waist) / 2 + 1, depth + 3), (0, 0, 198, waist, depth), (0, 0, 228, chest, depth + 1), (0, -1, 248, chest - 1, depth - 1),
                 (0, -2, 266, 41, 28), (0, -2, 277, neck + 5, neck + 2), (0, -1, 283, neck, neck - 1)], color, material, sides, 8, fold, seed, pleats, square=0.86)


def hips(color, r=49, depth=31):
    loft([(0, 0, 168, r - 1, depth), (0, 0, 150, r, depth + 1), (0, 0, 134, r * 0.92, depth), (0, 0, 126, r * 0.7, depth * 0.8)], color, None, 72, 5, 0.03, 4, caps=True)


# --- Karakterler --------------------------------------------------------------------------------
# Parça: (ad, çizim, eklem, bağlı olduğu parça). `kök` ayaklarla birlikte bütün bedendir.

def assemble(body, head, arms, legs, tree_of, iris='#5B3A24', lashes=1.3, eyes=True):
    """Her karakterin aynı olan iskeleti. `arms` ve `legs`: taraf alıp (üst, alt, uç) çizimlerini dönen fonksiyonlar."""
    trees = {}

    def whole_head():
        trees['face'] = tree_of()
        head(trees['face'])

    parts = [('torso', body, WAIST, 'root'), ('head', whole_head, NECK, 'torso')]
    if eyes:
        parts += [('eyes_open', lambda: eyes_open(trees['face'], iris, lashes), NECK, 'head'), ('eyes_closed', lambda: eyes_closed(trees['face']), NECK, 'head')]
    for s, side in ((-1, 'l'), (1, 'r')):
        def flip(p, s=s):
            return (s * p[0], p[1], p[2])
        for name, draw, joint, parent in zip(('upper', 'fore', 'hand'), arms(s), (SHOULDER, ELBOW, WRIST), ('torso', f'upper_{side}', f'fore_{side}')):
            parts.append((f'{name}_{side}', draw, flip(joint), parent))
        for name, draw, joint, parent in zip(('thigh', 'shin', 'foot'), legs(s), (HIP, KNEE, ANKLE), ('root', f'thigh_{side}', f'shin_{side}')):
            parts.append((f'{name}_{side}', draw, flip(joint), parent))
    return parts


def skater():
    skin, white, jeans = '#E9B793', '#F3F1EC', '#3F4A5A'
    hair = ('#5A3B26', '#6E4A30', '#835B3B')
    denim = fabric(0.9, 95, 0.3)

    def washed(x, f, z):
        """Yıkanmış kot: öne bakan yerleri açılmış."""
        return mix(rgb('#343D4B'), rgb('#66758A'), 0.25 + f / 60 + 0.35 * noise.noise(Vector((x / 14, f / 14, z / 22))))

    def body():
        torso(white, 1, hem=132, hip=63, waist=55, fold=0.04)
        loft([(0, -1, 279, 24, 21), (0, -1, 282, 23, 20), (0, -1, 285, 21.5, 18.5)], '#E7E4DD', None, 64, 3, thick=3)
        hips(jeans)
        # Göğüsteki küçük pastel baskı
        for i, color in enumerate(('#9DB7E8', '#B9A3E3', '#E8A3B8')):
            tube([(28, 35.5 - i * 0.3, 246 - i * 9, 1.6), (31, 35 - i * 0.3, 242 - i * 9, 1.6), (28, 35.6 - i * 0.3, 239 - i * 9, 1.6)], mat(color, 0.7), 4, 1)

    def head(tree):
        brows(tree, hair[0], 2.3)
        grin(tree, 17, 306, 5, 11)
        line_on(tree, [(-14, 315, 0.7), (-7, 318, 1.6), (0, 317, 0.9), (7, 318, 1.6), (14, 315, 0.7)], mat('#9C7052', 0.9), 0.3)
        mane(hair, 306, 5, thick=9, wave=2.6, flare=8, front=27, open_=64)

    def arms(s):
        def fore():
            bare(s, skin, 204, 160, 11, 8.6)
            band(s, '#D9D8D2', 170, 9.8, 2.8, '#20242A') if s > 0 else band(s, '#17171A', 168, 9.4, 1.3)
        return (lambda: (bare(s, skin, 240, 204, 11.5, 11), sleeve(s, white, 250, 207, 18, 20, 3 + s)), fore, lambda: hand(s, skin))

    def legs(s):
        blue, strap, x = '#2147D6', '#16181D', s * 24

        def skate():
            blob([lump(x, -4, 26, 13.5, (0.95, 1.05, 1.1)), lump(x, 10, 24, 13, (1, 1.2, 0.95)), lump(x, 26, 22.5, 12, (1.1, 1.15, 0.85)), lump(x, -2, 42, 13, (0.98, 1.05, 1.2))], mat(blue, 0.28), 0.0065)
            loft([(x, 9, 10, 9, 29), (x, 9, 13, 12, 31), (x, 9, 17, 13.4, 31)], '#1B3BB4', fabric(0.35, 30, 0), 56, 3, square=0.86, caps=True)
            loft([(x, 10, 0, 1.3, 33), (x, 10, 5, 1.7, 35), (x, 10, 8, 2.2, 31), (x, 10, 11, 3, 27)], '#C9D0D8', mat('#C9D0D8', 0.22, 0.85), 40, 3, square=0.8, caps=True)
            for f, z, r in ((22, 31, 12), (9, 40, 13), (2, 52, 14)):
                tube([(x + r * math.cos(a), f + r * 0.95 * math.sin(a), z + 2 * math.sin(a), 2) for a in (math.pi * (i / 12 * 1.1 - 0.05) for i in range(13))], mat(strap, 0.6), 4, 1)
        return (lambda: trouser_top(s, washed, 27, 24, 8 + s, denim), lambda: trouser_low(s, washed, 24.5, 27, 47, 11 + s, denim, 0.12), skate)

    def pose(t):
        """Yerinde kayar: ağırlık bir ayaktan ötekine geçer, boştaki ayak yana iter."""
        w = math.sin(math.tau * t)
        limbs = {}
        for s, side in ((-1, 'l'), (1, 'r')):
            push = max(0.0, -s * w)
            bend = max(0.0, s * w)
            limbs[f'thigh_{side}'] = (s * (0.06 + 0.42 * push), 0.16 * bend - 0.22 * push, -1)
            limbs[f'shin_{side}'] = (s * (0.04 + 0.5 * push), -0.18 * bend - 0.35 * push, -1)
            limbs[f'foot_{side}'] = 10 * push
            swing = s * w
            limbs[f'upper_{side}'] = (s * (0.55 + 0.12 * push), 0.42 * swing, -0.9)
            limbs[f'fore_{side}'] = (s * (0.42 - 0.2 * swing), 0.62 + 0.4 * swing, -0.6)
            limbs[f'hand_{side}'] = ((s * 0.4, 0.75 + 0.3 * swing, -0.4), 70)
        return {**limbs, 'move': (13 * w, 0, 0), 'lean': (6, 6 * w, -6 * w), 'head': (-5, -5 * w, 5 * w)}

    return assemble(body, head, arms, legs, lambda: face(skin), '#6B4A2E'), pose


def maker():
    skin, fleece, smooth, navy = '#EDBE9C', '#1D1E22', '#26282D', '#1C2230'
    hair = ('#2A1C15', '#38261B', '#463023')
    wool = fabric(0.95, 130, 0.5)

    def jacket(x, f, z):
        """Göğsün üstü düz kumaş, altı polar."""
        return rgb(smooth if z > 232 else fleece)

    def body():
        front = surface(torso(jacket, 2, hem=132, hip=58, waist=54, chest=56, fold=0.035, material=wool))
        hips(navy)
        loft([(0, 0, 127, 56, 36), (0, 0, 132, 58.5, 39), (0, 0, 139, 58.5, 39)], '#15161A', wool, 96, 3, thick=3)
        line_on(front, [(x, 232, 0.9) for x in range(-48, 49, 6)], mat('#0E0F12', 0.6), 0.3)
        # Beyaz polo ve açık fermuar
        patch_on(front, 15, lambda u: 279, lambda u: 243 + abs(u) * 34, '#F4F2EC', 1.4, fabric(0.8, 60, 0.1))
        collar('#FBFAF6', 9, (24, 24, 274), (21, 21, 291), dip=11)
        collar('#17181C', 27, (31, 29, 268), (27, 26, 293), wool, dip=15, thick=3.4)
        tube([(*on(front, 0, z, 1)[0], 1.3) for z in (243, 230, 212, 190, 165, 135)], mat('#8C9098', 0.3, 0.7), 4, 2)
        ball(0, -37.5 * K, 241 * K, 2.6 * K, mat('#B9BDC4', 0.3, 0.7), (1, 0.6, 1.5), 2)
        # Göğüsteki küçük beyaz arma (yazısız)
        for s in (-1, 1):
            line_on(front, [(30, 244, 1.8), (30 + s * 5, 247.5, 1.6), (30 + s * 11, 248, 0.6)], mat('#F1F1F1', 0.7), 0.8)

    def head(tree):
        brows(tree, hair[0], 3.1)
        smile(tree, 14, 307, 5)
        quiff(hair, 4)

    def arms(s):
        return (lambda: sleeve(s, fleece, 250, 204, 18, 16, 5 + s, 0.08, wool),
                lambda: (bare(s, skin, 204, 160, 11, 8.6), sleeve(s, fleece, 204, 188, 15.8, 14.5, 9 + s, 0.12, wool), cuff(s, '#15161A', 181, 12.6, 9, wool)),
                lambda: hand(s, skin, 5, 0.1))

    def legs(s):
        return (lambda: trouser_top(s, navy, 25, 20, 8 + s), lambda: trouser_low(s, navy, 20.5, 19, 15, 11 + s), lambda: sneaker(s, '#17181C', '#2C2F36', '#4A4E57'))

    def pose(t):
        """Kollar bağlı, başıyla onaylar, ayağıyla tempo tutar."""
        beat = math.sin(math.tau * t * 2)
        breath = math.sin(math.tau * t)
        return {'thigh_l': (-0.16, 0, -1), 'shin_l': (-0.1, 0, -1), 'thigh_r': (0.2, 0.06, -1), 'shin_r': (0.12, 0, -1),
                'foot_l': 0, 'foot_r': 16 * max(0, beat),
                'stretch': 1.4,
                'upper_l': (-0.05, 0.62, -0.78 + 0.03 * breath), 'fore_l': (1, 0.3, -0.14), 'hand_l': ((1, -0.1, 0.12), 170),
                'upper_r': (0.05, 0.86, -0.5 + 0.03 * breath), 'fore_r': (-1, 0.26, 0.04), 'hand_r': ((-1, -0.22, 0.1), 170),
                'move': (3 * breath, 0, 0), 'lean': (-2, 1.5 * breath, 0), 'head': (3 + 4 * beat, 5 * breath, 0)}

    return assemble(body, head, arms, legs, lambda: face(skin), '#4A2E1E'), pose


def rambler():
    skin, black, cloth = '#F3C6A2', '#15161A', '#23262C'
    shell_cloth = fabric(0.5, 45, 0.16)

    def body():
        front = surface(torso(cloth, 6, hem=133, hip=63, depth=38, waist=57, chest=57, fold=0.075, material=shell_cloth, neck=27))
        loft([(0, 0, 128, 61, 41), (0, 0, 133, 64, 44), (0, 0, 139, 63, 43)], black, shell_cloth, 96, 3, thick=3, square=0.86)
        collar(cloth, 17, (38, 33, 264), (37, 37, 286), shell_cloth, dip=9, fold=0.04, thick=4)
        # Arkadaki kapüşon
        loft([(0, -18, 254, 36, 20), (0, -26, 266, 44, 25), (0, -26, 281, 43, 23)], cloth, shell_cloth, 72, 5, 0.12, 8, thick=5)
        hips(black)
        tube([(*on(front, 0, z, 1)[0], 1.2) for z in (262, 245, 220, 190, 160, 130)], mat('#6B717C', 0.35, 0.5), 4, 2)
        for s in (-1, 1):
            line_on(front, [(s * 30, 182, 0.9), (s * 34, 171, 0.9), (s * 38, 160, 0.9)], mat('#4A4F59', 0.5), 0.8)

    def head(tree):
        brows(tree, '#4A3428', 2.2, 357)
        smile(tree, 13, 307, 4.2, '#B0605A')
        wrap(tree, black, 2)
        loft([(0, 3, 292, 35, 34), (0, 3, 284, 36, 34), (0, 1, 268, 35, 30)], black, fabric(0.78, 55, 0.12), fold=0.06, seed=4)
        # Şapka: kubbe, siperlik, düğme
        shell(lambda u, v: at(69 * math.cos(math.tau * u) * math.cos(v * math.pi / 2) ** 0.94, -7 + 69.5 * math.sin(math.tau * u) * math.cos(v * math.pi / 2) ** 0.94, 372 + 51 * math.sin(v * math.pi / 2)),
              96, 20, fabric(0.85, 90, 0.2), lambda u, v: rgb('#2B2E35'))
        for i in range(6):
            a = math.pi * i / 3 + math.pi / 6
            tube([(69.4 * math.cos(a) * math.cos(b) ** 0.94, -7 + 69.9 * math.sin(a) * math.cos(b) ** 0.94, 372.3 + 51 * math.sin(b), 0.8) for b in (math.radians(d) for d in range(4, 88, 7))], mat('#17181C', 0.8), 4, 1)
        loft([(0, -7, 369, 68, 68.5), (0, -7, 373, 69.6, 70.2), (0, -7, 377, 69, 69.6)], '#1D1F24', None, 96, 3, thick=3)

        def brim(u, v):
            a = math.pi * (0.13 + 0.74 * u)
            reach = 67 + v * 36 * math.sin(math.pi * u) ** 0.5
            return at(reach * math.cos(a) * (1 - v * 0.06), -7 + reach * math.sin(a), 374 + v * 2 - 8 * math.cos(a) ** 2 * v)
        peak = shell(brim, 40, 12, fabric(0.85, 90, 0.2), lambda u, v: rgb('#22242A'))
        peak.modifiers.new('s', 'SOLIDIFY').thickness = 3 * K
        ball(0, 7 * K, 423.5 * K, 4 * K, mat('#141518', 0.7), (1, 1, 0.6), 2)
        # Yuvarlak ince gözlük
        wire = mat('#8D8273', 0.25, 0.8)
        for s in (-1, 1):
            c, n = on(tree, s * 21, 338, 7.5)
            across = Vector((0, 0, 1)).cross(n).normalized()
            ring = []
            for i in range(25):
                a = math.tau * i / 24
                p = at(*c) + (across * math.cos(a) * 16.5 + Vector((0, 0, 1)) * math.sin(a) * 15.5) * K
                ring.append((p.x / K, -p.y / K, p.z / K, 1.0))
            tube(ring, wire, 4, 1)
            tube([(s * 36.5, c[1] - 5, 341, 1), (s * 41, c[1] - 9, 342, 1), (s * 44, c[1] - 15, 342, 1)], wire, 4, 1)
        tube([(-5.5, c[1] + 3.5, 341, 1), (0, c[1] + 5, 343.5, 1), (5.5, c[1] + 3.5, 341, 1)], wire, 4, 2)

    def arms(s):
        return (lambda: sleeve(s, cloth, 250, 204, 19, 17, 5 + s, 0.09, shell_cloth),
                lambda: (sleeve(s, cloth, 204, 168, 17, 14, 9 + s, 0.1, shell_cloth), cuff(s, black, 163, 12, 7, shell_cloth)),
                lambda: hand(s, skin, 6, 0.08))

    def legs(s):
        return (lambda: trouser_top(s, black, 26, 23, 8 + s), lambda: trouser_low(s, black, 23.5, 25, 12, 11 + s), lambda: sneaker(s, '#22242A', '#3A3E47', '#6A707B'))

    def pose(t):
        """Yerinde yürür: köylülerdeki gibi bacaklar ve kollar ters sallanır."""
        limbs = {}
        for s, side, phase in ((-1, 'l', 0.0), (1, 'r', 0.5)):
            step = math.sin(math.tau * (2 * t + phase))
            lift = max(0.0, math.cos(math.tau * (2 * t + phase)))
            limbs[f'thigh_{side}'] = (s * 0.03, 0.36 * step + 0.12 * lift, -1)
            limbs[f'shin_{side}'] = (s * 0.02, 0.42 * step - 0.85 * lift - 0.08, -1)
            limbs[f'foot_{side}'] = -14 * step + 16 * lift
            limbs[f'upper_{side}'] = (s * 0.22, -0.55 * step, -1)
            limbs[f'fore_{side}'] = (s * 0.02, 0.55 - 0.55 * step, -0.9)
            limbs[f'hand_{side}'] = ((0, 0.6 - 0.5 * step, -0.85), 88)
        wave = math.sin(math.tau * 2 * t)
        return {**limbs, 'turn': -12, 'move': (0, 0, 0), 'lean': (3, 2.5 * wave, 7 * wave), 'head': (-2, -2 * wave, -5 * wave)}

    return assemble(body, head, arms, legs, lambda: face(skin, ears=False, glow=0.3), '#5A4632', 1.7), pose


def fan():
    skin, white, black = '#DDA47C', '#F5F4F0', '#17181B'
    hair = ('#17110F', '#211815', '#2B201B')

    def striped(x, f, z):
        """Siyah beyaz çubuklu forma; kenar geçişi yumuşak."""
        band = math.sin((x + 9.5) / 19 * math.pi) if z < 270 else -1
        return mix(rgb(black), rgb(white), 0.5 + band * 9)

    def body():
        front = surface(torso(striped, 7, hem=130, hip=62, waist=55, chest=56, fold=0.04, sides=320))
        loft([(0, -1, 274, 27, 24), (0, -1, 277, 26, 23), (0, -1, 281, 23, 20)], black, None, 64, 3, thick=3)
        hips(black)
        # Boyun askısı ve kartı
        for s in (-1, 1):
            line_on(front, [(s * 19, 276, 1.9), (s * 17, 264, 1.9), (s * 12, 246, 1.9), (s * 6, 226, 1.9), (0, 210, 1.9)], mat('#24262C', 0.6), 1.2)
        kit.box(0, -39.5 * K, 184 * K, 19 * K, 2.4 * K, 26 * K, mat('#1A1B1F', 0.35), 0.004)
        kit.box(0, -40.8 * K, 189 * K, 13 * K, 1.4 * K, 15 * K, mat('#E9E8E3', 0.5), 0.002)
        # Göğüste küçük kırmızı rozet (yazısız)
        ball(28 * K, -32 * K, 240 * K, 6 * K, mat('#C8242C', 0.5), (0.9, 0.3, 1.1), 2)
        ball(28 * K, -33.6 * K, 240.4 * K, 2.6 * K, mat('#FFFFFF', 0.5), (1, 0.3, 1), 2)

    def head(tree):
        brows(tree, hair[0], 3.0, 361)
        grin(tree, 15, 304, 5, 9)
        beard = mat('#241A16', 0.9)
        line_on(tree, [(-19, 304, 1.0), (-13, 313, 2.3), (-5, 317, 2.9), (0, 316, 2.2), (5, 317, 2.9), (13, 313, 2.3), (19, 304, 1.0)], beard, 0.5)
        for x, z, r in ((0, 291, 5.2), (-6, 291.5, 4.2), (6, 291.5, 4.2), (0, 286, 4.6), (-5, 287, 3.6), (5, 287, 3.6)):
            p, _ = on(tree, x, z, -1.4)
            ball(p[0] * K, -p[1] * K, p[2] * K, r * K, beard, (1, 0.8, 1), 2)
        # Güneş gözlüğü
        dark = mat('#0C0D10', 0.08)
        for s in (-1, 1):
            c, n = on(tree, s * 21, 340, 3.5)
            ball(*at(*c), 17.5 * K, dark, (1.0, 0.24, 0.84), 3, (0, 0, math.atan2(n.x, -n.y)))
            tube([(s * 36, c[1] - 4, 345, 2.2), (s * 50, 32, 345, 2), (s * 58, 6, 343, 1.8)], dark, 4, 1)
        tube([(-7, c[1] + 4, 345, 2), (0, c[1] + 5, 347, 2), (7, c[1] + 4, 345, 2)], dark, 4, 2)
        mane(hair, 292, 9, part=5, thick=9.5, wave=0.5, flare=-4, front=27, open_=66)

    def arms(s):
        def fore():
            bare(s, skin, 204, 160, 11, 8.6)
            band(s, '#111216', 169, 9.8, 2.6, '#2B2F36') if s > 0 else band(s, '#E6E5E0', 169, 9.6, 1.9)
        return (lambda: (bare(s, skin, 240, 204, 11.5, 11), sleeve(s, lambda x, f, z: mix(rgb(black), rgb(white), (z - 213) * 0.8), 250, 207, 18.5, 20, 3 + s, 0.05)), fore, lambda: hand(s, skin, 9, 0.75))

    def legs(s):
        return (lambda: trouser_top(s, black, 25, 20, 8 + s), lambda: (trouser_low(s, black, 20.5, 15, 22, 11 + s), loft([(s * 24, 1, 30, 13.5, 13.5), (s * 24, 1, 24, 14, 14), (s * 24, 1, 18, 12.5, 12.5)], '#101114', None, 56, 3, thick=3)),
                lambda: sneaker(s, '#1B1C20', '#F1EFE9', '#8A8E97'))

    def pose(t):
        """Kollar havada pençe yapar, yerinde zıplar."""
        jump = max(0.0, math.sin(math.tau * t * 2))
        bend = max(0.0, -math.sin(math.tau * t * 2))
        sway = math.sin(math.tau * t)
        limbs = {}
        for s, side in ((-1, 'l'), (1, 'r')):
            limbs[f'thigh_{side}'] = (s * 0.22, 0.2 * bend, -1)
            limbs[f'shin_{side}'] = (s * 0.16, -0.26 * bend, -1)
            limbs[f'foot_{side}'] = 22 * jump
            limbs[f'upper_{side}'] = (s * 0.92, 0.12, 0.16 + 0.3 * jump - 0.12 * bend)
            limbs[f'fore_{side}'] = (s * (0.3 - 0.14 * jump), 0.2, 0.95)
            limbs[f'hand_{side}'] = ((s * 0.1, 0.32 - 0.2 * jump, 0.95), 0)
        return {**limbs, 'hop': 15 * jump, 'move': (0, 0, 0), 'lean': (1, 3 * sway, 0), 'head': (-4, 7 * sway, 0)}

    return assemble(body, head, arms, legs, lambda: face(skin), eyes=False), pose


def city():
    skin, grey, dark, black, white = '#F1C6A6', '#8B8279', '#7C746C', '#18191C', '#F6F4EF'
    knit = fabric(0.95, 150, 0.45)

    def body():
        # Uzun etek, üstünde geniş kesimli triko
        loft([(0, 0, 176, 48, 32), (0, 0, 150, 52, 35), (0, 0, 110, 53, 37), (0, 0, 60, 55, 39), (0, 0, 20, 58, 42)], dark, knit, 144, 8, 0.02, 4, (9, 0.035), thick=3)
        front = surface(torso(grey, 3, hem=132, hip=62, waist=59, chest=57, depth=36, fold=0.03, material=knit, neck=27))
        loft([(0, 0, 128, 61, 39), (0, 0, 132, 62.5, 40.5), (0, 0, 136, 62, 40)], '#7F776F', knit, 120, 3, thick=4)
        # Çapraz devrik yaka
        def flap(u, v):
            x = -33 + u * 62
            z = 268 - 5 * math.sin(math.pi * u) - v * (24 - 15 * u)
            return at(*on(front, x, z, 2.5 + 2 * v)[0])
        shell(flap, 32, 12, knit, lambda u, v: rgb('#968D84')).modifiers.new('s', 'SOLIDIFY').thickness = 3.4 * K
        for s in (-1, 1):
            shell(lambda u, v, s=s: at(*on(front, s * (2 + u * 24 + v * 9 * (1 - u)), 272 - v * 19 * (1 - u * 0.7) - u * 2, 4.5)[0]), 10, 10, fabric(0.8, 60, 0.1),
                  lambda u, v: rgb(white)).modifiers.new('s', 'SOLIDIFY').thickness = 2 * K
        # Çapraz askı ve çanta
        line_on(front, [(36, 266, 2.4), (28, 254, 2.4), (12, 230, 2.4), (-8, 204, 2.4), (-30, 176, 2.4), (-50, 150, 2.4)], mat('#121316', 0.4), 3)
        ball(2 * K, -42 * K, 217 * K, 3 * K, mat('#D9C08A', 0.25, 0.8), (1, 0.5, 1.3), 2)
        kit.box(-60 * K, -20 * K, 108 * K, 16 * K, 34 * K, 42 * K, mat('#141518', 0.38), 0.014)
        ball(-60 * K, -38 * K, 134 * K, 3 * K, mat('#D9C08A', 0.25, 0.8), (1, 0.5, 1), 2)

    def head(tree):
        brows(tree, '#4A3226', 2.4, 357)
        smile(tree, 13, 307, 4.6, '#B8545A')
        wrap(tree, black, 5)
        cloth = fabric(0.78, 55, 0.12)
        loft([(0, 3, 293, 35, 35), (0, 4, 286, 38, 36), (0, 3, 278, 37, 34), (0, 0, 268, 32, 28)], black, cloth, fold=0.08, seed=5, pleats=(6, 0.03))
        # Omza atılan ucu
        loft([(30, -14, 286, 22, 20), (46, -20, 266, 22, 13), (56, -25, 234, 17, 8), (60, -27, 190, 19, 7)], black, cloth, 72, 8, 0.1, 3, (5, 0.08))

    def arms(s):
        return (lambda: loft([*dome(s * ARM, 250, 20), (s * (ARM + 1), 0, 226, 24, 25), (s * (ARM + 2), 0, 192, 29, 29)], grey, knit, 72, 8, 0.05, 5 + s, (4, 0.05), thick=3.5),
                lambda: (sleeve(s, white, 204, 172, 14, 12, 9 + s, 0.08), cuff(s, white, 166, 11.4, 9),
                         (band(s, '#C9CCD1', 163, 10.6, 2.4, '#EDEBE4'), band(s, '#D8DADF', 158.5, 9.6, 0.9)) if s > 0 else None),
                lambda: hand(s, skin, 4, 0.14))

    def legs(s):
        return (lambda: None, lambda: None, lambda: sneaker(s, '#1A1B1F', '#2C2E34'))

    def pose(t):
        """Bir eliyle çantanın askısını tutar, ötekiyle el sallar."""
        wave = math.sin(math.tau * t * 2)
        sway = math.sin(math.tau * t)
        return {'thigh_l': (0, 0, -1), 'shin_l': (0, 0, -1), 'thigh_r': (0, 0, -1), 'shin_r': (0, 0, -1), 'foot_l': 0, 'foot_r': 0,
                'upper_l': (-0.8, 0.3, -0.42), 'fore_l': (-0.26 + 0.26 * wave, 0.24, 0.94), 'hand_l': ((-0.1 + 0.42 * wave, 0.12, 0.95), 0),
                'upper_r': (0.42, 0.42, -0.82), 'fore_r': (-0.8, 0.62, 0.3), 'hand_r': ((-0.75, 0.3, 0.5), 150),
                'move': (4 * sway, 0, 0), 'lean': (0, 2.5 * sway, 0), 'head': (-1, -6 + 5 * sway, 0)}

    return assemble(body, head, arms, legs, lambda: face(skin, ears=False), '#4E3323', 1.9), pose


AVATARS = {'skater': skater, 'maker': maker, 'rambler': rambler, 'fan': fan, 'city': city}


# --- Canlandırma --------------------------------------------------------------------------------

def build(name):
    """Parçaları bir kez çizer; kareler arasında yalnızca yerleri değişir. Parçaları ve duruş fonksiyonunu döner."""
    kit.reset()
    parts, pose = AVATARS[name]()
    drawn = {}
    for part, draw, joint, parent in parts:
        before = set(bpy.data.objects)
        draw()
        bpy.context.view_layer.update()
        drawn[part] = ([(o, o.matrix_world.copy()) for o in set(bpy.data.objects) - before], at(*joint), parent)
    return drawn, pose


def turned(nod, tilt, spin):
    """Öne eğilme, yana yatma, dönme (derece)."""
    return Matrix.Rotation(math.radians(spin), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ Matrix.Rotation(math.radians(nod), 4, 'X')


def aimed(way, roll=0.0):
    """Aşağı sarkan parçayı (x, f, z) yönüne çevirir."""
    down, to = Vector((0, 0, -1)), Vector((way[0], -way[1], way[2])).normalized()
    return down.rotation_difference(to).to_matrix().to_4x4() @ Matrix.Rotation(math.radians(roll), 4, 'Z')


def strike(drawn, pose, blink):
    """Bir karenin duruşu. Kol ve bacak yönleri gövdeye göredir; ayağı yere değen taraf zemini belirler."""
    whole = Matrix.Rotation(math.radians(pose.get('turn', 0)), 4, 'Z') @ Matrix.Translation(at(*pose['move']))
    turns = {'root': whole}
    places = {'root': whole}
    for name, (_, joint, parent) in drawn.items():
        base = places[parent]
        if name == 'torso':
            spin = turns['root'] @ turned(*pose['lean'])
        elif name == 'head':
            spin = turns['torso'] @ turned(*pose['head'])
        elif name.startswith('eyes'):
            spin = turns['head']
        else:
            s = -1 if name.endswith('_l') else 1
            frame = turns['root'] if name.startswith(('thigh', 'shin', 'foot')) else turns['torso']
            value = pose[name]
            if name.startswith('foot'):
                spin = frame @ Matrix.Rotation(math.radians(value), 4, 'X') @ Matrix.Rotation(math.radians(s * 12), 4, 'Z')
            elif name.startswith('hand'):
                spin = frame @ aimed(value[0], -s * value[1])
            else:
                spin = frame @ aimed(value)
        spin = spin.to_3x3().to_4x4()
        turns[name] = spin
        # Bağlanan kollar kısa boylu karakterde birbirine yetişmez, ön kol biraz uzar.
        long = Matrix.Scale(pose.get('stretch', 1), 4, (0, 0, 1)) if name.startswith('fore') else Matrix()
        places[name] = Matrix.Translation(base @ joint) @ spin @ long @ Matrix.Translation(-joint)
    soles = [places[f'foot_{side}'] @ at(s * 24, f, 0) for side, s in (('l', -1), ('r', 1)) for f in (-16, 36)]
    ground = Matrix.Translation((0, 0, pose.get('hop', 0) * K - min(p.z for p in soles)))
    for name, (objects, _, _) in drawn.items():
        for o, rest in objects:
            o.matrix_world = ground @ places[name] @ rest
            o.hide_render = (name == 'eyes_open' and blink) or (name == 'eyes_closed' and not blink)


def stage(span=SPAN, ground=GROUND):
    bake.lights()
    bpy.context.scene.render.use_persistent_data = True
    portrait.camera(span, ground, VIEW)


def animate(name, out):
    drawn, pose = build(name)
    stage()
    rows = math.ceil(FRAMES / COLUMNS)
    sheet = np.zeros((rows * HEIGHT, COLUMNS * WIDTH, 4), np.float32)
    for i in range(FRAMES):
        t = i / FRAMES
        strike(drawn, pose(t), 0.6 <= t < 0.68)
        row, column = divmod(i, COLUMNS)
        # Resmin ilk satırı en alttadır, kareler ise yukarıdan başlar.
        low, left = (rows - 1 - row) * HEIGHT, column * WIDTH
        sheet[low:low + HEIGHT, left:left + WIDTH] = portrait.shoot(WIDTH, HEIGHT, 64)
    portrait.save(f'{out}/{name}.webp', sheet)
    # Düğmedeki yüz
    strike(drawn, pose(0), False)
    bpy.data.objects.remove(bpy.context.scene.camera)
    portrait.camera(FACE_SPAN, FACE_GROUND, VIEW)
    portrait.save(f'{out}/{name}_face.webp', portrait.shoot(FACE, FACE, 128))


if __name__ == '__main__':
    out, wanted = os.path.abspath(sys.argv[1]).replace('\\', '/'), sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    for name in wanted or AVATARS:
        animate(name, out)
        print('OK', name, *(f'{os.path.getsize(f"{out}/{name}{part}.webp") // 1024} KB' for part in ('', '_face')), flush=True)
