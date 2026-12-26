"""Zirve ejderhası: ejderhanın 5. seviyedeki hâli ("Pafta 5: Zirve Hali" çizimi).

Yalnızca resmi kullanılır (`portrait.py`), bu yüzden öteki modeller gibi hafif değil, yakından bakılacak kadar ayrıntılıdır.

Ölçüler paftadan okunmuştur. Noktalar (x, f, z) biçimindedir: x yana, f öne, z yukarı; birim
paftadaki pikseldir, ayakların altı sıfırdır. `K` bunu köyün birimine çevirir.
"""
import math
import random
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
import kit
from kit import apply, mat, mesh
from dragon import blob

K = 1 / 440

# Gökyüzünün mavisi renkleri soğuttuğu için hepsi paftadakinden biraz sıcak seçildi.
SKIN = ('#5C1A17', '#80251F', '#9C3827')
PLATE = ('#6A2021', '#8C2E2A', '#7A2627')
RIDGE = '#983A2F'
BONE = '#742528'
MEMBRANE = ('#5A1D20', '#96392F', '#B9563F')
CHEST = ('#D9A45E', '#EDC181', '#B47F44')
HORN, HORN_RING, HORN_TIP = '#B8986A', '#8E6F48', '#F0DCAC'
LAVA = '#FF7A24'


def at(x, f, z):
    return Vector((x * K, -f * K, z * K))


# --- Malzemeler ---------------------------------------------------------------------------------

def skin(colors=SKIN, scale=9.0):
    """Lekeli deri: üç renk arasında yumuşakça gidip gelir."""
    key = ('skin', colors, scale)
    if key not in kit._materials:
        m = bpy.data.materials.new('m')
        m['group'] = 'body'
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        where, noise, ramp = nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeValToRGB')
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 3
        stops = ramp.color_ramp.elements
        stops[0].position, stops[1].position = 0.32, 0.68
        stops[0].color, stops[1].color = (*kit._srgb(colors[0]), 1), (*kit._srgb(colors[2]), 1)
        stops.new(0.5).color = (*kit._srgb(colors[1]), 1)
        shade = nodes['Principled BSDF']
        shade.inputs['Roughness'].default_value = 0.6
        links.new(where.outputs['Position'], noise.inputs['Vector'])
        links.new(noise.outputs[0], ramp.inputs[0])
        links.new(ramp.outputs[0], shade.inputs['Base Color'])
        roughen(m, 95, 0.32)
        kit._materials[key] = m
    return kit._materials[key]


def roughen(m, scale, depth):
    """Yüzeye ince pul dokusu kabartır."""
    nodes, links = m.node_tree.nodes, m.node_tree.links
    where, cells, limit, bump = (nodes.new(f'ShaderNode{n}') for n in ('NewGeometry', 'TexVoronoi', 'MapRange', 'Bump'))
    cells.feature = 'DISTANCE_TO_EDGE'
    cells.inputs['Scale'].default_value = scale
    limit.inputs['From Max'].default_value = 0.22
    bump.inputs['Strength'].default_value = depth
    bump.inputs['Distance'].default_value = 0.004
    links.new(where.outputs['Position'], cells.inputs['Vector'])
    links.new(cells.outputs['Distance'], limit.inputs['Value'])
    links.new(limit.outputs[0], bump.inputs['Height'])
    links.new(bump.outputs[0], nodes['Principled BSDF'].inputs['Normal'])


def painted(rough=0.7):
    """Rengini köşelerdeki `tint` boyasından alan malzeme (pullar, boynuzlar, kanat zarı)."""
    key = ('painted', rough)
    if key not in kit._materials:
        m = bpy.data.materials.new('m')
        m['group'] = 'body'
        m.use_nodes = True
        tint = m.node_tree.nodes.new('ShaderNodeAttribute')
        tint.attribute_name = 'tint'
        shade = m.node_tree.nodes['Principled BSDF']
        shade.inputs['Roughness'].default_value = rough
        m.node_tree.links.new(tint.outputs['Color'], shade.inputs['Base Color'])
        kit._materials[key] = m
    return kit._materials[key]


def color_of(material):
    return material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]


def ball(x, y, z, r, material, scale=(1, 1, 1), detail=3, rot=(0, 0, 0)):
    return kit.ball(x, y, z, r, material, scale, detail + 2, rot=rot)


def flame(color, edge, glow):
    """Kenarına doğru koyulaşıp saydamlaşan ateş."""
    key = ('flame', color, edge, glow)
    if key not in kit._materials:
        m = bpy.data.materials.new('m')
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        nodes.clear()
        facing, ramp = nodes.new('ShaderNodeLayerWeight'), nodes.new('ShaderNodeValToRGB')
        light, clear, both = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader')
        fade, out = nodes.new('ShaderNodeMath'), nodes.new('ShaderNodeOutputMaterial')
        facing.inputs['Blend'].default_value = 0.35
        ramp.color_ramp.elements[0].color = (*kit._srgb(color), 1)
        ramp.color_ramp.elements[1].color = (*kit._srgb(edge), 1)
        light.inputs['Strength'].default_value = glow
        fade.operation = 'POWER'
        fade.inputs[1].default_value = 1.6
        links.new(facing.outputs['Facing'], ramp.inputs[0])
        links.new(facing.outputs['Facing'], fade.inputs[0])
        links.new(ramp.outputs[0], light.inputs['Color'])
        links.new(fade.outputs[0], both.inputs[0])
        links.new(light.outputs[0], both.inputs[1])
        links.new(clear.outputs[0], both.inputs[2])
        links.new(both.outputs[0], out.inputs['Surface'])
        kit._materials[key] = m
    return kit._materials[key]


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return [p + (q - p) * t for p, q in zip(a, b)]


# --- Eğri şekiller ------------------------------------------------------------------------------

def spline(points, steps):
    """Noktalardan geçen yumuşak eğri (Catmull-Rom). Noktalar herhangi uzunlukta sayı dizisidir."""
    points = [tuple(p) for p in points]
    ends = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(steps):
            t = i / steps
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)
                             for p, q, r, s in zip(a, b, c, d)))
    return out + [points[-1]]


def tube(points, material, sides=6, steps=3, tip=None, tip_from=0.55, rings=None):
    """(x, f, z, yarıçap) noktalarından geçen, ucu sivri boru. `tip`: ucunun, `rings`: aradaki halkaların malzemesi."""
    bands = (len(points) - 1) * steps
    sides, steps = max(16, sides * 3), steps * (6 if rings else 4)
    path = spline(points, steps)
    centers = [at(*p[:3]) for p in path]
    verts, faces, tint = [], [], []
    ahead = (centers[1] - centers[0]).normalized()
    side = ahead.orthogonal().normalized()
    last = len(path) - 1
    if tip:
        base, end, band = color_of(material), color_of(tip), color_of(rings) if rings else None
    for i, center in enumerate(centers):
        ahead = (centers[min(i + 1, last)] - centers[max(i - 1, 0)]).normalized()
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        t = i / last
        wave = math.cos(math.pi * t * bands)
        r = max(path[i][3], 0.15) * K * (1 if not rings or i == last else 1 - 0.05 * wave)
        for j in range(sides):
            a = math.tau * j / sides
            verts.append(center + side * (r * math.cos(a)) + up * (r * math.sin(a)))
        if tip:
            color = mix(base, band, 0.5 + wave * 0.9) if rings else base
            tint += [mix(color, end, (t - tip_from) / 0.12 + 0.5)] * sides
    for i in range(last):
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
    faces += [tuple(range(sides))[::-1], tuple(last * sides + j for j in range(sides))]
    o = mesh(verts, faces, painted(0.42) if tip else material, smooth=True)
    if tip:
        paint(o, tint)
    return o


def spike(base, tip, r, bend=(0, 0, 0), sides=5, tip_from=0.4):
    """Dibi deri, ucu boynuz renginde kıvrık diken."""
    middle = tuple((a + b) / 2 + c for a, b, c in zip(base, tip, bend))
    tube([(*base, r), (*middle, r * 0.62), (*tip, 0.2)], mat(BONE, 0.6), sides, 2, mat(HORN_TIP, 0.45), tip_from)


def claw(base, middle, tip, r):
    tube([(*base, r), (*middle, r * 0.7), (*tip, 0.2)], mat(HORN, 0.45), 6, 2, mat(HORN_TIP, 0.4), 0.5)


def limb(points, steps=5, flat=(1, 1, 1)):
    """Kaslı uzuv: (x, f, z, yarıçap) noktaları arasını `blob` için kürelerle doldurur."""
    return [(x * K, -f * K, z * K, r * K, flat) for x, f, z, r in spline(points, steps)]


def lump(x, f, z, r, scale=(1, 1, 1)):
    return (x * K, -f * K, z * K, r * K, scale)


# --- Pullar -------------------------------------------------------------------------------------

def surface(o):
    """Gövdenin değiştiricileri uygulanmış yüzeyi, ışın atmak için."""
    graph = bpy.context.evaluated_depsgraph_get()
    done = o.evaluated_get(graph)
    data = done.to_mesh()
    verts = [o.matrix_world @ v.co for v in data.vertices]
    tree = BVHTree.FromPolygons(verts, [tuple(p.vertices) for p in data.polygons])
    done.to_mesh_clear()
    return tree


def paint(o, tint):
    """Köşelerin rengi; `painted` malzemesi bunu okur."""
    layer = o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', [v for color in tint for v in (*color, 1)])


def shell(point, nu, nv, material, tint):
    """`point(u, v)` ile tarif edilen açık yüzey (u ve v 0-1). `tint(u, v)`: `painted` için renk."""
    spots = [(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    verts = [point(u, v) for u, v in spots]
    faces = [(i * (nv + 1) + j, i * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j + 1, (i + 1) * (nv + 1) + j) for i in range(nu) for j in range(nv)]
    o = mesh(verts, faces, material, smooth=True)
    paint(o, [tint(u, v) for u, v in spots])
    return o


def shield(t):
    """Pulun `t` boyundaki yarı eni: dibi geniş, ucu yuvarlak sivri."""
    return (0.72 + 0.28 * min(1, t * 2.5)) * max(0.0, 1 - t ** 2.4) ** 0.72


def scale_at(where, normal, flow, size, color, lift=0.12, narrow=0.58, tree=None):
    """Tek pul: ortası kabarık, ucu `flow` yönünde kalkık kalkan. `tree` verilirse yüzeyin eğrisine oturur."""
    down = flow - normal * flow.dot(normal)
    if down.length < 0.05:
        return
    down.normalize()
    side = normal.cross(down)
    s = size * K

    def point(u, t):
        across = u * 2 - 1
        spot, slope = where + down * s * (1.24 * t - 0.54) + side * s * narrow * across * shield(t), normal
        if tree:
            near, bend, _, far = tree.find_nearest(spot)
            if far < s * 0.6:
                spot, slope = near, (bend + normal).normalized()
        round_off = 1 - across * across
        height = -0.03 + lift * (0.25 + 1.05 * t) * (0.45 + 0.55 * round_off) + 0.1 * round_off * math.sin(math.pi * min(1, t * 1.1)) + 0.035 * max(0, 1 - abs(across) * 5) * (1 - t)
        return spot + slope * s * height

    dark, light = [c * 0.5 for c in color], [min(1, c * 1.45 + 0.012) for c in color]

    def tint(u, t):
        rim = max(abs(u * 2 - 1) ** 5, t ** 7)
        return mix(mix(dark, color, t * 2.4), light, rim * 0.75 * min(1, t * 2))

    shell(point, 8, 9, painted(0.5), tint)


def shingles(tree, axis, around, seed=1, keep=None, reach=1.6):
    """Uzvu kiremit gibi kaplayan pullar. `axis`: içinden geçen (x, f, z, yarıçap) çizgisi; pulların ucu çizginin
    sonuna bakar. `around`: bir sıradaki pul sayısı. `keep(x, f, z, yön)` yanlışsa o pul konmaz."""
    rnd = random.Random(seed)
    tones = [kit._srgb(c) for c in PLATE]
    line = spline(axis, 30)
    gone, wait, row = 0.0, 0.0, 0
    side = None
    for i in range(1, len(line) - 1):
        here = at(*line[i][:3])
        gone += (here - at(*line[i - 1][:3])).length / K
        if gone < wait:
            continue
        r = line[i][3]
        size = math.tau * r / around * 1.02
        wait, row = gone + size * 0.62, row + 1
        ahead = (at(*line[i + 1][:3]) - at(*line[i - 1][:3])).normalized()
        side = ahead.orthogonal() if side is None else side
        side = (side - ahead * side.dot(ahead)).normalized()
        up = ahead.cross(side)
        for j in range(around):
            a = math.tau * (j + 0.5 * (row % 2)) / around
            out = side * math.cos(a) + up * math.sin(a)
            hit, normal, _, far = tree.ray_cast(here, out)
            if hit is None or far > r * K * reach or normal.dot(out) < 0.4:
                continue
            if keep and not keep(hit.x / K, -hit.y / K, hit.z / K, normal):
                continue
            scale_at(hit, normal, ahead, size, tones[(row % 2) * 2 if rnd.random() < 0.8 else 1], tree=tree)


def ridge(spots, color, tip=None):
    """Sırttaki üst üste binen plakalar. Yer: (orta, dışa yön, kuyruğa yön, genişlik, boy, dikenin boyu)."""
    tone = kit._srgb(color)
    dark, light = [c * 0.45 for c in tone], [min(1, c * 1.3 + 0.01) for c in tone]
    for where, out, back, width, length, thorn in spots:
        side = out.cross(back).normalized()
        w, l, h = width * K, length * K, thorn * K

        def point(u, t):
            across = u * 2 - 1
            high = h * (0.12 + 0.45 * t ** 1.5) * (1 - across * across) + h * 0.3 * math.sin(math.pi * t) * (1 - abs(across)) ** 0.8
            return where + back * l * (1.08 * t - 0.5) + side * w * 1.05 * across * shield(t) + out * (high - w * 0.42 * across * across - K)

        shell(point, 10, 10, painted(0.5), lambda u, t: mix(mix(dark, tone, t * 2), light, max(abs(u * 2 - 1) ** 5, (1 - abs(u * 2 - 1)) ** 6) * t))
        if tip and thorn > 8:
            foot = where + back * l * 0.1 + out * h * 0.2
            top = where + back * l * 0.75 + out * h * 1.15
            p, q = (foot.x / K, -foot.y / K, foot.z / K), (top.x / K, -top.y / K, top.z / K)
            spike(p, q, min(width * 0.34, thorn * 0.42), tuple(v * 3 for v in (out.x, -out.y, out.z)), 4, tip_from=0.8)


# --- Gövde --------------------------------------------------------------------------------------

def _limbs():
    """Gövde, kollar ve bacaklar; tek yumuşak et."""
    parts = limb([(0, -30, 192, 50), (0, 0, 226, 47), (0, 24, 264, 58), (0, 46, 308, 72), (0, 52, 342, 60),
                  (0, 78, 372, 47), (0, 104, 398, 40), (0, 122, 418, 35)])
    parts += limb([(0, -30, 192, 50), (0, -70, 178, 47), (0, -92, 166, 42)], 4)
    for s in (-1, 1):
        parts += [lump(s * 34, 74, 318, 42, (1, 0.8, 0.9)), lump(s * 52, 26, 346, 40, (1.05, 1, 0.8)), lump(s * 46, 24, 292, 38, (0.9, 1, 1.15))]
        # Omuz, kol, el
        parts += [lump(s * 90, 32, 318, 44, (1, 1.05, 1.05))]
        parts += limb([(s * 100, 26, 298, 34), (s * 118, 6, 262, 28), (s * 132, -6, 236, 25), (s * 137, 12, 208, 29),
                       (s * 140, 38, 172, 22), (s * 140, 52, 152, 17)], 4)
        parts += [lump(s * 139, 62, 138, 20, (1.05, 0.9, 0.95))]
        # Uyluk, baldır, ayak
        parts += limb([(s * 42, -24, 188, 45), (s * 62, -4, 160, 45), (s * 80, 20, 122, 34), (s * 86, 4, 94, 26),
                       (s * 90, -30, 66, 21), (s * 94, -16, 40, 19), (s * 98, 6, 22, 21)], 4)
        parts += [lump(s * 100, 18, 15, 21, (1.25, 1.2, 0.72))]
    return blob(parts, skin(), 0.0125)


def _armor(tree):
    """Pullar paftadaki gibi yalnızca sırtta, omuzda, ön kolda, uylukta ve baldırda; aradaki kaslar düz deridir."""
    shingles(tree, [(0, 122, 418, 36), (0, 104, 398, 40), (0, 78, 372, 47), (0, 50, 340, 62), (0, 40, 306, 72), (0, 20, 264, 62),
                    (0, 0, 228, 50), (0, -30, 190, 52), (0, -60, 180, 50)], 20, 2,
             lambda x, f, z, n: n.y > (-0.35 if z > 356 else 0.12) and abs(x) < 78)
    for s in (-1, 1):
        shingles(tree, [(s * 60, 30, 372, 38), (s * 86, 32, 334, 45), (s * 104, 18, 288, 37), (s * 112, 10, 270, 32)], 14, 3 + s,
                 lambda x, f, z, n: abs(x) > 64 and n.x * s > -0.1)
        shingles(tree, [(s * 128, -10, 244, 28), (s * 137, 12, 208, 29), (s * 140, 38, 172, 22), (s * 140, 54, 150, 17)], 10, 5 + s,
                 lambda x, f, z, n: n.x * s > 0.05 or n.y < -0.5)
        shingles(tree, [(s * 42, -26, 198, 47), (s * 60, -8, 168, 46), (s * 80, 20, 124, 35), (s * 84, 12, 108, 29)], 14, 7 + s,
                 lambda x, f, z, n: abs(x) > 40 and (n.x * s > 0.2 or n.y < -0.72))
        shingles(tree, [(s * 86, 8, 104, 30), (s * 90, -26, 68, 21), (s * 94, -16, 40, 19), (s * 96, -6, 30, 19)], 9, 9 + s,
                 lambda x, f, z, n: n.y < -0.2)


def _front_plates(tree):
    """Göğüsten kasıklara inen, ortası sırtlı tan plakalar. Yeri gövdeye önden ışın atılarak bulunur."""
    rows = [(404, 21), (386, 30), (366, 42), (342, 57), (316, 64), (290, 60), (265, 53), (241, 46), (218, 40), (196, 34), (175, 26), (156, 17)]
    deep, tone, light = kit._srgb(CHEST[2]), kit._srgb(CHEST[0]), kit._srgb(CHEST[1])
    dark = [c * 0.42 for c in deep]
    for row, ((top, w0), (low, w1)) in enumerate(zip(rows, rows[1:])):
        for s in (-1, 1):
            # Plakanın yandan görünüşü: üstte gövdeye gömülü, altta dudak gibi kalkık.
            side = [(top + 5, w0 * 0.96, 1.0), ((top + low) / 2, (w0 + w1) / 2, 4.4), (low - 1, w1, 6.2), (low - 5, w1 * 0.98, 3.4)]
            profile = spline(side, 5)

            def point(v, u):
                z, w, push = profile[round(v * (len(profile) - 1))]
                # Plakaların altı ortada sivrilir.
                hit, normal, _, _ = tree.ray_cast(at(s * u * w, 400, z - (1 - u) * 9), Vector((0, 1, 0)))
                bulge = push * (1 - 0.75 * u ** 3) + 2 * max(0, 1 - u * 3)
                return hit + (normal * 0.5 + Vector((0, -0.6, 0))) * bulge * K - normal * (K * 3 * max(0, u * 3 - 2))

            def tint(v, u):
                grain = 0.16 * noise.noise(Vector((u * 5 * s, v * 9, row * 3.1)))
                body = mix(mix(dark, tone, v * 2.6), light, (v - 0.35) * 1.3 + grain)
                return mix(mix(body, deep, (u - 0.6) * 2), dark, (v - 0.86) * 5)

            shell(point, len(profile) - 1, 16, painted(0.55), tint)
    # Kaburgaların arasından sızan lav
    glow = mat(LAVA, 0.5, emit=1.7)
    for s in (-1, 1):
        for z, start, end in ((276, 50, 68), (259, 49, 72), (242, 48, 74), (226, 47, 72)):
            line = []
            for t in range(6):
                a = math.radians(start + (end - start) * t / 5)
                hit, normal, _, _ = tree.ray_cast(at(0, 20, z + t * 2.6 + (3 if t % 2 else 0)), Vector((s * math.sin(a), -math.cos(a), 0)))
                hit += normal * K * 0.8
                line.append((hit.x / K, -hit.y / K, hit.z / K, 4 * math.sin(math.pi * (t + 0.7) / 6.4)))
            tube(line, glow, 4, 1)


def _spine(tree):
    """Enseden kuyruk dibine inen sırt plakaları."""
    line = spline([(120, 424), (100, 398), (72, 372), (44, 342), (26, 304), (6, 262), (-18, 224), (-52, 196), (-92, 172)], 6)
    spots, gone, last = [], 0.0, None
    for i, (f, z) in enumerate(line[:-1]):
        g, y = line[i + 1]
        back = Vector((0, -(g - f), y - z)).normalized()
        out = Vector((0, back.z, -back.y))
        if out.y < 0:
            out = -out
        gone += math.hypot(g - f, y - z)
        if last is not None and gone - last < 25:
            continue
        last = gone
        hit, normal, _, _ = tree.ray_cast(at(0, f, z) + out * 160 * K, -out)
        if hit:
            t = i / len(line)
            swell = math.sin(math.pi * min(1, 0.12 + t))
            spots.append((hit + out * K, out, back, 21 + 15 * swell, 46, 17 + 10 * swell))
    ridge(spots, RIDGE, True)


def _hands_and_feet(s):
    flesh = skin()
    for j in (-1, 0, 1, 2):
        x, f = s * (134 + j * 9), 70 - abs(j - 0.5) * 3
        dx = s * (j - 0.5) * 4
        tube([(x, f - 6, 138, 9), (x + dx, f + 16, 126, 8.6), (x + dx * 1.6, f + 24, 108, 7)], flesh, 6, 2)
        claw((x + dx * 1.6, f + 23, 114), (x + dx * 2.1, f + 30, 92), (x + dx * 2, f + 24, 62), 7.6)
    tube([(s * 120, 58, 144, 8.5), (s * 106, 74, 134, 7.6), (s * 102, 84, 120, 6.4)], flesh, 6, 2)
    claw((s * 102, 83, 125), (s * 98, 92, 106), (s * 103, 92, 80), 7)
    for angle in (-24, 6, 36):
        a = math.radians(angle) * s
        dx, df = math.sin(a), math.cos(a)
        x, f = s * 100 + dx * 12, 22 + df * 6
        tube([(x, f, 15, 13), (x + dx * 20, f + df * 20, 16, 11.5), (x + dx * 34, f + df * 34, 10, 9)], flesh, 6, 2)
        claw((x + dx * 30, f + df * 30, 12), (x + dx * 48, f + df * 48, 14), (x + dx * 66, f + df * 66, 1), 9.5)
    claw((s * 95, -18, 18), (s * 94, -32, 16), (s * 94, -44, 2), 7)


def _arm_spikes(s):
    for base, tip, r in (
        # Omuz
        ((s * 104, 22, 346), (s * 128, 2, 372), 9), ((s * 116, 32, 332), (s * 143, 20, 350), 8), ((s * 88, 14, 356), (s * 104, -12, 384), 8),
        # Dirsek ve ön kolun dışı
        ((s * 140, -24, 240), (s * 160, -66, 288), 12), ((s * 148, -14, 226), (s * 176, -46, 262), 11), ((s * 156, 0, 208), (s * 186, -24, 236), 10),
        ((s * 156, 20, 188), (s * 182, 4, 210), 8), ((s * 130, -28, 226), (s * 138, -72, 252), 10),
        # Diz ve topuk
        ((s * 92, 48, 128), (s * 104, 70, 146), 9), ((s * 92, -46, 72), (s * 98, -76, 92), 9)):
        spike(base, tip, r, (s * 3, -3, -4))


def _torso():
    tree = surface(_limbs())
    _armor(tree)
    _front_plates(tree)
    _spine(tree)
    for s in (-1, 1):
        _hands_and_feet(s)
        _arm_spikes(s)


# --- Kuyruk -------------------------------------------------------------------------------------

TAIL = [(0, -50, 178, 38), (6, -112, 144, 40), (26, -164, 104, 34), (68, -202, 74, 28), (122, -210, 60, 23.5), (176, -192, 64, 19),
        (222, -160, 88, 15), (254, -134, 128, 11.5), (268, -122, 178, 8)]


def _tail():
    line = spline(TAIL, 6)
    blob([lump(x, f, z, r) for x, f, z, r in spline(TAIL, 9)], skin(), 0.0125)
    glow = mat(LAVA, 0.5, emit=1.7)
    spots, gone, last, count = [], 0.0, -30.0, 0
    for i in range(1, len(line) - 1):
        here, ahead = at(*line[i][:3]), (at(*line[i + 1][:3]) - at(*line[i - 1][:3])).normalized()
        gone += (here - at(*line[i - 1][:3])).length / K
        r = line[i][3]
        if gone - last < 11 + r * 0.5:
            continue
        last = gone
        count += 1
        up = (Vector((0, 0, 1)) - ahead * ahead.z).normalized()
        side = ahead.cross(up)
        spots.append((here + up * r * K * 0.98, up, ahead, r * 0.72, 14 + r * 0.55, 8 + r * 0.42))
        for s in (-1, 1):
            lean = (up * 0.45 + side * s).normalized()
            scale_at(here + lean * r * K * 0.99, lean, ahead, 9 + r * 0.42, kit._srgb(PLATE[1 + count % 2]), 0.14, 0.66)
            lean = (side * s - up * 0.25).normalized()
            scale_at(here + lean * r * K * 0.99, lean, ahead, 9 + r * 0.36, kit._srgb(PLATE[count % 3]), 0.14, 0.66)
        if count in (3, 5, 7, 9):
            for s in (-1, 1):
                a, b = here + (side * s * 0.99 + up * 0.32) * r * K, here + (side * s * 0.96 - up * 0.3) * r * K + ahead * 6 * K
                tube([(a.x / K, -a.y / K, a.z / K, 0.8), (*((a.x + b.x) / 2 / K, -(a.y + b.y) / 2 / K, (a.z + b.z) / 2 / K), 2.3), (b.x / K, -b.y / K, b.z / K, 0.8)], glow, 4, 1)
    ridge(spots, RIDGE, True)
    # Uçtaki bıçak ve yan dikenler
    spike((267, -123, 172), (252, -140, 250), 11, (10, 4, 2), 6)
    for (x, f, z), (dx, df, dz) in (((266, -122, 160), (30, 10, 22)), ((262, -130, 158), (-22, -20, 28)), ((256, -132, 128), (32, 4, 12)),
                                    ((248, -140, 126), (-20, -24, 22)), ((226, -158, 88), (26, -10, -2)), ((218, -166, 94), (-10, -24, 24))):
        spike((x, f, z), (x + dx, f + df, z + dz), 7.5)


# --- Baş ----------------------------------------------------------------------------------------

HINGE = (0, 132, 408)
# Uygulamada kamera yukarıdan ve uzaktan bakar; yüz seçilsin diye baş paftadakinden biraz kalkık ve büyük.
NOD = math.radians(12)
BIG = 1.22


def _posed(draw):
    """`draw` başı kendi ekseninde (menteşe sıfırda, burun öne) çizer; buradan yerine taşınır."""
    before = set(bpy.data.objects)
    draw()
    place = at(*HINGE)
    apply(before, Matrix.Translation(place) @ Matrix.Rotation(-NOD, 4, 'X') @ Matrix.Scale(BIG, 4))


def _skull():
    flesh = skin(scale=16)
    parts = [lump(0, -10, 20, 34, (1.02, 1.05, 0.88)), lump(0, 14, 20, 27, (1.08, 1, 0.85))]
    parts += [lump(x, f, z, r, (1.12, 1, 0.74)) for x, f, z, r in spline([(0, 20, 14, 26), (0, 46, 9, 20), (0, 70, 6, 16), (0, 84, 3, 12)], 4)]
    parts += [lump(0, -30, 6, 30, (1, 1, 0.95))]
    for s in (-1, 1):
        parts += [lump(s * 9, 82, 13, 6), lump(s * 23, 0, 0, 16), lump(s * 14, 58, -2, 8), lump(s * 18, 36, 0, 9), lump(s * 10, 78, -3, 7)]
        parts += [lump(x, f, z, r) for x, f, z, r in spline([(s * 29, -2, 32, 7.5), (s * 21, 24, 33, 6.5), (s * 9, 44, 25, 5)], 4)]
    tree = surface(blob(parts, flesh, 0.0085))
    shingles(tree, [(0, 52, 14, 20), (0, 34, 16, 25), (0, 12, 19, 30), (0, -12, 18, 36), (0, -40, 8, 32), (0, -52, 4, 30)], 14, 9,
             lambda x, f, z, n: z > 2 and not (10 < f < 46 and abs(x) > 11), 1.8)
    ink = mat('#2A0E12', 0.5)
    for s in (-1, 1):
        # Büyük boynuzlar: önden bakınca lir biçiminde açılıp uçta kapanır.
        tube([(s * 20, -12, 38, 13.5), (s * 34, -26, 54, 12.5), (s * 46, -42, 72, 10.5), (s * 49, -53, 92, 7.5), (s * 43, -56, 111, 4), (s * 36, -52, 124, 0.2)],
             mat(HORN, 0.5), 8, 3, mat(HORN_TIP, 0.45), 0.72, mat(HORN_RING, 0.55))
        for base, middle, tip, r in (((s * 30, -14, 24), (s * 50, -34, 34), (s * 62, -58, 54), 9), ((s * 32, -8, 8), (s * 52, -26, 8), (s * 68, -46, 18), 8),
                                     ((s * 28, -4, -8), (s * 44, -20, -16), (s * 56, -38, -14), 7), ((s * 22, 2, 38), (s * 28, -8, 52), (s * 32, -24, 64), 6)):
            tube([(*base, r), (*middle, r * 0.7), (*tip, 0.2)], mat(HORN, 0.5), 6, 3, mat(HORN_TIP, 0.45), 0.6, mat(HORN_RING, 0.55))
        # Kaş dikenleri, burun delikleri
        spike((s * 26, 6, 38), (s * 34, -8, 50), 6)
        ball(s * 8.5 * K, -87 * K, 11 * K, 3.4 * K, ink, (1, 0.7, 0.8), 1)
        for i, (x, f, z, h) in enumerate(((9, 84, -5, 12), (13, 72, -6, 9), (15.5, 62, -7, 14), (18, 50, -7, 9), (20, 39, -7, 10), (22, 28, -7, 8))):
            tube([(s * x, f, z + 3, 3.4), (s * x, f + 0.6, z - h * 0.5, 2.6), (s * x * 0.96, f - 1, z - h, 0.2)], mat('#F4E7C6', 0.35), 5, 1)
    for f, z, h in ((30, 36, 11), (12, 44, 15), (-8, 50, 18), (-28, 46, 17)):
        spike((0, f, z), (0, f - 15, z + h), 7.5, (0, 0, 3))
    ridge([(at(0, f, z), Vector((0, 0.1, 1)).normalized(), Vector((0, 1, 0)), 7, 15, 5) for f, z in ((52, 22), (40, 27))], PLATE[0])


def _jaw():
    flesh = skin(scale=16)
    drop = Matrix.Rotation(math.radians(33), 4, 'X')
    before = set(bpy.data.objects)
    parts = [lump(x, f, z, r, (1.18, 1, 0.62)) for x, f, z, r in spline([(0, -6, -12, 21), (0, 20, -13, 19), (0, 46, -12, 15), (0, 70, -10, 11)], 4)]
    parts += [lump(s * 21, -2, -6, 12) for s in (-1, 1)]
    blob(parts, flesh, 0.0085)
    ball(0, -34 * K, -3.5 * K, 15 * K, mat('#5A1420', 0.6), (0.92, 2.2, 0.32), 2)
    tube([(0, 6, 2, 8), (0, 34, 4, 7.5), (0, 56, 7, 5), (0, 68, 12, 1)], mat('#C4433C', 0.5), 6, 2)
    for s in (-1, 1):
        for x, f, h in ((8, 72, 14), (12, 61, 9), (15, 50, 11), (17.5, 39, 8), (19.5, 28, 8)):
            tube([(s * x, f, -6, 3.4), (s * x, f, -6 + h * 0.6, 2.4), (s * x * 0.95, f - 1, -5 + h, 0.2)], mat('#F4E7C6', 0.35), 5, 1)
        for x, f, dx, r in ((22, 8, 13, 7), (19, 30, 10, 6), (14, 50, 7, 5)):
            spike((s * x, f, -14), (s * (x + dx), f - 14, -26), r)
    spike((0, 62, -14), (0, 60, -38), 7)
    spike((0, 44, -18), (0, 36, -38), 6)
    apply(before, drop)


def _flame():
    """Boğazdan dışarı taşan ateş; kendi ışığıyla yanar."""
    for color, edge, glow, points in (
        ('#FF7A1E', '#E8391A', 1.5, [(0, 4, -8, 12), (0, 30, -16, 14), (0, 54, -27, 9), (0, 82, -38, 0.4)]),
        ('#FFB02E', '#FF7A1E', 1.9, [(0, 6, -4, 10), (0, 36, -11, 11.5), (0, 62, -20, 6.5), (0, 92, -26, 0.4)]),
        ('#FFE98F', '#FFB02E', 2.3, [(0, 14, 0, 8), (0, 42, -7, 8.5), (0, 66, -13, 4), (0, 84, -16, 0.4)])):
        tube(points, flame(color, edge, glow), 8, 3)
    for s in (-1, 1):
        tube([(s * 7, 24, -13, 7), (s * 11, 50, -22, 5), (s * 14, 74, -22, 0.4)], flame('#FF8F24', '#E8391A', 1.6), 6, 2)


def _eyes(closed):
    for s in (-1, 1):
        eye, look = Vector((s * 19 * K, -31 * K, 21 * K)), Vector((s * 0.52, -0.84, 0.16)).normalized()
        if closed:
            ball(*eye, 9.6 * K, skin(scale=16), (0.95, 1, 0.95), 2)
            tube([(s * 29, 28, 17, 1.2), (s * 25, 39, 15.5, 1.9), (s * 15, 42, 15, 1.2)], mat('#2A0E12', 0.5), 4, 2)
        else:
            ball(*eye, 9.4 * K, mat('#FFB52B', 0.3, emit=1.2), (0.95, 1, 0.95), 2)
            ball(*(eye + look * 7 * K), 5.2 * K, mat('#2A0A08', 0.3), (0.42, 0.62, 1.3), 2, rot=(0, 0, s * 0.5))
            ball(*(eye + look * 9 * K + Vector((s * 2.6 * K, 0, 2.6 * K))), 1.7 * K, mat('#FFFFFF', 0.2, emit=0.8), detail=1)
            # Çatık kaş: gözün üstünü burna doğru inerek örter.
            ball(*(eye + Vector((-s * 0.4 * K, -2 * K, 8.4 * K))), 11.5 * K, skin(scale=16), (1.12, 1.08, 0.46), 2, rot=(0.1, -s * 0.46, 0))


# --- Kanatlar -----------------------------------------------------------------------------------

ROOT = (50, 6, 352)
ELBOW, WRIST = (132, -62, 432), (92, 8, 580)
FINGERS = [
    [(*WRIST, 10), (116, -36, 690, 8.5), (166, -108, 790, 7), (222, -186, 834, 5)],
    [(*WRIST, 9), (150, -72, 654, 7.5), (222, -172, 672, 6), (272, -256, 652, 4)],
    [(*WRIST, 9), (142, -72, 588, 7.5), (200, -168, 542, 6), (240, -238, 468, 4)],
    [(*WRIST, 9), (112, -50, 520, 7.5), (146, -112, 432, 6), (174, -156, 334, 4)],
]
TIPS = [(272, -248, 838), (296, -300, 640), (256, -262, 438), (180, -170, 304)]
FLANK = [(*WRIST, 0), (*ELBOW, 0), (62, -30, 372, 0), (52, -58, 262, 0)]


def _along(line, t):
    i = min(int(t * (len(line) - 1)), len(line) - 2)
    k = t * (len(line) - 1) - i
    return Vector(line[i][:3]).lerp(Vector(line[i + 1][:3]), k)


def _membrane(a, b, s, seed, belly, scallop):
    """İki kemik arasındaki yıpranmış zar: ortası şişkin, kenarı kavisli ve yırtık."""
    rnd = random.Random(seed)
    tears = [(rnd.randrange(2, 8) / 9, rnd.uniform(0.05, 0.12), rnd.uniform(0.045, 0.1)) for _ in range(3)]
    a, b = spline([p[:3] for p in a], 8), spline([p[:3] for p in b], 8)
    normal = (_along(a, 1) - _along(a, 0)).cross(_along(b, 1) - _along(b, 0)).normalized()
    if normal.y > 0:
        normal = -normal
    dark, middle, light = (kit._srgb(c) for c in MEMBRANE)

    def edge(u):
        worn = 0.012 * noise.noise(Vector((u * 38, seed, 0))) * math.sin(math.pi * u)
        return 1 - scallop * math.sin(math.pi * u) ** 0.75 - max(max(0, 1 - abs(u - c) / w) * d for c, d, w in tears) + worn

    def point(u, v):
        v = max(0.02, edge(u) * v)
        p = _along(a, v).lerp(_along(b, v), u) + normal * belly * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 0.85) * 0.9)
        return at(s * p.x, p.y, p.z)

    def tint(u, v):
        span = math.sin(math.pi * u) * min(1, v * 1.7)
        streak = 0.3 * noise.noise(Vector((u * 9, v * 1.2, seed))) + 0.22 * noise.noise(Vector((u * 34, v * 2.5, seed + 5)))
        shade = span * 1.25 - 0.3 * max(0, v - 0.75) * 4 + streak
        return mix(dark, middle, shade * 1.5) if shade < 0.66 else mix(middle, light, (shade - 0.66) * 2.2)

    o = shell(point, 72, 36, painted(), tint)
    thick = o.modifiers.new('s', 'SOLIDIFY')
    thick.thickness, thick.offset = 2.6 * K, 0
    # Zardaki lav damarı: köşeden köşeye zikzak çizer.
    i, vein = 4 + rnd.choice((-1, 0, 1)), []
    for j in range(2, 5):
        v = point(i / 9, j / 5)
        vein.append((v.x / K, -v.y / K, v.z / K, 2.1 if j < 4 else 0.6))
        i = min(7, max(2, i + rnd.choice((-1, 1))))
    tube(vein, mat('#F0813A', 0.6, emit=0.5), 4, 1)


def _wing(s):
    bone, flesh = skin((BONE, '#74272E', '#833133'), 12), skin()

    def mirrored(points):
        return [(s * x, f, z, r) for x, f, z, r in points]

    lines = [*FINGERS, FLANK]
    for i, (a, b) in enumerate(zip(lines, lines[1:])):
        _membrane(a, b, s, 11 + i, (14, 16, 16, 12)[i], (0.2, 0.24, 0.22, 0.2)[i])
    tube(mirrored([(*ROOT, 24), (90, -30, 384, 21), (*ELBOW, 15)]), flesh, 8, 3)
    tube(mirrored([(*ELBOW, 16), (118, -34, 500, 14.5), (*WRIST, 12)]), flesh, 8, 3)
    ball(*at(s * ELBOW[0], *ELBOW[1:]), 17 * K, flesh, detail=2)
    ball(*at(s * WRIST[0], *WRIST[1:]), 15 * K, flesh, detail=2)
    for line, tip in zip(FINGERS, TIPS):
        tube(mirrored(line), bone, 6, 3)
        x, f, z, r = line[-1]
        px, pf, pz, _ = line[-2]
        lead = ((x - px) * 0.12, (f - pf) * 0.12, (z - pz) * 0.12)
        claw((s * (x - lead[0]), f - lead[1], z - lead[2]), (s * (x + lead[0] * 2), f + lead[1] * 2, z + lead[2] * 2 + 3), (s * tip[0], tip[1], tip[2]), 6.5)
    # Bilekteki baş parmak pençesi ve ön kenardaki dikenler
    claw((s * 90, 14, 584), (s * 76, 34, 604), (s * 68, 40, 642), 12)
    claw((s * 98, 6, 566), (s * 80, 26, 562), (s * 64, 38, 574), 8)
    for base, tip, r in (((104, -14, 640), (92, 6, 676), 8), ((124, -44, 706), (112, -26, 744), 8), ((146, -78, 756), (136, -62, 788), 7),
                         ((126, -46, 470), (142, -22, 498), 8), ((134, -66, 430), (164, -84, 452), 10)):
        spike((s * base[0], *base[1:]), (s * tip[0], *tip[1:]), r)


# Dönen parçalar, `dragon.DRAGON` ile aynı düzende: (ad, çizim, eklem).
_HEAD_AT, _TAIL_AT = tuple(at(*HINGE)), tuple(at(*TAIL[0][:3]))
TITAN = [('body', _torso, (0, 0, 0)), ('tail', _tail, _TAIL_AT),
         ('head', lambda: _posed(_skull), _HEAD_AT), ('jaw', lambda: _posed(_jaw), _HEAD_AT), ('fire', lambda: _posed(_flame), _HEAD_AT),
         ('eyes_open', lambda: _posed(lambda: _eyes(False)), _HEAD_AT), ('eyes_closed', lambda: _posed(lambda: _eyes(True)), _HEAD_AT),
         ('wing_l', lambda: _wing(-1), tuple(at(-ROOT[0], *ROOT[1:]))), ('wing_r', lambda: _wing(1), tuple(at(*ROOT)))]
