"""Orta çağ köyünün ortak yapı parçaları: taş, ahşap iskelet, kiremit çatı, kapı, fener, bayrak.

Kamera sağ önden bakar. 'l' sol ön yüz (-y), 'r' sağ ön yüz (+x).
"""
import math
import random
import bpy
from mathutils import Matrix, Vector
from kit import (apply, ball, box, cyl, front_window, glass, lamp_mat, mat, mesh, tag, tagged, torus)

STONE, STONE_D, STONE_L = '#BDB5A8', '#A0988C', '#CEC7BA'
WOOD, WOOD_D, WOOD_L = '#9A6A42', '#6B4630', '#C29262'
PLASTER, GOLD, CREAM = '#F3E4C6', '#F2B632', '#FFF3DC'


def moved(draw, x=0.0, y=0.0, z=0.0, yaw=0.0, s=1.0):
    before = set(bpy.data.objects)
    draw()
    apply(before, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Scale(s, 4))


def yard(w, d, color='#D8C49A', edge='#BFA97C', x=0.0, y=0.0):
    """Binanın önündeki toprak ya da taş avlu."""
    box(x, y, -0.02, w, d, 0.045, mat(edge), 0.02)
    box(x, y, -0.01, w - 0.1, d - 0.1, 0.05, mat(color), 0.02)
    return 0.04


def paving(w, d, z, color, n=26, x=0.0, y=0.0, seed=3):
    rnd = random.Random(seed)
    for _ in range(n):
        box(x + rnd.uniform(-w / 2, w / 2), y + rnd.uniform(-d / 2, d / 2), z - 0.01, rnd.uniform(0.09, 0.18),
            rnd.uniform(0.08, 0.14), 0.016, mat(color), 0.005, rnd.uniform(0, 1.5))


def stone_block(x, y, z, sx, sy, h, seed=1, color=STONE, accents=7):
    """Taş duvar; görünen yüzlerde öne çıkan taşlar."""
    tag([box(x, y, z, sx, sy, h, mat(color), 0.02)], 'stone')
    rnd = random.Random(seed)
    for face, span, half in (('l', sx, sy / 2), ('r', sy, sx / 2)):
        for _ in range(max(1, int(accents * span * h / 0.6))):
            w, t = rnd.uniform(0.09, 0.17), rnd.uniform(0.05, 0.085)
            u, v = rnd.uniform(-span / 2 + 0.08, span / 2 - 0.08), z + rnd.uniform(0.02, max(0.03, h - 0.1))
            c = mat(rnd.choice((STONE_L, '#ACA497', '#B3AA9C')))
            if face == 'l':
                box(x + u, y - half, v, w, 0.025, t, c, 0.006)
            else:
                box(x + half, y + u, v, 0.025, w, t, c, 0.006)


def framed_wall(x, y, z, sx, sy, h, color=PLASTER, wood=WOOD_D, braces=True):
    """Ahşap iskeletli sıvalı kat."""
    tag([box(x, y, z, sx, sy, h, mat(color, 0.9), 0.01)], 'plaster')
    w, t = 0.06, 0.03
    m = mat(wood, 0.85)
    for px, py in ((-1, -1), (1, -1), (1, 1)):
        box(x + px * (sx / 2 - w / 2 + 0.012), y + py * (sy / 2 - w / 2 + 0.012), z, w, w, h, m, 0.006)
    for zz in (z, z + h - w):
        box(x, y - sy / 2, zz, sx + 0.02, t, w, m, 0.006)
        box(x + sx / 2, y, zz, t, sy + 0.02, w, m, 0.006)
    if braces:
        for face, span in (('l', sx), ('r', sy)):
            for e in (-1, 1):
                a, b = e * (span / 2 - 0.05), e * (span / 2 - 0.05 - h * 0.45)
                if face == 'l':
                    beam((x + a, y - sy / 2 - 0.004, z + h * 0.55), (x + b, y - sy / 2 - 0.004, z + 0.04), 0.045, m)
                else:
                    beam((x + sx / 2 + 0.004, y + a, z + h * 0.55), (x + sx / 2 + 0.004, y + b, z + 0.04), 0.045, m)


def beam(a, b, t, material):
    """İki nokta arasına kiriş."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    o = box(0, 0, -L / 2, t, t, L, material, 0)
    o.location, o.rotation_euler = (a + b) / 2, (b - a).to_track_quat('Z', 'Y').to_euler()
    return o


def roof(x, y, z, sx, sy, h, colors, axis='x', over=0.14, rows=6, ridge=WOOD_D, seed=2):
    """Kiremit sıralı beşik çatı. `axis`: mahyanın uzandığı eksen. Kiremitler sıra sıra üst üste biner."""
    rnd = random.Random(seed)
    length, depth = (sx, sy) if axis == 'x' else (sy, sx)
    half, L = depth / 2 + over, length + over * 1.6
    slope = math.atan2(h, depth / 2)
    drop = over * math.tan(slope)
    run = half / math.cos(slope)
    before = set(bpy.data.objects)
    # Üçgen alınlık
    a, b = length / 2 - 0.005, depth / 2
    attic = mesh([(-a, -b, 0), (-a, b, 0), (-a, 0, h), (a, -b, 0), (a, b, 0), (a, 0, h)],
                 [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)], mat(PLASTER, 0.9))
    tag([attic], 'attic')
    tiles = []
    for s in (-1, 1):
        for r in range(rows):
            d0, seg = run * r / rows, run / rows
            n = max(5, round(L / 0.2))
            for k in range(n):
                w = L / n
                mid = d0 + seg / 2
                px = -L / 2 + w * (k + 0.5)
                py, pz = s * (half - mid * math.cos(slope)), mid * math.sin(slope) - drop
                o = box(px, py, pz + 0.015, w * 0.97, seg * 1.3, 0.04, mat(rnd.choice(colors), 0.8), 0)
                o.rotation_euler = (-s * (slope - 0.1), 0, 0)
                tiles.append(o)
        for e in (-1, 1):
            beam((e * L / 2, s * half, -drop + 0.02), (e * L / 2, 0, h + 0.03), 0.055, mat(ridge, 0.85))
    box(0, 0, h + 0.03, L + 0.05, 0.09, 0.06, mat(ridge, 0.85), 0.012)
    tag(tiles, 'tile')
    apply(before, Matrix.Translation((x, y, z)) @ Matrix.Rotation(0 if axis == 'x' else math.pi / 2, 4, 'Z'))


def cone_roof(x, y, z, r, h, colors, sides=12, tip=True):
    """Kule külahı: üst üste binen halkalar."""
    rows = 5
    rings = []
    for i in range(rows):
        a, b = 1 - i / rows, 1 - (i + 1) / rows
        rings.append(cyl(x, y, z + h * i / rows, r * (a + 0.05), h / rows + 0.01, mat(colors[i % len(colors)], 0.8), r * b + 0.01, sides, smooth=False))
    if tip:
        rings.append(ball(x, y, z + h + 0.02, 0.045, mat(GOLD, 0.35, 0.3), detail=2))
    tag(rings, 'cone')


def door(face, x, y, z, w=0.24, h=0.36, color=WOOD, frame=STONE_L):
    """Kemerli kapı. (x, y) duvar yüzeyindeki noktadır."""
    n = 8
    pts = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(math.pi * i / n), h - w / 2 + w / 2 * math.sin(math.pi * i / n)) for i in range(n + 1)]

    def plate(grow, depth, material):
        out = []
        for u, v in pts:
            cu, cv = u * (1 + grow / w * 2), v + (grow if v > 0 else 0)
            out.append((x + cu, y - depth, z + cv) if face == 'l' else (x + depth, y + cu, z + cv))
        k = len(out)
        back = [(px, y, pz) if face == 'l' else (x, py, pz) for px, py, pz in out]
        mesh(out + back, [tuple(range(k))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)], material)

    plate(0.05, 0.03, mat(frame))
    plate(0, 0.045, mat(color, 0.85))
    u, zz = w * 0.28, z + h * 0.42
    ball(x + u if face == 'l' else x + 0.055, y - 0.055 if face == 'l' else y + u, zz, 0.018, mat(GOLD, 0.35, 0.3), detail=1)


def window(face, half, u, z, w=0.2, h=0.2, off=(0, 0), shutters=None):
    before = set(bpy.data.objects)
    front_window(face, u, z, w, h, half, WOOD_D)
    if face == 'l':
        box(u, -half - 0.032, z + 0.025, 0.02, 0.02, h, mat(WOOD_D), 0)
        box(u, -half - 0.032, z + 0.02 + h / 2, w, 0.02, 0.02, mat(WOOD_D), 0)
    else:
        box(half + 0.032, u, z + 0.025, 0.02, 0.02, h, mat(WOOD_D), 0)
        box(half + 0.032, u, z + 0.02 + h / 2, 0.02, w, 0.02, mat(WOOD_D), 0)
    if shutters:
        for s in (-1, 1):
            q = u + s * (w / 2 + 0.065)
            if face == 'l':
                o = box(q, -half - 0.015, z + 0.01, 0.085, 0.03, h + 0.03, mat(shutters), 0.006)
            else:
                o = box(half + 0.015, q, z + 0.01, 0.03, 0.085, h + 0.03, mat(shutters), 0.006)
            tag([o], 'shutter')
    for o in set(bpy.data.objects) - before:
        o.location.x += off[0]
        o.location.y += off[1]


def chimney(x, y, z, h=0.5, s=0.16):
    stone_block(x, y, z, s, s, h, 5, '#A89A8C', 3)
    tag([box(x, y, z + h, s + 0.06, s + 0.06, 0.05, mat(STONE_D), 0.01)], 'cap')
    # Uygulama dumanı buradan çıkarır (bake.static_model).
    top = bpy.data.objects.new('smoke', None)
    top.location = (x, y, z + h + 0.08)
    bpy.context.collection.objects.link(top)


def lantern(x, y, z, post=0.42):
    cyl(x, y, z, 0.022, post, mat(WOOD_D), sides=6)
    box(x, y, z + post, 0.085, 0.085, 0.1, lamp_mat(), 0.01)
    cyl(x, y, z + post + 0.1, 0.075, 0.05, mat('#4A4038'), 0.01, 4, smooth=False, rot=(0, 0, math.radians(45)))


def flagpole(x, y, z, h=0.8, w=0.3):
    """Bütçe durumunu gösteren bayrak: kumaşın rengini uygulama verir."""
    cyl(x, y, z, 0.02, h, mat(WOOD_D), 0.014, 6)
    ball(x, y, z + h, 0.03, mat(GOLD, 0.35, 0.3), detail=1)
    cloth = mat('#FFFFFF', 0.9, group='flag')
    n, v = 6, []
    for i in range(n + 1):
        t = i / n
        off = 0.035 * math.sin(t * 5.0)
        # Bayrak ekranın sağına dalgalanır.
        px, py = x + (t * w + off) * 0.707, y + (t * w - off) * 0.707
        v += [(px, py, z + h - 0.03 - t * 0.02), (px, py, z + h - 0.03 - 0.2 + t * 0.05)]
    mesh(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)] + [(2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i) for i in range(n)], cloth)


def banner(face, x, y, z, w=0.16, h=0.36, color='#25857A', trim=GOLD):
    """Duvara asılı süs flaması."""
    d = 0.02
    p = [(-w / 2, 0), (w / 2, 0), (w / 2, -h), (0, -h - w * 0.45), (-w / 2, -h)]
    for grow, dd, c in ((0.02, d, trim), (0, d + 0.012, color)):
        pts = [(u * (1 + grow / w * 2), v - (grow if v < 0 else -grow)) for u, v in p]
        v = [(x + u, y - dd, z + q) if face == 'l' else (x + dd, y + u, z + q) for u, q in pts]
        mesh(v, [tuple(range(5))[::-1]], mat(c, 0.85))


@tagged('goods')
def barrel(x, y, z, s=1.0):
    cyl(x, y, z, 0.075 * s, 0.09 * s, mat(WOOD), 0.092 * s, 10)
    cyl(x, y, z + 0.09 * s, 0.092 * s, 0.09 * s, mat(WOOD), 0.075 * s, 10)
    for q in (0.035, 0.13):
        torus(x, y, z + q * s, 0.087 * s, 0.009 * s, mat('#5C5550'))


@tagged('goods')
def crate_of(x, y, z, color, s=1.0):
    box(x, y, z, 0.22 * s, 0.18 * s, 0.1 * s, mat(WOOD_L), 0.008)
    for i in range(6):
        ball(x + ((i % 3) - 1) * 0.06 * s, y + ((i // 3) - 0.5) * 0.075 * s, z + 0.115 * s, 0.038 * s, mat(color, 0.6), detail=1)


@tagged('goods')
def hay(x, y, z, s=1.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.14 * s, depth=0.24 * s, location=(x, y, z + 0.14 * s), rotation=(math.radians(90), 0, math.radians(35)))
    bpy.context.object.data.materials.append(mat('#E3B94E', 0.95))


@tagged('goods')
def sack(x, y, z, s=1.0, color='#C9A46A'):
    ball(x, y, z + 0.08 * s, 0.09 * s, mat(color, 0.95), (1, 1, 1.05), 2)
    cyl(x, y, z + 0.155 * s, 0.03 * s, 0.05 * s, mat(color, 0.95), 0.05 * s, 8)


def wheel(x, y, z, r, axis='y'):
    rot = (math.radians(90), 0, 0) if axis == 'y' else (0, math.radians(90), 0)
    torus(x, y, z, r, r * 0.14, mat(WOOD_D), rot)
    for i in range(3):
        a = i * math.pi / 3
        d = Vector((math.cos(a), 0, math.sin(a))) if axis == 'y' else Vector((0, math.cos(a), math.sin(a)))
        c = Vector((x, y, z))
        beam(c - d * r, c + d * r, r * 0.13, mat(WOOD))


def battlement(x, y, z, sx, sy, color=STONE, t=0.09, tooth=0.13):
    """Mazgallı duvar tepesi; yalnızca görünen dört kenar."""
    for px, py, ax in ((0, -sy / 2, 'x'), (0, sy / 2, 'x'), (sx / 2, 0, 'y'), (-sx / 2, 0, 'y')):
        L = sx if ax == 'x' else sy
        box(x + px, y + py, z, L if ax == 'x' else t, t if ax == 'x' else L, 0.05, mat(color), 0.008)
        n = max(2, round(L / (tooth * 1.9)))
        for i in range(n + 1):
            u = -L / 2 + L * i / n
            box(x + px + (u if ax == 'x' else 0), y + py + (0 if ax == 'x' else u), z + 0.04, tooth if ax == 'x' else t, t if ax == 'x' else tooth, 0.1, mat(color), 0.008)


def round_tower(x, y, z, r, h, colors, roof_h=0.6, sides=12, color=STONE, seed=1):
    tag([cyl(x, y, z, r * 1.08, h, mat(color), r, sides, smooth=False)], 'stone')
    rnd = random.Random(seed)
    for _ in range(int(26 * h * r)):
        a = rnd.uniform(-math.pi * 0.72, math.pi * 0.22)
        zz = rnd.uniform(0.05, h - 0.12)
        box(x + r * 1.03 * math.cos(a), y + r * 1.03 * math.sin(a), z + zz, 0.035, rnd.uniform(0.08, 0.13), 0.06, mat(rnd.choice((STONE_L, STONE_D))), 0.006, a)
    cyl(x, y, z + h, r * 1.05, 0.05, mat(STONE_D), r * 1.2, sides, smooth=False)
    cyl(x, y, z + h + 0.05, r * 1.2, 0.09, mat(color), sides=sides, smooth=False)
    if roof_h:
        cone_roof(x, y, z + h + 0.12, r * 1.36, roof_h, colors, sides)
    # Mazgal pencereler
    for a in (-math.pi / 2, 0.0):
        box(x + r * 1.03 * math.cos(a), y + r * 1.03 * math.sin(a), z + h * 0.62, 0.05, 0.07, 0.17, glass(), 0.004, a)
