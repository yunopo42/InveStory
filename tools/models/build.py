"""Modelleri üretir: python build.py ÇIKTI [ad ...]   (bkz. README.md)"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake  # noqa: E402
import dragon  # noqa: E402
import drakes  # noqa: E402
import island_buildings  # noqa: E402
import scenery  # noqa: E402
import sky  # noqa: E402
import treasure  # noqa: E402
import walkers  # noqa: E402
import wear  # noqa: E402
from buildings import GROWING, SPENDING  # noqa: E402

SIZES = {'castle': 6.0, 'farm': 4.6, 'investment': 5.2}


def jobs(out):
    todo = {}
    for kind, draw in GROWING.items():
        for level in range(1, 6):
            todo[f'{kind}_lv{level}'] = lambda k=kind, d=draw, l=level: bake.static_model(
                f'{out}/{k}_lv{l}.glb', lambda: d(l), SIZES.get(k, 4.2), 0.2)
    for seed, (kind, draw) in enumerate({**SPENDING, **island_buildings.SPENDING}.items()):
        forms = {'new': lambda d=draw: d(False), 'lv5': lambda d=draw: d(True)}
        for level in range(1, 5):
            forms[f'lv{level}'] = lambda d=draw, l=level, s=seed: wear.worn(lambda: d(True), l, s, 1 if s % 2 else -1)
        for form, model in forms.items():
            todo[f'{kind}_{form}'] = lambda k=kind, f=form, m=model: bake.static_model(f'{out}/{k}_{f}.glb', m, 4.2, 0.2)
    todo['post'] = lambda: bake.static_model(f'{out}/post.glb', island_buildings.post, 4.2, 0.2)
    for kind, draw in scenery.GOALS.items():
        for stage in range(1, 6):
            todo[f'goal_{kind}_{stage}'] = lambda k=kind, d=draw, n=stage: bake.static_model(
                f'{out}/goal_{k}_{n}.glb', lambda: d(n), 3.6, 0.2, ground='#4FB4D2' if k == 'ship' else '#8CCB66', shadow=k != 'ship')
    todo['island'] = lambda: bake.static_model(f'{out}/island.glb', scenery.island, longest=0.34, samples=160, shadow=False)
    todo['dragon'] = lambda: bake.moving_model(f'{out}/dragon.glb', drakes.YOUNG)
    todo['villager'] = lambda: bake.moving_model(f'{out}/villager.glb', scenery.VILLAGER, together=False)
    for name, parts in walkers.WALKERS.items():
        todo[f'character_{name}'] = lambda n=name, p=parts: bake.moving_model(f'{out}/character_{n}.glb', p)
    todo['held'] = lambda: bake.moving_model(f'{out}/held.glb', walkers.HELD, together=False)
    todo['clouds'] = lambda: bake.moving_model(f'{out}/clouds.glb', sky.CLOUDS, ratio=0.05, yaw=0, together=False)
    todo['life'] = lambda: bake.moving_model(f'{out}/life.glb', sky.LIFE, together=False)
    for name, draw in sky.ISLES.items():
        todo[f'isle_{name}'] = lambda n=name, d=draw: bake.static_model(f'{out}/isle_{n}.glb', d, longest=0.4, samples=128, shadow=False)
    todo['base'] = lambda: bake.static_model(f'{out}/base.glb', sky.base, longest=0.3, shadow=False)
    # Resimler için, uygulamaya konmaz (bkz. README.md)
    for kind, draw in treasure.PILES.items():
        todo[f'pile_{kind}'] = lambda k=kind, d=draw: bake.static_model(f'{out}/pile_{k}.glb', d, 3.4, 0.2, ground='#6A5B8C')
    return todo


if __name__ == '__main__':
    out, wanted = os.path.abspath(sys.argv[1]).replace('\\', '/'), sys.argv[2:]
    todo = jobs(out)
    names = [n for n in todo if not wanted or any(n.startswith(w) for w in wanted)]
    for name in names:
        start = time.time()
        tris = todo[name]()
        print('OK', name, tris, f'{os.path.getsize(f"{out}/{name}.glb") // 1024} KB {time.time() - start:.1f}s', flush=True)
