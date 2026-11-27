# Lockpick

Three locks to open by ear on the [BUSY Bar](https://busy.app): a pin lock, a safe dial and an
electronic lock. Each one clicks, ticks or hums when you are close, and each opened lock leads to a harder one.

| | |
|---|---|
| <img src="media/menu.png" width="360" alt="Menu"> | Choose a lock with the wheel |
| <img src="media/pins.gif" width="360" alt="The pin lock being opened"> | `PINS`: lift every pin to its click |
| <img src="media/safe.gif" width="360" alt="The safe being opened"> | `SAFE`: find the combination on the dial |
| <img src="media/wave.gif" width="360" alt="The electronic lock being opened"> | `WAVE`: tune to the lock's frequency |

The screens above were recorded from the display of a real BUSY Bar.

Turn the sound up: every lock can be opened by looking, but it is made to be listened to.

## Menu

| Control | Action |
|---|---|
| Wheel | Choose the lock: `PINS`, `SAFE` or `WAVE` |
| Wheel press or **Start** | Begin |
| **Back** | Leave the app |

In a game, **Back** returns to the menu.

## PINS: the pin lock

Lift every pin to its hidden height, then turn the cylinder.

| Control | Action |
|---|---|
| Wheel | Move the pick to another pin |
| Wheel press, held | Lift the pin |
| Wheel release | Let the pin go |
| **Start** | Turn the cylinder |

- A lifted pin **clicks** and flashes white when it reaches its height. Let go right after the click and the pin is set: it stays up and turns green.
- Let go too late, or push the pin all the way up, and it drops with a knock. The pick loses a third of its strength; the bar on the right shows what is left.
- Let go before the click and the pin simply falls back, at no cost.
- Three misses break the pick. The squares on the right are the picks you have left. Out of picks, the game starts over.
- **Start** with every pin set opens the lock. **Start** too early rattles the lock and drops the pin you set last.

Later locks have more pins, faster pins and less time to let go. From the fourth lock on, some pins give a
**false click** on the way up: a lower, duller sound and an orange flash. Letting go on it is a miss; keep lifting until the real one.

## SAFE: the combination lock

Find every number of the combination before the time runs out, then pull the handle.

| Control | Action |
|---|---|
| Wheel | Turn the dial |
| Wheel press | Lock in the number under the pointer |
| **Start** | Pull the handle |

- Every step of the dial **ticks**. The step onto the next number of the combination **clicks** instead, and the number flashes white.
- Lock in the right number and its square turns green. A wrong guess costs a fifth of the time.
- The bar on the right is the time. When it runs out the alarm goes off and you lose a try; the numbers already found stay. The squares on the right are the tries you have left.
- **Start** with every number found opens the safe. **Start** too early rattles the handle and loses the number found last.

Later safes have a longer dial, more numbers and less time. From the third safe on, some numbers give a
**false click**: a duller sound and an orange flash.

## WAVE: the electronic lock

Tune to the lock's frequency on every channel before the time runs out, then open it.

| Control | Action |
|---|---|
| Wheel | Tune the frequency |
| Wheel press | Lock the channel |
| **Start** | Open the lock |

- The lock hums at its own frequency and you hear it together with yours. Far apart the two tones grate; closer, they **beat** slower and slower; on the exact frequency the sound is clean and steady.
- The scope shows the same: the grey wave is the lock, the yellow one is yours. In tune, they merge into a single white line.
- Lock a channel in tune and its square under the scope turns green; the lock moves on to another frequency. A wrong guess costs part of the time.
- The bar on the right is the time. When it runs out the alarm goes off and you lose a try; the channels already locked stay.
- **Start** with every channel locked opens the lock. **Start** too early loses the channel locked last.

Later locks have a wider band, more channels and less time. From the fourth lock on the lock's frequency
**drifts**: it shifts by a step every few seconds, so a channel has to be locked while it holds.

## Install

Until the app is in the BUSY Bar Apps Catalog, build it and install the archive with `busy-cli app install`.

## Development

The app is written in TypeScript for the BUSY Bar's JavaScript runtime.

```sh
npm ci
npm run typecheck
npm run build         # dist/io.github.sixlainer.lockpick.tgz
```

| Path | What it is |
|---|---|
| `src/main.ts` | Entry point: the menu and the game loop |
| `src/core.ts` | Shared by every lock: the frame buffer, drawing, sound |
| `src/pins.ts`, `src/safe.ts`, `src/wave.ts` | The three locks; the difficulty tables are at the top of each |
| `src/sounds/` | The sounds, raw 16-bit mono PCM at 44.1 kHz |
| `tools/make-sounds.py` | Synthesizes every sound; nothing is sampled: `python3 tools/make-sounds.py` |
| `tools/record-demo.py` | Records the bar's display for the pictures above: `python3 tools/record-demo.py <bar address> <output folder>` |

To record the pictures again, set `DEMO` in `src/main.ts` to the index of a lock (0, 1 or 2): the app then
plays that lock by itself. Build, install, run `tools/record-demo.py` and set `DEMO` back to `-1`.

## License

[MIT](LICENSE). All artwork and sounds in this repository are original.
