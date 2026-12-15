"""Assets for the grey-box board: the painted board (no baked fires), where each hex's top face sits on it,
and web-sized copies of the painted hex prisms and research tiles.
Writes prototype/greybox-assets/*.webp and greybox/board_geo.json (embedded into the page by make_greybox_ui.py)."""
import json, os, sys
from PIL import Image
P = '/home/claude/painted'
OUT = '/home/claude/half-a-degree/prototype/greybox-assets'
sys.path.insert(0, P); os.chdir(P); os.environ['NOFIRE'] = '1'
import boardsetup as B                                   # same tiles, same order as hexdata.json

im = Image.open('board_game.webp'); assert im.size == (B.RW * 2, B.RH * 2), im.size
im.save(f'{OUT}/board.webp', quality=82, method=6)
geo = dict(R=round(B.sc, 4), F=B.F, W=B.RW, H=B.RH, c=[[round(v, 2) for v in B.centre(t)] for t in B.tiles])
CUTS = ['solar', 'wind', 'tropical', 'boreal', 'fire', 'city1', 'city2', 'oil', 'sea1', 'seaice', 'icesheet', 'tundra', 'prairie', 'grass', 'farm', 'desert', 'mountain']
fit = json.load(open('hd/fit.json'))
geo['cut'] = {}
for k in CUTS:
    f = fit[k]; cy = (f['corners'][0][1] + f['corners'][1][1]) / 2        # middle of the top face, in the 1024 px tile
    geo['cut'][k] = dict(a=round(f['a'], 1), cx=round(f['cx'], 1), cy=round(cy, 1))
    Image.open(f'hd/cut/{k}.png').resize((256, 256), Image.LANCZOS).save(f'{OUT}/cut-{k}.webp', quality=84, method=6)
for k in ['bat', 'lds', 'smr', 'geo', 'stl', 'dac', 'opt', 'fus', 'pbp']:
    Image.open(f'tiles/{k}.png').save(f'{OUT}/tile-{k}.webp', quality=86, method=6)
json.dump(geo, open('/home/claude/greybox/board_geo.json', 'w'))
print(len(geo['c']), 'hexes; R', geo['R'], 'F', geo['F'])
