"""3D modellerin ortak parçaları: renkler ve basit şekiller.

Eksenler: +x ekranda sağ öne, -y sol öne, +z yukarı bakar. Bina zemini 2x2 birimdir.
"""
import functools
import itertools
import math
import random
import bpy  # bmesh ve mathutils'ten önce yüklenmeli
import bmesh
from mathutils import Vector

ELEVATION = math.radians(60)  # Düşeyden 60 derece: zemin karosu 2:1 eşkenar dörtgen olur.

_materials = {}
_ids = itertools.count(1)


def tag(objects, part):
    """Yıpranma adımının (wear.py) tanıdığı parça. Birlikte çizilenler aynı `of` numarasını taşır."""
    number = next(_ids)
    for o in objects:
        o['part'], o['of'] = part, number


def tagged(part):
    """Fonksiyonun çizdiği her şeyi tek parça sayar: devrilen fıçı, kuruyan ağaç, kaybolan mal."""
    def wrap(draw):
        @functools.wraps(draw)
        def run(*args, **options):
            before = set(bpy.data.objects)
            result = draw(*args, **options)
            tag(set(bpy.data.objects) - before, part)
            return result
        return run
    return wrap


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global _ids
    _materials.clear()
    _ids = itertools.count(1)
    random.seed(7)


def _srgb(hex_color):
    hex_color = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(hex_color[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def mat(color, rough=0.75, metal=0.0, emit=0.0, group='body'):
    """`group`: dosyada ayrı duran parça. Uygulama `glass`, `lamp` ve `flag` rengini çalışırken değiştirir."""
    key = (color, rough, metal, emit, group)
    if key in _materials:
        return _materials[key]
    rgb = _srgb(color)
    m = bpy.data.materials.new('m')
    m['group'] = group
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    _materials[key] = m
    return m


def glass():
    return mat('#5E9DB8', 0.3, group='glass')


def lamp_mat():
    return mat('#FFE2A0', 0.4, emit=0.6, group='lamp')


def _add(bm, location, rotation=(0, 0, 0)):
    """Şekli sahneye ekler. `bpy.ops` her çağrıda bütün sahneyi yenilediği için burada kullanılmaz."""
    data = bpy.data.meshes.new('m')
    bm.to_mesh(data)
    bm.free()
    o = bpy.data.objects.new('m', data)
    o.location, o.rotation_euler = location, rotation
    bpy.context.collection.objects.link(o)
    return o


def _finish(obj, material, bevel, smooth):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new('b', 'BEVEL')
        mod.width, mod.segments, mod.limit_method = bevel, 1, 'ANGLE'
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def apply(before, matrix):
    """`before` kümesinden sonra eklenen nesneleri birlikte taşır."""
    bpy.context.view_layer.update()
    for o in set(bpy.data.objects) - before:
        o.matrix_world = matrix @ o.matrix_world
    bpy.context.view_layer.update()


def box(x, y, z, sx, sy, sz, material, bevel=0.02, rot=0.0):
    """Tabanı z'de duran, (x, y) merkezli kutu."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return _finish(_add(bm, (x, y, z + sz / 2), (0, 0, rot)), material, min(bevel, min(sx, sy, sz) * 0.45), False)


def cyl(x, y, z, r, h, material, r2=None, sides=24, bevel=0.0, smooth=True, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = _finish(_add(bm, (x, y, z + h / 2), rot), material, bevel, False)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = len(p.vertices) == 4 or (r2 == 0 and len(p.vertices) == 3)
    return o


def ball(x, y, z, r, material, scale=(1, 1, 1), detail=3, smooth=True, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
    o = _add(bm, (x, y, z), rot)
    o.scale = scale
    return _finish(o, material, 0, smooth)


def torus(x, y, z, r, thick, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=thick, major_segments=20,
                                     minor_segments=6, location=(x, y, z), rotation=rot)
    return _finish(bpy.context.object, material, 0, True)


def mesh(verts, faces, material, bevel=0.0, smooth=False):
    data = bpy.data.meshes.new('mesh')
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new('mesh', data)
    o['sheet'] = True  # bake.two_sided bu işarete bakar
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    return _finish(o, material, bevel, smooth)


def gable(x, y, z, sx, sy, h, material, axis='x', over=0.0):
    """Beşik çatı. `axis`: mahyanın uzandığı eksen."""
    a, b = sx / 2 + over, sy / 2 + over
    if axis == 'x':
        v = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, 0, h), (a, 0, h)]
        f = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
    else:
        v = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (0, -b, h), (0, b, h)]
        f = [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5), (0, 3, 2, 1)]
    return mesh([(x + p[0], y + p[1], z + p[2]) for p in v], f, material, 0.015)


def front_window(face, u, z, w, h, half, frame='#FFF6E5', sill=True):
    """Görünen yüzlere pencere. `face`: 'l' sol (-y) ya da 'r' sağ (+x). `half`: duvarın merkeze uzaklığı."""
    t = 0.025
    if face == 'l':
        box(u, -half - t / 2, z, w + 0.05, t, h + 0.05, mat(frame), 0.008)
        box(u, -half - t, z + 0.025, w, t, h, glass(), 0.004)
        if sill:
            box(u, -half - 0.035, z - 0.02, w + 0.09, 0.08, 0.025, mat(frame), 0.006)
    else:
        box(half + t / 2, u, z, t, w + 0.05, h + 0.05, mat(frame), 0.008)
        box(half + t, u, z + 0.025, t, w, h, glass(), 0.004)
        if sill:
            box(half + 0.035, u, z - 0.02, 0.08, w + 0.09, 0.025, mat(frame), 0.006)


@tagged('cloth')
def awning(face, half, z, width, colors, depth=0.24, drop=0.13, stripes=8, center=0.0):
    """Çizgili tente."""
    w = width / stripes
    for i in range(stripes):
        u0, m = center - width / 2 + i * w, mat(colors[i % 2])
        u1 = u0 + w
        if face == 'l':
            p = lambda u, d, zz: (u, -half - d, zz)
        else:
            p = lambda u, d, zz: (half + d, u, zz)
        v = [p(u0, 0, z), p(u1, 0, z), p(u1, depth, z - drop), p(u0, depth, z - drop),
             p(u0, 0, z - 0.03), p(u1, 0, z - 0.03), p(u1, depth, z - drop - 0.06), p(u0, depth, z - drop - 0.06)]
        mesh(v, [(0, 1, 2, 3), (7, 6, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1)], m)


LEAF = ['#5FA84F', '#74BB58', '#4E9450']


@tagged('tree')
def tree(x, y, z=0.0, s=1.0, kind='round'):
    cyl(x, y, z, 0.035 * s, 0.2 * s, mat('#8A5F3C'), 0.028 * s, 10)
    if kind == 'pine':
        for i, (r, zz) in enumerate([(0.2, 0.14), (0.16, 0.28), (0.11, 0.41)]):
            cyl(x, y, z + zz * s, r * s, 0.23 * s, mat(LEAF[2 if i == 0 else 0]), 0, 9, smooth=False)
    else:
        ball(x, y, z + 0.33 * s, 0.18 * s, mat(LEAF[0]), detail=2, smooth=True)
        ball(x - 0.07 * s, y - 0.08 * s, z + 0.29 * s, 0.12 * s, mat(LEAF[1]), detail=2)
        ball(x + 0.06 * s, y - 0.03 * s, z + 0.44 * s, 0.11 * s, mat(LEAF[1]), detail=2)


@tagged('plant')
def bush(x, y, z=0.0, s=1.0, flower=None):
    ball(x, y, z + 0.05 * s, 0.085 * s, mat(LEAF[1]), detail=2)
    ball(x + 0.07 * s, y - 0.02 * s, z + 0.04 * s, 0.065 * s, mat(LEAF[0]), detail=2)
    if flower:
        for dx, dy, dz in ((-0.03, -0.07, 0.08), (0.05, -0.05, 0.1), (0.0, 0.0, 0.135), (0.1, -0.06, 0.07)):
            ball(x + dx * s, y + dy * s, z + dz * s, 0.018 * s, mat(flower), detail=1)


@tagged('plant')
def planter(face, half, u, z, w=0.26, flower='#F2708A'):
    """Pencere önü çiçekliği."""
    if face == 'l':
        x, y, sx, sy = u, -half - 0.07, w, 0.08
    else:
        x, y, sx, sy = half + 0.07, u, 0.08, w
    box(x, y, z, sx, sy, 0.06, mat('#B5794E'), 0.01)
    for i in range(4):
        o = (i - 1.5) * w / 4.2
        px, py = (x + o, y) if face == 'l' else (x, y + o)
        ball(px, py, z + 0.08, 0.04, mat(LEAF[i % 2]), detail=1)
        ball(px, py - (0.01 if face == 'l' else 0), z + 0.12, 0.018, mat(flower), detail=1)
