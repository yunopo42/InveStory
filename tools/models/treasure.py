"""Yatırım türlerinin yığınları. Yalnızca resim olarak kullanılır (bkz. render). Fikir Rana'nın hazine ekranından gelir."""
import math
import random
from kit import ball, box, cyl, mat, mesh, torus
from parts import GOLD, WOOD, WOOD_D, beam
import dragon


def ingot(x, y, z, rot, s=1.0):
    a, b = (0.24 * s, 0.12 * s), (0.19 * s, 0.08 * s)
    h = 0.12 * s
    c, d = math.cos(rot), math.sin(rot)
    v = [(x + px * c - py * d, y + px * d + py * c, zz) for (w, l), zz in ((a, z), (b, z + h)) for px, py in ((-w, -l), (w, -l), (w, l), (-w, l))]
    mesh(v, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat('#FFC93A', 0.25, 0.55), 0.012)


def gold():
    dragon.hoard(0, 0.05, 0, 1.0, 0.85, 330, 0.1)
    for x, y, r in ((-0.55, -0.72, 0.3), (0.35, -0.85, -0.2), (0.85, -0.45, 0.7)):
        ingot(x, y, 0.02, r, 1.15)


def notes(x, y, z, rot):
    before = box(x, y, z, 0.62, 0.32, 0.13, mat('#5DAE7A', 0.9), 0.012, rot)
    box(x, y, z - 0.002, 0.13, 0.33, 0.137, mat('#F3E7C4', 0.9), 0.008, rot)
    return before


def currency():
    rnd = random.Random(3)
    for level, spots in enumerate((((-0.7, 0.35), (0, 0.4), (0.7, 0.35), (-0.7, -0.05), (0, 0), (0.7, -0.05), (-0.36, -0.42), (0.36, -0.42)), ((-0.35, 0.3), (0.35, 0.3), (-0.35, -0.08), (0.35, -0.08)), ((0, 0.15),))):
        for k in range(2):
            for x, y in spots:
                notes(x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03), (level * 2 + k) * 0.135, rnd.uniform(-0.09, 0.09))
    dragon.hoard(0.92, -0.62, 0, 0.28, 0.16, 26, 0.085)


def fund():
    rnd = random.Random(9)
    colors = ('#E8324F', '#3E7BFA', '#35C98B', '#9B59E8', '#F2B632', '#53C7F0')
    n = 46
    for i in range(n):
        q, a = math.sqrt((i + 0.5) / n), i * 2.4
        s = rnd.uniform(0.15, 0.24)
        dragon.gem(0.88 * q * math.cos(a), 0.88 * q * math.sin(a), 0.12 + (1 - q) * 0.72, s, colors[i % 6], (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6)))


def scroll(x, y, z, rot, color):
    c, d = math.cos(rot), math.sin(rot)
    a, b = (x - 0.4 * c, y - 0.4 * d, z + 0.1), (x + 0.4 * c, y + 0.4 * d, z + 0.1)
    beam(a, b, 0.19, mat('#F7EBCB', 0.95))
    beam((x - 0.06 * c, y - 0.06 * d, z + 0.1), (x + 0.06 * c, y + 0.06 * d, z + 0.1), 0.215, mat(color, 0.8))
    ball(x + 0.09 * d, y - 0.12 * c, z + 0.12, 0.055, mat('#D8483A', 0.5), detail=2)


def stock():
    """Mühürlü ortaklık senetleri ve yükselen taş sütunlar."""
    for i, h in enumerate((0.42, 0.66, 0.92, 1.22)):
        box(-0.72 + i * 0.44, 0.42, 0, 0.34, 0.34, h, mat(('#6FA6D6', '#5B93C7', '#4A80B5', '#3C6FA3')[i], 0.8), 0.02)
        box(-0.72 + i * 0.44, 0.42, h, 0.38, 0.38, 0.07, mat(GOLD, 0.35, 0.5), 0.012)
    for x, y, z, r, c in ((-0.5, -0.35, 0, 0.12, '#3C6FA3'), (0.42, -0.4, 0, -0.2, '#A5342A'), (-0.05, -0.68, 0, 0.05, '#2F8F6B'), (-0.05, -0.42, 0.19, 0.3, '#A5342A')):
        scroll(x, y, z, r, c)


def crypto():
    rnd = random.Random(5)
    spots = [(0, 0.2, 0.22, 1.25), (0.42, 0.1, 0.16, 0.9), (-0.42, 0.12, 0.17, 0.98), (0.2, -0.3, 0.13, 0.66), (-0.24, -0.32, 0.13, 0.6), (0.72, -0.2, 0.1, 0.48), (-0.74, -0.18, 0.1, 0.5)]
    for i, (x, y, r, h) in enumerate(spots):
        dragon.crystal(x, y, 0, r, h, ('#7FDBFF', '#9B8BFF', '#53C7F0')[i % 3], (-y * 0.3 + 0.05, x * 0.45), 0.35)
    for i in range(12):
        a = i * math.tau / 12
        x, y = 0.95 * math.cos(a), 0.12 + 0.72 * math.sin(a)
        cyl(x, y, 0.0, 0.12, 0.05, mat('#C9D6E8', 0.3, 0.5), sides=6, smooth=False, bevel=0.01, rot=(rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), a))


def other():
    """Açık hazine sandığı."""
    wood, trim = mat(WOOD, 0.9), mat(GOLD, 0.35, 0.5)
    box(0, 0, 0, 1.5, 0.9, 0.55, wood, 0.02)
    for x in (-0.76, 0, 0.76):
        box(x, 0, -0.005, 0.1, 0.95, 0.58, trim, 0.012)
    box(0, -0.02, 0.5, 1.36, 0.76, 0.06, mat(WOOD_D), 0.01)
    n, v = 9, []
    for x in (-0.75, 0.75):
        for i in range(n + 1):
            a = math.pi * i / n
            v.append((x, 0.45 + 0.4 * math.sin(a) * 0.55, 0.55 + 0.45 - 0.45 * math.cos(a)))
    mesh(v, [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], wood, 0, False)
    dragon.hoard(0, -0.02, 0.52, 0.6, 0.34, 90, 0.085)
    for x, y, c in ((-0.3, -0.2, '#E8324F'), (0.28, -0.1, '#3E7BFA'), (0.02, 0.1, '#35C98B')):
        dragon.gem(x, y, 0.82, 0.12, c, (0.4, 0.2))
    cyl(0, -0.47, 0.36, 0.09, 0.05, trim, sides=12, rot=(math.pi / 2, 0, 0))


PILES = {'gold': gold, 'currency': currency, 'fund': fund, 'stock': stock, 'crypto': crypto, 'other': other}
