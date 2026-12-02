# python scripts/blender/hauler_outlines.py
#
# Traces the Hauler's robot sheet (docs/art/hauler-pit-viper/turnarounds-v3/robot-6view.png, the owner's six views)
# into the outlines that scripts/blender/hauler_robot.py models from (ADR-hauler-sheet-body): per part, its outline
# seen from the FRONT (x, y) and from the SIDE (z, y), in model units, in the robot's rest pose (the ground at y = 0,
# the robot facing +z, its LEFT at +x). Writes scripts/blender/hauler_outlines.json.
#
# The sheet's front view is the top-left cell, its left profile the top-middle one (the robot faces screen-left
# there). Each part is a box of the sheet's pixels: the figure's silhouette inside it, its largest outline, simplified.
import json
import os

import cv2
import numpy as np

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..'))
SHEET = os.path.join(root, 'docs', 'art', 'hauler-pit-viper', 'turnarounds-v3', 'robot-6view.png')

# the sheet's scale: the crest's tip at row 15, the soles at row 465 -> the robot 6.3 model units tall (the game
# draws it 8 % taller); the front's centre line at column 290, the side's (the hips) at column 765
H = 6.3
S = H / 450.0
FY, FX, SX = 465, 290, 765

fx = lambda px: (px - FX) * S
fy = lambda py: (FY - py) * S
sz = lambda px: (SX - px) * S

# per part: the front box (x0, x1, y0, y1) and the side box, in the sheet's pixels; the LEFT side's limbs (the sheet's
# screen-right in the front view)
PARTS = {
    'head': ((260, 320, 10, 84), (696, 802, 10, 84)),
    'chest': ((232, 348, 80, 142), (704, 806, 80, 142)),
    'pelvis': ((250, 330, 176, 232), (726, 796, 176, 232)),
    'pad': ((338, 384, 80, 150), (742, 802, 82, 150)),
    'upperarm': ((368, 404, 118, 172), (748, 794, 118, 172)),
    'forearm': ((372, 416, 150, 232), (738, 794, 150, 226)),
    'fist': ((378, 414, 224, 266), (698, 750, 214, 262)),
    'thigh': ((296, 352, 184, 298), (726, 802, 190, 298)),
    'shin': ((326, 380, 290, 408), (740, 796, 290, 408)),
    'boot': ((328, 394, 398, 466), (696, 808, 398, 466)),
}


def mask_of(img):
    bg = img[5, 5].astype(int)
    d = np.abs(img.astype(int) - bg).sum(2)
    m = (d > 46).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # (smoothed: the traced pixel stair-steps would print as bands)
    m = cv2.GaussianBlur(m, (5, 5), 0)
    return ((m > 127) * 255).astype(np.uint8)


def outline(m, box, eps):
    x0, x1, y0, y1 = box
    sub = np.zeros_like(m)
    sub[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    cs, _ = cv2.findContours(sub, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, eps, True)
    return [(int(p[0][0]), int(p[0][1])) for p in c]


img = cv2.cvtColor(cv2.imread(SHEET), cv2.COLOR_BGR2RGB)
m = mask_of(img)
out = {'height': H, 'parts': {}}
for name, (fb, sb) in PARTS.items():
    f = outline(m, fb, 2.2)
    s = outline(m, sb, 2.2)
    out['parts'][name] = {
        'front': [[round(fx(x), 4), round(fy(y), 4)] for x, y in f],
        'side': [[round(sz(x), 4), round(fy(y), 4)] for x, y in s],
    }
    print(f'{name:9s} front {len(f):3d} pts  side {len(s):3d} pts')
with open(os.path.join(here, 'hauler_outlines.json'), 'w', encoding='utf-8', newline='\n') as fh:
    json.dump(out, fh, indent=1)
