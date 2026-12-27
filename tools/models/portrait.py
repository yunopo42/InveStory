"""Karakterlerin ve ejderha evrelerinin resmini çeker (`avatars.py`, `hatch.py`).

Diğer resimler köydeki hafif modellerden çekilir (`render/`). Bunlar ekranda büyük durduğu için ayrıntılı kurulur
ve ışığı köşelere işlenmeden doğrudan Blender ile çizilir. Işık ve parlaklık ayarı ötekilerle aynıdır.
"""
import os
import tempfile

import bpy
import numpy as np
from mathutils import Vector

import bake


def camera(span, ground, view):
    """`span`: resmin kapladığı en, `ground`: zeminin yukarıdan aşağıya oranı, `view`: sahneden kameraya bakan yön."""
    lens = bpy.data.cameras.new('c')
    lens.type, lens.ortho_scale = 'ORTHO', span
    o = bpy.data.objects.new('c', lens)
    aim = view.to_track_quat('Z', 'Y')
    o.rotation_euler = aim.to_euler()
    o.location = view * 20 + aim @ Vector((0, 1, 0)) * (ground - 0.5) * span
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def shoot(width, height, samples):
    """Sahnenin saydam zeminli resmi: (boy, en, 4) dizisi, ilk satır en alttadır."""
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.film_transparent = True
    s.cycles.samples, s.cycles.use_denoising = samples, True
    s.cycles.transparent_max_bounces = 16
    raw = os.path.join(tempfile.mkdtemp(), 'raw.exr')
    s.render.filepath = raw
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_mode = 'RGBA'
    bpy.ops.render.render(write_still=True)
    shot = bpy.data.images.load(raw)
    pixels = np.empty(width * height * 4, np.float32)
    shot.pixels.foreach_get(pixels)
    bpy.data.images.remove(shot)
    pixels = pixels.reshape(-1, 4)
    alpha = np.clip(pixels[:, 3:], 0, 1)
    color = bake.tone(pixels[:, :3] / np.maximum(alpha, 1e-4))
    return np.column_stack([np.clip(color, 0, 1), alpha]).astype(np.float32).reshape(height, width, 4)


def save(path, pixels):
    height, width = pixels.shape[:2]
    out = bpy.data.images.new('out', width, height, alpha=True)
    out.pixels.foreach_set(pixels.ravel())
    out.file_format, out.filepath_raw = 'WEBP', path
    out.save(quality=88)
    bpy.data.images.remove(out)
