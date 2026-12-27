"""Ejderha evrelerinin hareketli resimleri: python hatch.py ÇIKTI [ad ...]   (bkz. README.md)

Model `drakes.py` içindedir. Her karede baş ve gövde ekleminden döner; kanatlar ile kuyruk köşe köşe bükülür, bu yüzden
kanadın ucu kökünden sonra gelir. Kareler tek resimde yan yana durur, uygulama bunları sırayla gösterir.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import bake  # noqa: E402
import drakes  # noqa: E402
import kit  # noqa: E402
import portrait  # noqa: E402
from curves import K, at, spline  # noqa: E402

# `assets/images/dragons/manifest.ts` ile aynı olmalı.
SIDE, SIZE = 7, 576
FRAMES = SIDE * SIDE
# Yüzü görünsün diye kamera köydekinden alçaktır.
TILT = math.radians(20)
VIEW = Vector((0, -math.cos(TILT), math.sin(TILT)))
# Göz kırpma: hangi karede hangi göz.
BLINK = {28: 'half', 29: 'closed', 30: 'closed', 31: 'half'}


def wave(t, turns=1, late=0.0):
    return math.sin(math.tau * t * turns - late)


class Stage:
    """`span`: resmin kapladığı en, `ground`: zeminin yukarıdan oranı, `turn`: bedenin dönüşü, `flaps`: bir turdaki kanat
    çırpışı, `lift` ve `follow`: kökün ve ucun dönüşü (derece), `floor`: zeminin yüksekliği, `foot`: gölgenin yarıçapı."""

    def __init__(self, parts, span, ground, turn, flaps=0, lift=0.0, follow=0.0, tail=None, floor=0.0, wag=9.0, foot=0.5):
        self.parts, self.span, self.ground, self.turn = parts, span, ground, turn
        self.flaps, self.lift, self.follow, self.tail, self.floor, self.wag, self.foot = flaps, lift, follow, tail, floor, wag, foot


STAGES = {
    'egg': Stage(drakes.whole_egg, 1.36, 0.9, -16, foot=0.6),
    'hatchling': Stage(drakes.egg, 1.36, 0.9, -16, 4, 11, 12, foot=0.6),
    'baby': Stage(drakes.baby, 1.24, 0.9, -14, 4, 13, 14, (drakes.BABY_TAIL, drakes.BABY_TAIL_PATH)),
    'young': Stage(drakes.young, 1.54, 0.9, -24, 3, 13, 15, (drakes.YOUNG_TAIL, drakes.YOUNG_TAIL_PATH), foot=0.62),
    'strong': Stage(drakes.strong, 2.2, 0.865, -22, 2, 11, 15, (drakes.STRONG_TAIL, drakes.STRONG_TAIL_PATH), -60, 6, 0.8),
}


class Puppet:
    """Bir kez çizilen, her karede duruşu değişen model."""

    def __init__(self, name):
        self.name, self.stage = name, STAGES[name]
        kit.reset()
        self.drawn = {}
        for part, draw, joint in self.stage.parts():
            before = set(bpy.data.objects)
            draw()
            bpy.context.view_layer.update()
            new = [(o, o.matrix_world.copy()) for o in set(bpy.data.objects) - before]
            self.drawn[part] = (new, at(*joint), [self._rest(o) for o, _ in new] if part.startswith(('wing', 'tail')) else None)
        if self.stage.tail:
            line = np.array([p[:3] for p in spline(self.stage.tail[1], 12)])
            self.along = np.linspace(0, 1, len(line))
            self.line = line * (1, -1, 1) * K

    @staticmethod
    def _rest(o):
        """Ağın sahnedeki noktaları."""
        co = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', co)
        m = np.array(o.matrix_world)
        return co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]

    @staticmethod
    def _bend(o, matrix, points):
        back = np.array(matrix.inverted())
        o.data.vertices.foreach_set('co', (points @ back[:3, :3].T + back[:3, 3]).astype(np.float32).ravel())
        o.data.update()

    def _wing(self, part, t):
        objects, joint, rests = self.drawn[part]
        s = -1 if part.endswith('_l') else 1
        span = max(np.abs(rest[:, 0] - joint.x).max() for rest in rests)
        stage = self.stage
        for (o, matrix), rest in zip(objects, rests):
            away = rest - np.array(joint)
            reach = np.clip(away[:, 0] * s / span, 0, 1)
            turn = np.radians(3 + stage.lift * wave(t, stage.flaps) + stage.follow * reach * wave(t, stage.flaps, 1.1))
            # Yukarı kalkarken biraz toplanır, inerken açılır.
            wide = 1 - 0.09 * reach * wave(t, stage.flaps, -1.5)
            x, z = away[:, 0] * s * wide, away[:, 2]
            bent = np.column_stack([s * (x * np.cos(turn) - z * np.sin(turn)), away[:, 1] - 0.05 * reach * wave(t, stage.flaps, 0.6), x * np.sin(turn) + z * np.cos(turn)])
            self._bend(o, matrix, bent + np.array(joint))

    def _tail(self, t):
        objects, joint, rests = self.drawn['tail']
        for (o, matrix), rest in zip(objects, rests):
            near = np.concatenate([np.argmin(((chunk[:, None] - self.line[None]) ** 2).sum(axis=2), axis=1) for chunk in np.array_split(rest, max(1, len(rest) // 4000))])
            s = self.along[near]
            turn = np.radians(self.stage.wag * s ** 1.1 * np.sin(math.tau * t - 1.8 * s))
            away = rest - np.array(joint)
            bent = np.column_stack([away[:, 0] * np.cos(turn) - away[:, 1] * np.sin(turn), away[:, 0] * np.sin(turn) + away[:, 1] * np.cos(turn), away[:, 2]])
            self._bend(o, matrix, bent + np.array(joint))

    def strike(self, frame):
        t = frame / FRAMES
        stage, eyes = self.stage, BLINK.get(frame, 'open')
        whole = Matrix.Rotation(math.radians(stage.turn), 4, 'Z')
        breath = wave(t, 2)
        body = Matrix.Diagonal((1 + 0.006 * breath, 1 + 0.008 * breath, 1 + 0.007 * breath, 1))
        head = turned(1.5 + 2.5 * wave(t, 2, 0.8), 4.5 * wave(t, 1, 0.5), 7 * wave(t, 1))
        rise = Vector((0, 0, 0))
        if self.name == 'strong':
            head = turned(1.5 * wave(t, 2, 0.8), 1.5 * wave(t, 1, 0.5), 8 * wave(t, 1))
        elif self.name == 'hatchling':
            # Yumurta sallanır, yavru bir çıkıp bir saklanır.
            whole = whole @ Matrix.Rotation(math.radians(2.0 * wave(t, 1)), 4, 'Y')
            body, rise = Matrix(), at(0, 0, 6 * wave(t, 2, 0.4) - 3)
        elif self.name == 'egg':
            # Uzun süre durur, sonra içeriden iki kez dürtülür.
            push = math.exp(-((t - 0.5) / 0.13) ** 2)
            whole = whole @ Matrix.Rotation(math.radians(6 * push * wave(t, 5)), 4, 'Y')
        for part, (objects, joint, rests) in self.drawn.items():
            place = whole
            if part in ('body', 'tail', 'wing_l', 'wing_r'):
                place = whole @ body
            elif part == 'head' or part.startswith('eyes') or part == 'lid':
                spin = head @ turned(-2 + 2.5 * wave(t, 2, 1.6), 2 * wave(t, 1, 1.4), 0) if part == 'lid' else head
                seat = body @ joint
                place = whole @ Matrix.Translation(seat + rise) @ spin @ Matrix.Translation(-joint)
            elif part in ('nest', 'rock'):
                place = Matrix.Rotation(math.radians(stage.turn), 4, 'Z')
            if part.startswith('wing'):
                self._wing(part, t)
            elif part == 'tail':
                self._tail(t)
            for o, rest in objects:
                o.matrix_world = place @ rest
                if part.startswith('eyes'):
                    o.hide_render = part != f'eyes_{eyes}'


def turned(nod, tilt, spin):
    """Öne eğilme, yana yatma, dönme (derece)."""
    return Matrix.Rotation(math.radians(spin), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'Y') @ Matrix.Rotation(math.radians(nod), 4, 'X')


def set_stage(puppet):
    """Işığı ve kamerayı kurar, yere düşen gölgeyi çizip döner."""
    bake.lights()
    scene = bpy.context.scene
    scene.render.use_persistent_data = True
    stage = puppet.stage
    portrait.camera(stage.span, stage.ground, VIEW)
    puppet.strike(0)
    # Model kameraya görünmez ama gölgesi yere düşer.
    drawn = [o for objects, _, _ in puppet.drawn.values() for o, _ in objects]
    for o in drawn:
        o.visible_camera = False
    bpy.ops.mesh.primitive_plane_add(size=8, location=at(0, 0, stage.floor))
    floor = bpy.context.object
    floor.is_shadow_catcher = True
    shadow = portrait.shoot(SIZE, SIZE, 64)[..., 3]
    bpy.data.objects.remove(floor)
    for o in drawn:
        o.visible_camera = True
    # Gölge ayakların çevresinde kalır, uzaklaştıkça silinir.
    across = (np.arange(SIZE) + 0.5) / SIZE * stage.span - stage.span / 2
    down = ((np.arange(SIZE)[::-1] + 0.5) / SIZE - stage.ground) * stage.span + stage.floor * K * math.cos(TILT)
    far = np.sqrt((across[None] / stage.foot) ** 2 + (down[:, None] / (stage.foot * 0.45)) ** 2)
    return shadow * 0.7 * (1 - drakes.step(far, 0.5, 1.0))


def shoot(shadow):
    """Bir kare: model, altında gölgesi."""
    shot = portrait.shoot(SIZE, SIZE, 64)
    solid = shot[..., 3]
    whole = solid + shadow * (1 - solid)
    shot[..., :3] *= (solid / np.maximum(whole, 1e-4))[..., None]
    shot[..., 3] = whole
    return shot


def animate(name, out):
    puppet = Puppet(name)
    shadow = set_stage(puppet)
    sheet = np.zeros((SIDE * SIZE, SIDE * SIZE, 4), np.float32)
    for frame in range(FRAMES):
        puppet.strike(frame)
        row, column = divmod(frame, SIDE)
        # Resmin ilk satırı en alttadır, kareler ise yukarıdan başlar.
        low, left = (SIDE - 1 - row) * SIZE, column * SIZE
        sheet[low:low + SIZE, left:left + SIZE] = shoot(shadow)
    portrait.save(f'{out}/{name}.webp', sheet)


if __name__ == '__main__':
    out, wanted = os.path.abspath(sys.argv[1]).replace('\\', '/'), sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    for name in wanted or STAGES:
        animate(name, out)
        print('OK', name, f'{os.path.getsize(f"{out}/{name}.webp") // 1024} KB', flush=True)
