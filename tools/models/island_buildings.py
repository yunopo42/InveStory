"""Sonradan eklenen binalar: Şifahane, Terzi, Posta Kulesi, Araba Adası ve Aile Adası'nın binaları.

Çizim kuralları buildings.py ile aynıdır: `full` tam bina, değilse bütçe konmamış küçük hâli.
"""
import math
import random
from kit import ball, box, bush, cyl, lamp_mat, mat, mesh, planter, tag, tagged, torus, tree
from kit import awning
from parts import (CREAM, GOLD, PLASTER, STONE, STONE_D, STONE_L, WOOD, WOOD_D, WOOD_L, banner, barrel, battlement, beam,
                   chimney, cone_roof, crate_of, door, flagpole, framed_wall, lantern, moved, paving, roof, round_tower,
                   stone_block, wheel, window, yard)
from buildings import BLUE, BROWN, PURPLE, RED, TEAL, THATCH, gear

PINK = ('#C75B7A', '#B44C6B', '#D66E8C')
MINT = ('#4FA38A', '#43917A', '#62B49B')


def dome(x, y, z, r, colors, sides=16):
    """Üst üste halkalardan kubbe; yıpranınca tepesi düşer (wear.py, `cone`)."""
    rows, rings = 6, []
    for i in range(rows):
        a, b = i / rows * math.pi / 2, (i + 1) / rows * math.pi / 2
        rings.append(cyl(x, y, z + r * 0.92 * math.sin(a), r * math.cos(a), r * 0.92 * (math.sin(b) - math.sin(a)) + 0.004,
                         mat(colors[i % 2], 0.7), max(0.012, r * math.cos(b)), sides, smooth=False))
    rings.append(ball(x, y, z + r * 0.92 + 0.045, 0.04, mat(GOLD, 0.35, 0.3), detail=2))
    tag(rings, 'cone')


def disc(face, x, y, z, r, t, material, sides=18):
    """Duvara asılı yuvarlak levha."""
    rot = (math.pi / 2, 0, 0) if face == 'l' else (0, math.pi / 2, 0)
    return cyl(x, y, z - t / 2, r, t, material, r, sides, smooth=False, rot=rot)


def health(full):
    """Şifahane: kubbeli, revaklı eski bir hastane ve şifalı ot bahçesi."""
    z = yard(2.1, 2.1, '#D9D3C4', '#B6AE9C')
    paving(1.8, 1.8, z, '#C6BFAF', 18)
    w, d, h = (1.25, 0.95, 0.62) if full else (0.85, 0.8, 0.5)

    def hall():
        stone_block(0, 0, 0, w, d, h, 21, '#E7DFCE', 6)
        box(0, 0, h, w + 0.1, d + 0.1, 0.06, mat(STONE_D), 0.012)
        r = 0.4 if full else 0.32
        cyl(0, 0.04, h + 0.06, r + 0.05, 0.14, mat('#E7DFCE'), sides=16, smooth=False)
        dome(0, 0.04, h + 0.2, r, MINT)
        door('l', 0, -d / 2, 0, 0.26, 0.4, '#3C7F6E')
        if full:
            # Revak: önünde kemerli sütunlar, üstünde üç küçük kubbe
            for i in range(4):
                x = -w / 2 + 0.06 + i * (w - 0.12) / 3
                cyl(x, -d / 2 - 0.3, 0, 0.035, 0.4, mat(STONE_L), 0.03, 8)
                box(x, -d / 2 - 0.3, 0.4, 0.1, 0.1, 0.05, mat(STONE_L), 0.008)
            box(0, -d / 2 - 0.16, 0.45, w + 0.06, 0.4, 0.06, mat(STONE_D), 0.01)
            for i in range(3):
                dome(-w / 3 + 0.02 + i * (w / 3 - 0.02), -d / 2 - 0.16, 0.51, 0.155, MINT, 12)
            for u in (-0.42, 0.42):
                window('l', d / 2, u, 0.18, 0.16, 0.22)
            for s in (-1, 1):
                dome(s * (w / 2 - 0.13), d / 2 - 0.13, h + 0.06, 0.13, MINT, 12)
        for u in ((-0.24, 0.22) if full else (0.0,)):
            window('r', w / 2, u, 0.2, 0.17, 0.24)

    moved(hall, -0.2, 0.42, z)
    # Ot bahçesi
    beds = [(-0.62, -0.72), (-0.1, -0.72)] if full else [(-0.4, -0.6)]
    rnd = random.Random(4)
    for bx, by in beds:
        box(bx, by, z, 0.42, 0.34, 0.07, mat(WOOD), 0.01)
        box(bx, by, z + 0.05, 0.36, 0.28, 0.03, mat('#7A5638'), 0.006)
        for i in range(9):
            bush(bx + (i % 3 - 1) * 0.12 + rnd.uniform(-0.02, 0.02), by + (i // 3 - 1) * 0.09, z + 0.06, 0.42, ('#B78BF0', '#FFFFFF', '#FFD34E')[i % 3])
    # Çeşme
    if full:
        cyl(0.62, -0.55, z, 0.24, 0.13, mat(STONE), 0.22, 12, smooth=False)
        cyl(0.62, -0.55, z + 0.13, 0.18, 0.012, mat('#4FB3D4', 0.3), sides=12)
        cyl(0.62, -0.55, z + 0.1, 0.045, 0.24, mat(STONE_L), 0.035, 8)
        ball(0.62, -0.55, z + 0.38, 0.06, mat(STONE_L), detail=2)
        tree(0.82, 0.35, z, 1.15)
    # Tabela: havan ve tokmak
    sx, sy = 0.93, -0.12
    cyl(sx, sy, z, 0.02, 0.44, mat(WOOD_D), sides=6)
    disc('r', sx + 0.02, sy, z + 0.5, 0.13, 0.04, mat(CREAM))
    box(sx + 0.05, sy, z + 0.43, 0.02, 0.05, 0.14, mat('#3C9A72'), 0)
    box(sx + 0.05, sy, z + 0.475, 0.02, 0.14, 0.05, mat('#3C9A72'), 0)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


@tagged('cloth')
def cloth_line(a, b, z, colors):
    """İki direk arasında asılı kumaşlar."""
    (x0, y0), (x1, y1) = a, b
    n = len(colors)
    for i, c in enumerate(colors):
        t0, t1 = (i + 0.12) / n, (i + 0.88) / n
        p, q = (x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0), (x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1)
        sag = 0.03
        low = z - (0.3 if i % 2 else 0.24)
        v = [(*p, z - sag), (*q, z - sag), (*q, low), (*p, low + 0.03)]
        mesh(v, [(0, 1, 2, 3), (3, 2, 1, 0)], mat(c, 0.95))


def clothing(full):
    """Terzi: renkli kumaşlar, makas tabelası."""
    z = yard(2.1, 2.1, '#D9C6A8', '#B79F7C')
    w, d = (1.1, 0.85) if full else (0.9, 0.75)

    def shop():
        stone_block(0, 0, 0, w, d, 0.48, 8, '#C9BBA6', 5)
        door('l', -w * 0.26, -d / 2, 0, 0.26, 0.4, '#7A3E57')
        window('l', d / 2, w * 0.2, 0.14, 0.36, 0.24)
        window('r', w / 2, 0.0, 0.16, 0.3, 0.2, shutters='#8C4A67')
        t = 0.48
        if full:
            box(0, 0, t, w + 0.1, d + 0.1, 0.045, mat(WOOD_D), 0.01)
            framed_wall(0, 0, t + 0.045, w + 0.06, d + 0.06, 0.38, '#F6E6DA')
            for u in (-0.3, 0.02, 0.33):
                window('l', d / 2 + 0.03, u, t + 0.14, 0.17, 0.18, shutters='#8C4A67')
            window('r', w / 2 + 0.03, 0, t + 0.14, 0.26, 0.18, shutters='#8C4A67')
            planter('r', w / 2 + 0.03, 0.0, t + 0.06, 0.3, '#FFD34E')
            t += 0.42
        roof(0, 0, t, w + 0.03, d + 0.03, 0.5, PINK, 'x', 0.15)
        chimney(0.3, 0.16, t + 0.12, 0.48, 0.14)
        awning('l', d / 2, 0.5, w * 0.56, ('#C75B7A', CREAM), 0.26, 0.12, 6, w * 0.2)

    moved(shop, -0.3, 0.42, z)
    # Makas tabelası
    sx, sy, sz = 0.42, -0.02, z + 0.62
    beam((sx - 0.14, sy, sz + 0.2), (sx + 0.2, sy, sz + 0.2), 0.03, mat(WOOD_D))
    for s in (-1, 1):
        beam((sx + 0.08 - s * 0.07, sy - 0.02, sz - 0.12), (sx + 0.08 + s * 0.05, sy - 0.02, sz + 0.12), 0.026, mat('#C9CED6', 0.4, 0.4))
        torus(sx + 0.08 - s * 0.085, sy - 0.02, sz - 0.16, 0.04, 0.013, mat(GOLD, 0.4, 0.3), (math.pi / 2, 0, 0))
    # Kumaş topları
    colors = ('#C75B7A', '#3F6E9A', '#E3B94E', '#4FA38A', '#7B5AA6', '#E5734A')
    box(-0.5, -0.62, z + 0.14, 0.62, 0.32, 0.035, mat(WOOD_L), 0.006)
    for px in (-0.74, -0.26):
        box(px, -0.62, z, 0.05, 0.26, 0.14, mat(WOOD_D), 0.006)
    rolls = 5 if full else 2
    for i in range(rolls):
        o = cyl(-0.72 + i * 0.11, -0.62, z + 0.08, 0.052, 0.28, mat(colors[i], 0.95), sides=12, rot=(math.pi / 2, 0, 0))
        tag([o], 'goods')
    # Manken
    if full:
        for px, py, c in ((0.36, -0.72, '#7B5AA6'), (0.68, -0.62, '#3F6E9A')):
            cyl(px, py, z, 0.07, 0.02, mat(WOOD_D), sides=10)
            cyl(px, py, z, 0.012, 0.2, mat(WOOD_D), sides=6)
            tag([cyl(px, py, z + 0.16, 0.12, 0.2, mat(c, 0.95), 0.055, 12), cyl(px, py, z + 0.36, 0.055, 0.13, mat(c, 0.95), 0.075, 12),
                 ball(px, py, z + 0.53, 0.035, mat(WOOD_L), detail=2)], 'goods')
        for px, py in ((0.92, -0.35), (0.92, 0.55)):
            cyl(px, py, z, 0.018, 0.62, mat(WOOD_D), sides=6)
        cloth_line((0.92, -0.35), (0.92, 0.55), z + 0.6, ('#E3B94E', '#4FA38A', '#C75B7A', '#F6E6DA'))
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.98, z, 0.9)


def _dove(x, y, z, yaw):
    def draw():
        white = mat('#FFFFFF', 0.95)
        ball(0, 0, 0.045, 0.045, white, (0.8, 1.4, 0.85), 2)
        ball(0, -0.05, 0.085, 0.027, white, detail=2)
        cyl(0, -0.08, 0.075, 0.009, 0.02, mat('#F2A33A'), 0, 5, rot=(math.pi / 2, 0, 0))
        ball(0, 0.065, 0.05, 0.03, mat('#D9DEE8'), (0.7, 1.3, 0.35), 1)
    moved(draw, x, y, z, yaw)


def _letter(x, y, z, yaw=0.0, s=1.0):
    def draw():
        box(0, 0, 0, 0.17, 0.12, 0.016, mat('#FFF8EA', 0.95), 0.003)
        beam((-0.08, 0.055, 0.02), (0, -0.01, 0.022), 0.008, mat('#D8C9A8'))
        beam((0.08, 0.055, 0.02), (0, -0.01, 0.022), 0.008, mat('#D8C9A8'))
        ball(0, -0.01, 0.02, 0.018, mat('#B8322C'), (1, 1, 0.4), 1)
    moved(draw, x, y, z, yaw, s)


def post():
    """Posta Kulesi: güvercinli haberleşme kulesi ve mektup tezgâhı."""
    z = yard(2.1, 2.1, '#CFC6B4', '#AFA592')
    paving(1.8, 1.8, z, '#BDB3A0', 20)
    x, y = -0.3, 0.42
    round_tower(x, y, z, 0.42, 1.55, BLUE, 0, seed=6)
    top = z + 1.69
    # Güvercinlik: açık sahanlık
    cyl(x, y, top, 0.56, 0.05, mat(WOOD_D), sides=14, smooth=False)
    for i in range(7):
        a = i * math.tau / 7 + 0.2
        cyl(x + 0.44 * math.cos(a), y + 0.44 * math.sin(a), top + 0.05, 0.03, 0.42, mat(WOOD_L), sides=6)
    torus(x, y, top + 0.2, 0.46, 0.016, mat(WOOD_D))
    cyl(x, y, top + 0.05, 0.2, 0.42, mat(PLASTER), sides=10, smooth=False)
    for a in (-math.pi / 2, -math.pi / 4, 0.0):
        ball(x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), top + 0.28, 0.05, mat('#3A302B'), (0.7, 0.7, 1), 2)
    cone_roof(x, y, top + 0.47, 0.62, 0.62, BLUE, 14)
    door('l', x, y - 0.44, z, 0.28, 0.42, '#3F6E9A')
    banner('r', x + 0.46, y, z + 1.42, 0.2, 0.42, '#3F6E9A')
    # Yanındaki mektup odası
    def office():
        framed_wall(0, 0, 0, 0.66, 0.6, 0.46, '#F7EBD3')
        window('l', 0.3, 0.0, 0.14, 0.24, 0.2, shutters='#3F6E9A')
        window('r', 0.33, 0.0, 0.14, 0.24, 0.2, shutters='#3F6E9A')
        roof(0, 0, 0.46, 0.68, 0.62, 0.36, BLUE, 'x', 0.1, 5)
    moved(office, 0.52, 0.5, z)
    # Mektup kutusu ve tezgâh
    box(0.62, -0.42, z, 0.07, 0.07, 0.3, mat(WOOD_D), 0.008)
    box(0.62, -0.42, z + 0.3, 0.24, 0.18, 0.17, mat('#C2503A'), 0.02)
    cyl(0.62, -0.42, z + 0.38, 0.09, 0.24, mat('#C2503A'), sides=14, rot=(0, math.pi / 2, 0))
    box(0.62, -0.516, z + 0.4, 0.15, 0.012, 0.025, mat('#3A302B'), 0)
    box(-0.4, -0.62, z + 0.19, 0.62, 0.3, 0.035, mat(WOOD_L), 0.006)
    for px in (-0.64, -0.16):
        box(px, -0.62, z, 0.05, 0.24, 0.19, mat(WOOD_D), 0.006)
    for i, (px, py, a) in enumerate(((-0.58, -0.6, 12), (-0.4, -0.66, -8), (-0.22, -0.58, 24), (-0.4, -0.645, 5))):
        _letter(px, py, z + 0.225 + (0.02 if i == 3 else 0), a)
    crate_of(0.12, -0.78, z, '#FFF8EA')
    _letter(0.25, -0.5, z + 0.005, 40)
    for px, py, pz, a in ((x + 0.5, y - 0.14, top + 0.05, 60), (x + 0.1, y - 0.5, top + 0.05, 0), (0.62, -0.42, z + 0.5, 40), (0.52, 0.5, z + 0.86, 30), (0.28, -0.3, z, -30)):
        _dove(px, py, pz, a)
    lantern(-0.95, -0.95, z)
    lantern(0.95, -0.95, z)


# --- Araba Adası -----------------------------------------------------------------

def fuel(full):
    """Yakıt Kuyusu: ahşap vinçli kuyu ve fıçılar."""
    z = yard(2.1, 2.1, '#C9B08A', '#A68D66')
    x, y = (-0.2, 0.2)
    cyl(x, y, z, 0.42, 0.26, mat(STONE), 0.38, 14, smooth=False)
    rnd = random.Random(3)
    stones = []
    for i in range(16):
        a = i * math.tau / 16
        stones.append(box(x + 0.4 * math.cos(a), y + 0.4 * math.sin(a), z + 0.2, 0.13, 0.15, 0.1, mat(rnd.choice((STONE_L, STONE_D, STONE))), 0.015, a))
    tag(stones, 'stone')
    cyl(x, y, z + 0.2, 0.31, 0.05, mat('#2B2430', 0.25), sides=16)
    # Vinç
    top = 1.75 if full else 1.05
    apex = (x, y, z + top)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        foot = (x + 0.58 * math.cos(a), y + 0.58 * math.sin(a), z)
        beam(foot, (x + 0.07 * math.cos(a), y + 0.07 * math.sin(a), z + top), 0.065, mat(WOOD))
    for k in ((0.3, 0.55, 0.78) if full else (0.42,)):
        r = 0.58 + (0.07 - 0.58) * k
        for i in range(4):
            a, b = math.pi / 4 + i * math.pi / 2, math.pi / 4 + (i + 1) * math.pi / 2
            beam((x + r * math.cos(a), y + r * math.sin(a), z + top * k), (x + r * math.cos(b), y + r * math.sin(b), z + top * k), 0.045, mat(WOOD_D))
    cyl(apex[0], apex[1], apex[2] - 0.05, 0.1, 0.09, mat(WOOD_D), sides=10)
    cyl(x, y, z + 0.5, 0.012, top - 0.5, mat('#D8C08A'), sides=5)
    tag([cyl(x, y, z + 0.36, 0.085, 0.17, mat(WOOD_L), 0.1, 10), torus(x, y, z + 0.47, 0.095, 0.01, mat('#5C5550'))], 'goods')
    if full:
        # Damla tabelası
        ball(apex[0], apex[1], apex[2] + 0.16, 0.12, mat(GOLD, 0.35, 0.3), (1, 1, 1.05), 3)
        cyl(apex[0], apex[1], apex[2] + 0.2, 0.1, 0.18, mat(GOLD, 0.35, 0.3), 0, 14)
        def shed():
            framed_wall(0, 0, 0, 0.62, 0.55, 0.5, '#EFD9B4')
            door('l', -0.08, -0.275, 0, 0.22, 0.36, '#5A4B7A')
            window('r', 0.31, 0, 0.18, 0.22, 0.18)
            roof(0, 0, 0.5, 0.64, 0.57, 0.36, RED, 'x', 0.1, 5)
        moved(shed, 0.62, 0.62, z)
    # Fıçılar
    for px, py in (((0.55, -0.42), (0.78, -0.42), (0.665, -0.6), (0.9, -0.6), (0.44, -0.66)) if full else ((0.6, -0.5), (0.82, -0.42))):
        barrel(px, py, z, 1.25)
    if full:
        barrel(0.67, -0.48, z + 0.23, 1.2)
        # Arabaya dolum: küçük el arabası
        def cart():
            box(0, 0, 0.13, 0.36, 0.24, 0.035, mat(WOOD_L), 0.006)
            wheel(0.08, 0.14, 0.1, 0.1)
            wheel(0.08, -0.14, 0.1, 0.1)
            for s in (-1, 1):
                beam((-0.18, s * 0.09, 0.15), (-0.42, s * 0.09, 0.2), 0.025, mat(WOOD_D))
            barrel(0.02, 0, 0.165, 1.1)
        moved(cart, -0.55, -0.68, z, 15)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def repair(full):
    """Tamirhane: ocaklı demirci, tekerlekler ve kriko üstünde bir araba."""
    z = yard(2.1, 2.1, '#BFB3A1', '#9C8F7C')
    paving(1.8, 1.8, z, '#AEA28F', 16)
    w, d = (1.3, 0.75) if full else (0.95, 0.65)

    def forge():
        box(0, d / 2 - 0.03, 0, w, 0.06, 0.62, mat('#A89A8C'), 0.01)
        stone_block(-w / 2 + 0.2, 0.05, 0, 0.4, d - 0.1, 0.62, 5, '#A89A8C', 7)
        for px in (0.05, w / 2 - 0.05):
            box(px, -d / 2 + 0.05, 0, 0.075, 0.075, 0.62, mat(WOOD_D), 0.008)
        box(0.1, -d / 2 + 0.05, 0.56, w - 0.2, 0.08, 0.07, mat(WOOD_D), 0.008)
        # Ateş
        box(-w / 2 + 0.24, -d / 2 + 0.09, 0.12, 0.24, 0.05, 0.2, mat('#3A302B'), 0.01)
        box(-w / 2 + 0.24, -d / 2 + 0.06, 0.13, 0.18, 0.04, 0.1, mat('#FF8A2A', 0.6, emit=0.9), 0.01)
        roof(0, 0, 0.63, w, d, 0.42, BROWN, 'x', 0.14)
        chimney(-w / 2 + 0.24, 0.1, 0.72, 0.62, 0.2)
        # Duvarda aletler
        for i in range(4 if full else 2):
            px = 0.1 + i * 0.13
            beam((px, d / 2 - 0.08, 0.26), (px, d / 2 - 0.08, 0.46), 0.018, mat(WOOD_L))
            box(px, d / 2 - 0.085, 0.44, 0.07, 0.03, 0.05, mat('#5C6168', 0.6, 0.2), 0.005)
        if full:
            gear(0.18, -d / 2 - 0.02, 0.86, 0.13, (math.radians(90), 0, 0), GOLD)

    moved(forge, -0.2, 0.52, z)
    # Örs
    cyl(-0.62, -0.42, z, 0.1, 0.15, mat(WOOD), sides=10)
    box(-0.62, -0.42, z + 0.15, 0.22, 0.1, 0.075, mat('#5C6168', 0.6, 0.2), 0.012)

    # Tamirdeki araba: takozların üstünde, bir tekerleği çıkmış
    def carriage():
        box(0, 0, 0.22, 0.56, 0.32, 0.24, mat('#2F6FA3'), 0.045)
        box(0, 0, 0.46, 0.6, 0.36, 0.035, mat(GOLD, 0.5, 0.2), 0.012)
        window('l', 0.16, 0.0, 0.26, 0.2, 0.13)
        window('r', 0.28, 0.0, 0.27, 0.16, 0.12)
        for px in (-0.19, 0.19):
            box(px, 0, 0.0, 0.09, 0.2, 0.17, mat(WOOD_L), 0.01)
        wheel(-0.19, -0.19, 0.15, 0.13)
        beam((0.19, -0.16, 0.16), (0.19, -0.24, 0.16), 0.035, mat('#5C6168'))
    if full:
        moved(carriage, 0.45, -0.35, z)
        tag([torus(0.6, -0.78, z + 0.025, 0.13, 0.022, mat(WOOD_D))], 'goods')
    # Tekerlek yığını
    for i in range(3 if full else 2):
        tag([torus(-0.12, -0.72, z + 0.025 + i * 0.045, 0.13, 0.024, mat('#4A3A30' if i % 2 else WOOD_D))], 'goods')
    if full:
        moved(lambda: wheel(0, 0, 0.16, 0.15), 0.8, 0.28, z, 0)
        crate_of(-0.42, -0.86, z, '#8D9BA8')
        gear(0.92, 0.0, z + 0.03, 0.1, (0, 0, 0.3), '#B87333')
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def insurance(full):
    """Mühür Evi: sütunlu lonca binası ve dev mühür."""
    z = yard(2.1, 2.1, '#CFC8BA', '#AAA292')
    paving(1.8, 1.8, z, '#BEB6A6', 18)
    w, d, h = (1.2, 0.95, 0.85) if full else (0.85, 0.75, 0.55)

    def house():
        box(0, 0, 0, w + 0.16, d + 0.16, 0.08, mat(STONE_D), 0.015)
        stone_block(0, 0, 0.08, w, d, h, 14, '#D8D0C0', 6)
        t = h + 0.08
        box(0, 0, t, w + 0.1, d + 0.1, 0.06, mat(STONE_D), 0.012)
        door('l', 0, -d / 2, 0.08, 0.28, 0.42, '#7A2E2A')
        if full:
            for u in (-0.5, -0.24, 0.24, 0.5):
                cyl(u, -d / 2 - 0.14, 0.08, 0.05, h - 0.12, mat(STONE_L), 0.042, 10)
                box(u, -d / 2 - 0.14, h - 0.04, 0.13, 0.13, 0.05, mat(STONE_L), 0.008)
            box(0, -d / 2 - 0.12, h + 0.01, w + 0.1, 0.3, 0.08, mat(STONE_D), 0.01)
            for u in (-0.27, 0.27):
                window('r', w / 2, u, 0.5, 0.18, 0.24)
        window('r', w / 2, 0.0 if not full else -0.02, 0.16, 0.3 if full else 0.2, 0.2)
        roof(0, 0, t + 0.05, w + 0.04, d + 0.04, 0.48, RED, 'x', 0.12)
        # Balmumu mühür
        r = 0.23 if full else 0.15
        zz = t + (0.24 if full else 0.16)
        yy = -d / 2 - (0.29 if full else 0.14)
        disc('l', 0, yy, zz, r, 0.05, mat('#B8322C', 0.5), 22)
        disc('l', 0, yy - 0.03, zz, r * 0.72, 0.03, mat('#D4483E', 0.5), 22)
        # Ortasında kalkan
        s = r * 0.42
        mesh([(-s, yy - 0.05, zz + s), (s, yy - 0.05, zz + s), (s, yy - 0.05, zz - s * 0.1), (0, yy - 0.05, zz - s * 1.15), (-s, yy - 0.05, zz - s * 0.1)],
             [(0, 4, 3, 2, 1)], mat(GOLD, 0.35, 0.3))

    moved(house, -0.22, 0.4, z)
    if full:
        round_tower(0.68, 0.66, z, 0.23, 1.3, RED, 0.5, seed=9)
    # Tomarlar ve yazı masası
    box(0.55, -0.62, z + 0.18, 0.46, 0.26, 0.03, mat(WOOD_L), 0.006)
    for px in (0.37, 0.73):
        box(px, -0.62, z, 0.05, 0.2, 0.18, mat(WOOD_D), 0.006)
    for i in range(4 if full else 2):
        tag([cyl(0.43 + i * 0.075, -0.63, z + 0.13, 0.026, 0.2, mat('#FFF3D6', 0.95), sides=8, rot=(math.pi / 2, 0, 0)),
             cyl(0.43 + i * 0.075, -0.63, z + 0.215, 0.029, 0.03, mat('#B8322C'), sides=8, rot=(math.pi / 2, 0, 0))], 'goods')
    if full:
        # Sandık
        box(-0.68, -0.7, z, 0.34, 0.24, 0.17, mat(WOOD), 0.012)
        cyl(-0.68, -0.7, z + 0.03, 0.12, 0.34, mat(WOOD_L), sides=14, rot=(0, math.pi / 2, 0))
        for px in (-0.79, -0.57):
            box(px, -0.7, z, 0.03, 0.26, 0.19, mat(GOLD, 0.4, 0.3), 0.004)
        bush(0.05, -0.85, z, 1.1, '#FFFFFF')
        bush(0.92, 0.1, z, 1.1, '#FF7FA5')
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.98, z, 0.9)


def tolls(full):
    """Köprü Kapısı: iki kuleli geçit, çizgili kol ve arabaların beklediği yer."""
    z = yard(2.1, 2.1, '#C8BFAE', '#A59B89')
    # İçinden geçen yol
    box(-0.12, 0, z - 0.012, 0.62, 2.0, 0.02, mat('#E6D2A2', 0.95), 0)
    paving(0.5, 1.9, z + 0.01, '#D3BC87', 14, -0.12, 0)
    h = 1.05 if full else 0.6
    gx, gy = -0.12, 0.38
    for s in (-1, 1):
        round_tower(gx + s * 0.55, gy, z, 0.24, h, BLUE, 0.46 if full else 0.34, seed=4 + s)
    if full:
        t = z + 0.62
        tag([box(gx, gy, t, 0.72, 0.36, 0.34, mat(STONE), 0.015)], 'stone')
        battlement(gx, gy, t + 0.34, 0.72, 0.36)
        for i in range(9):
            a = math.pi * i / 8
            box(gx + 0.31 * math.cos(a), gy - 0.19, t - 0.03 + 0.1 * math.sin(a) - 0.05, 0.075, 0.04, 0.1, mat(STONE_L), 0.006)
        banner('l', gx, gy - 0.185, t + 0.3, 0.17, 0.2, '#25857A')
        # Kalkık demir parmaklık
        for i in range(6):
            box(gx - 0.25 + i * 0.1, gy, z + 0.5, 0.022, 0.022, 0.16, mat('#4A4038'), 0)
    else:
        beam((gx - 0.45, gy, z + 0.52), (gx + 0.45, gy, z + 0.52), 0.08, mat(WOOD_D))
    # Çizgili kol
    bx, by = 0.36, -0.42
    box(bx, by, z, 0.13, 0.13, 0.3, mat(WOOD_D), 0.012)
    parts = []
    for i in range(6):
        a, b = i / 6, (i + 1) / 6
        parts.append(beam((bx - a * 0.86, by, z + 0.27 + a * 0.05), (bx - b * 0.86, by, z + 0.27 + b * 0.05), 0.05, mat(('#C73E54', CREAM)[i % 2])))
    tag(parts, 'goods')
    ball(bx + 0.1, by, z + 0.27, 0.06, mat('#5C6168'), detail=2)
    if full:
        # Gişe
        def booth():
            framed_wall(0, 0, 0, 0.42, 0.42, 0.46, '#F7EBD3', braces=False)
            window('l', 0.21, 0.0, 0.2, 0.22, 0.17)
            window('r', 0.21, 0.0, 0.2, 0.22, 0.17)
            cone_roof(0, 0, 0.46, 0.34, 0.32, TEAL, 4)
        moved(booth, 0.7, -0.28, z)
        # Otopark: bekleyen araba
        def carriage():
            box(0, 0, 0.12, 0.36, 0.24, 0.2, mat('#7B5AA6'), 0.035)
            box(0, 0, 0.32, 0.4, 0.28, 0.03, mat(GOLD, 0.5, 0.2), 0.01)
            for px in (-0.12, 0.12):
                for s in (-1, 1):
                    wheel(px, s * 0.14, 0.09, 0.085)
        moved(carriage, -0.74, -0.45, z, 90)
        for y in (-0.72, -0.18):
            box(-0.74, y, z + 0.005, 0.34, 0.025, 0.012, mat(CREAM), 0)
    # Para kutusu
    disc('l', 0.72, -0.86, z + 0.2, 0.12, 0.035, mat(GOLD, 0.35, 0.3))
    cyl(0.72, -0.84, z, 0.018, 0.16, mat(WOOD_D), sides=6)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


# --- Aile Adası --------------------------------------------------------------------

def child(full):
    """Oyun Evi: kaydıraklı küçük şato, salıncak ve kum havuzu."""
    z = yard(2.1, 2.1, '#BFD98A', '#9CBB6B')
    # Oyuncak şato
    def fort():
        h = 0.62 if full else 0.42
        for px, py in ((-0.26, -0.26), (0.26, -0.26), (-0.26, 0.26), (0.26, 0.26)):
            box(px, py, 0, 0.09, 0.09, h, mat('#E5734A'), 0.012)
        box(0, 0, h, 0.7, 0.7, 0.06, mat(WOOD_L), 0.01)
        framed_wall(0, 0.06, h + 0.06, 0.5, 0.46, 0.34, '#FFE08A', '#3F6E9A', False)
        door('l', 0, -0.17, h + 0.06, 0.18, 0.26, '#C73E54')
        window('r', 0.25, 0.06, h + 0.14, 0.17, 0.15)
        roof(0, 0.06, h + 0.4, 0.52, 0.48, 0.36, RED, 'x', 0.1, 5)
        # Merdiven
        for i in range(5):
            box(-0.18, -0.38 - (4 - i) * 0.035, i * h / 5, 0.2, 0.03, 0.03, mat(WOOD_D), 0)
        for s in (-1, 1):
            beam((-0.18 + s * 0.1, -0.54, 0), (-0.18 + s * 0.1, -0.35, h + 0.02), 0.03, mat(WOOD_D))
        # Kaydırak
        n = 7
        v, f = [], []
        for i in range(n + 1):
            t = i / n
            x, zz = 0.35 + t * 0.72, (h + 0.05) * (1 - t) ** 1.5 + 0.03
            v += [(x, -0.14, zz), (x, 0.14, zz), (x, -0.16, zz + 0.07), (x, 0.16, zz + 0.07)]
        for i in range(n):
            a, b = i * 4, i * 4 + 4
            f += [(a, b, b + 1, a + 1), (a + 1, b + 1, b, a), (a, a + 2, b + 2, b), (b, b + 2, a + 2, a), (a + 1, b + 1, b + 3, a + 3), (a + 3, b + 3, b + 1, a + 1)]
        mesh(v, f, mat('#3FA7D6', 0.5))
    moved(fort, -0.42, 0.42, z)
    # Kum havuzu
    box(-0.5, -0.62, z, 0.62, 0.5, 0.06, mat('#E5734A'), 0.012)
    box(-0.5, -0.62, z + 0.03, 0.54, 0.42, 0.045, mat('#F1DDAA', 0.95), 0.01)
    tag([cyl(-0.6, -0.6, z + 0.07, 0.07, 0.1, mat('#E6CF97'), 0.055, 10), ball(-0.36, -0.7, z + 0.13, 0.065, mat('#C73E54'), detail=2)], 'goods')
    if full:
        # Salıncak
        def swing():
            for s in (-1, 1):
                beam((s * 0.34, -0.16, 0), (s * 0.3, 0, 0.62), 0.04, mat('#3F6E9A'))
                beam((s * 0.34, 0.16, 0), (s * 0.3, 0, 0.62), 0.04, mat('#3F6E9A'))
            beam((-0.36, 0, 0.62), (0.36, 0, 0.62), 0.045, mat('#3F6E9A'))
            for px in (-0.13, 0.13):
                for s in (-1, 1):
                    beam((px + s * 0.055, 0, 0.6), (px + s * 0.055, 0.03, 0.2), 0.012, mat('#D8C08A'))
                box(px, 0.03, 0.18, 0.15, 0.09, 0.022, mat('#E3B94E'), 0.005)
        moved(swing, 0.52, -0.55, z)
        for px, py, c, r in ((0.05, -0.88, '#3FA7D6', 0.07), (0.88, 0.05, '#E3B94E', 0.085)):
            tag([ball(px, py, z + r, r, mat(c), detail=2)], 'goods')
        # Uçurtma
        cyl(0.82, 0.62, z, 0.012, 0.95, mat(WOOD_D), sides=5)
        kite = [(0.82, 0.62, z + 1.22), (0.94, 0.74, z + 1.05), (0.82, 0.62, z + 0.78), (0.7, 0.5, z + 1.05)]
        tag([mesh(kite, [(0, 1, 2, 3), (3, 2, 1, 0)], mat('#C73E54', 0.9))], 'cloth')
        tree(-0.92, 0.0, z, 1.05)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def school(full):
    """Küçük Okul: çanlı okul binası, sıralar ve kara tahta."""
    z = yard(2.1, 2.1, '#DCCDA6', '#B9A77C')
    w, d = (1.15, 0.85) if full else (0.85, 0.72)

    def house():
        stone_block(0, 0, 0, w, d, 0.16, 7, STONE, 8)
        framed_wall(0, 0, 0.16, w, d, 0.46, '#F7E3B8')
        door('l', 0, -d / 2, 0.06, 0.26, 0.42, '#2F6FA3')
        for u in ((-0.38, 0.38) if full else (-0.29, 0.29)):
            window('l', d / 2, u, 0.28, 0.19 if full else 0.14, 0.22, shutters='#2F6FA3' if full else None)
        for u in ((-0.22, 0.2) if full else (0.0,)):
            window('r', w / 2, u, 0.28, 0.19, 0.22)
        roof(0, 0, 0.62, w + 0.03, d + 0.03, 0.44, BLUE, 'x', 0.14)
        if full:
            # Çan kulesi
            box(0, -0.02, 0.9, 0.34, 0.34, 0.22, mat('#F7E3B8'), 0.01)
            for px, py in ((-0.13, -0.15), (0.13, -0.15), (-0.13, 0.11), (0.13, 0.11)):
                box(px, py, 1.12, 0.05, 0.05, 0.24, mat(WOOD_D), 0.006)
            cyl(0, -0.02, 1.15, 0.085, 0.13, mat(GOLD, 0.35, 0.4), 0.035, 12)
            cone_roof(0, -0.02, 1.36, 0.29, 0.32, BLUE, 4)
    moved(house, -0.26, 0.42, z)

    # Kara tahta
    def board():
        for s in (-1, 1):
            beam((s * 0.2, 0.05, 0), (s * 0.2, 0, 0.42), 0.03, mat(WOOD_D))
        box(0, -0.01, 0.17, 0.5, 0.03, 0.29, mat(WOOD_L), 0.006)
        box(0, -0.028, 0.19, 0.45, 0.012, 0.245, mat('#2F4A3E'), 0)
        for px, a, b in ((-0.13, 0.25, 0.37), (0.0, 0.25, 0.37), (0.12, 0.25, 0.37)):
            beam((px - 0.03, -0.037, a), (px + 0.03, -0.037, b), 0.014, mat('#FFFFFF'))
            beam((px + 0.03, -0.037, a), (px - 0.03, -0.037, b), 0.014, mat('#FFFFFF')) if px == 0.0 else None
    moved(board, 0.62, 0.02, z, 40)
    # Sıralar
    for i, (px, py) in enumerate([(0.1, -0.5), (0.5, -0.62), (-0.3, -0.62), (0.15, -0.86)][: 4 if full else 2]):
        tag([box(px, py, z + 0.12, 0.28, 0.13, 0.025, mat(WOOD_L), 0.005), box(px, py, z, 0.22, 0.05, 0.12, mat(WOOD_D), 0.005),
             box(px + 0.05, py, z + 0.145, 0.09, 0.07, 0.02, mat(('#C73E54', '#3FA7D6', '#E3B94E', '#4FA38A')[i]), 0.003, 0.3)], 'goods')
    if full:
        # Sayı boncuğu
        for s in (-1, 1):
            box(-0.75 + s * 0.15, -0.55, z, 0.03, 0.04, 0.36, mat(WOOD_D), 0.004)
        for k in range(3):
            beam((-0.9, -0.55, z + 0.1 + k * 0.1), (-0.6, -0.55, z + 0.1 + k * 0.1), 0.012, mat('#5C6168'))
            for i in range(3):
                ball(-0.85 + i * 0.06 + 0.05 * k, -0.55, z + 0.1 + k * 0.1, 0.032, mat(('#C73E54', '#E3B94E', '#3FA7D6')[k]), detail=1)
        tree(0.88, 0.55, z, 1.05)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.98, z, 0.9)


def support(full):
    """Büyükler Evi: sundurmalı, saz damlı sıcak ev ve bahçesi."""
    z = yard(2.1, 2.1, '#CBD59A', '#A9B777')
    w, d = (1.1, 0.8) if full else (0.85, 0.7)

    def cottage():
        framed_wall(0, 0, 0, w, d, 0.52, '#F6E8CF')
        door('l', -0.12, -d / 2, 0, 0.26, 0.4, '#8A5A3C')
        window('l', d / 2, 0.28, 0.17, 0.2, 0.2, shutters='#B24632')
        window('r', w / 2, 0.0, 0.17, 0.26, 0.2, shutters='#B24632')
        roof(0, 0, 0.52, w + 0.04, d + 0.04, 0.6, THATCH, 'x', 0.17)
        chimney(0.3, 0.18, 0.62, 0.62, 0.15)
        planter('l', d / 2, 0.28, 0.1, 0.24, '#FF7FA5')
        if full:
            # Sundurma
            for u in (-w / 2 + 0.05, 0.0, w / 2 - 0.05):
                box(u, -d / 2 - 0.36, 0, 0.055, 0.055, 0.4, mat(WOOD_D), 0.006)
            box(0, -d / 2 - 0.2, 0, w + 0.04, 0.42, 0.045, mat(WOOD_L), 0.006)
            v = [(-w / 2 - 0.08, -d / 2, 0.55), (w / 2 + 0.08, -d / 2, 0.55), (w / 2 + 0.08, -d / 2 - 0.46, 0.39), (-w / 2 - 0.08, -d / 2 - 0.46, 0.39)]
            low = [(a, b, c - 0.045) for a, b, c in v]
            tag([mesh(v + low, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat(THATCH[1], 0.95))], 'cloth')
            # Sallanan koltuk
            def chair():
                for s in (-1, 1):
                    beam((s * 0.08, -0.1, 0.03), (s * 0.08, 0.12, 0.03), 0.022, mat(WOOD_D))
                box(0, 0, 0.1, 0.19, 0.17, 0.025, mat('#B24632'), 0.006)
                box(0, 0.09, 0.1, 0.19, 0.03, 0.24, mat(WOOD), 0.006)
            moved(chair, 0.38, -d / 2 - 0.2, 0.045, 20)
    moved(cottage, -0.24, 0.46, z)
    # Sebze ve çiçek bahçesi
    rnd = random.Random(9)
    for r in range(3 if full else 1):
        y = -0.62 - r * 0.15
        box(0.42, y, z - 0.004, 0.8, 0.1, 0.045, mat('#8A5F3F', 0.95), 0.015)
        for i in range(7):
            x = 0.09 + i * 0.11
            if r == 1:
                bush(x, y, z + 0.02, 0.4, rnd.choice(('#FF7FA5', '#FFD34E', '#FFFFFF')))
            else:
                tag([ball(x, y, z + 0.065, 0.04, mat('#6DBB4F'), (1, 1, 0.9), 1, False), ball(x + 0.01, y - 0.03, z + 0.08, 0.02, mat('#E5473A' if r == 0 else '#F28C28'), detail=1)], 'plant')
    # Kovan
    if full:
        for i in range(4):
            cyl(0.78, 0.15, z + 0.08 + i * 0.065, 0.13 - i * 0.022, 0.066, mat(THATCH[i % 2], 0.95), 0.115 - i * 0.024, 12, smooth=False)
        box(0.78, 0.15, z, 0.26, 0.26, 0.08, mat(WOOD_D), 0.01)
        ball(0.78, 0.03, z + 0.13, 0.026, mat('#3A302B'), (1, 0.4, 1), 1)
        # Bank
        box(-0.62, -0.62, z + 0.13, 0.46, 0.15, 0.03, mat(WOOD_L), 0.006)
        box(-0.62, -0.55, z + 0.18, 0.46, 0.025, 0.12, mat(WOOD_L), 0.006)
        for px in (-0.8, -0.44):
            box(px, -0.62, z, 0.04, 0.13, 0.13, mat(WOOD_D), 0.005)
        tree(0.72, 0.66, z, 1.2)
        tree(-0.94, -0.1, z, 0.95)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


def ribboned(x, y, z, s, color, ribbon, yaw=0.0):
    """Kurdeleli hediye kutusu."""
    def draw():
        box(0, 0, 0, s, s, s * 0.78, mat(color), s * 0.04)
        box(0, 0, s * 0.7, s * 1.1, s * 1.1, s * 0.2, mat(color), s * 0.04)
        box(0, 0, 0, s * 0.2, s * 1.02, s * 0.79, mat(ribbon), 0)
        box(0, 0, 0, s * 1.02, s * 0.2, s * 0.79, mat(ribbon), 0)
        box(0, 0, s * 0.7, s * 0.2, s * 1.12, s * 0.21, mat(ribbon), 0)
        box(0, 0, s * 0.7, s * 1.12, s * 0.2, s * 0.21, mat(ribbon), 0)
        for q in (-1, 1):
            torus(q * s * 0.17, 0, s * 1.0, s * 0.14, s * 0.045, mat(ribbon), (math.pi / 2, 0, 0))
    moved(draw, x, y, z, yaw)


present = tagged('goods')(ribboned)


def gifts(full):
    """Hediye Dükkânı: çatısında dev hediye, önünde paketler."""
    z = yard(2.1, 2.1, '#E2CDB4', '#C0A685')
    w, d = (1.05, 0.85) if full else (0.85, 0.72)

    def shop():
        stone_block(0, 0, 0, w, d, 0.2, 9, STONE, 7)
        framed_wall(0, 0, 0.2, w, d, 0.44, '#FBE9E4', '#8A3B4C')
        door('l', -w * 0.27, -d / 2, 0.02, 0.24, 0.42, '#25857A')
        window('l', d / 2, w * 0.18, 0.2, 0.38, 0.26)
        window('r', w / 2, 0.0, 0.26, 0.34, 0.22)
        awning('l', d / 2, 0.62, w * 0.94, ('#25857A', CREAM), 0.24, 0.12, 9)
        if full:
            awning('r', w / 2, 0.62, d * 0.9, ('#C73E54', CREAM), 0.22, 0.11, 7)
            box(0, 0, 0.64, w + 0.08, d + 0.08, 0.06, mat('#8A3B4C'), 0.012)
            battlement(0, 0, 0.7, w - 0.02, d - 0.02, CREAM, 0.05, 0.1)
            ribboned(0, 0, 0.72, 0.52, '#C73E54', GOLD, 12)  # dükkânın simgesi, yıpranınca da yerinde durur
        else:
            roof(0, 0, 0.64, w + 0.02, d + 0.02, 0.4, TEAL, 'x', 0.12)
    moved(shop, -0.26, 0.42, z)
    items = [(0.42, -0.62, 0.26, '#7B5AA6', GOLD, 10), (0.72, -0.5, 0.2, '#25857A', CREAM, -15), (0.5, -0.88, 0.15, '#E3B94E', '#C73E54', 30),
             (-0.42, -0.72, 0.2, '#3FA7D6', CREAM, 20), (-0.66, -0.62, 0.15, '#C75B7A', GOLD, -10)]
    for x, y, s, a, b, yaw in items[: 5 if full else 2]:
        present(x, y, z, s, a, b, yaw)
    if full:
        present(0.44, -0.62, z + 0.25, 0.16, '#E5734A', CREAM, 35)
        # Fener balonları
        for i, (x, y, h, c) in enumerate(((0.82, 0.2, 0.98, '#C73E54'), (0.72, 0.34, 1.14, '#E3B94E'), (0.9, 0.42, 0.88, '#3FA7D6'))):
            beam((0.82, 0.32, z + 0.06), (x, y, z + h - 0.1), 0.01, mat('#D8C08A'))
            tag([ball(x, y, z + h, 0.115, mat(c, 0.5), (1, 1, 1.15), 2)], 'cloth')
        cyl(0.82, 0.32, z, 0.07, 0.09, mat(WOOD), sides=10)
        for i in range(8):
            ball(-0.85 + i * 0.12, -0.95, z + 0.03, 0.02, mat(('#C73E54', '#E3B94E', '#25857A')[i % 3]), detail=1)
    lantern(-0.95, -0.95, z)
    flagpole(0.95, 0.95, z, 0.9)


SPENDING = {'health': health, 'clothing': clothing, 'fuel': fuel, 'repair': repair, 'insurance': insurance, 'tolls': tolls,
            'child': child, 'school': school, 'support': support, 'gifts': gifts}
