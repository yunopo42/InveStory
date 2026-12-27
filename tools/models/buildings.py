"""Köyün on bir binası.

Büyüyen beş bina (kale, banka, hazine, mağara, çiftlik) 1-5 arası seviyeyi çizer. Altı harcama binası her
dönem tam hâliyle başlar: `full` tam bina, değilse bütçe konmamış küçük hâli. Yıpranmış hâlleri wear.py çıkarır.
"""
import math
import random
import bpy
from mathutils import Euler, Matrix
from kit import (apply, awning, ball, box, bush, cyl, front_window, gable, lamp_mat, mat, mesh, planter, tag, tagged, torus,
                 tree)
from parts import (CREAM, GOLD, PLASTER, STONE, STONE_D, STONE_L, WOOD, WOOD_D, WOOD_L, banner, barrel, battlement,
                   beam, chimney, cone_roof, crate_of, door, flagpole, framed_wall, hay, lantern, moved, paving, roof,
                   round_tower, sack, stone_block, wheel, window, yard)
import dragon

RED = ('#C2503A', '#B24632', '#CF6147')
BLUE = ('#3F6E9A', '#366088', '#4C7FAD')
TEAL = ('#2B8577', '#24756A', '#389888')
PURPLE = ('#7B5AA6', '#6C4D95', '#8B6AB6')
THATCH = ('#D2A24C', '#C2923F', '#DDB160')
BROWN = ('#8A5A3C', '#7A4E33', '#996848')
GREEN = ('#5E8C4A', '#527C40', '#6B9B55')


# Ejderhanın durduğu terasın yüksekliği, seviyelere göre. Aynı sayılar places.ts içinde de vardır.
TERRACE = (0.95, 1.15, 1.4, 1.65, 1.85)


def castle(level):
    """Kale: genel durum. Ana kulenin tepesi ejderhanın terasıdır."""
    z = yard(3.5, 3.5, '#CFC6B4', '#AFA592')
    paving(3.0, 3.0, z, '#BDB3A0', 40)
    # Ana kule
    top = TERRACE[level - 1]
    kh = top - z - 0.07
    kx, ky = -0.4, 0.4
    # Yanındaki büyük salon
    hall = 0.34 + 0.09 * level
    stone_block(kx + 1.0, ky + 0.12, z, 0.85, 0.95, hall, 12, STONE, 7)
    roof(kx + 1.0, ky + 0.12, z + hall, 0.88, 0.98, 0.5, TEAL, 'x', 0.1)
    door('r', kx + 1.425, ky + 0.12, z, 0.26, 0.36, WOOD)
    stone_block(kx, ky, z, 1.35, 1.35, kh, 3, STONE, 9)
    box(kx, ky, z + kh, 1.52, 1.52, 0.07, mat(STONE_D), 0.012)
    battlement(kx, ky, top, 1.46, 1.46)
    # Ejderhanın minderi
    cyl(kx, ky, top, 0.5, 0.035, mat('#25857A'), 0.47, 20)
    torus(kx, ky, top + 0.03, 0.48, 0.03, mat(GOLD, 0.4, 0.3))
    door('l', kx, ky - 0.675, z, 0.36, 0.52, WOOD)
    for u in (-0.42, 0.42):
        window('l', 0.675, u, z + kh * 0.55, 0.15, 0.24, (kx, ky))
        banner('l', kx + u, ky - 0.68, z + kh * 0.5, 0.15, 0.2, '#25857A')
    if level >= 3:
        window('r', 0.675, -0.42, z + kh * 0.62, 0.15, 0.24, (kx, ky))
        window('r', 0.675, 0.12, z + kh * 0.72, 0.15, 0.24, (kx, ky))
    lantern(-0.75, -0.95, z)
    lantern(0.75, -0.55, z)
    if level >= 2:
        # Ön surlar ve kapı
        w = 0.5 if level < 4 else 0.62
        for x0, x1 in ((-1.5, -0.62), (-0.08, 1.5)):
            stone_block((x0 + x1) / 2, -1.5, z, x1 - x0, 0.17, w, 4, STONE, 6)
            battlement((x0 + x1) / 2, -1.5, z + w, x1 - x0, 0.17, t=0.05)
        stone_block(1.5, 0.0, z, 0.17, 3.0, w, 8, STONE, 6)
        battlement(1.5, 0.0, z + w, 0.17, 3.0, t=0.05)
        box(-0.35, -1.5, z + w - 0.12, 0.56, 0.2, 0.2, mat(STONE_D), 0.012)
        for x in (-0.66, -0.04):
            box(x, -1.5, z, 0.12, 0.24, w + 0.12, mat(STONE_D), 0.012)
    else:
        for i in range(9):
            cyl(-1.5 + i * 0.13, -1.45, z, 0.055, 0.36, mat(WOOD), 0.05, 6)
            cyl(1.45, 0.3 + i * 0.13, z, 0.055, 0.36, mat(WOOD), 0.05, 6)
        bush(1.1, -1.1, z, 1.5, '#FFD34E')
        tree(1.1, 1.2, z, 1.6)
    if level >= 3:
        th = [0, 0, 0.95, 1.2, 1.35][level - 1]
        for x, y, s in ((-1.5, -1.5, 1), (1.5, -1.5, 2), (1.5, 1.5, 3)):
            round_tower(x, y, z, 0.29, th, TEAL if level < 5 else (GOLD, '#E0A424'), 0.62, seed=s)
    if level >= 4:
        round_tower(kx - 0.78, ky + 0.2, z, 0.3, kh + 0.25, TEAL, 0.7, seed=9)
        round_tower(kx + 0.2, ky + 0.82, z, 0.28, kh + 0.35, TEAL, 0.66, seed=10)
        for x, y in ((-1.0, -1.6), (0.7, -1.6)):
            banner('l', x, y, z + 0.52, 0.2, 0.24, '#25857A')
    if level >= 5:
        # Ön avluda altın ejderha heykeli
        cyl(0.75, -0.75, z, 0.3, 0.12, mat(STONE_L), 0.26, 16)
        moved(lambda: dragon.awake(0.2, 0.9, 1.0, gold=True), 0.75, -0.75, z + 0.12, 45, 0.62)
        flag = mat(GOLD, 0.35, 0.3)
        for x, y, h in ((kx + 0.2, ky + 0.82, kh + 1.15),):
            cyl(x, y, z + h, 0.02, 0.4, mat(WOOD_D), sides=6)
            mesh([(x, y, z + h + 0.4), (x + 0.28, y + 0.28, z + h + 0.3), (x, y, z + h + 0.18)], [(0, 1, 2), (2, 1, 0)], flag)


def column(x, y, z, h, r=0.045):
    white = mat('#FFFAEE')
    box(x, y, z, r * 2.8, r * 2.8, 0.035, white, 0.006)
    cyl(x, y, z + 0.035, r, h - 0.07, white, r * 0.86, 10)
    box(x, y, z + h - 0.035, r * 2.8, r * 2.8, 0.035, white, 0.006)


def coin(x, y, z, r, rot):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=r * 0.3, location=(x, y, z), rotation=rot)
    bpy.context.object.data.materials.append(mat('#E0A424', 0.4, 0.3))
    torus(x, y, z, r * 0.84, r * 0.16, mat('#FFD766', 0.4, 0.3), rot)


def bank(level):
    """Banka: nakit ve hesaplar. Sütunlu, altın çatılı."""
    z = yard(2.1, 2.1, '#DDD3BF', '#BBB09A')
    paving(1.8, 1.8, z, '#CBC0AA', 22)
    gold, stone = mat(GOLD, 0.45, 0.25), mat('#EFE3CC')
    hx, hy, h, front, side = [(0.46, 0.44, 0.42, 3, 3), (0.56, 0.54, 0.5, 4, 3), (0.64, 0.62, 0.56, 5, 4), (0.7, 0.68, 0.6, 5, 4), (0.74, 0.72, 0.62, 6, 5)][level - 1]

    def body():
        zz = z
        for grow in (0.2, 0.13):
            box(0, 0, zz, (hx + grow) * 2, (hy + grow) * 2, 0.05, mat('#D8CDB9'), 0.01)
            zz += 0.045
        box(0, 0, zz, hx * 2 - 0.12, hy * 2 - 0.12, h, stone, 0.012)
        for i in range(front):
            column(-hx + 0.03 + i * (hx * 2 - 0.06) / (front - 1), -hy - 0.03, zz, h)
        for i in range(1, side):
            column(hx + 0.03, -hy - 0.03 + i * (hy * 2) / (side - 1), zz, h)
        door('l', 0 if front % 2 == 0 else -hx / 2 + 0.02, -hy + 0.06, zz, 0.2, h * 0.75, '#6B3F2A', GOLD)
        for s in range(1, side):
            front_window('r', -hy - 0.03 + (s - 0.5) * (hy * 2) / (side - 1), zz + h * 0.24, 0.13, h * 0.5, hx - 0.06, '#FFFAEE')
        box(0, 0, zz + h, hx * 2 + 0.2, hy * 2 + 0.2, 0.06, stone, 0.012)
        box(0, 0, zz + h + 0.06, hx * 2 + 0.26, hy * 2 + 0.26, 0.04, gold, 0.01)
        t = zz + h + 0.1
        q = math.radians(90)
        if level <= 3:
            gable(0, 0, t, hx * 2 + 0.16, hy * 2 + 0.16, 0.26 + 0.05 * level, gold, 'y', 0.04)
            f = -hy - 0.13
            mesh([(-hx * 0.86, f, t + 0.03), (hx * 0.86, f, t + 0.03), (0, f, t + 0.2 + 0.045 * level)], [(0, 1, 2)], mat('#FFFAEE'))
            coin(0, f - 0.02, t + 0.13 + 0.01 * level, 0.09, (q, 0, 0))
        else:
            z2 = t
            box(0, 0, z2, 0.92, 0.88, 0.4, stone, 0.015)
            for k in range(3):
                front_window('l', (k - 1) * 0.28, z2 + 0.1, 0.14, 0.2, 0.44, '#FFFAEE')
                front_window('r', (k - 1) * 0.27, z2 + 0.1, 0.14, 0.2, 0.46, '#FFFAEE')
            box(0, 0, z2 + 0.4, 1.06, 1.02, 0.05, gold, 0.012)
            z3 = z2 + 0.45
            if level == 4:
                gable(0, 0, z3, 1.0, 0.96, 0.32, gold, 'y', 0.02)
                coin(0, -0.54, z3 + 0.12, 0.09, (q, 0, 0))
            else:
                cyl(0, 0, z3, 0.38, 0.2, stone, sides=24)
                for i in range(12):
                    a = i * math.tau / 12
                    cyl(0.39 * math.cos(a), 0.39 * math.sin(a), z3, 0.026, 0.2, mat('#FFFAEE'), sides=8)
                cyl(0, 0, z3 + 0.2, 0.45, 0.04, mat('#FFFAEE'), sides=24)
                ball(0, 0, z3 + 0.235, 0.4, gold, (1, 1, 0.86), 3)
                coin(0, 0, z3 + 0.74, 0.16, (q, 0, math.radians(45)))

    moved(body, -0.05, 0.05)
    for x, y in ((-0.92, -0.92), (0.92, -0.92)):
        lantern(x, y, z) if level >= 2 else bush(x * 0.94, y * 0.94, z, 1.2, '#FFD34E')
    if level >= 3:
        bush(0.95, 0.9, z, 1.1, '#FFD34E')


def treasury(level):
    """Hazine: net varlık. Yuvarlak, kubbeli kasa kulesi."""
    z = yard(2.1, 2.1, '#D5CBB8', '#B3A892')
    paving(1.8, 1.8, z, '#C2B7A2', 20)
    r, h = [(0.52, 0.5), (0.6, 0.62), (0.66, 0.78), (0.72, 0.95), (0.76, 1.1)][level - 1]
    gold = mat(GOLD, 0.45, 0.25)
    cyl(0, 0, z, r + 0.14, 0.1, mat(STONE_D), r + 0.1, 16, smooth=False)
    round_tower(0, 0, z + 0.08, r, h, RED, 0, 16, '#C9C0B2', 4)
    top = z + 0.08 + h + 0.14
    for k, zz in enumerate((0.12, h * 0.55, h - 0.08)):
        torus(0, 0, z + 0.08 + zz, r * 1.06, 0.028, mat('#7A736B', 0.6, 0.2) if level < 4 else gold)
    ball(0, 0, top, r * 1.08, gold if level >= 3 else mat('#7F8C99', 0.6, 0.2), (1, 1, 0.8), 3)
    for i in range(8):
        a = i * math.tau / 8 + 0.39
        pts = [(r * 1.1 * math.cos(t) * math.cos(a), r * 1.1 * math.cos(t) * math.sin(a), top + r * 1.1 * 0.8 * math.sin(t)) for t in (0, 0.4, 0.8, 1.2, 1.5)]
        for p, q in zip(pts, pts[1:]):
            beam(p, q, 0.035, mat('#5F6B78' if level < 3 else '#D49A1E', 0.5, 0.2))
    coin(0, 0, top + r * 0.8 + 0.18, 0.15, (math.radians(90), 0, math.radians(45)))
    # Kasa kapısı ekrana bakar
    a = -math.pi / 4
    dx, dy = math.cos(a), math.sin(a)
    q = (math.radians(90), 0, math.radians(45))
    s = 0.24 + 0.015 * level
    for rr, d, c in ((s + 0.05, 0.03, STONE_D), (s, 0.07, '#6E7B88'), (s * 0.72, 0.095, '#8E9BA8')):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=rr, depth=0.1, location=(dx * (r * 1.02 + d), dy * (r * 1.02 + d), z + 0.1 + s), rotation=q)
        bpy.context.object.data.materials.append(mat(c, 0.6, 0.2))
    c = (dx * (r * 1.02 + 0.17), dy * (r * 1.02 + 0.17), z + 0.1 + s)
    torus(*c, s * 0.36, 0.018, gold, q)
    for i in range(4):
        t = i * math.pi / 4
        ux, uz = math.cos(t) * s * 0.45, math.sin(t) * s * 0.45
        beam((c[0] + ux * 0.707, c[1] + ux * 0.707, c[2] + uz), (c[0] - ux * 0.707, c[1] - ux * 0.707, c[2] - uz), 0.025, gold)
    dragon.hoard(-0.72, -0.72, z, 0.14 + 0.035 * level, 0.08 + 0.045 * level, 8 + 11 * level)
    if level >= 2:
        dragon.hoard(0.78, 0.55, z, 0.1 + 0.03 * level, 0.06 + 0.04 * level, 6 + 8 * level)
    if level >= 3:
        dragon.gem(-0.5, -0.86, z + 0.07, 0.07, '#E8324F', (0.5, 0.2))
        dragon.gem(0.62, 0.8, z + 0.07, 0.06, '#3E7BFA', (-0.4, 0.3))
    for x, y in ((0.92, -0.15), (-0.15, -0.92)):
        lantern(x, y, z)
    if level == 5:
        for i in range(6):
            t = -math.pi * 0.8 + i * math.pi * 0.23
            cyl(r * 1.12 * math.cos(t), r * 1.12 * math.sin(t), top - 0.02, 0.05, 0.28, gold, 0.01, 8)


def lair(level):
    """Ejderhanın ininin girişi: yatırım. Ejderhanın kendisi uygulamada ayrı ve hareketlidir."""
    dragon.lair(level)


def market(full):
    """Pazar: tezgâhlar ve dükkân."""
    z = yard(2.1, 2.1, '#D9C59B', '#BCA675')
    paving(1.8, 1.8, z, '#C8B385', 18)

    def shop():
        h = 0.44 if full else 0.42
        stone_block(0, 0, 0, 1.05, 0.85, 0.14, 2)
        framed_wall(0, 0, 0.14, 1.0, 0.8, h, '#F0E0B8')
        door('l', -0.3, -0.42, 0.04, 0.22, 0.38)
        window('l', 0.4, 0.2, 0.24, 0.28, 0.2)
        window('r', 0.5, 0.0, 0.24, 0.26, 0.2)
        t = 0.14 + h
        if full:
            box(0, 0, t, 1.1, 0.9, 0.05, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.05, 1.06, 0.86, 0.38, '#F0E0B8')
            for u in (-0.28, 0.28):
                window('l', 0.43, u, t + 0.14, 0.18, 0.18, shutters='#3E8E5A')
            window('r', 0.53, 0.0, t + 0.14, 0.18, 0.18, shutters='#3E8E5A')
            t += 0.43
        roof(0, 0, t, 1.06, 0.86, 0.42, GREEN, 'x')
        if full:
            cyl(-0.1, 0, t + 0.36, 0.13, 0.22, mat(PLASTER), sides=8, smooth=False)
            cone_roof(-0.1, 0, t + 0.58, 0.17, 0.32, GREEN, 8)

    moved(shop, -0.38, 0.45, z)

    def stall(colors, goods, w=0.62):
        for px in (-w / 2, w / 2):
            cyl(px, -0.2, 0, 0.018, 0.4, mat(WOOD_D), sides=6)
            cyl(px, 0.16, 0, 0.018, 0.52, mat(WOOD_D), sides=6)
        box(0, -0.06, 0.02, w, 0.28, 0.15, mat(WOOD), 0.01)
        box(0, -0.08, 0.17, w + 0.05, 0.34, 0.025, mat(WOOD_L), 0.006)
        for i, c in enumerate(goods):
            crate_of(-w / 2 + 0.12 + i * (w - 0.1) / max(1, len(goods)), -0.09, 0.195, c, 0.72)
        awning('l', -0.18, 0.55, w + 0.12, colors, 0.44, 0.15, 6)

    moved(lambda: stall(('#D8453A', CREAM), ('#F28C28', '#D93A3A', '#8CCB4A')), -0.35, -0.55, z)
    if full:
        moved(lambda: stall(('#2F8F66', CREAM), ('#F9C846', '#8E5BC0', '#F28C28')), 0.5, -0.55, z)
    if full:
        moved(lambda: stall(('#3F6E9A', CREAM), ('#D93A3A', '#F9C846', '#8CCB4A')), 0.72, 0.1, z, 90)
    barrel(0.42, 0.3, z)
    sack(0.62, 0.62, z, 1.0)
    sack(0.48, 0.72, z, 0.8)
    if full:
        barrel(0.28, 0.85, z)
        crate_of(0.85, 0.75, z, '#8CCB4A')
    lantern(-0.92, -0.92, z)
    flagpole(0.95, 0.95, z, 0.9)


@tagged('goods')
def table(x, y, z, cloth=None):
    cyl(x, y, z, 0.03, 0.14, mat(WOOD_D), sides=6)
    cyl(x, y, z + 0.14, 0.13, 0.025, mat(cloth or WOOD_L), sides=12)
    for a in (0.4, 2.5, 4.6):
        cyl(x + 0.19 * math.cos(a), y + 0.19 * math.sin(a), z, 0.045, 0.085, mat(WOOD), sides=8)
    cyl(x + 0.03, y - 0.03, z + 0.165, 0.022, 0.05, mat(GOLD, 0.5, 0.2), sides=8)


def restaurant(full):
    """Han: restoran."""
    z = yard(2.1, 2.1, '#D6BE97', '#B89F74')
    paving(1.8, 1.8, z, '#C4AB80', 18)
    w, d = (1.2, 1.05) if full else (1.1, 0.95)

    def inn():
        stone_block(0, 0, 0, w, d, 0.46, 7, '#BFAE98', 8)
        door('l', -w * 0.22, -d / 2, 0, 0.26, 0.4, '#7A3E28')
        window('l', d / 2, w * 0.22, 0.13, 0.26, 0.2)
        window('r', w / 2, 0.0, 0.13, 0.28, 0.2)
        t = 0.46
        if full:
            box(0, 0, t, w + 0.12, d + 0.12, 0.05, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.05, w + 0.08, d + 0.08, 0.4)
            for u in (-0.3, 0.3):
                window('l', d / 2 + 0.04, u, t + 0.15, 0.17, 0.18)
                window('r', w / 2 + 0.04, u * 0.85, t + 0.15, 0.17, 0.18)
            t += 0.45
        if full:
            box(0, 0, t, w + 0.2, d + 0.2, 0.05, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.05, w + 0.16, d + 0.16, 0.34)
            for u in (-0.3, 0.3):
                window('l', d / 2 + 0.08, u, t + 0.12, 0.17, 0.16, shutters='#A83E2E')
                window('r', w / 2 + 0.08, u * 0.85, t + 0.12, 0.17, 0.16, shutters='#A83E2E')
            t += 0.39
        over = 0.16 if full else 0
        roof(0, 0, t, w + over, d + over, 0.56, RED, 'x')
        chimney(0.28, 0.2, t + 0.12, 0.6)
        if full:
            for u in (-0.28,):
                moved(lambda: (framed_wall(0, 0, 0, 0.26, 0.3, 0.2, braces=False), front_window('l', 0, 0.03, 0.12, 0.12, 0.15, WOOD_D), roof(0, 0, 0.2, 0.26, 0.3, 0.16, RED, 'y', 0.05, 3)), u, -d * 0.26, t + 0.12)
        # Asılı tabela: kızarmış but
        beam((-w / 2 - 0.02, -d / 2 + 0.02, 0.5), (-w / 2 - 0.02, -d / 2 - 0.32, 0.5), 0.035, mat(WOOD_D))
        box(-w / 2 - 0.02, -d / 2 - 0.2, 0.26, 0.03, 0.2, 0.2, mat(WOOD_L), 0.01)

    moved(inn, -0.32, 0.38, z)
    if full:
        moved(lambda: awning('l', 0, 0, 0.5, ('#C9402F', CREAM), 0.2, 0.09, 6), 0.0, -0.1, z + 0.44)
    table(-0.62, -0.68, z, '#C9402F')
    table(0.1, -0.72, z)
    if full:
        table(0.72, -0.35, z, '#C9402F')
    if full:
        table(0.78, 0.35, z)
        bush(0.5, 0.95, z, 1.0, '#FF6F91')
    barrel(0.5, 0.05, z)
    barrel(0.42, -0.14, z, 0.8)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def housing(full):
    """Ev: konut giderleri."""
    z = yard(2.1, 2.1, '#A3C67A', '#8FB765')
    paving(0.3, 0.9, z, '#D8CDB9', 7, -0.45, -0.62)
    w, d = (1.1, 0.95) if full else (0.8, 0.7)
    colors = BLUE if full else THATCH

    def cottage():
        stone_block(0, 0, 0, w + 0.04, d + 0.04, 0.12, 9)
        framed_wall(0, 0, 0.12, w, d, 0.42, '#F7EBD3')
        door('l', -w * 0.2, -d / 2, 0.03, 0.22, 0.4, '#3F7F8C')
        window('l', d / 2, w * 0.24, 0.24, 0.2, 0.19, shutters='#3F7F8C')
        window('r', w / 2, 0.0, 0.24, 0.22, 0.19, shutters='#3F7F8C')
        t = 0.54
        if full:
            box(0, 0, t, w + 0.1, d + 0.1, 0.045, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.045, w + 0.06, d + 0.06, 0.36, '#F7EBD3')
            for u in (-0.27, 0.27):
                window('l', d / 2 + 0.03, u, t + 0.13, 0.17, 0.17, shutters='#3F7F8C')
                window('r', w / 2 + 0.03, u * 0.85, t + 0.13, 0.17, 0.17, shutters='#3F7F8C')
            t += 0.4
        roof(0, 0, t, w + 0.03, d + 0.03, 0.55, colors, 'x', 0.16)
        chimney(0.22, 0.16, t + 0.1, 0.55, 0.14)
        planter('l', d / 2, w * 0.24, 0.17, 0.24, '#F2708A')
        planter('r', w / 2, 0.0, 0.17, 0.26, '#FFD34E')
        if full:
            moved(lambda: (framed_wall(0, 0, 0, 0.5, 0.5, 0.36, '#F7EBD3'), window('r', 0.25, 0, 0.1, 0.18, 0.16), roof(0, 0, 0.36, 0.5, 0.5, 0.34, colors, 'y', 0.09, 4)), w / 2 + 0.1, 0.22, 0.05)

    moved(cottage, -0.28, 0.35, z)
    for i in range(11 if full else 5):
        x = -0.95 + i * 0.19
        if abs(x + 0.45) > 0.14:
            tag([box(x, -0.97, z, 0.05, 0.035, 0.2, mat('#FFF8EA'), 0.006)], 'fence')
    if full:
        for zz in (0.06, 0.13):
            tag([box(-0.78, -0.965, z + zz, 0.38, 0.02, 0.03, mat('#FFF8EA'), 0.004)], 'fence')
            tag([box(0.35, -0.965, z + zz, 1.24, 0.02, 0.03, mat('#FFF8EA'), 0.004)], 'fence')
        rnd = random.Random(2)
        for _ in range(33):
            x, y = rnd.uniform(0.0, 0.9), rnd.uniform(-0.85, -0.5)
            stem = cyl(x, y, z, 0.008, 0.07, mat('#5FA84F'), sides=4)
            tag([stem, ball(x, y, z + 0.09, 0.036, mat(rnd.choice(('#FF7FA5', '#FFD34E', '#FFFFFF', '#B78BF0')), 0.8), detail=1)], 'plant')
    tree(0.75, -0.25 if full else -0.1, z, 1.1)
    if full:
        tree(0.85, 0.75, z, 1.0)
        cyl(-0.85, -0.55, z, 0.13, 0.14, mat(STONE), sides=10, smooth=False)
        for s in (-1, 1):
            cyl(-0.85 + s * 0.11, -0.55, z, 0.014, 0.36, mat(WOOD_D), sides=6)
        gable(-0.85, -0.55, z + 0.34, 0.32, 0.26, 0.13, mat(BLUE[0]), 'x', 0.02)
    flagpole(0.95, 0.95, z, 0.9)


def cart(x, y, z):
    def draw():
        box(0, 0, 0.17, 0.52, 0.28, 0.04, mat(WOOD), 0.008)
        for s in (-1, 1):
            box(0, s * 0.14, 0.2, 0.52, 0.025, 0.1, mat(WOOD_L), 0.006)
            wheel(0.02, s * 0.18, 0.14, 0.13)
            beam((0.26, s * 0.09, 0.19), (0.56, s * 0.09, 0.15), 0.03, mat(WOOD_D))
        sack(-0.1, 0.0, 0.21, 0.95)
        sack(0.11, 0.02, 0.21, 0.85)
    moved(draw, x, y, z)


@tagged('animal')
def horse(x, y, z, color='#8A5636', yaw=0.0):
    def draw():
        coat, mane = mat(color, 0.9), mat('#3D2A20', 0.95)
        ball(0, 0, 0.27, 0.12, coat, (1.55, 0.8, 0.85), 2)
        for px in (-0.12, 0.12):
            for py in (-0.05, 0.05):
                cyl(px, py, 0, 0.024, 0.22, coat, 0.03, 6)
        beam((0.14, 0, 0.3), (0.24, 0, 0.47), 0.09, coat)
        ball(0.28, 0, 0.47, 0.062, coat, (1.6, 0.8, 0.85), 2)
        for t in (0.0, 0.35, 0.7):
            ball(0.12 + t * 0.09, 0, 0.42 + t * 0.12, 0.035, mane, detail=1)
        for s in (-1, 1):
            cyl(0.23, s * 0.03, 0.51, 0.016, 0.05, coat, 0.0, 5)
        beam((-0.18, 0, 0.32), (-0.26, 0, 0.12), 0.045, mane)
    moved(draw, x, y, z, yaw)


def transport(full):
    """Ahır: ulaşım."""
    z = yard(2.1, 2.1, '#D2B684', '#B59863')
    bays = 3 if full else 2
    w, d = 0.42 * bays + 0.12, 0.66

    def stable():
        box(0, d / 2 - 0.02, 0, w, 0.05, 0.5, mat(WOOD), 0.008)
        box(w / 2 - 0.02, 0, 0, 0.05, d, 0.5, mat(WOOD), 0.008)
        for i in range(8):
            box(w / 2 + 0.008, -d / 2 + 0.05 + i * d / 8, 0, 0.012, 0.012, 0.5, mat(WOOD_D), 0)
        for i in range(bays + 1):
            x = -w / 2 + 0.03 + i * (w - 0.06) / bays
            box(x, -d / 2 + 0.02, 0, 0.065, 0.065, 0.5, mat(WOOD_D), 0.008)
            box(x, 0, 0, 0.035, d, 0.26, mat(WOOD_L), 0.006)
        box(0, -d / 2 + 0.02, 0.44, w + 0.02, 0.075, 0.07, mat(WOOD_D), 0.008)
        for i in range(bays):
            x = -w / 2 + 0.03 + (i + 0.5) * (w - 0.06) / bays
            if i != 1 or full:
                horse(x, 0.02, 0, ('#8A5636', '#D9C3A2', '#5B4334')[i], -90)
                box(x, -d / 2 + 0.04, 0.12, 0.34, 0.035, 0.07, mat(WOOD_L), 0.006)
        t = 0.51
        if full:
            framed_wall(0, 0, t, w, d, 0.32, PLASTER)
            for i in range(bays):
                window('l', d / 2, -w / 2 + 0.24 + i * 0.42, t + 0.07, 0.17, 0.16)
            window('r', w / 2, 0.0, t + 0.07, 0.17, 0.16)
            t += 0.32
        roof(0, 0, t, w, d, 0.42, BROWN if full else THATCH, 'x', 0.15)
        if full:
            moved(lambda: (framed_wall(0, 0, 0, 0.32, 0.32, 0.42, PLASTER, braces=False), cone_roof(0, 0, 0.42, 0.24, 0.36, BROWN, 4)), 0.1, 0, t + 0.3)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.1, depth=0.03, location=(0.1, -0.17, t + 0.52), rotation=(math.radians(90), 0, 0))
            bpy.context.object.data.materials.append(mat(CREAM))
            box(0.1, -0.19, t + 0.52, 0.014, 0.01, 0.07, mat('#2B2F3A'), 0)
            box(0.125, -0.19, t + 0.515, 0.055, 0.01, 0.014, mat('#2B2F3A'), 0)

    moved(stable, -0.22, 0.5, z)
    cart(-0.35, -0.52, z)
    hay(0.7, -0.2, z)
    hay(0.88, -0.02, z, 0.9)
    if full:
        hay(0.78, -0.12, z + 0.24, 0.85)
        horse(0.42, -0.52, z, '#D9C3A2')
        box(0.75, -0.75, z, 0.34, 0.16, 0.11, mat(WOOD), 0.01)
        box(0.75, -0.75, z + 0.1, 0.28, 0.1, 0.012, mat('#4FB3D4'), 0)
    if full:
        moved(lambda: (box(0, 0, 0.14, 0.44, 0.28, 0.26, mat('#A8342B'), 0.04), box(0, 0, 0.4, 0.5, 0.34, 0.035, mat(GOLD, 0.5, 0.2), 0.015), front_window('l', 0, 0.22, 0.16, 0.11, 0.14, GOLD, False),
                       [wheel(px, s * 0.17, 0.11, 0.1) for px in (-0.15, 0.15) for s in (-1, 1)]), 0.72, 0.52, z)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def gear(x, y, z, r, rot, color):
    before = set(bpy.data.objects)
    torus(0, 0, 0, r, r * 0.18, mat(color, 0.6, 0.2))
    cyl(0, 0, -0.02, r * 0.25, 0.04, mat(color, 0.6, 0.2), sides=10)
    for i in range(10):
        a = i * math.tau / 10
        box(r * 1.2 * math.cos(a), r * 1.2 * math.sin(a), -r * 0.16, r * 0.3, r * 0.26, r * 0.32, mat(color, 0.6, 0.2), 0.004, a)
    for i in range(3):
        a = i * math.pi / 3
        beam((r * math.cos(a), r * math.sin(a), 0), (-r * math.cos(a), -r * math.sin(a), 0), r * 0.16, mat(color, 0.6, 0.2))
    apply(before, Matrix.Translation((x, y, z)) @ Euler(rot).to_matrix().to_4x4())


def education(full):
    """Atölye: eğitim ve kişisel gelişim."""
    z = yard(2.1, 2.1, '#CFC3AE', '#AFA28A')
    paving(1.8, 1.8, z, '#BCB09A', 18)
    w, d = (1.05, 0.9) if full else (0.95, 0.85)

    def shop():
        stone_block(0, 0, 0, w, d, 0.5, 12, '#B7A895', 8)
        door('l', -w * 0.18, -d / 2, 0, 0.28, 0.42, '#4F6B8A')
        window('l', d / 2, w * 0.27, 0.16, 0.18, 0.2)
        window('r', w / 2, 0.0, 0.16, 0.3, 0.2)
        t = 0.5
        if full:
            box(0, 0, t, w + 0.1, d + 0.1, 0.045, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.045, w + 0.06, d + 0.06, 0.36, '#E9DFC9')
            for u in (-0.28, 0.28):
                window('l', d / 2 + 0.03, u, t + 0.13, 0.18, 0.18)
            window('r', w / 2 + 0.03, 0, t + 0.13, 0.3, 0.18)
            t += 0.4
        roof(0, 0, t, w + 0.03, d + 0.03, 0.46, PURPLE, 'x')
        chimney(-0.3, 0.18, t + 0.1, 0.5, 0.14)
        gear(w / 2 + 0.07, 0, t + 0.17, 0.12, (math.radians(90), 0, math.radians(90)), GOLD)

    moved(shop, -0.33, 0.35, z)
    if full:
        # Gözlem kulesi
        top = z + 1.5
        round_tower(0.55, 0.62, z, 0.3, 1.5, PURPLE, 0, seed=3)
        ball(0.55, 0.62, top + 0.13, 0.36, mat('#5A7FA8', 0.5, 0.2), (1, 1, 0.9), 3)
        telescope = [beam((0.55, 0.52, top + 0.3), (0.93, 0.9, top + 0.62), 0.13, mat(GOLD, 0.5, 0.2)),
                     beam((0.86, 0.83, top + 0.56), (1.0, 0.97, top + 0.68), 0.17, mat('#C98A1B', 0.5, 0.2))]
        tag(telescope, 'telescope')
    # Çalışma masası, kitaplar, örs
    box(0.05, -0.68, z + 0.17, 0.5, 0.24, 0.03, mat(WOOD_L), 0.006)
    for px in (-0.16, 0.26):
        box(px, -0.68, z, 0.05, 0.2, 0.17, mat(WOOD_D), 0.006)
    for i, c in enumerate(('#B24632', '#366088', '#527C40')):
        box(-0.05, -0.68, z + 0.2 + i * 0.035, 0.15, 0.11, 0.033, mat(c), 0.005, 0.2 * i)
    ball(0.2, -0.67, z + 0.27, 0.06, mat('#4C7FAD'), detail=2)
    cyl(0.62, -0.62, z, 0.09, 0.14, mat(WOOD), sides=10)
    box(0.62, -0.62, z + 0.14, 0.2, 0.09, 0.07, mat('#5C6168', 0.6, 0.2), 0.012)
    if full:
        crate_of(-0.7, -0.62, z, '#C9A46A')
    if full:
        gear(0.95, -0.2, z + 0.16, 0.14, (math.radians(90), 0.2, math.radians(60)), '#B87333')
        bush(-0.92, 0.0, z, 1.0, '#B78BF0')
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.98, z, 0.9)


def entertainment(full):
    """Eğlence evi: çizgili çadır tiyatro."""
    z = yard(2.1, 2.1, '#DDBF9C', '#BF9F78')
    r = 0.74 if full else 0.5
    cx, cy = -0.12, 0.22
    h = 0.65 if full else 0.45
    n = 16
    A, B = mat('#C73E54', 0.9), mat(CREAM, 0.9)
    panels, fringe = [], []
    for i in range(n):
        a0, a1 = i * math.tau / n, (i + 1) * math.tau / n
        m = (A, B)[i % 2]
        c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
        prof = [(r, 0), (r * 1.02, h), (r * 0.55, h + r * 0.42), (r * 0.12, h + r * 0.98), (0.02, h + r * 1.12)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            panels.append(mesh([(cx + r0 * c0, cy + r0 * s0, z + z0), (cx + r0 * c1, cy + r0 * s1, z + z0), (cx + r1 * c1, cy + r1 * s1, z + z1), (cx + r1 * c0, cy + r1 * s0, z + z1)], [(0, 1, 2, 3)], m))
        # Saçak
        k = 1.09
        fringe.append(mesh([(cx + r * 1.02 * c0, cy + r * 1.02 * s0, z + h + 0.01), (cx + r * 1.02 * c1, cy + r * 1.02 * s1, z + h + 0.01), (cx + r * k * c1, cy + r * k * s1, z + h - 0.07), (cx + r * k * (c0 + c1) / 2, cy + r * k * (s0 + s1) / 2, z + h - 0.15), (cx + r * k * c0, cy + r * k * s0, z + h - 0.07)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], mat(GOLD, 0.6, 0.1) if i % 2 else A))
    tag(panels, 'tent')
    tag(fringe, 'cloth')
    ball(cx, cy, z + h + r * 1.15, 0.05, mat(GOLD, 0.35, 0.3), detail=2)
    # Giriş perdesi, ekrana bakar
    a = -math.pi / 4
    dx, dy = math.cos(a), math.sin(a)

    def entrance():
        box(0, 0, 0, 0.36, 0.05, 0.36, mat('#3B2430'), 0.01)
        for s in (-1, 1):
            mesh([(s * 0.18, -0.04, 0), (s * 0.08, -0.04, 0), (s * 0.02, -0.04, 0.37), (s * 0.19, -0.04, 0.37)], [(0, 1, 2, 3), (3, 2, 1, 0)], mat('#8E2136', 0.9))
            box(s * 0.21, -0.02, 0, 0.055, 0.07, 0.42, mat(GOLD, 0.5, 0.2), 0.008)
        box(0, -0.02, 0.38, 0.52, 0.08, 0.07, mat(GOLD, 0.5, 0.2), 0.01)
    moved(entrance, cx + dx * (r + 0.02), cy + dy * (r + 0.02), z, 45)
    if full:
        # Sahne
        sw = 0.92

        def stage():
            box(0, 0, 0, sw, 0.36, 0.1, mat(WOOD), 0.01)
            box(0, 0, 0.1, sw - 0.04, 0.32, 0.015, mat(WOOD_L), 0.004)
            for s in (-1, 1):
                ball(s * sw * 0.42, -0.13, 0.16, 0.032, lamp_mat(), detail=1)
            # Maskeler
            for s, c in ((-1, CREAM), (1, '#C73E54')):
                ball(s * 0.11, 0.05, 0.27, 0.085, mat(c, 0.6), (0.85, 0.35, 1.1), 2)
                cyl(s * 0.11, 0.06, 0.1, 0.012, 0.12, mat(WOOD_D), sides=5)
        moved(stage, 0.66, -0.66, z, 45)
    spots = [(-0.92, -0.35), (0.35, 0.95), (0.95, 0.15), (-0.35, -0.92)][: 4 if full else 2]
    for x, y in spots:
        cyl(x, y, z, 0.018, 0.6, mat(WOOD_D), sides=6)
        mesh([(x, y, z + 0.6), (x + 0.16, y + 0.16, z + 0.53), (x, y, z + 0.44)], [(0, 1, 2), (2, 1, 0)], mat(GOLD if (x + y) > 0 else '#C73E54', 0.9))
    if full:
        # Fener ipi
        for (x0, y0), (x1, y1) in zip(spots, spots[1:2] + spots[2:3]):
            for i in range(1, 7):
                t = i / 7
                ball(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z + 0.58 - 0.5 * t * (1 - t), 0.03, lamp_mat(), detail=1)
    if full:
        for px, py in ((-0.85, 0.85), (0.75, 0.75)):
            cyl(px, py, z, 0.18, 0.34, mat('#C73E54'), sides=10, smooth=False)
            cone_roof(px, py, z + 0.34, 0.22, 0.34, ('#C73E54', CREAM), 10)
    if full:
        tag([torus(cx, cy, z + h + 0.02, r * 1.05, 0.03, mat(GOLD, 0.5, 0.2))], 'ring')
        ball(cx, cy, z + h + r * 1.32, 0.09, mat(GOLD, 0.4, 0.3), detail=2)
    lantern(-0.95, -0.95, z)
    flagpole(0.97, 0.97, z, 0.9)


def farm(level):
    """Çiftlik: gelir."""
    z = yard(2.5, 2.5, '#B9D585', '#98B968')
    w, d, h = [(0.7, 0.62, 0.42), (0.8, 0.7, 0.46), (0.9, 0.78, 0.5), (0.95, 0.82, 0.54), (1.0, 0.86, 0.58)][level - 1]
    red = '#B5402F'

    def barn():
        box(0, 0, 0, w, d, h, mat(red, 0.9), 0.01)
        for i in range(9):
            box(-w / 2 + 0.05 + i * (w - 0.1) / 8, -d / 2 - 0.004, 0, 0.012, 0.012, h, mat('#8E3023'), 0)
            box(w / 2 + 0.004, -d / 2 + 0.05 + i * (d - 0.1) / 8, 0, 0.012, 0.012, h, mat('#8E3023'), 0)
        box(0, -d / 2 - 0.01, 0, 0.36, 0.03, 0.34, mat(CREAM), 0.006)
        box(0, -d / 2 - 0.02, 0.02, 0.31, 0.03, 0.29, mat(red), 0.004)
        for s in (-1, 1):
            beam((-0.14 * s, -d / 2 - 0.04, 0.03), (0.14 * s, -d / 2 - 0.04, 0.3), 0.03, mat(CREAM))
        window('r', w / 2, 0, h * 0.42, 0.2, 0.16)
        roof(0, 0, h, w, d, 0.46, BROWN, 'y', 0.12)
        box(0, -d / 2 - 0.02, h + 0.1, 0.17, 0.03, 0.16, mat(CREAM), 0.006)
    moved(barn, -0.55, 0.6, z)

    rnd = random.Random(5)
    rows = 3 + level
    colors = ('#F28C28', '#E3B94E', '#E5473A', '#8E5BC0', '#E3B94E', '#F28C28', '#E5473A', '#E3B94E')
    for r in range(rows):
        y = -1.05 + r * 0.2
        L = 1.9 if y < -0.05 else 0.95
        x0 = 0.12 if y < -0.05 else 0.6
        if y > 0.95:
            break
        box(x0, y, z - 0.005, L, 0.13, 0.05, mat('#8A5F3F', 0.95), 0.018)
        for i in range(int(L / 0.13)):
            x = x0 - L / 2 + 0.08 + i * 0.13
            if colors[r] == '#E3B94E':
                for _ in range(2):
                    cyl(x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03), z + 0.03, 0.018, 0.16, mat('#E3B94E', 0.95), 0.006, 4, smooth=False)
            else:
                ball(x, y, z + 0.08, 0.045, mat('#6DBB4F'), (1, 1, 0.9), 1, False)
                if i % 2:
                    ball(x + 0.01, y - 0.03, z + 0.1, 0.024, mat(colors[r], 0.6), detail=1)
    hay(0.15, 0.55, z)
    if level >= 2:
        hay(0.02, 0.78, z)
        cart(-0.95, -0.35, z)
    if level >= 3:
        # Silo
        cyl(0.02, 1.0, z, 0.17, 0.75, mat('#C9C0B2'), sides=12, smooth=False)
        cone_roof(0.02, 1.0, z + 0.75, 0.2, 0.26, RED, 12)
    if level >= 4:
        # Yel değirmeni
        cyl(0.95, 0.95, z, 0.24, 0.85, mat(PLASTER), 0.17, 8, smooth=False)
        cone_roof(0.95, 0.95, z + 0.85, 0.22, 0.28, RED, 8)
        door('l', 0.95, 0.74, z, 0.14, 0.24)
        # Kanatlar uygulamada döner: sky.py, `mill`.
    if level >= 5:
        crate_of(-0.75, -0.02, z, '#E5473A')
        crate_of(-0.5, 0.0, z, '#F28C28')
        tree(-1.1, 1.1, z, 1.1)
    lantern(-1.12, -1.12, z)


GROWING = {'castle': castle, 'bank': bank, 'treasury': treasury, 'investment': lair, 'farm': farm}
SPENDING = {'market': market, 'restaurant': restaurant, 'housing': housing, 'transport': transport,
            'education': education, 'entertainment': entertainment}
