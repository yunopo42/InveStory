"""Harcama binalarının yıpranmış hâlleri.

Bütçe harcandıkça bina 5. seviyeden 1. seviyeye iner. Her hâl aynı sağlam binadan çıkar: kiremitler eksilir,
duvarlar çatlar, pencereler tahtayla kapanır, renkler solar. Parçalar `kit.tag` ile konan adlarından tanınır.
Her parçanın şansı bellidir: bir seviyede düşen kiremit ya da giden at, daha düşük seviyede geri gelmez.
"""
import math
import random
import bpy  # bmesh ve mathutils'ten önce yüklenmeli
from mathutils import Matrix, Vector
from bake import VIEW
from kit import ball, box, cyl, mat, mesh
from parts import STONE_D, WOOD, WOOD_D, WOOD_L, beam

RIGHT = Vector((math.sqrt(0.5), math.sqrt(0.5), 0))
UP = VIEW.cross(RIGHT)
DARK, BRICK, GRIME = '#3A302B', '#A8704F', '#8B8272'

# Sırayla 4., 3., 2. ve 1. seviye.
FADE = (0.14, 0.3, 0.48, 0.66)  # Rengin tozlu griye kayması
SHADE = (0.03, 0.08, 0.15, 0.24)  # Kararma
HOLES = (1, 2, 3, 5)  # Çatı başına açılan delik
WIDTH = (0.5, 0.8, 1.05, 1.3)  # Deliğin genişliği
LOOSE = (0.04, 0.08, 0.13, 0.2)  # Tek tek düşen kiremit
SLID = (0.06, 0.12, 0.2, 0.26)  # Yerinden oynayan kiremit
CRACKS = (1, 2, 4, 5)  # Duvar başına çatlak
PATCHES = (0, 1, 2, 3)  # Duvar başına dökülen sıva
BROKEN = (0.15, 0.4, 0.75, 1.0)  # Kararan ya da tahtayla kapanan pencere
TORN = (0.1, 0.28, 0.45, 0.65)  # Yırtılan tente ve çadır parçası
GONE = (0.1, 0.3, 0.55, 0.8)  # Kaybolan eşya ve bitki
TIPPED = (0.1, 0.3, 0.5, 0.7)  # Kalanlardan devrilen
LITTER = (5, 12, 22, 34)  # Yere saçılan parça
LEAN = (0.0, 0.015, 0.04, 0.075)  # Binanın yana yatması
SAG = (0.0, 0.015, 0.04, 0.09)  # Basılması


def _luck(o, about):
    """Nesnenin (birlikte çizilenlerin) seviyeye göre değişmeyen 0-1 arası şansı."""
    return random.Random(f"{o['part']}/{o['of']}/{about}").random()


def _with(part):
    return [o for o in bpy.data.objects if o.get('part') == part]


def _groups(part):
    groups = {}
    for o in _with(part):
        groups.setdefault(o['of'], []).append(o)
    return list(groups.values())


def _drop(objects):
    for o in objects:
        bpy.data.objects.remove(o)


def _color(o):
    r, g, b, _ = o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
    return Vector((r, g, b))


def _bounds(objects):
    points = [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
    return [Vector(f(p[i] for p in points) for i in range(3)) for f in (min, max)]


def _move(objects, matrix):
    for o in objects:
        o.matrix_world = matrix @ o.matrix_world


def _look(point):
    """Kameranın bu noktanın olduğu yerde gördüğü nesne ve yüzeydeki yeri."""
    graph = bpy.context.evaluated_depsgraph_get()
    hit, at, _, _, o, _ = bpy.context.scene.ray_cast(graph, point + VIEW * 12, -VIEW)
    return (o.original, at) if hit else (None, None)


def _on(o, point):
    seen, at = _look(point)
    return at + VIEW * 0.008 if seen == o else None


def _roofs(rnd, n):
    fallen = []
    for attic in _with('attic'):
        # Kiremitlerin altı: karanlık tavan arası ve mertekler
        inner = attic.data.copy()
        verts = [v.co.copy() for v in inner.vertices]
        a, h = verts[3].x, verts[2].z
        b = verts[4].y
        under = mesh([v * 1.004 for v in verts], [(0, 3, 5, 2), (1, 2, 5, 4)], mat(DARK, 0.95))
        under.matrix_world = attic.matrix_world
        for i in range(max(3, round(a * 2 / 0.2)) + 1):
            u = -a + 0.03 + (2 * a - 0.06) * i / max(3, round(a * 2 / 0.2))
            for s in (-1, 1):
                rafter = beam((u, s * b, 0.004), (u, 0, h + 0.004), 0.03, mat(WOOD_L, 0.9))
                bpy.context.view_layer.update()
                rafter.matrix_world = attic.matrix_world @ rafter.matrix_world
    for tiles in _groups('tile'):
        seen = [o for o in tiles if (o.matrix_world.to_3x3() @ Vector((0, 0, 1))).dot(VIEW) > 0.1]
        reach = math.sqrt(len(seen)) * 0.032
        fixed = random.Random(tiles[0]['of'])  # Her seviyede aynı sıra
        chance = {o: (fixed.random(), fixed.random(), fixed.random()) for o in tiles}
        lost = {o for o in tiles if chance[o][0] < LOOSE[n]}
        centers = [fixed.choice(seen).matrix_world.translation.copy() for _ in range(max(HOLES))]
        for center in centers[: HOLES[n] if len(seen) > 20 else HOLES[n] // 2]:
            lost |= {o for o in tiles
                     if (o.matrix_world.translation - center).length < reach * WIDTH[n] * (0.8 + 0.4 * chance[o][1])}
        fallen += [_color(o) for o in lost]
        for o in tiles:
            if o in lost:
                continue
            if chance[o][2] < SLID[n]:
                turn = Matrix.Rotation(rnd.uniform(-0.4, 0.4), 4, 'Z') @ Matrix.Rotation(rnd.uniform(-0.12, 0.12), 4, 'Y')
                o.matrix_world = o.matrix_world @ Matrix.Translation((0, 0, 0.012)) @ turn
            if chance[o][2] > 1 - 0.09 * n:
                o['moss'] = True
        _drop(lost)
    for ring in _groups('cone'):
        if n >= 2:
            _drop(ring[-2:] if n == 2 else ring[-3:])
    return fallen


def _boards(o, rnd):
    """Pencereye çakılan iki tahta."""
    size = [max(c[i] for c in o.bound_box) - min(c[i] for c in o.bound_box) for i in range(3)]
    wide = 0 if size[0] > size[1] else 1
    out = Vector((0, -1, 0)) if wide == 0 else Vector((1, 0, 0))
    along = Vector((1, 0, 0)) if wide == 0 else Vector((0, 1, 0))
    w = size[wide] / 2 + 0.04
    for q in (-0.22, 0.24):
        tilt = rnd.uniform(-0.05, 0.05)
        z = size[2] * q
        ends = [along * s * w + Vector((0, 0, z + s * tilt)) + out * 0.05 for s in (-1, 1)]
        plank = beam(*ends, 0.05, mat(rnd.choice((WOOD_L, WOOD)), 0.9))
        plank.scale[1 if wide == 0 else 0] = 0.4
        bpy.context.view_layer.update()
        plank.matrix_world = o.matrix_world @ plank.matrix_world


def _windows(rnd, n):
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].get('group') == 'glass']:
        fixed = random.Random(o.name)
        if fixed.random() >= BROKEN[n]:
            continue
        o.data.materials[0] = mat(DARK, 0.9)
        if fixed.random() < 0.65:
            _boards(o, rnd)
    for o in _with('shutter'):
        if _luck(o, 'gone') < GONE[n] * 0.7:
            _drop([o])
        elif _luck(o, 'tipped') < TIPPED[n]:
            o.matrix_world = o.matrix_world @ Matrix.Rotation(rnd.uniform(-0.25, 0.25), 4, 'X' if o.dimensions.x < o.dimensions.y else 'Y')


def _ribbon(o, rnd, start, length):
    """Yüzeyde yukarıdan aşağıya inen çatlak."""
    at, angle, width = start, rnd.uniform(-2.2, -0.95), rnd.uniform(0.016, 0.026)
    steps = max(3, round(length / 0.055))
    edge = []
    for i in range(steps + 1):
        half = width * (1 - i / steps) ** 0.7 + 0.002
        pair = [_on(o, at + RIGHT * s * half) for s in (-1, 1)]
        if None in pair:
            break
        edge.append(pair)
        bend = angle + rnd.choice((-1, 1)) * rnd.uniform(0.3, 0.9)
        at = at + (RIGHT * math.cos(bend) + UP * math.sin(bend)) * 0.055
    if len(edge) > 2:
        mesh([p for pair in edge for p in pair], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(edge) - 1)], mat(DARK, 0.95))


def _patch(o, rnd, center, size, color):
    points = []
    for i in range(9):
        a, r = i * math.tau / 9, size * rnd.uniform(0.6, 1.1)
        points.append(_on(o, center + RIGHT * math.cos(a) * r * 1.2 + UP * math.sin(a) * r))
    if None not in points:
        mesh(points, [tuple(range(9))], mat(color, 0.95))


def _walls(rnd, n):
    for part, color in (('plaster', BRICK), ('stone', GRIME)):
        for o in _with(part):
            low, high = _bounds([o])
            area = (high.z - low.z) * ((high.x - low.x) + (high.y - low.y))
            if area < 0.2:
                continue
            for i in range(PATCHES[n] + CRACKS[n]):
                for _ in range(12):
                    p = Vector([rnd.uniform(low[k], high[k]) for k in range(3)])
                    seen, at = _look(p)
                    if seen == o:
                        if i < PATCHES[n]:
                            _patch(o, rnd, at, rnd.uniform(0.05, 0.1), color)
                        else:
                            _ribbon(o, rnd, at, rnd.uniform(0.15, 0.4))
                        break


def _things(rnd, n):
    for part in ('goods', 'plant', 'animal', 'fence'):
        for group in _groups(part):
            if _luck(group[0], 'gone') < GONE[n]:
                _drop(group)
            elif part != 'animal' and _luck(group[0], 'tipped') < TIPPED[n]:
                low, high = _bounds(group)
                base = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
                turn = min(0.3, 0.05 / (high.x - low.x)) if part == 'fence' else math.pi / 2
                axis = 'Y' if part == 'fence' else rnd.choice('XY')
                _move(group, Matrix.Translation(base) @ Matrix.Rotation(rnd.choice((-1, 1)) * turn, 4, axis) @ Matrix.Translation(-base))
                bpy.context.view_layer.update()
                _move(group, Matrix.Translation((0, 0, low.z - _bounds(group)[0].z)))
    for group in _groups('tree'):
        low, high = _bounds(group)
        trunk = min(group, key=lambda o: o.dimensions.x)
        if n < 2:
            # Yapraklar sararır
            for o in group:
                if n == 1 and o != trunk:
                    o.data.materials[0] = mat(rnd.choice(('#B5A24A', '#A89A45')), 0.9)
            continue
        # Yapraksız ağaç
        x, y, z = (low.x + high.x) / 2, (low.y + high.y) / 2, low.z
        _drop([o for o in group if o != trunk])
        tall = (high.z - low.z) * 0.8
        beam((x, y, z), (x + 0.02, y, z + tall * 0.75), 0.035, mat('#7A6450', 0.95))
        for k in range(5):
            a, q = k * 2.4, 0.4 + 0.08 * k
            beam((x + 0.01, y, z + tall * q), (x + 0.17 * math.cos(a), y + 0.17 * math.sin(a), z + tall * (q + 0.24)), 0.02, mat('#7A6450', 0.95))


def _cloth(rnd, n):
    for group in _groups('cloth'):
        fixed = random.Random(group[0]['of'])
        for o in group:
            if fixed.random() < TORN[n]:
                _drop([o])
            elif rnd.random() < TIPPED[n]:
                for v in o.data.vertices:
                    v.co.z -= rnd.uniform(0, 0.05)
    for panels in _groups('tent'):
        # Direk ve içerisi: yırtıktan görünür
        low, high = _bounds(panels)
        x, y = (low.x + high.x) / 2, (low.y + high.y) / 2
        cyl(x, y, low.z, 0.035, high.z - low.z - 0.05, mat(WOOD_D), sides=8)
        cyl(x, y, low.z - 0.02, (high.x - low.x) / 2 - 0.03, 0.03, mat('#6B5646', 0.95), sides=20)
        fixed = random.Random(panels[0]['of'])
        for o in panels:
            chance = fixed.random()
            center = sum((v.co for v in o.data.vertices), Vector()) / 4
            normal = o.data.polygons[0].normal
            if normal.dot(center - Vector((x, y, center.z))) < 0:
                normal = -normal
            if normal.dot(VIEW) < 0.05:
                continue
            # En tepedeki dar parçalar kalır, çadır direğe asılı durur.
            wide = max(o.dimensions.x, o.dimensions.y) > 0.12
            if wide and chance < TORN[n]:
                corners = [v.co.copy() for v in o.data.vertices]
                # Parça tümden kopmaz, bir kenarı sarkar.
                cut = rnd.uniform(0.25, 0.6)
                o.data.vertices[2].co = corners[1].lerp(corners[2], cut)
                o.data.vertices[3].co = corners[0].lerp(corners[3], cut * rnd.uniform(0.2, 0.9))
            elif wide and chance > 1 - 0.08 * n:
                u = Vector((-normal.y, normal.x, 0)).normalized()
                v = normal.cross(u)
                s = rnd.uniform(0.05, 0.075)
                mesh([center + normal * 0.008 + u * a * s + v * b * s for a, b in ((-1, -1), (1, -0.8), (0.9, 1), (-1.1, 0.9))],
                     [(0, 1, 2, 3)], mat(rnd.choice(('#7C8FA6', '#B39A62', '#8A7A6A')), 0.95))
    if n >= 2:
        _drop(_with('ring'))


def _ground(rnd, n, colors):
    """Yere düşen kiremit, tahta ve taş; aralarında biten otlar."""
    spots = []
    for _ in range(400):
        x, y = rnd.uniform(-1.0, 1.0), rnd.uniform(-1.0, 1.0)
        graph = bpy.context.evaluated_depsgraph_get()
        hit, at, *_ = bpy.context.scene.ray_cast(graph, Vector((x, y, 6)), Vector((0, 0, -1)))
        if hit and at.z < 0.065 and _look(at)[1] is not None and (_look(at)[1] - at).length < 0.05:
            spots.append(at.copy())
        if len(spots) >= LITTER[n]:
            break
    for i, p in enumerate(spots):
        x, y, z = p.x, p.y, 0.04
        kind = i % 5
        if kind in (0, 3) and colors:
            tile = box(x, y, z, 0.13, 0.1, 0.03, mat('#%02X%02X%02X' % tuple(_byte(c) for c in rnd.choice(colors)), 0.85), 0, rnd.uniform(0, 3))
            tile.rotation_euler.x = rnd.uniform(-0.25, 0.25)
        elif kind == 1:
            ball(x, y, z + 0.015, rnd.uniform(0.03, 0.055), mat(STONE_D, 0.95), (1.2, 1, 0.7), 1, False)
        elif kind == 2 and n >= 1:
            a, L = rnd.uniform(0, 3), rnd.uniform(0.1, 0.2)
            beam((x - L * math.cos(a), y - L * math.sin(a), z + 0.02), (x + L * math.cos(a), y + L * math.sin(a), z + rnd.uniform(0.02, 0.06)), 0.035, mat(rnd.choice((WOOD, WOOD_L)), 0.9))
        else:
            for k in range(5):
                a = k * 1.3
                blade = cyl(x + 0.03 * math.cos(a), y + 0.03 * math.sin(a), z, 0.012, rnd.uniform(0.07, 0.14), mat(rnd.choice(('#7F9A4C', '#97A65A', '#6C8A45')), 0.95), 0, 4, smooth=False)
                blade.rotation_euler = (0.3 * math.sin(a), 0.3 * math.cos(a), 0)


def _byte(c):
    c = c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
    return round(max(0, min(1, c)) * 255)


def _fade(n):
    """Renkler solar ve tozlanır."""
    faded = {}
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.data.materials:
            continue
        old = o.data.materials[0]
        if old.get('group') == 'lamp' and n >= 2:
            old = mat('#6B6257', 0.8)
        if old.get('group') != 'body':
            continue
        moss = bool(o.get('moss'))
        key = (old.name, moss)
        if key not in faded:
            new = old.copy()
            new['group'] = 'body'
            slot = new.node_tree.nodes['Principled BSDF'].inputs['Base Color']
            c = Vector(slot.default_value[:3])
            gray = Vector((1.06, 1.0, 0.86)) * (c.x * 0.3 + c.y * 0.59 + c.z * 0.11)
            c = c.lerp(gray, FADE[n]) * (1 - SHADE[n])
            if moss:
                c = c.lerp(Vector((0.16, 0.2, 0.07)), 0.55)
            slot.default_value = (*c, 1)
            faded[key] = new
        o.data.materials[0] = faded[key]


def _lean(n, side):
    """Bina bir yana yatar, biraz da basılır. Kayma nesne konumuna yazılamaz, köşelere işlenir."""
    shift = Matrix.Identity(4)
    shift[0][2] = shift[1][2] = side * LEAN[n]
    shift[2][2] = 1 - SAG[n]
    for o in bpy.data.objects:
        if o.type == 'EMPTY':
            o.location = shift @ o.location
        elif not o.parent:
            o.data.transform(shift @ o.matrix_world)
            o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()


def worn(draw, level, seed=1, side=1):
    """`draw` sağlam binayı çizer; `level` 4 (az yıpranmış) ile 1 (hurda) arasıdır."""
    n = 4 - level
    rnd = random.Random(seed * 10 + level)
    draw()
    bpy.context.view_layer.update()
    colors = _roofs(rnd, n)
    bpy.context.view_layer.update()
    _windows(rnd, n)
    _cloth(rnd, n)
    _things(rnd, n)
    bpy.context.view_layer.update()
    _walls(rnd, n)
    if n >= 1:
        _drop(_with('cap'))
    if n >= 2:
        # Ocak sönmüş, bacadan duman çıkmaz.
        _drop([o for o in bpy.data.objects if o.type == 'EMPTY'])
        _drop(_with('telescope'))
    bpy.context.view_layer.update()
    _ground(rnd, n, colors)
    _fade(n)
    bpy.context.view_layer.update()
    _lean(n, side)
