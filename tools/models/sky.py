"""Köyün çevresi: bulutlar, bulutların altındaki adalar, martı, yelkenli ve değirmen kanadı."""
import math
import random
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import delaunay_2d_cdt
from kit import apply, ball, box, bush, cyl, lamp_mat, mat, mesh, tree
from parts import CREAM, STONE, STONE_D, STONE_L, WOOD, WOOD_D, WOOD_L, beam, cone_roof, crate_of, door, stone_block, window
import dragon
from scenery import band, contains, grown

RED = '#C94F3D'


# --- Bulutlar ------------------------------------------------------------------

def cloud(seed, width, puffs):
    """Altı düz, üstü kabarık bulut."""
    rnd = random.Random(seed)
    white = mat('#DCE3F0', 1.0)
    parts = []
    for i in range(puffs):
        t = (i + 0.5) / puffs * 2 - 1
        r = 0.46 * (1 - 0.45 * t * t) * rnd.uniform(0.85, 1.2)
        parts.append((t * width, rnd.uniform(-0.12, 0.2), r * 0.8, r, (1.0, 1.0, 1.0)))
        for side in (-1, 1):
            q = r * rnd.uniform(0.6, 0.8)
            parts.append((t * width * 0.95 + rnd.uniform(-0.15, 0.15), side * r * rnd.uniform(0.75, 1.0), q * 0.6, q, (1.05, 1.0, 0.85)))
    o = dragon.blob(parts, white, 0.04)
    o.modifiers['s'].iterations = 3
    return o


CLOUDS = [('cloud_a', lambda: cloud(3, 1.05, 6), (0, 0, 0)), ('cloud_b', lambda: cloud(8, 0.8, 5), (0, 0, 0)),
          ('cloud_c', lambda: cloud(21, 0.5, 3), (0, 0, 0))]


# --- Bulutların altındaki adalar -------------------------------------------------

def land(radius, seed, top='#82BB5E', edge='#6FAE4E', sand='#F1DDAA'):
    """Yuvarlak, kumsallı ada. Çim yüzeyi z=0'dadır, köyle aynı yükseklikte."""
    rnd = random.Random(seed)
    shift = [rnd.uniform(0, math.tau) for _ in range(3)]
    n, line = 110, []
    for i in range(n):
        a = i * math.tau / n
        r = radius * (1 + 0.13 * math.sin(2 * a + shift[0]) + 0.08 * math.sin(3 * a + shift[1]) + 0.03 * math.sin(7 * a + shift[2]))
        line.append(Vector((r * math.cos(a), r * math.sin(a))))
    pts = list(line)
    step = 0.4
    m = int(radius * 1.4 / step)
    for j in range(-m, m + 1):
        for i in range(-m, m + 1):
            p = Vector(((i + 0.5 * (j % 2)) * step, j * step * 0.9))
            if contains(line, p) and min((p - q).length for q in line[::3]) > 0.25:
                pts.append(p)
    v, _, faces, *_ = delaunay_2d_cdt(pts, [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-4)
    mesh([(p.x, p.y, 0) for p in v], [tuple(f) for f in faces], mat(top, 0.95))
    a, b, c, d = line, grown(line, 0.1), grown(line, 0.6), grown(line, 1.0)
    band(a, 0.0, b, -0.18, mat(edge, 0.95), False)
    band(b, -0.18, c, -0.38, mat(sand, 0.95))
    band(c, -0.38, d, -0.6, mat(sand, 0.95))
    return line


def scatter(line, seed, count, draw, clear):
    """Boş yerlere bitki. `clear`: (x, y, r) boş kalacak daireler."""
    rnd, placed = random.Random(seed), []
    for _ in range(count * 30):
        if len(placed) >= count:
            return
        p = Vector((rnd.uniform(-4, 4), rnd.uniform(-4, 4)))
        if not contains(line, p) or min((p - q).length for q in line[::3]) < 0.25:
            continue
        if any(math.hypot(p.x - x, p.y - y) < r for x, y, r in clear) or any((p - q).length < 0.45 for q in placed):
            continue
        placed.append(p)
        draw(p.x, p.y, rnd)


def mountain(x, y, r, h, seed, snow):
    """Sivri, köşeli dağ; `snow` yüksekliğinin üstü karlıdır."""
    rnd = random.Random(seed)
    sides, rows = 15, 9
    v, f = [(x, y, h)], []
    for k in range(1, rows + 1):
        t = k / rows
        for i in range(sides):
            a = (i + 0.5 * (k % 2)) * math.tau / sides
            ridge = 1 + 0.2 * math.sin(a * 3 + seed) + rnd.uniform(-0.1, 0.1)
            rr = r * t ** 1.12 * ridge
            v.append((x + rr * math.cos(a), y + rr * math.sin(a), max(-0.02, h * (1 - t) ** 1.12 + (rnd.uniform(-0.1, 0.1) if k < rows else 0))))
    f += [(0, 1 + i, 1 + (i + 1) % sides) for i in range(sides)]
    for k in range(rows - 1):
        for i in range(sides):
            a, b = 1 + k * sides + i, 1 + k * sides + (i + 1) % sides
            c, d = a + sides, b + sides
            f += [(a, c, b), (b, c, d)] if k % 2 else [(a, c, d), (a, d, b)]
    split = {True: [], False: []}
    for face in f:
        z = sum(v[i][2] for i in face) / 3
        split[z > snow + 0.25 * math.sin(face[1] * 2.1)].append(face)
    for white, faces in split.items():
        if faces:
            mesh(v, faces, mat('#F7FBFF', 0.9) if white else mat('#8F96AE', 0.95))


def peak():
    """Karlı Zirve."""
    line = land(3.3, 4, '#A9C98F', '#8FB377')
    mountain(-0.1, 0.6, 2.0, 4.3, 2, 2.2)
    mountain(1.35, 0.1, 1.35, 2.7, 6, 1.7)
    mountain(-1.5, 0.1, 1.2, 2.2, 9, 1.5)
    scatter(line, 5, 26, lambda x, y, q: tree(x, y, 0, q.uniform(1.4, 2.2), 'pine'), [(-0.1, 0.6, 2.0), (1.35, 0.1, 1.35), (-1.5, 0.1, 1.2)])


def lighthouse():
    """Fener Adası."""
    line = land(2.7, 9)
    for x, y, r, s in ((0.1, 0.35, 1.0, 1), (0.8, 0.7, 0.7, 3), (-0.7, 0.75, 0.75, 5)):
        dragon.rock(x, y, -0.02, r, (1.1, 1, 0.85), s, 2).data.materials[0] = mat('#A9A7A2', 0.95)
    z = 0.72
    for i in range(6):
        r0, r1 = 0.42 - i * 0.032, 0.42 - (i + 1) * 0.032
        cyl(0.1, 0.3, z + i * 0.42, r0, 0.42, mat(RED if i % 2 else CREAM, 0.85), r1, 16)
    top = z + 6 * 0.42
    cyl(0.1, 0.3, top, 0.36, 0.07, mat(STONE_D), sides=16)
    cyl(0.1, 0.3, top + 0.07, 0.17, 0.3, lamp_mat(), sides=12)
    cone_roof(0.1, 0.3, top + 0.37, 0.28, 0.34, (RED, RED, RED), 12)
    # Bekçi evi
    box(-1.05, -0.55, 0, 0.75, 0.62, 0.45, mat(CREAM, 0.9), 0.01)
    from kit import gable
    gable(-1.05, -0.55, 0.45, 0.75, 0.62, 0.34, mat('#3F6E9A', 0.9), 'x', 0.1)
    door('l', -1.05, -0.86, 0, 0.2, 0.3)
    for i in range(8):
        box(1.2 + i * 0.19, -1.7, -0.12, 0.16, 0.5, 0.05, mat(WOOD_L if i % 2 else '#B98556'), 0.008)
    scatter(line, 7, 12, lambda x, y, q: tree(x, y, 0, q.uniform(1.2, 1.7)), [(0.1, 0.4, 1.5), (-1.05, -0.55, 0.8), (1.6, -1.7, 0.9)])


def forest():
    """Kadim Orman."""
    line = land(3.2, 13, '#6FA957', '#5E9548')
    bark, z = mat('#7B5638', 0.95), 0
    dragon.blob([(0, 0.2, 0.2 + i * 0.26, 0.5 - i * 0.035, (1, 1, 1.2)) for i in range(9)] +
                [(0.62 * math.cos(a), 0.2 + 0.62 * math.sin(a), 0.08, 0.24, (1.5, 1.5, 0.8)) for a in (0.2, 1.5, 2.7, 3.9, 5.2)], bark, 0.06)
    for a, h, l in ((0.6, 1.9, 1.1), (2.4, 2.0, 1.0), (4.4, 1.8, 1.1)):
        beam((0, 0.2, h - 0.4), (l * math.cos(a), 0.2 + l * math.sin(a), h + 0.5), 0.2, bark)
    rnd = random.Random(2)
    for i in range(17):
        a, q = i * 2.4, math.sqrt((i + 0.5) / 17)
        ball(1.5 * q * math.cos(a), 0.2 + 1.5 * q * math.sin(a), 3.05 - 0.75 * q * q + rnd.uniform(-0.1, 0.1), rnd.uniform(0.55, 0.75), mat(('#4E9450', '#5FA84F', '#74BB58')[i % 3], 0.95), (1, 1, 0.82), 2)
    scatter(line, 3, 40, lambda x, y, q: tree(x, y, 0, q.uniform(1.5, 2.5), 'round' if q.random() < 0.7 else 'pine'), [(0, 0.2, 0.95)])


def crystals():
    """Kristal Kayalıklar."""
    line = land(3.0, 17, '#8FA3C9', '#7488B3', '#E4DDF0')
    for x, y, r, s in ((0, 0.4, 1.0, 1), (1.1, 0.1, 0.65, 2), (-1.1, 0.3, 0.7, 4), (0.3, -0.7, 0.45, 6)):
        dragon.rock(x, y, -0.02, r, (1.15, 1, 0.8), s, 2, None, s % 3)
    for x, y, r, h, c, lean in ((0, 0.5, 0.42, 3.6, '#7FDBFF', (0.05, -0.05)), (0.75, 0.2, 0.3, 2.5, '#C46BE8', (0.1, 0.28)), (-0.7, 0.25, 0.32, 2.7, '#DB93F5', (0.1, -0.3)),
                                (0.3, -0.25, 0.22, 1.7, '#53C7F0', (0.3, 0.12)), (-0.35, -0.35, 0.2, 1.4, '#9B8BFF', (0.35, -0.2)), (1.45, -0.3, 0.17, 1.2, '#7FDBFF', (0.2, 0.3)), (-1.6, -0.2, 0.18, 1.3, '#C46BE8', (0.2, -0.3))):
        dragon.crystal(x, y, 0.1, r, h, c, lean, 0.18)
    scatter(line, 4, 14, lambda x, y, q: dragon.crystal(x, y, 0, q.uniform(0.05, 0.1), q.uniform(0.3, 0.7), q.choice(('#7FDBFF', '#C46BE8', '#DB93F5')), (q.uniform(-0.2, 0.2), q.uniform(-0.2, 0.2)), 0.2), [(0, 0.3, 1.6)])


def ruins():
    """Kayıp Tapınak."""
    line = land(2.9, 23, '#C9CF8A', '#AEB673')
    box(0, 0.3, 0, 2.7, 2.1, 0.16, mat(STONE_D), 0.02)
    box(0, 0.3, 0.16, 2.4, 1.8, 0.16, mat(STONE), 0.02)
    heights = {(-1, -0.35): 1.7, (-0.35, -0.35): 1.7, (0.35, -0.35): 0.8, (1, -0.35): 1.7, (-1, 0.95): 1.7, (-0.35, 0.95): 1.7, (0.35, 0.95): 1.7, (1, 0.95): 1.2}
    for (x, y), h in heights.items():
        box(x, y, 0.32, 0.36, 0.36, 0.1, mat(STONE_L), 0.012)
        cyl(x, y, 0.42, 0.14, h, mat(STONE_L), 0.125, 10, smooth=False)
        if h > 1.5:
            box(x, y, 0.42 + h, 0.36, 0.36, 0.1, mat(STONE_L), 0.012)
    box(-0.68, -0.35, 2.22, 1.05, 0.34, 0.2, mat(STONE), 0.015)
    box(-0.35, 0.95, 2.22, 1.75, 0.34, 0.2, mat(STONE), 0.015)
    from kit import gable
    gable(-0.35, 0.95, 2.42, 1.75, 0.34, 0.5, mat(STONE_L), 'x', 0.02)
    stone_block(0.6, -1.15, 0, 0.5, 0.34, 0.22, 3)
    cyl(1.35, -1.0, 0.1, 0.13, 0.7, mat(STONE_L), 0.13, 10, smooth=False, rot=(math.pi / 2, 0, 0.6))
    ball(0, 0.3, 0.62, 0.24, mat('#FFC93A', 0.3, 0.5, emit=0.15), detail=3)
    cyl(0, 0.3, 0.32, 0.2, 0.12, mat(STONE_L), 0.16, 10)
    scatter(line, 6, 20, lambda x, y, q: tree(x, y, 0, q.uniform(1.2, 1.9)) if q.random() < 0.6 else bush(x, y, 0, 1.5, '#FFD34E'), [(0, 0.3, 1.75), (0.8, -1.1, 0.8)])


def base():
    """Ekran başlıklarında yapıların üstünde durduğu, bulutların arasındaki yüzen ada (yalnızca resim)."""
    line = land(2.75, 31, '#82BB5E', '#6FAE4E')
    for o in list(bpy.data.objects):  # kumsal yerine kayalık
        if o.data.materials and tuple(round(c, 2) for c in o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:1]) == (round(_first('#F1DDAA'), 2),):
            bpy.data.objects.remove(o)
    rnd = random.Random(4)
    rows = [(0.09, -0.16), (0.02, -0.5), (-0.25, -0.95), (-0.8, -1.45), (-1.5, -1.9)]
    lines = [[p + Vector((rnd.uniform(-0.06, 0.06), rnd.uniform(-0.06, 0.06))) * (k > 0) for p in grown(line, d)] for k, (d, _) in enumerate(rows)]
    for k in range(len(rows) - 1):
        band(lines[k][::2], rows[k][1], lines[k + 1][::2], rows[k + 1][1], mat(('#B99B6B', '#A98A5E', '#96794F', '#866B45')[k], 0.95), False)
    scatter(line, 12, 13, lambda x, y, q: tree(x, y, 0, q.uniform(1.3, 1.9), 'pine' if q.random() < 0.4 else 'round'), [(0.75, -0.75, 2.45), (0, 0, 1.5), (-0.9, -1.4, 1.2), (1.4, 0.9, 1.2)])
    scatter(line, 8, 12, lambda x, y, q: bush(x, y, 0, q.uniform(0.9, 1.3), q.choice((None, '#FFD34E', '#FF7FA5', '#FFFFFF'))), [(0, 0, 1.75)])


def _first(color):
    from kit import _srgb
    return _srgb(color)[0]


ISLES = {'peak': peak, 'lighthouse': lighthouse, 'forest': forest, 'crystals': crystals, 'ruins': ruins}


# --- Köyün çevresindeki hareketliler; -y yönüne bakarlar ----------------------------

def _gull_wing(s):
    v = [(0, -0.05, 0), (0, 0.06, 0), (s * 0.16, 0.05, 0.03), (s * 0.16, -0.05, 0.035), (s * 0.34, 0.08, 0.0), (s * 0.3, 0.01, 0.005)]
    m = mat('#FFFFFF', 0.95, emit=0.1)
    mesh(v, [(0, 1, 2, 3)], m)
    mesh(v, [(3, 2, 4, 5)], mat('#8D9BA8', 0.95))


def _gull():
    white = mat('#FFFFFF', 0.95, emit=0.1)
    ball(0, 0.02, 0, 0.05, white, (0.8, 2.1, 0.8), 2)
    ball(0, -0.1, 0.022, 0.034, white, detail=2)
    cyl(0, -0.145, 0.006, 0.012, 0.035, mat('#F2A33A'), 0, 6, rot=(math.pi / 2, 0, 0))


def _boat():
    hull, n = mat(WOOD, 0.9), 10
    rim, keel = [], []
    for i in range(n * 2):
        t = i / n * math.pi
        x, y = 0.17 * math.sin(t) * (1 if math.cos(t) < 0.3 else 0.8), 0.42 * math.cos(t)
        rim.append((x, y, 0.13 + 0.07 * abs(math.cos(t)) ** 2))
        keel.append((x * 0.55, y * 0.8, -0.05))
    v = rim + keel
    k = len(rim)
    mesh(v, [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)], hull, 0, True)
    mesh([(x * 0.92, y * 0.94, 0.09) for x, y, _ in rim], [tuple(range(k))], mat(WOOD_L))
    cyl(0, 0.0, 0.08, 0.014, 0.78, mat(WOOD_D), sides=8)
    sail = mat('#FFF6E5', 0.95)
    mesh([(0, 0.02, 0.2), (0, 0.02, 0.82), (0.05, 0.36, 0.22)], [(0, 1, 2)], sail)
    mesh([(0, -0.03, 0.76), (0, -0.03, 0.22), (0.04, -0.36, 0.2)], [(0, 1, 2)], mat(RED, 0.95))


def _mill():
    for i in range(4):
        before = set(bpy.data.objects)
        box(0, 0, 0, 0.028, 0.02, 0.5, mat(WOOD_D), 0)
        box(0.06, 0, 0.1, 0.12, 0.012, 0.38, mat('#FFFFFF', 0.9), 0)
        apply(before, Matrix.Rotation(math.radians(20 + 90 * i), 4, 'Y'))


LIFE = [('gull', _gull, (0, 0, 0)), ('gull_wing_l', lambda: _gull_wing(-1), (0, 0, 0)), ('gull_wing_r', lambda: _gull_wing(1), (0, 0, 0)),
        ('boat', _boat, (0, 0, 0)), ('mill', _mill, (0, 0, 0)),
        ('puff', lambda: ball(0, 0, 0, 0.1, mat('#FFFFFF', 1.0, emit=0.15), detail=2), (0, 0, 0))]
