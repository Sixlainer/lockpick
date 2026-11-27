import base64
import os
import sys
import time
import urllib.request

ADDR, OUT = sys.argv[1], sys.argv[2]
FPS = 15
LIMIT = 90
W, H = 72, 16


def grab():
    raw = urllib.request.urlopen(f"http://{ADDR}/api/screen?display=0", timeout=5).read()
    bgr = base64.b64decode(raw)[: W * H * 3]
    rgb = bytearray(len(bgr))
    rgb[0::3], rgb[1::3], rgb[2::3] = bgr[2::3], bgr[1::3], bgr[0::3]
    return bytes(rgb)


os.makedirs(OUT, exist_ok=True)
shots = []
start = time.time()
first = None
left = False
end_at = None
while True:
    now = time.time() - start
    frame = grab()
    shots.append((now, frame))
    if first is None:
        first = frame
    elif frame != first:
        if now > 3:
            left = True
        end_at = None
    elif left and end_at is None:
        end_at = now + 1.0
    if (end_at is not None and now >= end_at) or now > LIMIT:
        break
count, index = 0, 0
total = shots[-1][0]
while count / FPS <= total:
    while index + 1 < len(shots) and shots[index + 1][0] <= count / FPS:
        index += 1
    with open(os.path.join(OUT, f"f{count:04d}.ppm"), "wb") as f:
        f.write(b"P6\n%d %d\n255\n" % (W, H) + shots[index][1])
    count += 1
print(f"{len(shots)} shots in {total:.1f} s ({len(shots) / total:.1f} per second), {count} frames")
