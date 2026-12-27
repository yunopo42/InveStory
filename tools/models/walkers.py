"""Seçilebilen karakterlerin köyde yürüyen küçük modelleri. Seçim ekranındaki ayrıntılı hâlleri `avatars.py` çizer.

Köylüyle aynı düzen: -y yönüne bakar, ayakların altı sıfırdır. Köyde küçük göründükleri için
saç, kıyafet ve başlık gibi uzaktan seçilen özellikleri çizilir.
"""
import math

import bpy  # noqa: F401  (mathutils'ten önce yüklenmeli)

from kit import ball, box, cyl, mat, torus
from parts import beam

NECK, HIP, SHOULDER = 0.262, 0.125, 0.232
LEG_X, ARM_X = 0.034, 0.078
LIGHT, TAN = '#F4CBA6', '#D9A077'


def mix(skin):
    """Yanaklar: tenin biraz pembesi."""
    return {LIGHT: '#EDB196', TAN: '#CC8C66'}[skin]


def _face(skin, brow='#3A2A22', beard=None, glasses=None, mouth='#B0564C'):
    """Yüz, gözler ve kaşlar."""
    ball(0, 0, 0.335, 0.078, mat(skin), (1, 0.96, 1.04), 3)
    for s in (-1, 1):
        ball(s * 0.029, -0.071, 0.337, 0.0115, mat('#241C1A'), (1, 0.6, 1.25), 1)
        beam((s * 0.018, -0.0745, 0.363), (s * 0.031, -0.0715, 0.3665), 0.0055, mat(brow))
        beam((s * 0.031, -0.0715, 0.3665), (s * 0.043, -0.067, 0.361), 0.0055, mat(brow))
        ball(s * 0.05, -0.06, 0.315, 0.012, mat(mix(skin)), (1, 0.4, 0.7), 1)
        ball(s * 0.079, 0.004, 0.332, 0.016, mat(skin), detail=1)
    ball(0, -0.079, 0.32, 0.009, mat(skin), detail=1)
    smile = [(-0.021, -0.07, 0.306), (-0.011, -0.074, 0.2985), (0.011, -0.074, 0.2985), (0.021, -0.07, 0.306)]
    for a, b in zip(smile, smile[1:]):
        beam(a, b, 0.0065, mat(mouth))
    if beard:
        for s in (-1, 1):
            beam((s * 0.004, -0.077, 0.3135), (s * 0.026, -0.07, 0.3095), 0.007, mat(beard))
        ball(0, -0.066, 0.279, 0.014, mat(beard), (1.1, 0.7, 1), 1)
    if glasses == 'round':
        for s in (-1, 1):
            torus(s * 0.03, -0.079, 0.337, 0.02, 0.0035, mat('#2E2A2C'), (math.pi / 2, 0, 0))
    if glasses == 'dark':
        for s in (-1, 1):
            cyl(s * 0.03, -0.079, 0.331, 0.022, 0.01, mat('#17161A', 0.3), sides=14, rot=(math.pi / 2, 0, 0))
        beam((-0.012, -0.082, 0.341), (0.012, -0.082, 0.341), 0.006, mat('#17161A'))


def _leg(s, color, shoe, sole=None, skate=None, skin=None):
    x = s * LEG_X
    if skin:  # Kısa paça: altında bacak görünür
        cyl(x, 0, 0.03, 0.02, 0.05, mat(skin), sides=9)
        cyl(x, 0, 0.062, 0.031, 0.075, mat(color), 0.034, 10)
    else:
        cyl(x, 0, 0.022, 0.027, 0.113, mat(color), 0.032, 10)
    ball(x, -0.014, 0.022, 0.03, mat(shoe), (0.95, 1.5, 0.78), 2)
    if sole:
        cyl(x, -0.012, 0.001, 0.03, 0.01, mat(sole), sides=12)
    if skate:
        box(x, -0.014, -0.012, 0.008, 0.092, 0.014, mat(skate, 0.3, 0.5), 0.002)


def _arm(s, color, skin, short=False, cuff=None):
    """Kol yandan sarkar, omuzdan döner."""
    top, low = (s * ARM_X, 0, SHOULDER), (s * (ARM_X + 0.02), -0.012, 0.132)
    middle = tuple(a + (b - a) * 0.5 for a, b in zip(top, low))
    ball(*top, 0.026, mat(color), detail=2)
    beam(top, middle if short else low, 0.042 if short else 0.036, mat(color))
    if short:
        beam(middle, low, 0.026, mat(skin))
    if cuff:
        ball(low[0], low[1], low[2] + 0.012, 0.02, mat(cuff), (1, 1, 0.5), 1)
    ball(low[0], low[1] - 0.004, low[2] - 0.012, 0.021, mat(skin), detail=1)


def _torso(color, hem=0.118, wide=0.074, top=0.052):
    cyl(0, 0, hem, wide, NECK - hem, mat(color), top, 14)
    ball(0, 0, SHOULDER, 0.058, mat(color), (1.3, 0.85, 0.62), 2)


# --- Buz Patencisi: beyaz tişört, kot, mavi paten ----------------------------------------------

def _skater_body():
    _torso('#F6F4EF')
    cyl(0, 0, 0.108, 0.066, 0.03, mat('#4C6B94'), 0.066, 14)
    for z, c in ((0.215, '#6AA9F0'), (0.202, '#8B7BEA'), (0.189, '#F07FA8')):
        ball(0.032, -0.055, z, 0.007, mat(c), detail=1)


def _skater_head():
    _face(LIGHT, '#5A3A26', beard='#6B4630')
    hair = mat('#7A4E31', 0.9)
    ball(0, 0.016, 0.358, 0.085, hair, (1.04, 0.98, 0.86), 3)
    for a in range(-6, 7):  # Çeneye inen düz saç
        t = math.pi / 2 + a * 0.32
        ball(0.079 * math.cos(t), 0.012 + 0.07 * math.sin(t), 0.315, 0.027, hair, (1, 1, 1.9), 2)
    for s in (-1, 1):  # Ortadan ayrılmış perçem
        ball(s * 0.04, -0.044, 0.386, 0.036, hair, (1.25, 0.85, 0.75), 2, rot=(0, s * 0.45, 0))


# --- Mucit: siyah ceket, beyaz yaka, kabarık saç ------------------------------------------------

def _maker_body():
    _torso('#393B45')
    ball(0, -0.036, 0.25, 0.028, mat('#F7F6F2'), (0.8, 0.8, 1), 2)
    beam((0, -0.074, 0.13), (0, -0.056, 0.222), 0.008, mat('#B9BDC6'))
    for s in (-1, 1):
        beam((s * 0.014, -0.05, 0.224), (s * 0.04, -0.038, 0.268), 0.02, mat('#2C2E36'))


def _maker_head():
    _face(LIGHT, '#2B1E19')
    hair = mat('#33241E', 0.8)
    ball(0, 0.022, 0.362, 0.08, hair, (1.03, 0.92, 0.82), 3)
    for i, x in enumerate((-0.05, -0.026, 0, 0.026, 0.05)):  # Yukarı taranmış perçem
        ball(x, -0.034 - 0.008 * (i % 2), 0.412 + 0.007 * (2 - abs(i - 2)), 0.031, hair, (0.8, 1.25, 1.1), 2, rot=(-0.5, 0, 0))
        ball(x * 0.9, 0.012, 0.42, 0.03, hair, (0.9, 1.3, 0.9), 2)


# --- Doğa Gezgini: siyah şapka, başlık, yuvarlak gözlük, mont -----------------------------------

def _rambler_body():
    _torso('#474A55', hem=0.1, wide=0.08, top=0.058)
    beam((0, -0.082, 0.112), (0, -0.056, 0.24), 0.007, mat('#5C5E68'))
    for s in (-1, 1):
        box(s * 0.04, -0.076, 0.128, 0.034, 0.012, 0.028, mat('#26272D'), 0.004)
    torus(0, 0, 0.262, 0.05, 0.018, mat('#26272D'))


def _rambler_head():
    _face(LIGHT, '#2E2622', glasses='round')
    wrap = mat('#1E1E24', 0.9)
    _scarf(wrap, low=0.272)
    cap = mat('#2B2C33', 0.85)
    ball(0, 0.006, 0.386, 0.09, cap, (1, 1, 0.66), 3)
    cyl(0, -0.02, 0.376, 0.098, 0.012, cap, sides=20)
    ball(0, -0.07, 0.381, 0.062, cap, (1.05, 0.9, 0.12), 2)
    ball(0, 0.006, 0.446, 0.01, cap, detail=1)


def _scarf(material, low):
    """Yüzü açıkta bırakan başörtüsü."""
    ball(0, 0.018, 0.342, 0.094, material, (1, 0.94, 1.03), 3)
    o = torus(0, -0.038, 0.336, 0.0705, 0.017, material, (math.pi / 2 - 0.1, 0, 0))  # Yüzün çevresi
    o.scale = (1, 1.08, 1)
    ball(0, -0.008, low, 0.062, material, (1.05, 0.9, 0.62), 2)


# --- Coşkulu Taraftar: çizgili forma, güneş gözlüğü, uzun saç -----------------------------------

def _fan_body():
    cyl(0, 0, 0.108, 0.066, 0.03, mat('#26262B'), 0.066, 14)
    _torso('#F6F4EF')
    dark = mat('#222227')
    for i in range(8):  # Boyuna çizgiler
        a = (i + 0.5) * math.tau / 8
        c, s = math.cos(a), math.sin(a)
        beam((0.075 * c, 0.075 * s, 0.12), (0.064 * c, 0.055 * s, 0.246), 0.021, dark)
    torus(0, 0, 0.26, 0.036, 0.009, dark)
    beam((-0.024, -0.062, 0.244), (0, -0.08, 0.186), 0.006, dark)
    beam((0.024, -0.062, 0.244), (0, -0.08, 0.186), 0.006, dark)
    box(0, -0.082, 0.158, 0.026, 0.008, 0.032, mat('#E9E6DE'), 0.003)


def _fan_head():
    _face(TAN, '#1F1815', beard='#241B18', glasses='dark')
    hair = mat('#2B211E', 0.8)
    ball(0, 0.018, 0.36, 0.084, hair, (1.04, 0.95, 0.84), 3)
    for a in range(-6, 7):
        t = math.pi / 2 + a * 0.3
        ball(0.08 * math.cos(t), 0.016 + 0.068 * math.sin(t), 0.306, 0.025, hair, (1, 1, 2.1), 2)


# --- Şehir Gezgini: siyah başörtüsü, uzun vizon ceket ve etek, çapraz çanta ---------------------

def _city_body():
    coat, skirt = mat('#D3C6B1'), mat('#BEB09B')
    cyl(0, 0, 0.034, 0.078, 0.11, skirt, 0.062, 16)
    cyl(0, 0, 0.122, 0.092, 0.13, coat, 0.052, 16)
    ball(0, 0, SHOULDER, 0.058, coat, (1.3, 0.85, 0.62), 2)
    for s in (-1, 1):
        ball(s * 0.018, -0.05, 0.252, 0.015, mat('#F7F5F0'), (1.1, 0.7, 0.8), 1)
    beam((-0.05, -0.046, 0.25), (0.072, -0.066, 0.146), 0.009, mat('#25252A'))
    box(0.084, -0.052, 0.112, 0.036, 0.042, 0.044, mat('#1D1D22'), 0.008)


def _city_head():
    _face(LIGHT, '#3B2A22')
    _scarf(mat('#1E1E23', 0.92), low=0.268)
    ball(0.03, 0.062, 0.262, 0.036, mat('#1E1E23', 0.92), (0.9, 0.6, 1.3), 2)


# --- Elinde taşıdıkları -------------------------------------------------------------------------
# Karakterin önünde, iki elinin arasında durur.

def _basket():
    wood = mat('#B98247')
    cyl(0, 0, 0, 0.05, 0.05, wood, 0.064, 12)
    torus(0, 0, 0.05, 0.062, 0.008, mat('#8F5F31'))
    for x, y, c in ((-0.026, -0.018, '#E5533D'), (0.024, -0.022, '#F2A33A'), (0.002, 0.024, '#6FB04E'), (0.034, 0.02, '#E5533D')):
        ball(x, y, 0.062, 0.025, mat(c), detail=2)
    beam((-0.01, 0.01, 0.05), (-0.045, 0.03, 0.14), 0.02, mat('#E2B06A'))


def _book():
    for s in (-1, 1):
        box(s * 0.034, 0, 0.012, 0.066, 0.088, 0.008, mat('#3F6FB0'), 0.002, 0)
        box(s * 0.032, 0, 0.02, 0.056, 0.076, 0.01, mat('#FBF5E4'), 0.002)
    box(0, 0, 0.01, 0.012, 0.088, 0.01, mat('#2F5487'), 0.002)


def _bowl():
    cyl(0, 0, 0, 0.026, 0.034, mat('#C9653F'), 0.052, 14)
    cyl(0, 0, 0.028, 0.045, 0.008, mat('#F0C25A'), sides=14)
    for x, y in ((-0.016, 0.006), (0.014, -0.012), (0.008, 0.018)):
        ball(x, y, 0.037, 0.011, mat('#7BB956'), detail=1)


def _sack():
    ball(0, 0, 0.042, 0.052, mat('#D9B36C'), (1, 0.95, 0.95), 2)
    cyl(0, 0, 0.082, 0.02, 0.028, mat('#C49A52'), 0.03, 10)
    torus(0, 0, 0.086, 0.021, 0.005, mat('#8A5B2C'))
    for i in range(5):
        a = i * math.tau / 5
        ball(0.02 * math.cos(a), 0.02 * math.sin(a), 0.116, 0.017, mat('#FFC93A', 0.35, 0.4), detail=1)


def _ticket():
    box(0, 0, 0.03, 0.082, 0.006, 0.046, mat('#F2C14B'), 0.003)
    for x in (-0.018, 0.018):
        box(x, -0.004, 0.04, 0.014, 0.004, 0.026, mat('#D8483A'), 0.001)


# Karakter sırtına oturur; başı yürüdüğü yöne (-y) bakar.
def _horse():
    coat, dark = mat('#A8703F'), mat('#5B3A22')
    ball(0, 0.02, 0.19, 0.1, coat, (0.78, 1.55, 0.82), 3)
    beam((0, -0.1, 0.21), (0, -0.185, 0.33), 0.082, coat)
    ball(0, -0.225, 0.345, 0.052, coat, (0.82, 1.45, 0.86), 2)
    ball(0, -0.283, 0.33, 0.034, mat('#D9B48B'), (0.95, 0.9, 0.9), 2)
    for s in (-1, 1):
        ball(s * 0.026, -0.175, 0.398, 0.017, coat, (0.7, 0.6, 1.6), 1)
        ball(s * 0.04, -0.245, 0.358, 0.009, mat('#1F1815'), detail=1)
        for y in (-0.09, 0.13):
            cyl(s * 0.048, y, 0.02, 0.021, 0.13, coat, 0.028, 9)
            cyl(s * 0.048, y, 0, 0.026, 0.026, dark, sides=9)
    for i in range(5):  # Yele
        ball(0, -0.07 - i * 0.024, 0.262 + i * 0.034, 0.026, dark, (0.6, 1, 1), 1)
    beam((0, 0.16, 0.21), (0, 0.22, 0.09), 0.034, dark)
    ball(0, 0.02, 0.262, 0.062, mat('#C5482F'), (1.15, 1.05, 0.4), 2)


def _walker(body, head, legs, arms):
    return [('body', body, (0, 0, 0)), ('head', head, (0, 0, NECK)),
            ('leg_l', lambda: _leg(-1, **legs), (-LEG_X, 0, HIP)), ('leg_r', lambda: _leg(1, **legs), (LEG_X, 0, HIP)),
            ('arm_l', lambda: _arm(-1, **arms), (-ARM_X, 0, SHOULDER)), ('arm_r', lambda: _arm(1, **arms), (ARM_X, 0, SHOULDER))]


WALKERS = {
    'skater': _walker(_skater_body, _skater_head, {'color': '#4C6B94', 'shoe': '#2F62D9', 'skate': '#DDE4EC', 'skin': LIGHT},
                      {'color': '#F6F4EF', 'skin': LIGHT, 'short': True}),
    'maker': _walker(_maker_body, _maker_head, {'color': '#30323B', 'shoe': '#17171B'},
                     {'color': '#393B45', 'skin': LIGHT}),
    'rambler': _walker(_rambler_body, _rambler_head, {'color': '#34363F', 'shoe': '#4A4C55'},
                       {'color': '#474A55', 'skin': LIGHT}),
    'fan': _walker(_fan_body, _fan_head, {'color': '#26262B', 'shoe': '#1C1C20', 'sole': '#F2EFE8'},
                   {'color': '#F6F4EF', 'skin': TAN, 'short': True}),
    'city': _walker(_city_body, _city_head, {'color': '#3A3633', 'shoe': '#1D1D22'},
                    {'color': '#D3C6B1', 'skin': LIGHT, 'cuff': '#F7F5F0'}),
}
HELD = [(name, draw, (0, 0, 0)) for name, draw in
        (('basket', _basket), ('book', _book), ('bowl', _bowl), ('sack', _sack), ('ticket', _ticket), ('horse', _horse))]
