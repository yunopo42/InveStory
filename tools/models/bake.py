"""Sahnedeki modeli oyun için hazırlar: böler, görünmeyen yüzleri atar, ışığı köşe rengine işler, GLB yazar.

Kamera hep aynı yönden baktığı için sabit modellerin arka yüzleri dosyaya konmaz. Hareketli
modellerde (ejderha, köylü) bütün yüzler kalır.
"""
import json
import math
import struct
import bpy  # bmesh ve mathutils'ten önce yüklenmeli
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import kit

VIEW = Vector((math.sin(kit.ELEVATION) * math.sin(math.radians(45)),
               -math.sin(kit.ELEVATION) * math.cos(math.radians(45)), math.cos(kit.ELEVATION)))


def lights():
    """Köyün sabit ışığı: sol arkadan gelen sıcak güneş ve mavi gökyüzü."""
    s = bpy.context.scene
    sun = bpy.data.lights.new('s', 'SUN')
    sun.angle, sun.energy, sun.color = math.radians(7), 3.7, (1.0, 0.92, 0.79)
    so = bpy.data.objects.new('s', sun)
    so.rotation_euler = Vector((0.62, 0.9, -1.45)).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(so)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.76, 1.0, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.92
    s.world = world
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'
    s.cycles.max_bounces = 4
    s.cycles.sample_clamp_indirect = 4


def group_of(material):
    return material.get('group', 'body')


def join(objects, name):
    """Nesneleri değiştiricileri uygulanmış tek ağa çevirir."""
    bpy.ops.object.select_all(action='DESELECT')
    objects = [o for o in objects if o.type in ('MESH', 'FONT')]
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target='MESH')
    if len(objects) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = name
    return o


def two_sided():
    """`kit.mesh` ile çizilen ince yüzeylere arka yüz ekler; hangisi görünmüyorsa `cull` onu atar."""
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.get('sheet'):
            continue
        me = o.data
        verts = [tuple(v.co) for v in me.vertices]
        faces = {tuple(sorted(p.vertices)): tuple(p.vertices) for p in me.polygons}
        n = len(verts)
        new = bpy.data.meshes.new('m')
        new.from_pydata(verts * 2, [], list(faces.values()) + [tuple(i + n for i in reversed(f)) for f in faces.values()])
        for m in me.materials:
            new.materials.append(m)
        o.data = new


def subdivide(o, longest):
    """Işık geçişi düzgün olsun diye uzun kenarları böler."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(7):
        edges = [e for e in bm.edges if e.calc_length() > longest]
        if not edges:
            break
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def cull(o):
    """Kameranın hiç görmediği üçgenleri siler."""
    me = o.data
    verts = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(verts, [tuple(p.vertices) for p in me.polygons], epsilon=0)
    hidden = []
    for p in me.polygons:
        if p.normal.dot(VIEW) <= 0.001:
            hidden.append(p.index)
            continue
        c, n = p.center, p.normal
        corners = [verts[i] for i in p.vertices]
        points = [c] + [c.lerp(q, 0.9) for q in corners] + [c.lerp((q + r) / 2, 0.9) for q, r in zip(corners, corners[1:] + corners[:1])]
        if all(tree.ray_cast(q + n * 0.0008 + VIEW * 0.0008, VIEW)[0] is not None for q in points):
            hidden.append(p.index)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in hidden], context='FACES')
    bm.to_mesh(me)
    bm.free()


def bake_colors(o, samples):
    """Işıklı rengi köşelere işler; (üçgen köşesi, 3) sRGB dizisi döner."""
    me = o.data
    attr = me.color_attributes.new('baked', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = attr
    s = bpy.context.scene
    s.cycles.samples = samples
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS')
    out = np.empty(len(me.loops) * 4, np.float32)
    me.color_attributes['baked'].data.foreach_get('color', out)
    linear = np.clip(out.reshape(-1, 4)[:, :3], 0, None)
    # Parlak yerler patlamasın: 0,8 üstü yumuşakça sıkışır.
    knee = 0.8
    linear = np.where(linear > knee, knee + (1 - knee) * (1 - np.exp(-(linear - knee) / (1 - knee))), linear)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.power(linear, 1 / 2.4) - 0.055)


def smooth_noise(o, colors):
    """Aynı noktada ve aynı yöne bakan köşelerin rengini ortalar; örnekleme lekelerini giderir."""
    me = o.data
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    normals = np.empty(len(me.corner_normals) * 3, np.float32)
    me.corner_normals.foreach_get('vector', normals)
    mats = np.repeat([p.material_index for p in me.polygons], 3)
    key = np.column_stack([vi, np.round(normals.reshape(-1, 3) * 4).astype(np.int32), mats])
    _, inverse = np.unique(key, axis=0, return_inverse=True)
    inverse = inverse.ravel()
    total = np.zeros((inverse.max() + 1, 3))
    np.add.at(total, inverse, colors)
    return total[inverse] / np.bincount(inverse)[inverse][:, None]


def ground_shadow(size, step, samples):
    """Modelin zemine düşen gölgesi: saydamlığı değişen siyah bir örtü."""
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=round(size / step), y_subdivisions=round(size / step), size=size, location=(0, 0, 0.004))
    g = bpy.context.object
    m = bpy.data.materials.new('white')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
    g.data.materials.append(m)
    bm = bmesh.new()
    bm.from_mesh(g.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(g.data)
    bm.free()
    lit = smooth_noise(g, bake_colors(g, samples)).mean(axis=1)
    alpha = np.clip((np.percentile(lit, 99) * 0.985 - lit) * 1.05, 0, 0.62)
    return g, alpha


def geometry(o, colors=None, alpha=None, only=None):
    """GLB için sıkıştırılmış (konum, renk, dizin)."""
    me = o.data
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    pos = co.reshape(-1, 3)[vi][:, [0, 2, 1]] * (1, 1, -1)  # Blender z-yukarı → three.js y-yukarı
    keep = np.ones(n, bool)
    if only is not None:
        ok = [i for i, m in enumerate(me.materials) if group_of(m) == only]
        keep = np.repeat(np.isin([p.material_index for p in me.polygons], ok), 3)
    if alpha is not None:
        tri = alpha.reshape(-1, 3).max(axis=1) > 0.012
        keep = np.repeat(tri, 3)
        rgba = np.column_stack([np.zeros((n, 3)), alpha])
    elif colors is not None:
        rgba = np.column_stack([colors, np.ones(n)])
    else:
        rgba = np.ones((n, 4))
    if not keep.any():
        return None
    q = np.round(pos[keep] * 2048).astype(np.int16)
    c = np.round(np.clip(rgba[keep], 0, 1) * 255).astype(np.uint8)
    rows, inverse = np.unique(np.column_stack([q.astype(np.int32), c.astype(np.int32)]), axis=0, return_inverse=True)
    return rows[:, :3].astype(np.int16), rows[:, 3:].astype(np.uint8), inverse.ravel().astype(np.uint32)


def write_glb(path, nodes):
    """`nodes`: [(ad, geometri, (x, y, z) Blender konumu)]. Konumlar 1/2048 birimlik tam sayıdır."""
    blob, views, accessors, meshes, out_nodes = b'', [], [], [], []

    def view(data, target):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target})
        blob += data
        return len(views) - 1

    for name, geo, at in nodes:
        if geo is None:
            continue
        pos, col, idx = geo
        pad = np.column_stack([pos, np.zeros(len(pos), np.int16)])
        v = view(pad.tobytes(), 34962)
        views[v]['byteStride'] = 8
        accessors.append({'bufferView': v, 'componentType': 5122, 'count': len(pos), 'type': 'VEC3',
                          'min': pos.min(axis=0).tolist(), 'max': pos.max(axis=0).tolist()})
        accessors.append({'bufferView': view(col.tobytes(), 34962), 'componentType': 5121, 'normalized': True,
                          'count': len(col), 'type': 'VEC4'})
        small = len(pos) < 65536
        accessors.append({'bufferView': view(idx.astype(np.uint16 if small else np.uint32).tobytes(), 34963),
                          'componentType': 5123 if small else 5125, 'count': len(idx), 'type': 'SCALAR'})
        a = len(accessors)
        meshes.append({'primitives': [{'attributes': {'POSITION': a - 3, 'COLOR_0': a - 2}, 'indices': a - 1}]})
        out_nodes.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [1 / 2048] * 3,
                          'translation': [at[0], at[2], -at[1]]})
    doc = {'asset': {'version': '2.0', 'generator': 'tools/models'}, 'extensionsUsed': ['KHR_mesh_quantization'],
           'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0,
           'scenes': [{'nodes': list(range(len(out_nodes)))}], 'nodes': out_nodes, 'meshes': meshes,
           'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    blob += b'\0' * (-len(blob) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(blob)))
        f.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
        f.write(struct.pack('<II', len(blob), 0x004E4942) + blob)


def static_model(path, draw, size=4.4, longest=0.17, samples=192, ground='#8CCB66', shadow=True):
    """Bina gibi yerinden oynamayan model. `draw` hazır parça listesi dönerse dosyaya eklenir."""
    kit.reset()
    nodes = draw()
    nodes = list(nodes) if isinstance(nodes, list) and nodes and isinstance(nodes[0], tuple) else []
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.type == 'EMPTY' and o.name.startswith('smoke'):
            point = (np.zeros((3, 3), np.int16), np.zeros((3, 4), np.uint8), np.arange(3, dtype=np.uint32))
            nodes.append(('smoke', point, tuple(o.matrix_world.translation)))
    two_sided()
    lights()
    model = join(list(bpy.data.objects), 'model')
    subdivide(model, longest)
    cull(model)
    if shadow:
        g, alpha = ground_shadow(size, 0.1, samples)
        nodes.append(('shadow', geometry(g, alpha=alpha), (0, 0, 0)))
        g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*kit._srgb(ground), 1)
    colors = smooth_noise(model, bake_colors(model, samples))
    for name in ('body', 'glass', 'lamp', 'flag'):
        nodes.append((name, geometry(model, colors if name in ('body', 'flag') else None, only=name), (0, 0, 0)))
    write_glb(path, nodes)
    return len(model.data.polygons)


def moving_model(path, parts, samples=192, ratio=1.0, yaw=45.0, together=True):
    """Parçaları ayrı oynayan model (ejderha, köylü). Hiçbir yüz atılmaz.

    `parts`: [(ad, çizim, eklem noktası)]. Model -y yönüne bakar; ışık, kameraya dönük hâliyle işlenir.
    `together`: parçalar birbirine gölge düşürür. Gözler gibi aynı yerde duranlar yine ayrı işlenir.
    """
    kit.reset()
    joined = []
    for name, draw, pivot in parts:
        before = set(bpy.data.objects)
        draw()
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            if any(m.type == 'REMESH' for m in o.modifiers):
                o.modifiers.new('d', 'DECIMATE').ratio = o.get('ratio', ratio)
        o = join(new, name)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        ready = bm.faces.layers.bool.get('oriented')  # yönü çizilirken belirlenmiş yüzler
        bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if not (ready and f[ready])])
        bm.to_mesh(o.data)
        bm.free()
        o.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z'))
        joined.append((name, o, pivot))
    lights()
    nodes, count = [], 0
    for name, o, pivot in joined:
        for other_name, other, _ in joined:
            other.hide_render = other is not o and (not together or other_name.startswith('eyes'))
        colors = smooth_noise(o, bake_colors(o, samples))
        o.data.transform(Matrix.Translation(-Vector(pivot)) @ Matrix.Rotation(math.radians(-yaw), 4, 'Z'))
        nodes.append((name, geometry(o, colors), pivot))
        o.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Translation(Vector(pivot)))
        count += len(o.data.polygons)
    write_glb(path, nodes)
    return count
