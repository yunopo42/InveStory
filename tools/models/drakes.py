"""Ejderhanın dört evresi: yumurtada, bebek, genç, güçlü ("Ejderha Gelişim Süreci" çizimi).

Hepsi aynı parçalardan kurulur: gövde, baş, gözler, kanatlar, kuyruk. Yatırımlar ekranındaki hareketli resimlerini
`hatch.py` çeker. Genç ejder köyde de yaşar; `YOUNG` onun `build.py` için hafif hâlidir.

Noktalar `curves.py` düzenindedir: x yana, f öne, z yukarı; 440 birim köyün bir birimidir, ayakların altı sıfırdır.
"""
import math
import random

import bpy  # bmesh ve mathutils'ten önce yüklenmeli
import bmesh
import numpy as np
from mathutils import Matrix, Vector

import kit
from curves import K, at, lump, spline, surface
from dragon import blob
from kit import mat, mesh

SKIN, SKIN_LIGHT, SKIN_DARK = '#7C4A8E', '#B083B4', '#4C2A5E'
SPOT = '#55306C'
BELLY, BELLY_LINE = '#EEC4BE', '#A8747E'
GOLD, GOLD_DARK = '#F7AE2C', '#C9761B'
HORN, HORN_RING, HORN_TIP = '#D8BD86', '#94733F', '#F3E3BC'
CLAW, CLAW_ROOT = '#F3E2BC', '#CDB185'
# Zarın rengi: kökü, ortası, ucu. Kulaklar ve kanatlar pembedir, gencin kanadı pembeden turuncuya geçer.
ROSE = '#B5496B', '#E67E92', '#F2A0A0'
SUNSET = '#C44A68', '#EC8C58', '#FABC62'
BONE = '#583370'
BLUSH = '#F56F93'
MOUTH, TONGUE = '#7A2028', '#EE7C80'
INK = '#27142F'

# Köydeki model küçük göründüğü için seyrek çizilir.
_light = False
# Köydeki modelin yüzey payı
LIGHT = 0.42


def rgb(color):
    return np.array(kit._srgb(color))


def step(x, low, high):
    """0'dan 1'e yumuşak geçiş."""
    t = np.clip((np.asarray(x, float) - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def blend(a, b, t):
    return a + (b - a) * np.clip(np.asarray(t, float), 0, 1)[:, None]


# --- Malzeme ve ağ ------------------------------------------------------------------------------

def painted(rough=0.45, soft=0.0):
    """Rengini köşelerdeki `tint` boyasından alan malzeme. `soft`: ışığın deride yayılması."""
    key = ('drake', rough, soft)
    if key not in kit._materials:
        m = bpy.data.materials.new('m')
        m['group'] = 'body'
        m.use_nodes = True
        tint = m.node_tree.nodes.new('ShaderNodeAttribute')
        tint.attribute_name = 'tint'
        shade = m.node_tree.nodes['Principled BSDF']
        shade.inputs['Roughness'].default_value = rough
        if soft and not _light:
            shade.inputs['Subsurface Weight'].default_value = soft
            shade.inputs['Subsurface Radius'].default_value = (0.9, 0.5, 1.0)
            shade.inputs['Subsurface Scale'].default_value = 0.03
        m.node_tree.links.new(tint.outputs['Color'], shade.inputs['Base Color'])
        kit._materials[key] = m
    return kit._materials[key]


def paint(o, tint):
    layer = o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.column_stack([np.clip(tint, 0, 1), np.ones(len(tint))]).astype(np.float32).ravel())


def thin(o, faces):
    """Köy için yüzey sayısını azaltır."""
    if _light and len(o.data.polygons) > faces * LIGHT:
        o.modifiers.new('d', 'DECIMATE').ratio = faces * LIGHT / len(o.data.polygons)
    return o


def points_of(o):
    """Ağın (x, f, z) noktaları ve yönleri."""
    n = len(o.data.vertices)
    co, no = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32)
    o.data.vertices.foreach_get('co', co)
    o.data.vertex_normals.foreach_get('vector', no)
    flip = np.array([1, -1, 1])
    return co.reshape(-1, 3) * flip / K, no.reshape(-1, 3) * flip


def flesh(parts, tint, relief=None, voxel=0.0085, faces=2600, rough=0.42):
    """Kürelerden tek yumuşak et. `relief(p, n)` yüzeyi kabartır, `tint(p, n)` boyar. Ağı ve yüzey ağacını döner."""
    o = blob(parts, painted(rough, 0.12), 0.016 if _light else voxel)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    p, n = points_of(o)
    if relief is not None:
        moved = (p + n * relief(p, n)[:, None]) * np.array([1, -1, 1]) * K
        o.data.vertices.foreach_set('co', moved.astype(np.float32).ravel())
        o.data.update()
    paint(o, tint(p, n))
    for face in o.data.polygons:
        face.use_smooth = True
    tree = surface(o)
    return thin(o, faces), tree


def tube(points, color, sides=20, steps=8, flat=None, rough=0.45, faces=160):
    """(x, f, z, yarıçap) noktalarından geçen boru. `color`: renk ya da boyunca `color(t)`.
    `flat`: (yön, oran) verilirse kesiti o yönde basıktır."""
    path = spline(points, steps)
    centers = [at(*p[:3]) for p in path]
    last = len(path) - 1
    verts, tones = [], []
    side = None
    for i, center in enumerate(centers):
        ahead = (centers[min(i + 1, last)] - centers[max(i - 1, 0)]).normalized()
        if side is None:
            side = Vector((flat[0][0], -flat[0][1], flat[0][2])) if flat else ahead.orthogonal()
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        r = max(path[i][3], 0.12) * K
        tone = rgb(color) if isinstance(color, str) else color(i / last)
        for j in range(sides):
            a = math.tau * j / sides
            verts.append(center + side * (r * (flat[1] if flat else 1) * math.cos(a)) + up * (r * math.sin(a)))
            tones.append(tone)
    faces_ = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(last) for j in range(sides)]
    faces_ += [tuple(range(sides))[::-1], tuple(last * sides + j for j in range(sides))]
    o = mesh([tuple(v) for v in verts], faces_, painted(rough), smooth=True)
    del o['sheet']
    paint(o, np.array(tones))
    return thin(o, faces)


def sheet(point, nu, nv, tint, thick=0.0, rough=0.5, faces=300):
    """`point(u, v)` ile tarif edilen açık yüzey; `tint(u, v)` rengi verir (u ve v dizi gelir)."""
    spots = [(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    verts = [tuple(point(u, v)) for u, v in spots]
    faces_ = [(i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j) for i in range(nu) for j in range(nv)]
    o = mesh(verts, faces_, painted(rough), smooth=True)
    del o['sheet']
    uv = np.array(spots)
    paint(o, tint(uv[:, 0], uv[:, 1]))
    if thick:
        rim = o.modifiers.new('s', 'SOLIDIFY')
        rim.thickness, rim.offset = thick * K, 0
    return thin(o, faces)


def dot(x, f, z, r, color, scale=(1, 1, 1), rough=0.4, glow=0.0, detail=4):
    return kit.ball(x * K, -f * K, z * K, r * K, mat(color, rough, emit=glow), scale, 2 if _light else detail)


# --- Dikenler, boynuzlar, pençeler ---------------------------------------------------------------

def fin(base, out, back, width, height, flat=0.55):
    """Sırttaki altın renkli yassı diken; ucu geriye yatar."""
    b, o, k = Vector(base), Vector(out).normalized(), Vector(back)
    k = (k - o * k.dot(o)).normalized()
    side = o.cross(k)
    path = [b - o * height * 0.3 - k * width * 0.1, b + o * height * 0.18, b + o * height * 0.6 + k * width * 0.16, b + o * height + k * width * 0.5]
    radii = [width * 0.78, width * 0.66, width * 0.4, 0.5]
    dark, bright = rgb(GOLD_DARK), rgb(GOLD)
    tube([(*p, r) for p, r in zip(path, radii)], lambda t: dark + (bright - dark) * min(1, 0.35 + t * 1.1), 20, 8, (side, flat), 0.36, 60)


def horn(points, rings=6, faces=260):
    base, ring, tip = rgb(HORN), rgb(HORN_RING), rgb(HORN_TIP)

    def tone(t):
        groove = max(0.0, 1 - abs((t * rings) % 1 - 0.5) * 7) * (1 - t) ** 0.4
        return (base + (tip - base) * t ** 1.5) * (1 - 0.75 * groove) + ring * 0.75 * groove
    fine = []
    for i, p in enumerate(spline(points, 14)):
        t = i / (14 * (len(points) - 1))
        fine.append((*p[:3], p[3] * (1 - 0.06 * max(0.0, 1 - abs((t * rings) % 1 - 0.5) * 6))))
    tube(fine, tone, 24, 1, None, 0.4, faces)


def claw(points, faces=40):
    root, tip = rgb(CLAW_ROOT), rgb(CLAW)
    tube(points, lambda t: root + (tip - root) * min(1, t * 1.8), 16, 6, None, 0.32, faces)


def toes(s, x, f, z, size, spread, heading=0.0, count=3, length=1.0):
    """Ayağın önündeki parmaklar; etini döner, pençelerini çizer."""
    parts = []
    for j in range(count):
        a = math.radians((j - (count - 1) / 2) * spread) + heading * s
        dx, df = math.sin(a), math.cos(a)
        parts += [lump(x + dx * size * 0.9, f + df * size * 0.9, z, size * 0.95), lump(x + dx * size * 1.7, f + df * size * 1.7, z * 0.92, size * 0.86)]
        tip = size * 2.35
        claw([(x + dx * tip, f + df * tip, z * 1.12, size * 0.52), (x + dx * (tip + size * 0.75 * length), f + df * (tip + size * 0.75 * length), z * 0.95, size * 0.36),
              (x + dx * (tip + size * 1.45 * length), f + df * (tip + size * 1.45 * length), z * 0.3, 0.3)])
    return parts


# --- Boya ---------------------------------------------------------------------------------------

def hide(belly=None, spots=(), blush=(), dark=()):
    """Deri boyası. `belly(p, n)`: (karın payı 0-1, plaka çizgisi 0-1). `spots`: (x, f, z, yarıçap), iki yana da konur.
    `blush` ve `dark`: yumuşak pembe ve koyu lekeler."""
    skin, light, deep, spot = rgb(SKIN), rgb(SKIN_LIGHT), rgb(SKIN_DARK), rgb(SPOT)

    def tint(p, n):
        color = blend(np.repeat(skin[None], len(p), 0), light, step(n[:, 2], 0.25, 1.0) * 0.4)
        color = blend(color, deep, step(-n[:, 2], 0.1, 1.0) * 0.45)
        for x, f, z, r in spots:
            for s in ((-1, 1) if x else (1,)):
                # Leke, verilen yere en yakın deri noktasına oturur.
                near = p[np.argmin(((p - np.array([x * s, f, z])) ** 2).sum(axis=1))]
                far = np.linalg.norm((p - near) * (1, 1, 0.82), axis=1)
                color = blend(color, spot, (1 - step(far, r * 0.85, r * 1.05)) * 0.7)
        for x, f, z, r in dark:
            for s in ((-1, 1) if x else (1,)):
                color = blend(color, deep, np.exp(-(np.linalg.norm(p - np.array([x * s, f, z]), axis=1) / r) ** 2) * 0.7)
        for x, f, z, r in blush:
            for s in (-1, 1):
                color = blend(color, rgb(BLUSH), np.exp(-(np.linalg.norm(p - np.array([x * s, f, z]), axis=1) / r) ** 2) * 0.72)
        if belly:
            share, line = belly(p, n)
            cream = blend(np.repeat(rgb(BELLY)[None], len(p), 0), rgb(BELLY_LINE), line * 0.8)
            color = blend(color, cream, share)
        return color
    return tint


def belly_of(trunk, widths, gap, bend=0.0, start=0.0, front=-0.05):
    """Karın plakaları. `trunk`: gövdenin küreleri, kol ve bacaklar boyanmasın diye. `widths`: (z, yarı en) noktaları;
    `gap`: plaka boyu; `bend`: çizgilerin ortada aşağı inişi."""
    zs, ws = zip(*sorted(widths))
    core = np.array([(x / K, -y / K, z / K, r / K) for x, y, z, r, _ in trunk])

    def on_trunk(p):
        far = np.full(len(p), 1e9)
        for x, f, z, r in core:
            far = np.minimum(far, np.linalg.norm(p - (x, f, z), axis=1) - r)
        return 1 - step(far, 3.0, 5.5)

    def belly(p, n):
        x, z = p[:, 0], p[:, 2]
        w = np.interp(z, zs, ws, left=0, right=0)
        share = (1 - step(np.abs(x), w - 2.2, w + 0.6)) * step(n[:, 1], front - 0.12, front + 0.05) * (w > 1) * on_trunk(p)
        row = (z - start + bend * (1 - np.abs(x) / np.maximum(w, 1))) / gap
        line = np.clip(1.25 - np.abs(row - np.round(row)) * gap / 1.7, 0, 1)
        return share, line

    def relief(p, n):
        share, line = belly(p, n)
        return share * (1.6 - 2.6 * line)
    return belly, relief


def spine(tree, spots):
    """Sırt dikenleri. Yer: (gövdenin içindeki nokta (f, z), dışa yön (f, z), geriye yön (f, z), en, boy)."""
    for (f, z), (of, oz), (bf, bz), width, height in spots:
        out = Vector((0, -of, oz)).normalized()
        hit = tree.ray_cast(at(0, f, z) + out * 300 * K, -out)[0]
        if hit:
            fin((hit.x / K, -hit.y / K, hit.z / K), (0, of, oz), (0, bf, bz), width, height)


# --- Gözler -------------------------------------------------------------------------------------

class Eye:
    """Yüze oturan göz: ortası, yönü ve yarıçapları (en, derinlik, boy)."""

    def __init__(self, s, spot, normal, radii, iris=0.78, pupil=0.5, gaze=(0.0, 0.0)):
        self.s, self.radii, self.iris, self.pupil, self.gaze = s, radii, iris, pupil, gaze
        self.out = Vector(normal).normalized()
        self.side = Vector((0, 0, 1)).cross(self.out).normalized() * -1
        self.up = self.out.cross(self.side) * -1
        if self.up.z < 0:
            self.up = -self.up
        self.center = Vector(spot)

    def point(self, across, high, swell=1.0, deep=1.0):
        """Göz yüzeyinde bir nokta; açılar radyandır, sıfır ikisi de tam öndür."""
        a, b, c = self.radii
        d = (math.cos(high) * math.sin(across), math.cos(high) * math.cos(across), math.sin(high))
        return at(*(self.center + (self.side * d[0] * a + self.out * d[1] * b * deep + self.up * d[2] * c) * swell))

    def ball(self):
        n = 26 if _light else 110
        gx, gz = self.gaze
        # Bakış yönü iki gözde de aynı tarafa kayar.
        look = np.array([math.sin(gx) * math.cos(gz), math.cos(gx) * math.cos(gz), math.sin(gz)])
        white, rim, amber, glow, black = (rgb(c) for c in ('#FFFDF6', '#A44A0C', '#EE8A1C', '#FFC24A', '#120C0A'))

        def tint(u, v):
            across, high = (u - 0.5) * math.pi, (v - 0.5) * math.pi
            d = np.column_stack([np.cos(high) * np.sin(across), np.cos(high) * np.cos(across), np.sin(high)])
            far = np.arccos(np.clip(d @ look, -1, 1))
            color = blend(np.repeat(white[None], len(u), 0), rim, 1 - step(far, self.iris - 0.03, self.iris + 0.03))
            inside = blend(np.repeat(amber[None], len(u), 0), glow, step(-d[:, 2], -0.1, 0.55) * 0.85)
            color = blend(color, inside, 1 - step(far, self.iris - 0.16, self.iris - 0.06))
            return blend(color, black, 1 - step(far, self.pupil - 0.03, self.pupil + 0.03))
        sheet(lambda u, v: self.point((u - 0.5) * math.pi, (v - 0.5) * math.pi), n, n, tint, 0, 0.12, 1700)
        a = self.radii[0]
        for across, high, r, light in ((-0.3 + gx, 0.34 + gz, 0.24, 1.0), (0.3 + gx, -0.36 + gz, 0.1, 0.55)):
            p = self.point(across, high, 1.0)
            dot(p.x / K, -p.y / K, p.z / K, a * r, '#FFFFFF', (1, 0.45, 1.1), 0.2, light, 3)

    def rim(self):
        """Gözü yüzden ayıran koyu çerçeve."""
        line = []
        for i in range(41):
            a = math.tau * i / 40
            d = Vector((math.cos(a) * math.sin(1.36), math.cos(1.36), math.sin(a) * math.sin(1.36)))
            b = self.radii
            p = at(*(self.center + self.side * d.x * b[0] * 1.03 + self.out * d.y * b[1] + self.up * d.z * b[2] * 1.03))
            line.append((p.x / K, -p.y / K, p.z / K, b[0] * (0.045 + 0.04 * max(0.0, math.sin(a)))))
        tube(line, INK, 10, 2, None, 0.5, 120)

    def lid(self, low, bend=0.0, skin=None):
        """Yukarıdan `low` açısına kadar inen göz kapağı. `bend`: kenarın ortada ne kadar daha indiği."""
        tone = skin or SKIN
        # Kapanınca göz şişkin durmasın diye kapak biraz yassıdır.
        deep = 1.0 if low > 0 else 0.84

        def edge(across):
            return low - bend * math.cos(across) + 0.1 * (across / 1.5) ** 2

        def point(u, v):
            across = (u - 0.5) * 3.3
            top = 1.62
            return self.point(across, top + (edge(across) - top) * v, 1.06, deep)
        base, light = rgb(tone), rgb(SKIN_LIGHT)
        sheet(point, 48, 24, lambda u, v: blend(np.repeat(base[None], len(u), 0), light, 0.3 * step(1 - v, 0.2, 1)), 1.6, 0.42, 260)
        line = []
        for i in range(13):
            across = (i / 12 - 0.5) * 3.0
            p = self.point(across, edge(across), 1.09, deep)
            line.append((p.x / K, -p.y / K, p.z / K, self.radii[0] * 0.075 * (1 - abs(i / 6 - 1) ** 3 * 0.7)))
        tube(line, INK, 10, 3, None, 0.5, 90)


# --- Sevimli baş (yumurta, bebek, genç) ----------------------------------------------------------

def cute_eyes(tree, state, x=43, z=15, radii=(26, 17, 30)):
    """`state`: 'open', 'half' ya da 'closed'."""
    for s in (-1, 1):
        hit, normal = _front(tree, s * x, z)
        spot = hit - normal * 4.5
        eye = Eye(s, spot, (normal * 0.75 + Vector((0, 1, 0)) * 0.45), radii, 0.84, 0.58, (-s * 0.16, 0.04))
        if state != 'closed':
            eye.ball()
            eye.rim()
        if state != 'open':
            eye.lid({'half': 0.1, 'closed': -0.62}[state], 0.18 if state == 'closed' else -0.1)


def _front(tree, x, z):
    """Yüzün önünde (x, z) noktası ve yönü; ikisi de (x, f, z) düzeninde."""
    hit, normal, _, _ = tree.ray_cast(at(x, 400, z), Vector((0, 1, 0)))
    if hit is None:
        hit, normal, _, _ = tree.find_nearest(at(x, 60, z))
    return Vector((hit.x, -hit.y, hit.z)) / K, Vector((normal.x, -normal.y, normal.z))


def cute_parts():
    parts = [lump(0, 0, 10, 79, (1.05, 0.98, 0.97)), lump(0, 8, -20, 72, (1.1, 0.98, 0.82))]
    for s in (-1, 1):
        parts += [lump(s * 36, 34, -26, 42)]
    parts += [lump(0, 58, -22, 42, (1.34, 0.95, 0.72)), lump(0, 76, -10, 25, (1.45, 0.85, 0.72)), lump(0, 46, -56, 39, (1.35, 1, 0.68))]
    # Kaş kemerleri
    parts += [lump(s * 42, 44, 46, 17, (1.3, 0.8, 0.6)) for s in (-1, 1)]
    return parts


def cute_head(mouth='open', horns=1.0, ears=1.0, voxel=0.0052):
    """Başın ortası sıfırdadır, burun öne bakar. Yüzey ağacını döner."""
    half, drop = 46, 28

    def lip(x):
        return -39 + 13 * np.abs(x / 50) ** 1.7

    def gape(p):
        """Ağzın içi: kenarda 0, içeride 1."""
        x, f, z = p.T
        low = lip(x) - drop * np.clip(1 - (x / half) ** 2, 0, 1) ** 0.62
        return step(np.minimum(lip(x) - z, z - low), -0.6, 3.2) * (np.abs(x) < half) * (f > 30)

    def nostril(p):
        x, f, z = p.T
        return np.exp(-(((np.abs(x) - 14) / 4.4) ** 2 + ((z + 5 - (np.abs(x) - 14) * 0.5) / 3.2) ** 2) ** 1.5) * (f > 60)

    def seam(p):
        """Dudak çizgisi."""
        x, f, z = p.T
        wide = 57 if mouth == 'open' else 48
        up = lip(x) + (0 if mouth == 'open' else 4)
        return np.clip(1 - np.abs(z - up) / 2.6, 0, 1) * step(wide - np.abs(x), 0, 6) * (f > 20)

    def relief(p, n):
        dent = -5.5 * nostril(p) - 2.4 * seam(p)
        if mouth == 'open':
            dent = dent - 15 * gape(p)
        return dent

    base = hide(spots=[(12, 62, 66, 6.5), (27, 50, 72, 5.5), (17, 42, 82, 6), (36, 38, 76, 4.6), (0, 66, 72, 4.6), (8, 74, 52, 3.6), (46, 20, 78, 5), (66, 30, 58, 4.4), (74, 12, 56, 5),
                       (4, 88, 14, 1.8), (10, 86, 18, 1.8), (0, 86, 21, 1.8), (15, 84, 12, 1.6), (6, 84, 27, 1.6), (13, 82, 24, 1.4)],
                blush=[(62, 50, -22, 17)])

    def tint(p, n):
        color = base(p, n)
        color = blend(color, rgb(SKIN_LIGHT), np.exp(-(((p[:, 0]) / 26) ** 2 + ((p[:, 2] + 2) / 9) ** 2)) * step(p[:, 1], 70, 90) * 0.5)
        color = blend(color, rgb(INK), nostril(p) * 0.92)
        color = blend(color, rgb(INK), seam(p) * 0.8)
        if mouth == 'open':
            color = blend(color, rgb(MOUTH), gape(p) * 1.5)
        return color

    _, tree = flesh(cute_parts(), tint, relief, voxel, 3000)
    if mouth == 'open':
        spot, _ = _front(tree, 0, -54)
        dot(0, spot.y - 7, -60, 20, TONGUE, (1.2, 0.8, 0.46), 0.35)
    # Köpek dişleri
    for s in (-1, 1):
        for x, size, up in ((30, 0.82, True), (25, 0.6, False)) if mouth == 'open' else ((27, 0.85, True),):
            z = float(lip(np.array([x]))[0]) + (0 if mouth == 'open' else 4)
            if not up:
                z -= drop * (1 - (x / half) ** 2) ** 0.62 - 1
            hit, normal = _front(tree, s * x, z + (3 if up else -3))
            way = -1 if up else 1
            tube([(s * x, hit.y - 1, z + 2 * (-way), 5.2 * size), (s * x, hit.y + 1.6, z + way * 5 * size, 3.8 * size), (s * x * 0.98, hit.y + 1.2, z + way * 12 * size, 0.3)],
                 '#FFFBEF', 14, 6, None, 0.25, 30)
    # Boynuzlar
    for s in (-1, 1):
        h = horns
        horn([(s * 42, -14, 56, 20), (s * 56, -20, 60 + 22 * h, 18), (s * 70, -25, 60 + 46 * h, 13), (s * 78, -22, 60 + 67 * h, 7), (s * 79, -14, 60 + 84 * h, 0.5)])
        # Yanaktaki yelpaze kulak
        ear(s, ears)
    # Tepedeki dikenler
    for (f, z), (of, oz), w, high in (((44, 70), (0.5, 1), 17, 30), ((12, 80), (0.12, 1), 19, 33), ((-22, 76), (-0.35, 1), 17, 26)):
        hit = tree.ray_cast(at(0, f + of * 200, z + oz * 200), Vector((0, of, -oz)).normalized())[0]
        if hit:
            fin((0, -hit.y / K, hit.z / K), (0, of, oz), (0, -1, 0.1), w, high, 0.8)
    # Kaşlar
    for s in (-1, 1):
        line = []
        for x, z, r in ((29, 62, 0.8), (40, 67, 1.9), (52, 63, 0.9)):
            hit, normal = _front(tree, s * x, z)
            line.append((*(hit + normal * 0.6), r))
        tube(line, SKIN_DARK, 10, 5, None, 0.5, 40)
    return tree


def ear(s, size, ribs=((60, 60, -46), (64, 6, -36), (34, -40, -14)), root=(76, -8, 2), spread=16):
    """Yelpaze kulak: kemikler ve arasındaki zar. `ribs`: kökten uca (yana, yukarı, geriye)."""
    x0, f0, z0 = root
    count = len(ribs)
    lines = []
    for i, (dx, dz, df) in enumerate(ribs):
        a = (x0 - 6, f0, z0 + spread * (1 - 2 * i / (count - 1)))
        b = (x0 + dx * size, f0 + df * size, z0 + dz * size)
        c = ((a[0] + b[0]) / 2 + 3, (a[1] + b[1]) / 2 + 4, (a[2] + b[2]) / 2 + 3)
        lines.append([a, c, b])
        tube([(s * a[0], a[1], a[2], 7.5 * size), (s * c[0], c[1], c[2], 5 * size), (s * b[0], b[1], b[2], 0.8)], SKIN, 16, 7, None, 0.42, 70)
    for a, b in zip(lines, lines[1:]):
        web(a, b, s, 0.34, 4)


def web(a, b, s, scallop, belly, steps=8, thick=2.2, tones=ROSE):
    """İki kemik arasındaki zar; kenarı içe kavislidir."""
    a, b = [Vector(p[:3]) for p in spline(a, steps)], [Vector(p[:3]) for p in spline(b, steps)]

    def along(line, t):
        i = min(int(t * (len(line) - 1)), len(line) - 2)
        return line[i].lerp(line[i + 1], t * (len(line) - 1) - i)
    normal = (along(a, 1) - along(a, 0)).cross(along(b, 1) - along(b, 0)).normalized()

    def point(u, v):
        v = max(0.02, v * (1 - scallop * math.sin(math.pi * u) ** 0.8))
        p = along(a, v).lerp(along(b, v), u) + normal * belly * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 0.85))
        return at(s * p.x, p.y, p.z)
    dark, tone, light = (rgb(c) for c in tones)

    def tint(u, v):
        middle = np.sin(math.pi * u)
        color = blend(np.repeat(dark[None], len(u), 0), tone, step(v, 0.0, 0.45) * 0.6 + middle * 0.6)
        color = blend(color, light, step(v, 0.45, 1.0) * middle * 0.75 + 0.12 * np.sin(u * 26) * v)
        return blend(color, dark, step(v, 0.965, 1.0) * 0.8)
    sheet(point, 34, 26, tint, thick, 0.55, 150)


# --- Kanat --------------------------------------------------------------------------------------

YOUNG_WING = {
    'root': (26, -14, 208), 'elbow': (96, -54, 240), 'wrist': (132, -54, 334), 'flank': (40, -34, 166),
    'fingers': (((200, -72, 308), (272, -86, 208)), ((178, -76, 274), (206, -88, 170)), ((152, -72, 254), (140, -82, 160))),
    'thumb': ((128, -44, 348), (118, -34, 374)), 'thick': 1.0, 'tones': SUNSET,
}


def moved(wing, size, shift):
    """Aynı kanadın başka boyu: kökün çevresinde büyür, sonra taşınır."""
    root = Vector(wing['root'])

    def go(p):
        return tuple((Vector(p) - root) * size + root + Vector(shift))
    return {'root': go(wing['root']), 'elbow': go(wing['elbow']), 'wrist': go(wing['wrist']), 'flank': go(wing['flank']),
            'fingers': tuple(tuple(go(p) for p in line) for line in wing['fingers']), 'thumb': tuple(go(p) for p in wing['thumb']), 'thick': wing['thick'] * size, 'tones': wing['tones']}


def wing(s, w):
    """Kanat: kol, parmaklar, aralarındaki zar ve bilekteki pençe."""
    k = w['thick']
    root, elbow, wrist = w['root'], w['elbow'], w['wrist']

    def side(points):
        return [(s * p[0], *p[1:]) for p in points]
    lines = [[wrist, *line] for line in w['fingers']]
    # Son zar parmaktan gövdeye, dirseğin altından bağlanır.
    middle = tuple((a + b) / 2 for a, b in zip(elbow, w['flank']))
    lines.append([wrist, elbow, middle, w['flank']])
    for i, (a, b) in enumerate(zip(lines, lines[1:])):
        web(a, b, s, (0.2, 0.2, 0.24)[min(i, 2)], 12 * k, tones=w['tones'])
    # Kolun içindeki küçük zar
    web([root, middle, w['flank']], [elbow, elbow, middle], s, 0.1, 2, tones=w['tones'])
    skin, deep = rgb(SKIN), rgb(BONE)
    tube(side([(*root, 19 * k), ((root[0] + elbow[0]) / 2, (root[1] + elbow[1]) / 2, (root[2] + elbow[2]) / 2 - 5 * k, 15 * k), (*elbow, 11.5 * k)]), SKIN, 22, 9, None, 0.42, 130)
    tube(side([(*elbow, 12 * k), tuple((a + b) / 2 for a, b in zip(elbow, wrist)) + (10 * k,), (*wrist, 10.5 * k)]), SKIN, 22, 9, None, 0.42, 130)
    dot(s * elbow[0], elbow[1], elbow[2], 12.4 * k, SKIN, rough=0.42)
    dot(s * wrist[0], wrist[1], wrist[2], 12.5 * k, SKIN, rough=0.42)
    for line in w['fingers']:
        tube(side([(*wrist, 8.5 * k), (*line[0], 6 * k), (*line[1], 3 * k)]), lambda t: skin + (deep - skin) * t, 16, 10, None, 0.42, 90)
    a, b = w['thumb']
    claw(side([(*a, 8.5 * k), (*(p + (q - p) * 0.55 for p, q in zip(a, b)), 6 * k), (*b, 0.4)]), 60)


# --- Genç ejder ---------------------------------------------------------------------------------

YOUNG_NECK, YOUNG_TAIL = (0, 14, 284), (0, -92, 66)
YOUNG_HEAD = (0, 34, 352)


def young_body():
    trunk = _limb([(0, -56, 76, 62), (0, -20, 112, 68), (0, 14, 158, 64), (0, 22, 202, 51), (0, 19, 240, 42), (0, 17, 292, 38)])
    parts = list(trunk)
    parts += _limb([(0, -60, 72, 56), (0, -98, 62, 44)], 3)
    for s in (-1, 1):
        parts += [lump(s * 42, 18, 182, 38)]
        parts += _limb([(s * 51, 28, 168, 35), (s * 57, 40, 112, 30), (s * 59, 44, 62, 26), (s * 60, 48, 22, 25)])
        parts += [lump(s * 58, 58, 15, 25, (1.08, 1.2, 0.68)), *toes(s, s * 58, 60, 11, 12.5, 32, 0.12)]
        parts += [lump(s * 66, -40, 74, 50, (0.8, 1.08, 1.12)), lump(s * 70, -22, 40, 34, (0.8, 1.1, 1))]
        parts += [lump(s * 74, 6, 15, 23, (1, 1.35, 0.68)), *toes(s, s * 75, 14, 10, 11.5, 32, 0.2)]
    belly, relief = belly_of(trunk, [(20, 0), (40, 34), (80, 47), (130, 52), (175, 48), (215, 38), (250, 33), (300, 32)], 25, 9, 12)
    spots = [(88, -30, 100, 8), (92, -46, 82, 9), (93, -26, 74, 6), (86, -60, 104, 6.5), (91, -40, 60, 5), (62, -30, 170, 7), (56, -46, 154, 8), (60, -20, 192, 5),
             (84, 44, 122, 5), (84, 36, 104, 6), (82, 46, 92, 4), (40, -14, 236, 5), (38, -20, 256, 6), (36, -12, 276, 4)]
    o, tree = flesh(parts, hide(belly, spots), relief, 0.0055, 4200)
    spine(tree, [((16, 288), (-1, 0.15), (0, -1), 14, 24), ((16, 246), (-1, 0.3), (-0.1, -1), 15, 26), ((8, 200), (-1, 0.6), (-0.4, -1), 17, 28),
                 ((-10, 158), (-1, 0.8), (-0.7, -1), 18, 30), ((-34, 122), (-1, 1), (-1, -1), 18, 30), ((-66, 92), (-0.8, 1), (-1, -0.7), 17, 28)])


YOUNG_TAIL_PATH = [(0, -78, 66, 48), (16, -136, 48, 41), (62, -178, 36, 34), (122, -172, 28, 28), (164, -124, 24, 22.5), (172, -62, 21, 17), (152, -10, 18, 11.5), (120, 22, 16, 5), (106, 32, 17, 1.5)]


def tail(path, fins, faces=900):
    """Kuyruk. `fins`: dikenlerin yeri (yolun payı) ve boyu."""
    line = spline(path, 12)
    centers = np.array([p[:3] for p in line])

    def under(p, n):
        share = step(-n[:, 2], 0.42, 0.55)
        gone = np.argmin(((p[:, None, :] - centers[None]) ** 2).sum(axis=2), axis=1) if len(p) < 200000 else np.zeros(len(p))
        row = gone / 5.0
        return share, np.clip(1 - np.abs(row - np.round(row)) * 4, 0, 1)
    spots = []
    for i in range(14, len(line) - 30, 13):
        x, f, z, r = line[i]
        spots += [(x + r * 0.45, f - r * 0.4, z + r * 0.8, r * 0.17), (x + r * 0.75, f - r * 0.25, z + r * 0.55, r * 0.13)]
    base = hide(under)
    dark = rgb(SPOT)

    def tint(p, n):
        color = base(p, n)
        for x, f, z, r in spots:
            color = blend(color, dark, (1 - step(np.linalg.norm(p - np.array([x, f, z]), axis=1), r * 0.8, r * 1.1)) * 0.7)
        return color
    flesh([lump(*p) for p in line], tint, None, 0.0085, faces)
    for share, width, height in fins:
        i = round(share * (len(line) - 1))
        x, f, z, r = line[i]
        ahead = (Vector(line[min(i + 2, len(line) - 1)][:3]) - Vector(line[max(i - 2, 0)][:3])).normalized()
        up = (Vector((0, 0, 1)) - ahead * ahead.z).normalized()
        spot = Vector((x, f, z)) + up * r * 0.93
        fin(tuple(spot), tuple(up), tuple(ahead), width, height)


def _limb(points, steps=5):
    return [lump(*p) for p in spline(points, steps)]


def placed(draw, where, size=1.0, nod=0.0):
    """`draw` ortası sıfırda çizer; büyütülüp yerine taşınır. `nod`: burnun yukarı kalkışı (derece)."""
    before = set(bpy.data.objects)
    result = draw()
    kit.apply(before, Matrix.Translation(at(*where)) @ Matrix.Rotation(-math.radians(nod), 4, 'X') @ Matrix.Scale(size, 4))
    return result


def face_tree():
    """Gözleri yerleştirmek için yüzün kaba yüzeyi."""
    o = blob(cute_parts(), painted(0.42, 0.12), 0.0085)
    tree = surface(o)
    bpy.data.objects.remove(o)
    return tree


def cute(where, size, nod, mouth, horns, ears=1.0):
    """Başın parçaları: (ad, çizim)."""
    faces = [(f'eyes_{state}', lambda state=state: placed(lambda: cute_eyes(face_tree(), state), where, size, nod)) for state in ('open', 'half', 'closed')]
    return [('head', lambda: placed(lambda: cute_head(mouth, horns, ears), where, size, nod)), *faces]


def young(w=YOUNG_WING):
    """Parça: (ad, çizim, eklem)."""
    head = cute(YOUNG_HEAD, 1.0, 10, 'open', 1.0)
    return [('body', young_body, (0, 0, 0)), ('tail', lambda: tail(YOUNG_TAIL_PATH, [(0.2, 17, 27), (0.34, 16, 25), (0.48, 14, 22), (0.61, 12, 19), (0.73, 10, 16), (0.84, 8, 12)]), YOUNG_TAIL),
            *((name, draw, YOUNG_NECK) for name, draw in head),
            ('wing_l', lambda: wing(-1, w), (-w['root'][0], *w['root'][1:])), ('wing_r', lambda: wing(1, w), w['root'])]


# --- Bebek ejder --------------------------------------------------------------------------------

BABY_NECK, BABY_HEAD, BABY_TAIL = (0, 6, 178), (0, 22, 262), (0, -60, 44)
BABY_WING = {
    'root': (24, -14, 148), 'elbow': (74, -40, 152), 'wrist': (104, -40, 198), 'flank': (36, -32, 116),
    'fingers': (((152, -50, 186), (200, -58, 138)), ((134, -52, 160), (156, -58, 112)), ((116, -50, 150), (112, -54, 104))),
    'thumb': ((102, -34, 206), (97, -28, 222)), 'thick': 0.68, 'tones': ROSE,
}


def baby_body():
    trunk = _limb([(0, -18, 54, 60), (0, -6, 92, 61), (0, 2, 134, 49), (0, 6, 164, 40), (0, 6, 192, 38)])
    parts = list(trunk)
    parts += _limb([(0, -30, 48, 48), (0, -66, 42, 38)], 3)
    for s in (-1, 1):
        # Kollar karnın üstünde kavuşur.
        parts += [lump(s * 42, 6, 152, 28)]
        parts += _limb([(s * 50, 14, 146, 25), (s * 66, 34, 118, 22), (s * 54, 60, 98, 20), (s * 40, 70, 94, 17)])
        for j in (-1, 0, 1):
            a = (s * (31 + j * 2), 76 - abs(j) * 2, 93 + j * 12)
            parts += [lump(*a, 9)]
            claw([(a[0] - s * 5, a[1] + 5, a[2] - 2, 5.2), (a[0] - s * 11, a[1] + 8, a[2] - 5, 3.6), (a[0] - s * 17, a[1] + 6, a[2] - 9, 0.3)])
        # Öne uzanan bacaklar, tabanlar karşıya bakar.
        parts += _limb([(s * 52, 4, 46, 40), (s * 70, 32, 38, 32), (s * 80, 56, 34, 27)])
        parts += [lump(s * 84, 70, 38, 33, (0.92, 0.55, 1.12))]
        for j in (-1, 0, 1):
            a = (s * 85 + j * 17, 74, 70 - abs(j) * 6)
            parts += [lump(*a, 11.5)]
            claw([(a[0], a[1] + 4, a[2] + 6, 6.6), (a[0] + j * 2, a[1] + 9, a[2] + 13, 4.8), (a[0] + j * 4, a[1] + 13, a[2] + 21, 0.4)])
    plates, relief = belly_of(trunk, [(-6, 26), (20, 42), (60, 51), (100, 48), (140, 37), (175, 32), (200, 30)], 24, 7, 4)
    pad = rgb('#C480AC')

    def soles(p):
        x, f, z = p.T
        return (1 - step(((np.abs(x) - 84) / 17) ** 2 + ((z - 34) / 20) ** 2, 0.8, 1.05)) * step(f, 78, 84)
    base = hide(plates, [(70, -30, 60, 6), (66, -34, 84, 7), (60, -36, 106, 5), (72, 10, 78, 5), (76, 26, 70, 4), (66, 34, 142, 4), (76, 32, 130, 4)])
    flesh_, tree = flesh(parts, lambda p, n: blend(base(p, n), pad, soles(p)), lambda p, n: relief(p, n) + 1.4 * soles(p), 0.0055, 4200)
    spine(tree, [((4, 180), (-1, 0.15), (0, -1), 13, 21), ((0, 142), (-1, 0.4), (-0.2, -1), 15, 24), ((-14, 100), (-1, 0.6), (-0.5, -1), 16, 25), ((-34, 66), (-1, 0.9), (-1, -0.7), 15, 23)])


BABY_TAIL_PATH = [(0, -48, 46, 42), (-34, -92, 38, 36), (-88, -104, 33, 29), (-134, -80, 38, 22), (-158, -44, 60, 15), (-164, -26, 88, 9), (-160, -22, 108, 3)]


def baby():
    w = BABY_WING
    return [('body', baby_body, (0, 0, 0)), ('tail', lambda: tail(BABY_TAIL_PATH, [(0.24, 14, 22), (0.4, 13, 20), (0.55, 11, 17), (0.7, 9, 13)]), BABY_TAIL),
            *((name, draw, BABY_NECK) for name, draw in cute(BABY_HEAD, 1.16, 8, 'open', 0.72, 0.82)),
            ('wing_l', lambda: wing(-1, w), (-w['root'][0], *w['root'][1:])), ('wing_r', lambda: wing(1, w), w['root'])]


# --- Yumurta ------------------------------------------------------------------------------------

EGG_R, EGG_LOW, EGG_HIGH, EGG_MIDDLE = 142, 158, 212, 158
SHELL, SHELL_SHADE, SHELL_IN = '#E0BCC8', '#A27896', '#735066'
EGG_SPOTS = [(-52, 92, 30, 40), (44, 86, 30, 40), (-88, 186, 13, 22), (92, 176, 12, 19), (-14, 108, 13, 13), (18, 60, 17, 15), (78, 132, 14, 20), (-104, 118, 10, 14),
             (128, 100, 22, 30), (-150, 90, 26, 34), (170, 150, 24, 30), (-24, 300, 22, 26), (46, 286, 18, 16), (-70, 262, 18, 26), (120, 270, 22, 24), (-140, 270, 22, 26), (8, 340, 9, 9)]
EGG_NECK, EGG_HEAD = (0, 4, 214), (0, 14, 286)
EGG_WING = moved(BABY_WING, 0.86, (10, -26, 74))


def egg_radius(z):
    tall = EGG_LOW if z < EGG_MIDDLE else EGG_HIGH
    return EGG_R * math.sqrt(max(0.0, 1 - ((z - EGG_MIDDLE) / tall) ** 2))


def crack_line(seed, count, base, high):
    """Kırığın dişli kenarı: açıya göre yükseklik."""
    rnd = random.Random(seed)
    turns = sorted((i + rnd.uniform(-0.28, 0.28)) / count for i in range(count))
    heights = [base + (high if i % 2 else -high) * rnd.uniform(0.45, 1.0) for i in range(count)]
    return lambda u: float(np.interp(u % 1, [turns[-1] - 1, *turns, turns[0] + 1], [heights[-1], *heights, heights[0]]))


EGG_RIM = crack_line(4, 22, 196, 17)


def eggshell(low, high, seed, nu=440, nv=170):
    """`low(u)` ile `high(u)` arasındaki kabuk; u çevredeki yerdir (0 tam önde değil, sağdadır)."""
    base, shade, spot = rgb(SHELL), rgb(SHELL_SHADE), rgb('#7A4A88')
    spot_dark = rgb('#5A3468')

    def height(u, v):
        return low(u) + (high(u) - low(u)) * v

    def point(u, v):
        z, a = height(u, v), math.tau * u
        q = egg_radius(z)
        return at(q * math.cos(a), q * math.sin(a), z)

    def tint(u, v):
        z = np.array([height(a, b) for a, b in zip(u, v)])
        turn = np.degrees(math.tau * u) - 90  # 0 önde, artı solda
        color = blend(np.repeat(base[None], len(u), 0), shade, step(150 - z, 0, 150) * 0.55)
        grime = np.sin(u * 61 + seed) * np.sin(z / 17 + u * 23) * 0.5 + np.sin(u * 143) * np.sin(z / 7.3) * 0.25
        color = blend(color, shade, np.clip(grime, 0, 1) * 0.35)
        for angle, high_, wide, tall in EGG_SPOTS:
            q = np.array([max(20.0, egg_radius(a)) for a in z])
            across = np.radians((turn + angle + 180) % 360 - 180) * q
            far = np.sqrt((across / wide) ** 2 + ((z - high_) / tall) ** 2)
            color = blend(color, blend(np.repeat(spot[None], len(u), 0), spot_dark, step(high_ - z, -tall, tall) * 0.6), 1 - step(far, 0.93, 1.03))
        return color
    o = sheet(point, nu, nv, tint, 0, 0.5)
    # Başladığı yerde kendine kaynar, dikiş izi kalmaz.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.05 * K)
    bm.to_mesh(o.data)
    bm.free()
    # İçi koyu, kenarı açık renkli kalınlık
    o.data.materials.append(mat(SHELL_IN, 0.8))
    o.data.materials.append(mat('#E6CAD2', 0.6))
    rim = o.modifiers.new('s', 'SOLIDIFY')
    rim.thickness, rim.offset = 8 * K, 0
    rim.material_offset, rim.material_offset_rim = 1, 2
    # Kabuğun yönü ters kurulduysa iç ve dış yer değiştirmesin
    normal = o.data.polygons[nv // 2].normal
    if normal.dot(o.data.polygons[nv // 2].center - at(0, 0, EGG_MIDDLE)) < 0:
        o.data.flip_normals()
    return o


def cracks(rim, seed, down):
    """Kenardan inen ince çatlaklar."""
    rnd = random.Random(seed)
    for turn in (0.13, 0.215, 0.3, 0.385):
        u, z = turn, rim(turn) - 2 * down
        points = []
        for i in range(5):
            q = egg_radius(z) + 4.4
            points.append((q * math.cos(math.tau * u), q * math.sin(math.tau * u), z, 2.0 * (1 - i / 4.4)))
            u, z = u + (0.013 if i % 2 else -0.012) * rnd.uniform(0.6, 1.3), z - down * rnd.uniform(9, 17)
        line = points
        fine = [tuple(p + (q - p) * k / 6 for p, q in zip(a, b)) for a, b in zip(line, line[1:]) for k in range(6)] + [line[-1]]
        tube(fine, '#59405F', 8, 1, None, 0.8)


def egg_bottom():
    eggshell(lambda u: 1.0, EGG_RIM, 1)
    cracks(EGG_RIM, 5, 1)


def lid_rim(u):
    return EGG_RIM(u) + 10


def egg_lid():
    """Başın üstünde şapka gibi duran üst kabuk."""
    before = set(bpy.data.objects)
    eggshell(lid_rim, lambda u: EGG_MIDDLE + EGG_HIGH - 0.002, 2)
    cracks(lid_rim, 8, -1)
    pivot = at(0, 0, 250)
    kit.apply(before, Matrix.Translation(at(-10, -34, 394)) @ Matrix.Rotation(math.radians(-15), 4, 'Y') @ Matrix.Rotation(math.radians(15), 4, 'X') @ Matrix.Scale(0.88, 4) @ Matrix.Translation(-pivot))


def egg_paws():
    """Kabuğun kenarına tutunan eller."""
    parts = []
    for s in (-1, 1):
        a = math.radians(27 * s)
        dx, df = math.sin(a), math.cos(a)
        z = 200
        parts += [lump(dx * 122, df * 122, z - 2, 21, (1.15, 1, 0.8)), lump(dx * 104, df * 104, z - 12, 20)]
        for j in (-1, 0, 1):
            b = a + j * 0.142
            bx, bf = math.sin(b), math.cos(b)
            parts += [lump(bx * 136, bf * 136, z + 3, 10), lump(bx * 149, bf * 149, z - 4, 9.4), lump(bx * 153, bf * 153, z - 14, 8.4)]
            claw([(bx * 152, bf * 152, z - 19, 6.6), (bx * 155, bf * 155, z - 28, 4.8), (bx * 153, bf * 153, z - 39, 0.4)])
    flesh(parts, hide(), None, 0.0045)


def egg_body():
    trunk = _limb([(0, -10, 110, 74), (0, -6, 160, 62), (0, 2, 196, 46), (0, 4, 226, 38)])
    belly, relief = belly_of(trunk, [(60, 40), (160, 46), (195, 37), (240, 32)], 20, 6, 4)
    flesh([*trunk, *(lump(s * 46, 22, 178, 27) for s in (-1, 1))], hide(belly), relief, 0.0065)


def nest():
    """Yumurtanın dibindeki taşlar ve otlar."""
    rnd = random.Random(12)
    for x, f, r, flat in ((-128, 52, 40, 0.72), (-92, 100, 36, 0.62), (-46, 132, 23, 0.6), (104, 92, 38, 0.6), (140, 40, 34, 0.75), (70, 126, 22, 0.62), (150, -30, 30, 0.7), (-150, -20, 32, 0.7)):
        o = kit.ball(x * K, -f * K, r * flat * 0.5 * K, r * K, mat(rnd.choice(('#9C948B', '#8D857E', '#A8A096')), 0.85), (1.15, 0.95, flat), 2, smooth=False, rot=(rnd.uniform(-0.2, 0.2), 0, rnd.uniform(0, 3)))
        for v in o.data.vertices:
            v.co *= rnd.uniform(0.86, 1.1)
        bevel = o.modifiers.new('b', 'BEVEL')
        bevel.width, bevel.segments = 3.2 * K, 2
    green, tip = rgb('#4F8F33'), rgb('#A6CE5E')
    for x, f, high in ((-142, 84, 62), (-120, 18, 84), (-18, 140, 34), (28, 138, 30), (128, 70, 66), (150, 8, 80), (-70, 126, 40), (92, 122, 38)):
        for _ in range(9):
            a, lean = rnd.uniform(0, math.tau), rnd.uniform(0.25, 0.75)
            h = high * rnd.uniform(0.6, 1.05)
            dx, df = math.cos(a) * h * lean, math.sin(a) * h * lean
            b = (x + rnd.uniform(-9, 9), f + rnd.uniform(-7, 7))
            tube([(*b, -2, 3.4), (b[0] + dx * 0.35, b[1] + df * 0.35, h * 0.6, 2.8), (b[0] + dx, b[1] + df, h * 0.92, 0.2)], lambda t: green + (tip - green) * t, 8, 5, ((dx, df, 0), 0.3), 0.7)


def egg():
    w = EGG_WING
    return [('nest', nest, (0, 0, 0)), ('shell', egg_bottom, (0, 0, 0)), ('body', egg_body, (0, 0, 0)), ('paws', egg_paws, (0, 0, 0)), ('lid', egg_lid, EGG_NECK),
            *((name, draw, EGG_NECK) for name, draw in cute(EGG_HEAD, 0.86, 6, 'closed', 0.6, 0.72)),
            ('wing_l', lambda: wing(-1, w), (-w['root'][0], *w['root'][1:])), ('wing_r', lambda: wing(1, w), w['root'])]


def whole_egg():
    """İlk yatırımdan önceki kapalı yumurta."""
    def shell():
        eggshell(lambda u: 1.0, lambda u: EGG_MIDDLE + EGG_HIGH - 0.002, 1, 440, 260)
    return [('nest', nest, (0, 0, 0)), ('shell', shell, (0, 0, 0))]


# --- Güçlü ejder --------------------------------------------------------------------------------

STRONG_NECK, STRONG_HEAD, STRONG_TAIL = (0, 40, 448), (0, 52, 498), (0, -150, 98)
STRONG_WING = {
    'root': (44, -26, 306), 'elbow': (148, -70, 338), 'wrist': (176, -64, 508), 'flank': (62, -70, 220),
    'fingers': (((290, -92, 486), (392, -120, 366)), ((262, -96, 420), (318, -124, 262)), ((222, -90, 370), (226, -112, 206))),
    'thumb': ((172, -50, 522), (150, -34, 574)), 'thick': 1.55, 'tones': ROSE,
}


def strong_body():
    trunk = _limb([(0, -92, 112, 72), (0, -44, 168, 76), (0, 8, 240, 82), (0, 30, 294, 74), (0, 26, 344, 53), (0, 32, 394, 42), (0, 42, 452, 37)])
    parts = [*trunk, *_limb([(0, -96, 110, 70), (0, -156, 96, 56)], 3)]
    for s in (-1, 1):
        parts += [lump(s * 58, 26, 296, 48, (1, 0.95, 1.05)), lump(s * 80, 20, 262, 46, (0.92, 1, 1.15))]
        parts += _limb([(s * 88, 16, 232, 41), (s * 95, 6, 182, 32), (s * 95, 14, 146, 31), (s * 97, 28, 104, 27), (s * 98, 38, 56, 24), (s * 98, 42, 26, 25)])
        parts += [lump(s * 98, 54, 18, 28, (1.1, 1.2, 0.68)), *toes(s, s * 98, 56, 13, 14.5, 30, 0.1, 3, 1.25)]
        parts += [lump(s * 88, -84, 98, 62, (0.76, 1.1, 1.16)), lump(s * 92, -58, 54, 38, (0.8, 1.15, 1))]
        parts += [lump(s * 100, -14, 18, 27, (1, 1.4, 0.68)), *toes(s, s * 101, -6, 12, 13.5, 30, 0.2, 3, 1.25)]
    plates, relief = belly_of(trunk, [(60, 0), (90, 40), (140, 55), (200, 60), (260, 62), (310, 56), (350, 42), (400, 33), (470, 30)], 31, 22, 6)
    spots = [(116, -70, 128, 11), (120, -92, 110, 13), (120, -72, 96, 8), (112, -104, 134, 9), (118, -86, 82, 7), (76, -40, 236, 10), (70, -62, 214, 12), (74, -30, 262, 7)]
    base = hide(plates, spots)

    def tint(p, n):
        color = base(p, n)
        # Ortadan inen çizgi, plakaları ikiye ayırır.
        share, _ = plates(p, n)
        return blend(color, rgb(BELLY_LINE), share * np.clip(1 - np.abs(p[:, 0]) / 2.0, 0, 1) * 0.55)
    _, tree = flesh(parts, tint, relief, 0.0062)
    spine(tree, [((38, 440), (-1, 0.1), (0, -1), 17, 34), ((28, 392), (-1, 0.12), (0, -1), 18, 36), ((20, 346), (-1, 0.35), (-0.2, -1), 20, 38), ((4, 296), (-1, 0.6), (-0.4, -1), 22, 42),
                 ((-22, 246), (-1, 0.8), (-0.7, -1), 24, 44), ((-50, 200), (-1, 0.9), (-0.8, -1), 24, 44), ((-88, 158), (-1, 1), (-1, -0.8), 23, 42), ((-128, 132), (-0.7, 1), (-1, -0.5), 21, 38)])
    scales(tree)


def scales(tree):
    """Omuzda, boyunda ve ön kolda tek tük pul."""
    light, dark = rgb(SKIN_LIGHT), rgb(SKIN_DARK)
    for s in (-1, 1):
        for x, f, z, r in ((118, 30, 282, 9), (122, 22, 266, 9), (120, 38, 268, 8), (124, 28, 250, 9), (118, 42, 252, 8), (122, 34, 236, 8),
                           (118, 40, 128, 7), (116, 48, 114, 7), (120, 36, 112, 7), (118, 44, 98, 7), (44, 30, 376, 7), (46, 22, 358, 7), (46, 34, 346, 7), (42, 36, 404, 6), (42, 28, 420, 6)):
            hit, normal, _, _ = tree.find_nearest(at(s * x, f, z))
            down = (Vector((0, 0, -1)) - normal * -normal.z).normalized()
            side = normal.cross(down)

            def point(u, v, hit=hit, normal=normal, down=down, side=side):
                across = u * 2 - 1
                w = max(0.0, 1 - v ** 2.6) ** 0.6
                return hit + (down * (v * 1.3 - 0.6) + side * across * w * 0.72 + normal * (0.02 + 0.22 * v * (1 - across * across * 0.6))) * r * K
            sheet(point, 10, 10, lambda u, v: blend(np.repeat(dark[None], len(u), 0), light, step(v, 0.1, 0.9) * 0.9), 0, 0.42)


STRONG_TAIL_PATH = [(0, -130, 100, 62), (30, -206, 72, 53), (92, -256, 48, 44), (168, -244, 28, 36), (226, -188, 6, 29), (250, -112, -14, 23), (248, -36, -28, 17.5), (222, 32, -34, 12), (190, 74, -32, 8)]


def strong_tail():
    tail(STRONG_TAIL_PATH, [(0.1, 22, 40), (0.2, 21, 38), (0.31, 20, 35), (0.42, 18, 31), (0.53, 16, 27), (0.64, 14, 23), (0.75, 12, 19), (0.85, 10, 16)])
    # Ok biçimindeki uç
    tip, back = Vector((136, 126, -22)), Vector((194, 70, -31))
    ahead = (tip - back).normalized()
    side = Vector((-ahead.y, ahead.x, 0)).normalized()
    outline = [back + side * 8, back - ahead * 16 + side * 44, tip + ahead * 18, back - ahead * 16 - side * 44, back - side * 8]
    middle = back.lerp(tip, 0.35)
    dark, bright = rgb(GOLD_DARK), rgb(GOLD)
    top, low = middle + Vector((0, 0, 11)), middle - Vector((0, 0, 7))
    verts = [tuple(at(*p)) for p in (*outline, top, low)]
    n = len(outline)
    faces = [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]
    o = mesh(verts, faces, painted(0.38))
    del o['sheet']
    paint(o, np.array([dark, dark, bright, dark, dark, bright, dark]))
    bevel = o.modifiers.new('b', 'BEVEL')
    bevel.width, bevel.segments = 2 * K, 2


def strong_parts():
    parts = [lump(0, -8, 14, 46, (1.05, 1.08, 0.94)), lump(0, 14, 6, 40, (1.12, 1, 0.9))]
    parts += [lump(*p[:4], (1.18, 1, 0.78)) for p in spline([(0, 24, 8, 36), (0, 56, 2, 31), (0, 86, -3, 28), (0, 104, -6, 24)], 4)]
    # Çene
    parts += [lump(*p[:4], (1.2, 1, 0.62)) for p in spline([(0, 0, -26, 34), (0, 40, -30, 29), (0, 74, -32, 24), (0, 94, -32, 19)], 4)]
    for s in (-1, 1):
        parts += [lump(s * 14, 106, 8, 10.5), lump(s * 36, -2, -14, 26), lump(s * 26, 24, -18, 20)]
        # Kaşın kemiği
        parts += _limb([(s * 12, 54, 26, 9), (s * 28, 46, 34, 10.5), (s * 44, 26, 38, 9.5)], 4)
    return parts


def strong_head():
    def lip(f):
        """Ağız çizgisi: önde aşağıda, yanakta yukarı kıvrılır."""
        return np.interp(f, [0, 12, 26, 44, 66, 90, 112, 130], [2, -3, -13, -19, -17, -20, -19, -16])

    def seam(p):
        x, f, z = p.T
        return np.clip(1.15 - np.abs(z - lip(f)) / 2.4, 0, 1) * step(f, 2, 10) * step(np.abs(x), 0, 1)

    def nostril(p):
        x, f, z = p.T
        return np.exp(-(((np.abs(x) - 14) / 4.6) ** 2 + ((z - 9) / 3.6) ** 2) ** 1.5) * step(f, 104, 110)

    def wrinkle(p):
        """Burnun üstündeki kırışıklar."""
        x, f, z = p.T
        row = (f - 58 - np.abs(x) * 0.35) / 11
        return np.clip(1 - np.abs(row - np.round(row)) * 5, 0, 1) * step(z, 20, 27) * step(f, 56, 64) * step(96 - f, 0, 6) * step(26 - np.abs(x), 0, 8)
    base = hide(spots=[(10, 20, 58, 5), (20, 4, 58, 6), (0, 6, 62, 4), (46, 18, 4, 4.6), (48, 10, 12, 3.6), (45, 26, -2, 3.4), (50, 6, 0, 3)])

    def tint(p, n):
        color = base(p, n)
        # Çenenin altı krem
        color = blend(color, rgb(BELLY), step(-n[:, 2], 0.62, 0.8) * step(-p[:, 2], 34, 42) * 0.85)
        color = blend(color, rgb(INK), seam(p) * 0.88)
        color = blend(color, rgb(INK), nostril(p) * 0.95)
        return blend(color, rgb(SKIN_DARK), wrinkle(p) * 0.5)
    _, tree = flesh(strong_parts(), tint, lambda p, n: -5 * nostril(p) - 2.6 * seam(p) - 1.2 * wrinkle(p), 0.0052)
    for s in (-1, 1):
        # Uzun, iki kez kıvrılan boynuzlar
        horn([(s * 24, -16, 42, 20), (s * 40, -38, 66, 18.5), (s * 64, -58, 92, 15.5), (s * 90, -66, 120, 11), (s * 104, -62, 152, 6), (s * 106, -52, 178, 0.5)], 8)
        ear(s, 1.0, ((62, 50, -62), (74, 16, -64), (62, -20, -50), (34, -44, -26)), (42, -20, 4), 20)
        # Işıklı, sivri uçlu kaşlar
        for i, (x, f, z, dx, df, dz, r) in enumerate(((14, 62, 31, 10, -4, 10, 6), (24, 58, 37, 12, -8, 11, 7), (34, 50, 41, 14, -14, 12, 7.4), (44, 38, 43, 16, -20, 14, 7))):
            light, tone = rgb('#C29CCB'), rgb(SKIN)
            tube([(s * (x - dx * 0.5), f - df * 0.5, z - dz * 0.55, r * 0.8), (s * x, f, z, r), (s * (x + dx), f + df, z + dz, 0.4)], lambda t: tone + (light - tone) * min(1, t * 1.3 + 0.3), 14, 7, None, 0.42)
        # Fang ve yanak dikenleri
        hit = tree.ray_cast(at(s * 200, 74, -17), Vector((-s, 0, 0)))[0]
        x = abs(hit.x / K) - 1
        tube([(s * x, 74, -15, 5.4), (s * (x + 1.6), 75, -24, 4.2), (s * (x + 0.6), 75, -36, 0.4)], '#FFFBEF', 14, 6, None, 0.25)
        for f, z, high in ((8, -34, 20), (-10, -28, 24)):
            claw([(s * 40, f, z, 7), (s * 49, f - 8, z - high * 0.5, 5), (s * 54, f - 18, z - high, 0.4)])
    for (f, z), (of, oz), w, high in (((44, 30), (0.45, 1), 11, 22), ((22, 40), (0.2, 1), 19, 38), ((-10, 44), (-0.2, 1), 22, 44), ((-40, 30), (-0.8, 1), 20, 38)):
        hit = tree.ray_cast(at(0, f + of * 200, z + oz * 200), Vector((0, of, -oz)).normalized())[0]
        if hit:
            fin((0, -hit.y / K, hit.z / K), (0, of, oz), (0, -1, 0.1), w, high, 0.7)
    # Çenedeki sakal
    tube([(0, 84, -44, 9), (0, 90, -56, 6.5), (0, 90, -72, 0.5)], SKIN, 16, 7, None, 0.42)
    return tree


def strong_eyes(state):
    for s in (-1, 1):
        eye = Eye(s, (s * 31, 47, 18), (s * 0.62, 0.78, 0.06), (16, 10.5, 13.5), 1.02, 0.36, (-s * 0.12, 0.0))
        if state != 'closed':
            eye.ball()
            eye.rim()
        # Çatık bakış: kapağın içi aşağıda
        eye.lid({'open': 0.62, 'half': 0.02, 'closed': -0.6}[state], 0.1)


def pedestal():
    """Üstünde durduğu kaya."""
    rnd = random.Random(3)
    outline = []
    for i in range(22):
        a = math.tau * i / 22
        k = rnd.uniform(0.9, 1.07)
        outline.append((math.cos(a) * 176 * k, -30 + math.sin(a) * 158 * k))
    verts, faces = [], []
    levels = ((0, 0.98), (-8, 1.0), (-36, 0.95), (-64, 0.97))
    for z, k in levels:
        for i, (x, f) in enumerate(outline):
            jag = rnd.uniform(0.94, 1.05) if z < -8 else 1
            verts.append(tuple(at(x * k * jag, -34 + (f + 34) * k * jag, z)))
    n = len(outline)
    for j in range(len(levels) - 1):
        for i in range(n):
            faces.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    faces += [tuple(range(n)), tuple(range((len(levels) - 1) * n, len(levels) * n))[::-1]]
    o = mesh(verts, faces, mat('#A39A8E', 0.9))
    del o['sheet']
    bpy.context.view_layer.objects.active = o
    bevel = o.modifiers.new('b', 'BEVEL')
    bevel.width, bevel.segments, bevel.limit_method = 4 * K, 2, 'ANGLE'
    for x, f, r in ((-150, 90, 26), (120, 112, 22), (168, 60, 18), (-60, 134, 16)):
        kit.ball(x * K, -f * K, -54 * K, r * K, mat('#8F877C', 0.9), (1.2, 1, 0.8), 1, smooth=False, rot=(0.2, 0.3, r))


def strong():
    w = STRONG_WING
    where, size, nod = STRONG_HEAD, 1.5, 8
    faces = [(f'eyes_{state}', lambda state=state: placed(lambda: strong_eyes(state), where, size, nod)) for state in ('open', 'half', 'closed')]
    return [('rock', pedestal, (0, 0, 0)), ('body', strong_body, (0, 0, 0)), ('tail', strong_tail, STRONG_TAIL),
            ('head', lambda: placed(strong_head, where, size, nod), STRONG_NECK), *((name, draw, STRONG_NECK) for name, draw in faces),
            ('wing_l', lambda: wing(-1, w), (-w['root'][0], *w['root'][1:])), ('wing_r', lambda: wing(1, w), w['root'])]


# --- Köydeki hafif hâl --------------------------------------------------------------------------

def light(draw):
    """`draw` köy için seyrek çizsin."""
    def run():
        global _light
        _light = True
        try:
            draw()
        finally:
            _light = False
    return run


# Uzaktan da seçilsin diye köydeki kanatlar biraz büyüktür.
YOUNG = [(name, light(draw), tuple(at(*joint))) for name, draw, joint in young(moved(YOUNG_WING, 1.3, (0, 0, 0))) if name != 'eyes_half']
