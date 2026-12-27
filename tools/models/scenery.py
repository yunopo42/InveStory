"""Ada, köylü ve hedef yapıları. Yerleşim uygulamayla ortak dosyadan okunur."""
import json
import math
import os
import random
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import kit
from kit import ball, box, bush, cyl, mat, mesh, tree
from parts import (CREAM, GOLD, STONE, STONE_D, STONE_L, WOOD, WOOD_D, WOOD_L, barrel, battlement, beam, cone_roof, crate_of,
                   door, lantern, moved, round_tower, sack, stone_block)
import dragon

LAYOUT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/features/village/world/layout.json')))
SEA_Z = -0.42
HALF = {'castle': 1.75, 'farm': 1.25, 'investment': 1.2}


def cells():
    out = [(x, y, HALF.get(k, 1.05)) for k, (x, y) in LAYOUT['plots'].items()]
    return out + [(x, y, 1.05) for k in ('tower', 'statue') for x, y in LAYOUT['goalSites'][k]]


def to_segment(px, py, seg):
    x0, y0, x1, y1 = seg
    dx, dy = x1 - x0, y1 - y0
    t = max(0, min(1, ((px - x0) * dx + (py - y0) * dy) / max(1e-9, dx * dx + dy * dy)))
    return math.hypot(px - x0 - t * dx, py - y0 - t * dy)


def river_segments():
    r = LAYOUT['river']
    return [(*a, *b) for a, b in zip(r, r[1:])]


def shore():
    return outline([(x, y, h * 1.414 + 0.55) for x, y, h in cells()] + [(-1.8, -5.6, 1.3), (5.6, -4.9, 1.0)], 260)


def outline(spots, n):
    """Kıyı çizgisi: bütün daireleri (x, y, yarıçap) saran yumuşak eğri."""
    k, out = 0.55, []

    def field(x, y):
        return -k * math.log(sum(math.exp(-(math.hypot(x - a, y - b) - r) / k) for a, b, r in spots))

    for i in range(n):
        a = i * math.tau / n
        lo, hi = 1.0, 15.0
        for _ in range(26):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if field(mid * math.cos(a), mid * math.sin(a)) < 0 else (lo, mid)
        r = lo + 0.07 * math.sin(a * 17) + 0.05 * math.sin(a * 29 + 1)
        out.append(Vector((r * math.cos(a), r * math.sin(a))))
    return out


def grown(points, d):
    n = len(points)
    out = []
    for i, p in enumerate(points):
        t = (points[(i + 2) % n] - points[i - 2]).normalized()
        out.append(p + Vector((t.y, -t.x)) * d)
    return out


def band(a, za, b, zb, material, smooth=True):
    n = len(a)
    v = [(p.x, p.y, za) for p in a] + [(p.x, p.y, zb) for p in b]
    return mesh(v, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], material, 0, smooth)


def raw(verts, colors, tris):
    """Işık işlenmeyen, rengi elle verilen parça (deniz, köpük, ırmak)."""
    pos = np.array(verts, float)[:, [0, 2, 1]] * (1, 1, -1)
    return (np.round(pos * 2048).astype(np.int16), np.round(np.array(colors, float) * 255).astype(np.uint8), np.array(tris, np.uint32).ravel())


def ring_strip(lines, z, colors):
    n, v, c, f = len(lines[0]), [], [], []
    for line, color in zip(lines, colors):
        v += [(p.x, p.y, z) for p in line]
        c += [color] * n
    for r in range(len(lines) - 1):
        for i in range(n):
            j = (i + 1) % n
            f += [(r * n + i, (r + 1) * n + i, (r + 1) * n + j), (r * n + i, (r + 1) * n + j, r * n + j)]
    return raw(v, c, f)


def rgb(hex_color, a=1.0):
    h = hex_color.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def river_line(step=0.12):
    """Irmağın sık noktalı, yumuşak orta çizgisi."""
    p = [Vector(q) for q in LAYOUT['river']]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        n = max(2, round((c - b).length / step))
        for i in range(n):
            t = i / n
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def river_sides(line, grow=0.0):
    left, right = [], []
    for i, p in enumerate(line):
        t = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        n = Vector((-t.y, t.x))
        w = 0.3 + 0.03 * math.sin(i * 0.7) + 0.25 * max(0, i / len(line) - 0.8) + grow
        if i < 4:
            w *= math.sqrt((i + 0.6) / 4.6)
        left.append(p + n * w)
        right.append(p - n * w)
    return left, right


def grass_material():
    """Hafif lekeli çim."""
    m = mat('#82BB5E', 0.95)
    if m.get('noisy'):
        return m
    m['noisy'] = True
    nt = m.node_tree
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 0.75, 2.5
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.38, 0.62
    ramp.color_ramp.elements[0].color = (*kit._srgb('#73AE52'), 1)
    ramp.color_ramp.elements[1].color = (*kit._srgb('#8DC568'), 1)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    nt.links.new(geo.outputs['Position'], noise.inputs['Vector'])
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def bridge(x, y):
    """Irmağı y yönünde geçen taş köprü."""
    n = 8
    for i in range(n):
        t = (i + 0.5) / n * 2 - 1
        h = 0.13 * (1 - t * t)
        box(x, y + t * 0.55, -0.02 + h, 0.68, 0.15, 0.07, mat(WOOD_L if i % 2 else '#B98556'), 0.01)
    for s in (-1, 1):
        for t in (-1, 0, 1):
            box(x + s * 0.33, y + t * 0.5, 0.0, 0.07, 0.07, 0.24 + 0.13 * (1 - t * t), mat(WOOD_D), 0.01)
        beam((x + s * 0.33, y - 0.5, 0.21), (x + s * 0.33, y, 0.34), 0.05, mat(WOOD_D))
        beam((x + s * 0.33, y, 0.34), (x + s * 0.33, y + 0.5, 0.21), 0.05, mat(WOOD_D))


def jetty(x0, y0, x1, y1):
    """Karadan denize uzanan düz iskele; ucunda kayık bağlama direkleri."""
    length = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / length, (y1 - y0) / length
    yaw = math.atan2(uy, ux)
    for i in range(int(length / 0.17)):
        d = (i + 0.5) * 0.17
        box(x0 + ux * d, y0 + uy * d, -0.05, 0.15, 0.62, 0.05, mat(WOOD_L if i % 2 else '#B98556'), 0.008, yaw)
    for d in (length * 0.55, length - 0.1):
        for s in (-1, 1):
            cyl(x0 + ux * d - uy * s * 0.29, y0 + uy * d + ux * s * 0.29, SEA_Z - 0.05, 0.05, 0.55, mat(WOOD_D), sides=8)


def paths(roads, rnd):
    """Toprak yollar ve üstlerindeki taşlar."""
    for z, grow, color in ((-0.02, 0.05, '#C6AD78'), (-0.017, 0.0, '#E6D2A2')):
        for x0, y0, x1, y1 in roads:
            w = 0.31 + grow
            box((x0 + x1) / 2, (y0 + y1) / 2, z, abs(x1 - x0) + 2 * w, abs(y1 - y0) + 2 * w, 0.026, mat(color, 0.95), 0)
    for x0, y0, x1, y1 in roads:
        for _ in range(int(3.2 * (abs(x1 - x0) + abs(y1 - y0)))):
            t, w = rnd.random(), rnd.uniform(-0.22, 0.22)
            x, y = x0 + (x1 - x0) * t + (w if x0 == x1 else 0), y0 + (y1 - y0) * t + (w if y0 == y1 else 0)
            if abs(y + 5.35) > 0.6:
                box(x, y, 0.0, rnd.uniform(0.08, 0.16), rnd.uniform(0.07, 0.11), 0.015, mat(rnd.choice(('#D3BC87', '#F0DFB6'))), 0.003, rnd.uniform(0, 1.5))


def shallows(line):
    """Adanın çevresindeki açık renkli su ve köpük."""
    return [
        ('sea', ring_strip([grown(line, 0.45), grown(line, 0.95), grown(line, 1.6), grown(line, 2.9)], SEA_Z, [rgb('#A9EBE6', 0.85), rgb('#7FDCE0', 0.75), rgb('#5CC6DA', 0.45), rgb('#4FBAD6', 0.0)]), (0, 0, 0)),
        ('foam', ring_strip([grown(line, 0.6), grown(line, 0.68), grown(line, 0.76)], SEA_Z + 0.012, [rgb('#FFFFFF', 0.0), rgb('#FFFFFF', 0.9), rgb('#FFFFFF', 0.0)]), (0, 0, 0)),
    ]


def pier():
    for i in range(14):
        box(6.25, -4.95 - i * 0.17, -0.1, 0.6, 0.15, 0.05, mat(WOOD_L if i % 2 else '#B98556'), 0.008)
    for i in range(7):
        box(6.6 + i * 0.17, -6.1, -0.1, 0.15, 0.5, 0.05, mat(WOOD_L if i % 2 else '#B98556'), 0.008)
    for x, y in ((5.98, -5.6), (6.52, -5.6), (5.98, -6.4), (6.52, -6.5), (5.98, -7.2), (6.52, -7.2), (7.75, -5.88), (7.75, -6.33)):
        cyl(x, y, SEA_Z - 0.05, 0.05, 0.5, mat(WOOD_D), sides=8)
    barrel(6.05, -6.9, -0.05)
    crate_of(6.45, -5.3, -0.05, '#C9A46A')


def island():
    rnd = random.Random(11)
    line = shore()
    river = river_line()
    left, right = river_sides(river)
    bank = left + right[::-1]
    # Çim: kıyı ve ırmak kenarı kesin çizgi, arası eşit aralıklı noktalar
    pts, edges = list(line), [(i, (i + 1) % len(line)) for i in range(len(line))]
    inside_line = [p for p in bank if to_shore(p, line) > 0.1]
    base = len(pts)
    pts += inside_line
    edges += [(base + i, base + i + 1) for i in range(len(inside_line) - 1)]
    step = 0.26
    segs = [(*a, *b) for a, b in zip(river, river[1:])]
    for j in range(int(22 / step)):
        for i in range(int(22 / step)):
            p = Vector((-10.5 + (i + 0.5 * (j % 2)) * step, -10.5 + j * step * 0.9))
            if to_shore(p, line) > 0.16 and abs(min(to_segment(p.x, p.y, s) for s in segs) - 0.32) > 0.12:
                pts.append(p)
    v, _, faces, *_ = delaunay_2d_cdt(pts, edges, [], 1, 1e-4)
    poly = [Vector(p) for p in bank]
    keep = []
    for f in faces:
        c = sum((v[i] for i in f), Vector((0, 0))) / 3
        if not contains(poly, c):
            keep.append(tuple(f))
    mesh([(p.x, p.y, 0) for p in v], keep, grass_material())
    # Kıyı: çim eteği, kum, deniz altı
    a, b, c, d = line, grown(line, 0.07), grown(line, 0.62), grown(line, 1.0)
    band(a, 0.0, b, -0.16, mat('#6FAE4E', 0.95), False)
    band(b, -0.16, c, -0.37, mat('#F1DDAA', 0.95))
    band(c, -0.37, d, -0.6, mat('#E6CF97', 0.95))
    # Irmak yatağı
    n = len(river)
    mesh([(p.x, p.y, 0) for p in left] + [(p.x, p.y, -0.16) for p in left], [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], mat('#A98A5E', 0.95))
    mesh([(p.x, p.y, 0) for p in right] + [(p.x, p.y, -0.16) for p in right], [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], mat('#A98A5E', 0.95))

    # Yollar
    paths(LAYOUT['roads'], rnd)
    bridge(2.15, -5.35)
    pier()
    for ends in LAYOUT['piers'].values():
        jetty(*ends)
    # Pınar
    for x, y, r in ((-3.1, -5.2, 0.24), (-2.95, -5.6, 0.18), (-2.65, -5.05, 0.15), (-3.3, -5.5, 0.17)):
        dragon.rock(x, y, -0.02, r, (1.1, 1, 1.0), int(r * 100), 1).data.materials[0] = mat('#B8B4AB', 0.95)

    for x, y in ((-1.65, -1.72), (1.72, 1.65), (2.62, -1.7), (1.7, -2.6), (-2.62, 1.7), (-1.7, 2.6), (4.9, -1.72), (2.6, 2.6), (-2.6, -2.6), (4.92, -4.6), (-4.9, 1.72), (1.72, -4.6), (2.58, -6.0), (-1.72, 4.95)):
        lantern(x, y, 0, 0.5)
    plant(rnd, line, segs)

    water = []
    colors = []
    tris = []
    for i in range(n):
        for side, edge in ((left, 1), (river, 0), (right, 1)):
            water.append((side[i].x, side[i].y, -0.07))
            colors.append(rgb('#7FD6E6') if edge else rgb('#46B4D6'))
    for i in range(n - 1):
        for k in (0, 1):
            q = i * 3 + k
            tris += [(q, q + 1, q + 4), (q, q + 4, q + 3)]
    return [*shallows(line), ('water', raw(water, colors, tris), (0, 0, 0))]


def to_shore(p, line):
    """Kıyıya uzaklık; ada dışında eksi."""
    d = min((p - q).length for q in line[::2])
    return d if contains(line, p) else -d


def contains(poly, p):
    inside, j = False, len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x:
            inside = not inside
        j = i
    return inside


def plant(rnd, line, segs):
    """Boş yerlere ağaç, çalı ve taş. Binaların önü kapanmasın diye oraya yalnızca alçak bitki konur."""
    plots, placed = cells(), []

    def in_plot(x, y, margin):
        return any(abs(x - a) < h + margin and abs(y - b) < h + margin for a, b, h in plots)

    for _ in range(4200):
        x, y = rnd.uniform(-10, 10), rnd.uniform(-10, 10)
        p = Vector((x, y))
        if in_plot(x, y, 0.16) or min(to_segment(x, y, r) for r in (*LAYOUT['roads'], *LAYOUT['piers'].values())) < 0.46 or min(to_segment(x, y, s) for s in segs) < 0.5:
            continue
        if to_shore(p, line) < 0.24 or (x > 5.6 and -7.5 < y < -4.7):
            continue
        # Arkasında (kameradan uzakta) bina varsa ağaç onu kapatır.
        covers = any(in_plot(x - d * 0.707, y + d * 0.707, 0.1) for d in (0.3, 0.7, 1.1))
        gap = 0.3 if covers else 0.42
        if any(math.hypot(x - a, y - b) < gap for a, b in placed):
            continue
        placed.append((x, y))
        q = rnd.random()
        if covers:
            if q < 0.5:
                bush(x, y, 0, rnd.uniform(0.8, 1.3), rnd.choice((None, '#FFD34E', '#FF7FA5', '#FFFFFF')))
            elif q < 0.72:
                dragon.rock(x, y, 0, rnd.uniform(0.06, 0.11), (1.2, 1, 0.8), int(x * 100), 1).data.materials[0] = mat('#B8B4AB', 0.95)
            else:
                for _ in range(4):
                    a, b = x + rnd.uniform(-0.12, 0.12), y + rnd.uniform(-0.12, 0.12)
                    ball(a, b, 0.05, 0.03, mat(rnd.choice(('#FF7FA5', '#FFD34E', '#FFFFFF', '#B78BF0'))), detail=1)
        elif q < 0.82:
            s = rnd.uniform(1.25, 1.9)
            tree(x, y, 0, s, 'pine' if (y - x) > 3 and rnd.random() < 0.75 or rnd.random() < 0.25 else 'round')
        else:
            bush(x, y, 0, rnd.uniform(1.0, 1.6), rnd.choice((None, '#FFD34E')))


# --- Köylü ---------------------------------------------------------------------
# -y yönüne bakar. Kıyafet beyazdır; rengini uygulama verir.

def _villager_body():
    white = mat('#FFFFFF', 0.9, group='tint')
    cyl(0, 0, 0.09, 0.082, 0.15, white, 0.05, 10)
    for s in (-1, 1):
        beam((s * 0.052, 0, 0.225), (s * 0.085, -0.045, 0.15), 0.036, white)
        ball(s * 0.087, -0.052, 0.142, 0.02, mat('#F2C49B'), detail=1)
    cyl(0, 0, 0.125, 0.08, 0.022, mat(WOOD_D), 0.076, 10)


def _villager_head():
    ball(0, 0, 0.3, 0.068, mat('#F2C49B'), (1, 1, 1.02), 2)
    ball(0, 0.014, 0.318, 0.071, mat('#6B4327', 0.95), (1.02, 0.95, 0.88), 2)
    for s in (-1, 1):
        ball(s * 0.026, -0.063, 0.298, 0.01, mat('#2A2320'), detail=1)


def _villager_hat():
    cyl(0, 0, 0.338, 0.125, 0.012, mat('#E3C275', 0.95), sides=14)
    cyl(0, 0, 0.348, 0.07, 0.05, mat('#E3C275', 0.95), 0.05, 12)


def _leg(s):
    cyl(s * 0.034, 0, 0.02, 0.024, 0.09, mat('#5B4636'), 0.024, 7)
    ball(s * 0.034, -0.014, 0.018, 0.028, mat('#4A372B'), (1, 1.5, 0.75), 1)


def _load_gold():
    sack(0, 0, 0, 0.95, '#D9B36C')
    for i in range(6):
        a = i * math.tau / 6
        ball(0.028 * math.cos(a), 0.028 * math.sin(a), 0.15, 0.022, mat(GOLD, 0.4, 0.3), detail=1)


VILLAGER = [('body', _villager_body, (0, 0, 0)), ('head', _villager_head, (0, 0, 0.24)), ('hat', _villager_hat, (0, 0, 0.24)),
            ('leg_l', lambda: _leg(-1), (-0.034, 0, 0.11)), ('leg_r', lambda: _leg(1), (0.034, 0, 0.11)),
            # Yükler başın üstünde taşınır.
            ('gold', _load_gold, (0, 0, 0)), ('goods', lambda: crate_of(0, 0, 0, '#F28C28', 0.8), (0, 0, 0)),
            ('wood', lambda: [beam((-0.17, y, 0.03 + z), (0.17, y, 0.03 + z), 0.05, mat(c)) for y, z, c in ((-0.03, 0, WOOD), (0.03, 0, WOOD_L), (0, 0.05, WOOD))], (0, 0, 0)),
            ('coin', lambda: cyl(0, 0, -0.012, 0.06, 0.024, mat('#FFC93A', 0.35, 0.4), sides=14, bevel=0.006), (0, 0, 0)),
            ('spark', lambda: ball(0, 0, 0, 0.05, mat('#FFFFFF', 0.9, group='tint'), detail=1), (0, 0, 0))]


# --- Hedef yapıları ------------------------------------------------------------

def scaffold(x, y, w, d, h):
    m = mat(WOOD_L)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(x + sx * w / 2, y + sy * d / 2, 0.03, 0.022, h, m, sides=6)
    for z in np.arange(0.42, h, 0.42):
        for sy in (-1, 1):
            beam((x - w / 2, y + sy * d / 2, z), (x + w / 2, y + sy * d / 2, z), 0.03, m)
        for sx in (-1, 1):
            beam((x + sx * w / 2, y - d / 2, z), (x + sx * w / 2, y + d / 2, z), 0.03, m)
        box(x, y - d / 2, z, w, 0.12, 0.02, mat(WOOD), 0.004)
    beam((x - w / 2, y - d / 2, 0.05), (x + w / 2, y - d / 2, min(h, 0.84)), 0.025, m)


def supplies(z=0.04):
    for i in range(3):
        beam((0.35, -0.85 + i * 0.07, z + 0.03), (0.85, -0.85 + i * 0.07, z + 0.03), 0.055, mat(WOOD))
    beam((0.35, -0.81, z + 0.085), (0.85, -0.81, z + 0.085), 0.055, mat(WOOD_L))
    stone_block(-0.75, -0.8, z, 0.28, 0.2, 0.12, 5)
    stone_block(-0.72, -0.78, z + 0.12, 0.16, 0.14, 0.09, 6)


def site(color='#CDB98E'):
    box(0, 0, -0.02, 2.0, 2.0, 0.055, mat('#B09A6C'), 0.02)
    box(0, 0, -0.01, 1.9, 1.9, 0.05, mat(color), 0.02)


def tower(stage):
    """Gözcü kulesi."""
    site()
    h = [0.14, 0.75, 1.3, 1.75, 1.75][stage - 1]
    cyl(0, 0, 0.03, 0.6, 0.14, mat(STONE_D), 0.55, 12, smooth=False)
    if stage >= 2:
        blue = ('#3F6E9A', '#366088', '#4C7FAD')
        if stage == 5:
            round_tower(0, 0, 0.16, 0.42, h, blue, 0)
            battlement(0, 0, 0.16 + h + 0.12, 0.72, 0.72, t=0.07)
            for x, y in ((-0.25, -0.25), (0.25, -0.25), (0.25, 0.25), (-0.25, 0.25)):
                cyl(x, y, 0.28 + h, 0.03, 0.5, mat(WOOD_D), sides=6)
            ball(0, 0, 0.28 + h + 0.24, 0.15, kit.lamp_mat(), detail=2)
            cone_roof(0, 0, 0.28 + h + 0.48, 0.52, 0.55, blue)
        else:
            cyl(0, 0, 0.16, 0.45, h, mat(STONE), 0.42, 12, smooth=False)
            for i in range(12):
                a = i * math.tau / 12
                if i % 2:
                    box(0.4 * math.cos(a), 0.4 * math.sin(a), 0.16 + h, 0.12, 0.14, 0.09, mat(STONE_L), 0.01, a)
        door('l', 0.0, -0.44, 0.16, 0.26, 0.42)
    if stage < 5:
        supplies()
        if stage >= 2:
            scaffold(0, 0, 1.15, 1.15, h + 0.35)
    else:
        lantern(-0.8, -0.8, 0.04)
        bush(0.75, -0.75, 0.04, 1.4, '#FFD34E')
        bush(-0.8, 0.5, 0.04, 1.3, '#FFFFFF')


def statue(stage):
    """Altın ejderha heykeli."""
    site('#D8D0BF')
    for r, z, h in ((0.72, 0.03, 0.1), (0.6, 0.13, 0.12), (0.5, 0.25, 0.2)):
        cyl(0, 0, z, r, h, mat(STONE_L if r < 0.7 else STONE), r * 0.96, 8, smooth=False, bevel=0.012)
    if stage >= 2:
        before = set(bpy.data.objects)
        moved(lambda: dragon.awake(0.2, 1.0, 1.0, gold=True, wings=stage >= 4), 0, 0, 0.45, 45, 1.25)
        limit = [0, 0.5, 0.85, 9, 9][stage - 1] + 0.45
        for o in set(bpy.data.objects) - before:
            if stage < 5:
                o.data.materials.clear()
                o.data.materials.append(mat('#C9C2B4', 0.9))
            if stage < 4:
                cut_above(o, limit)
    if stage < 5:
        supplies()
        if stage >= 2:
            scaffold(0, 0, 1.45, 1.45, [0, 0.9, 1.25, 1.7][stage - 1])
    else:
        for x, y, c in ((-0.75, -0.75, '#FF7FA5'), (0.75, -0.75, '#FFD34E'), (0.75, 0.75, '#FF7FA5')):
            bush(x, y, 0.04, 1.5, c)
        dragon.gem(0.36, -0.36, 0.42, 0.08, '#E8324F', (0.6, 0.4))


def cut_above(o, z):
    """Heykelin henüz yontulmamış üst kısmını keser."""
    import bmesh
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    data = bpy.data.meshes.new_from_object(o.evaluated_get(deps))
    data.transform(o.matrix_world)
    bm = bmesh.new()
    bm.from_mesh(data)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=True)
    rim = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    if rim:
        bmesh.ops.contextual_create(bm, geom=rim)
    bm.to_mesh(data)
    bm.free()
    o.modifiers.clear()
    o.data = data
    o.matrix_world.identity()


def ship(stage):
    """Keşif gemisi. Pruvası +x yönündedir; su yüzeyi z=0."""
    L, planks = 1.15, (WOOD, '#8A5C38', '#A87548')

    def section(t):
        """t: -1 kıç, 1 pruva → (yarı genişlik, küpeşte yüksekliği, omurga derinliği)."""
        w = 0.36 * (1 - max(0, t) ** 2.6) * (1 - 0.28 * max(0, -t) ** 3)
        return max(0.012, w), 0.34 + 0.2 * max(0, t) ** 2 + 0.24 * max(0, -t) ** 2, -0.12 + 0.1 * abs(t) ** 4

    n, rows = 18, 6
    ts = [-1 + 2 * i / n for i in range(n + 1)]
    if stage >= 2:
        upto = rows if stage >= 3 else 3
        for r in range(upto):
            v, f = [], []
            for t in ts:
                w, top, keel = section(t)
                for k in (r / rows, (r + 1) / rows):
                    y = w * math.sin(min(1, k * 1.25) * math.pi / 2)
                    v.append((t * L, y, keel + (top - keel) * k))
            for s in (-1, 1):
                mesh([(x, s * y, z) for x, y, z in v], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], mat(GOLD if stage == 5 and r == rows - 1 else planks[r % 3]))
    if stage <= 2:
        for t in ts[1:-1:2]:
            w, top, keel = section(t)
            for s in (-1, 1):
                q = [(t * L, s * w * 0.97 * math.sin(min(1, k * 1.25) * math.pi / 2), keel + (top - keel) * k) for k in (0, 0.33, 0.66, 1)]
                for a, b in zip(q, q[1:]):
                    beam(a, b, 0.04, mat(WOOD_L))
        beam((-L, 0, 0.0), (L, 0, 0.0), 0.07, mat(WOOD_D))
        beam((L * 0.98, 0, -0.02), (L * 1.06, 0, 0.55), 0.06, mat(WOOD_D))
    if stage >= 3:
        deck = [(t * L * 0.97, s * section(t)[0] * 0.95, section(t)[1] - 0.09) for t in ts for s in (-1, 1)]
        mesh(deck, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], mat('#D0A26B'))
        box(-0.78, 0, 0.36, 0.5, 0.5, 0.24, mat(WOOD), 0.012)
        box(-0.78, 0, 0.6, 0.56, 0.56, 0.035, mat(WOOD_D), 0.008)
        for y in (-0.12, 0.12):
            box(-0.53, y, 0.43, 0.02, 0.1, 0.1, kit.glass(), 0.003)
        beam((L * 0.92, 0, 0.5), (L * 1.35, 0, 0.72), 0.05, mat(WOOD_D))
    if stage >= 4:
        for x, h in ((0.1, 1.5), (0.68, 1.15)):
            cyl(x, 0, 0.2, 0.035, h, mat(WOOD_D), 0.024, 8)
            for q in (0.55, 0.92):
                beam((x, -0.4 * (1.25 - q * 0.5), 0.2 + h * q), (x, 0.4 * (1.25 - q * 0.5), 0.2 + h * q), 0.03, mat(WOOD_D))
    if stage == 5:
        for x, h in ((0.1, 1.5), (0.68, 1.15)):
            z0, z1 = 0.2 + h * 0.5, 0.2 + h * 0.92
            w0, w1 = 0.4 * 0.97, 0.4 * 0.79
            v, f, m = [], [], 6
            for i in range(m + 1):
                k = i / m
                for j in range(7):
                    q = j / 6 * 2 - 1
                    v.append((x + 0.05 + 0.17 * math.sin(math.pi * k) * (1 - q * q * 0.5), q * (w0 + (w1 - w0) * k), z0 + (z1 - z0) * k))
            for i in range(m):
                for j in range(6):
                    f.append((i * 7 + j, i * 7 + j + 1, i * 7 + j + 8, i * 7 + j + 7))
            for j in range(6):
                mesh(v, f[j::6], mat('#25857A' if j in (2, 3) else CREAM, 0.9), 0, True)
            mesh([(x, 0, 0.2 + h + 0.02), (x - 0.24, 0, 0.2 + h + 0.09), (x, 0, 0.2 + h + 0.16)], [(0, 1, 2)], mat(GOLD))
            cyl(x, 0, 0.2 + h, 0.012, 0.17, mat(WOOD_D), sides=6)
        ball(L * 1.36, 0, 0.75, 0.06, mat(GOLD, 0.4, 0.3), detail=2)
        box(-1.03, 0, 0.66, 0.08, 0.08, 0.1, kit.lamp_mat(), 0.01)
        barrel(-0.2, 0.12, 0.28, 0.8)
    if stage < 5:
        for x in (-0.7, 0.0, 0.7):
            for s in (-1, 1):
                cyl(x, s * 0.52, -0.1, 0.022, 0.75, mat(WOOD_L), sides=6)
        for s in (-1, 1):
            beam((-0.75, s * 0.52, 0.4), (0.75, s * 0.52, 0.4), 0.03, mat(WOOD_L))
            box(0, s * 0.52, 0.41, 1.4, 0.11, 0.02, mat(WOOD), 0.004)


GOALS = {'ship': lambda n: moved(lambda: ship(n), yaw=20), 'tower': tower, 'statue': statue}
