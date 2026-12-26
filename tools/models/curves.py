"""Ayrıntılı çizilen karakterlerin ve ejderhaların ortak parçaları: eğri borular, yüzeyler, köşe boyası.

Noktalar (x, f, z) biçimindedir: x yana, f öne, z yukarı; ayakların altı sıfırdır. `K` bunu köyün birimine çevirir.
"""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import kit
from kit import mesh

K = 1 / 440


def at(x, f, z):
    return Vector((x * K, -f * K, z * K))


def painted(rough=0.7):
    """Rengini köşelerdeki `tint` boyasından alan malzeme."""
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


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return [p + (q - p) * t for p, q in zip(a, b)]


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


def lump(x, f, z, r, scale=(1, 1, 1)):
    return (x * K, -f * K, z * K, r * K, scale)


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
