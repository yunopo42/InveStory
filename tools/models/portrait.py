"""Zirve ejderhasının ekrandaki resimlerini çeker: python portrait.py ÇIKTI [boy]   (bkz. README.md)

Diğer resimler köydeki hafif modellerden çekilir (`render/`). Bu ejderha ekranda büyük durduğu ve köyde
kullanılmadığı için ayrıntılı kurulur ve ışığı köşelere işlenmeden doğrudan Blender ile çizilir. Işık,
kamera ve parlaklık ayarı ötekilerle aynıdır.
"""
import math
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import bake  # noqa: E402
import kit  # noqa: E402
import titan  # noqa: E402

# `assets/images/places/manifest.ts` ile aynı: resmin kapladığı en ve zeminin yukarıdan aşağıya oranı.
SPAN, GROUND = 2.25, 0.945


def turn(x=0.0, y=0.0, z=0.0):
    return Matrix.Rotation(x, 4, 'X') @ Matrix.Rotation(z, 4, 'Z') @ Matrix.Rotation(y, 4, 'Y')


def poses(asleep):
    """Parçaların eklemleri etrafındaki dönüşü. Uyurken baş öne düşer, ağız kapanır, kanatlar toplanır."""
    if not asleep:
        return {}
    head, fold = 0.32, 0.8
    return {'head': turn(head), 'eyes_closed': turn(head), 'jaw': turn(head - 0.6),
            'wing_l': turn(y=-fold * 0.55, z=-fold * 0.9), 'wing_r': turn(y=fold * 0.55, z=fold * 0.9)}


def build(asleep):
    kit.reset()
    hidden = ('eyes_open', 'fire') if asleep else ('eyes_closed',)
    pose = poses(asleep)
    for name, draw, pivot in titan.TITAN:
        if name in hidden:
            continue
        before = set(bpy.data.objects)
        draw()
        joint = Matrix.Translation(Vector(pivot))
        kit.apply(before, Matrix.Rotation(math.radians(45), 4, 'Z') @ joint @ pose.get(name, Matrix()) @ joint.inverted())


def camera(span=SPAN, ground=GROUND, view=bake.VIEW):
    """`view`: sahneden kameraya bakan yön."""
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


if __name__ == '__main__':
    out = os.path.abspath(sys.argv[1])
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 1920
    os.makedirs(out, exist_ok=True)
    for name, asleep in (('awake', False), ('asleep', True)):
        build(asleep)
        bake.lights()
        camera()
        path = os.path.join(out, f'dragon_apex_{name}.webp')
        save(path, shoot(size, size, 128))
        print('OK', name, f'{size}x{size} {os.path.getsize(path) // 1024} KB', flush=True)
