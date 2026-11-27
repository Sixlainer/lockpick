import math
import os
import random
import struct

RATE = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "sounds")
random.seed(7)


def tone(freq, ms, volume=0.6, decay=6.0, freq_end=None):
    n = int(RATE * ms / 1000)
    out, phase = [], 0.0
    for i in range(n):
        t = i / n
        f = freq if freq_end is None else freq + (freq_end - freq) * t
        phase += 2 * math.pi * f / RATE
        out.append(math.sin(phase) * volume * math.exp(-decay * t))
    return out


def noise(ms, volume=0.5, decay=8.0):
    n = int(RATE * ms / 1000)
    return [random.uniform(-1, 1) * volume * math.exp(-decay * i / n) for i in range(n)]


def mix(*parts):
    out = [0.0] * max(len(p) for p in parts)
    for p in parts:
        for i, v in enumerate(p):
            out[i] += v
    return out


def silence(ms):
    return [0.0] * int(RATE * ms / 1000)


def save(name, samples):
    edge = min(64, len(samples) // 2)
    for i in range(edge):
        samples[i] *= i / edge
        samples[-1 - i] *= i / edge
    data = b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32000)) for s in samples)
    with open(os.path.join(OUT, name + ".snd"), "wb") as f:
        f.write(data)
    print(f"{name}.snd  {len(samples) * 1000 // RATE} ms")


os.makedirs(OUT, exist_ok=True)
save("click", mix(noise(12, 0.7, 5), tone(2600, 30, 0.6, 7)))
save("fake", mix(noise(12, 0.5, 5), tone(1300, 34, 0.6, 7)))
save("set", tone(1800, 45, 0.6, 5) + tone(2700, 80, 0.6, 5))
save("drop", mix(tone(170, 140, 0.9, 5, 90), noise(25, 0.3, 6)))
save("snap", mix(noise(160, 0.9, 7), tone(900, 90, 0.5, 8, 300)))
save("open", tone(880, 80, 0.5, 3) + tone(1175, 80, 0.5, 3) + tone(1760, 220, 0.5, 4))
save("rattle", noise(30, 0.5, 5) + silence(25) + noise(30, 0.5, 5) + silence(25) + noise(40, 0.5, 5))
save("tick", tone(1100, 9, 0.25, 4))
save("alarm", (tone(980, 130, 0.6, 1) + tone(740, 130, 0.6, 1)) * 3)
def pair(step, ms=400, base=880.0, volume=0.4):
    n = int(RATE * ms / 1000)
    return [
        volume * (math.sin(2 * math.pi * base * i / RATE) + math.sin(2 * math.pi * (base + 4 * step) * i / RATE))
        for i in range(n)
    ]


for step in range(9):
    save(f"beat{step}", pair(step))
