import {
  DIM,
  GOLD,
  GREEN,
  HUE_AMBER,
  HUE_GOLD,
  HUE_GREEN,
  HUE_WHITE,
  LEVELS as SHADES,
  STEEL,
  TEXT_AMBER,
  TEXT_GREEN,
  TEXT_RED,
  TEXT_WHITE,
  WHITE,
  ageFlash,
  beginSprite,
  box,
  clear,
  endSprite,
  button,
  drawStatus,
  flashKind,
  invalidate,
  play,
  place,
  px,
  setFlash,
  shade,
  textOnly,
  type Flash,
  type Hue,
  type Frame,
  type Mode,
  type Strip,
  wheel,
} from "./core";

const LOCK_W = 62;
const REST_ROW = 12;
const PIN_H = 5;
const TRAVEL = 8;

const FALL_SPEED = 1.25;
const WEAR_PER_MISS = 34;
const PICKS = 3;
const MAX_PICKS = 4;

interface Level {
  pins: number;
  window: number;
  slow: number;
  fast: number;
  fakes: number;
}

const LEVELS: Level[] = [
  { pins: 3, window: 18, slow: 0.09, fast: 0.12, fakes: 0 },
  { pins: 4, window: 16, slow: 0.1, fast: 0.15, fakes: 0 },
  { pins: 5, window: 14, slow: 0.1, fast: 0.175, fakes: 0 },
  { pins: 5, window: 12, slow: 0.125, fast: 0.2, fakes: 1 },
  { pins: 5, window: 12, slow: 0.15, fast: 0.225, fakes: 2 },
  { pins: 6, window: 10, slow: 0.15, fast: 0.225, fakes: 2 },
  { pins: 6, window: 10, slow: 0.175, fast: 0.25, fakes: 3 },
  { pins: 6, window: 8, slow: 0.2, fast: 0.275, fakes: 3 },
  { pins: 6, window: 8, slow: 0.225, fast: 0.3, fakes: 4 },
  { pins: 6, window: 6, slow: 0.25, fast: 0.325, fakes: 5 },
];

interface Pin {
  target: number;
  speed: number;
  height: number;
  set: boolean;
  clickedAt: number;
  fake: number;
  fakedAt: number;
}

type Phase = "intro" | "play" | "open" | "snap" | "empty";

let phase: Phase = "intro";
let phaseTicks = 0;
let level = 1;
let rules: Level = LEVELS[0];
let chamberX = 0;
let chamberStep = 12;
let pins: Pin[] = [];
let selected = 0;
let lifting = false;
let health = 100;
let picks = PICKS;
let tick = 0;
let setOrder: number[] = [];
const flash: Flash = { kind: "none", shownAt: -1 };
let demoWait = 0;
let still = false;
let demoFrom = 1;
let demoPaused = false;

function pinHue(pin: Pin, lit: Flash["kind"]): Hue {
  return pin.set ? HUE_GREEN : lit === "real" ? HUE_WHITE : lit === "fake" ? HUE_AMBER : HUE_GOLD;
}

function drawInside(x: number, y: number, height: number, hue: Hue, tip: boolean): void {
  const bottom = y + REST_ROW - height;
  const top = bottom - PIN_H;
  for (let row = y; row < Math.floor(top); row += 1) px(x + 1 + ((row - y + 1) % 2), row, STEEL);
  box(x, top, 4, PIN_H, shade(hue, SHADES));
  if (tip) box(x + 1, bottom, 2, y + 13 - bottom, WHITE);
}

const insides: Record<number, string> = {};
let placed: Strip | null = null;
let placedX = 0;
let placedSprite = "";

function inside(pin: Pin, lit: Flash["kind"]): string {
  const lift = Math.round(pin.height);
  const hue = pinHue(pin, lit);
  const key = lift * 8 + hue;
  let sprite: string | undefined = insides[key];
  if (sprite === undefined) {
    beginSprite(4, 13);
    drawInside(0, 0, lift, hue, true);
    sprite = endSprite();
    insides[key] = sprite;
  }
  return sprite;
}

function drawStill(): void {
  if (still) return;
  still = true;
  clear();
  box(chamberX - 3, 0, (pins.length - 1) * chamberStep + 12, 1, DIM);
  for (let i = 0; i < pins.length; i += 1) {
    const x = chamberX + i * chamberStep;
    box(x - 1, 1, 1, REST_ROW, DIM);
    box(x + 6, 1, 1, REST_ROW, DIM);
    if (i !== selected) drawInside(x + 1, 1, Math.round(pins[i].height), pinHue(pins[i], "none"), false);
  }
  box(0, 14, chamberX + selected * chamberStep + 4, 1, WHITE);
  drawStatus(picks, health / 100);
}

function lock(): Frame {
  drawStill();
  const x = chamberX + selected * chamberStep + 1;
  const sprite = inside(pins[selected], flashKind(flash, tick));
  if (!placed || placedX !== x || placedSprite !== sprite) {
    placed = place(0, x, 1, sprite);
    placedX = x;
    placedSprite = sprite;
  }
  return { strips: [placed] };
}

function touch(): void {
  still = false;
  invalidate();
}

const TURN_DELAY = 6;
const TURN_TICKS = 20;

const RIM: number[] = [];
for (let y = 0; y < 16; y += 1) {
  for (let x = 0; x < 16; x += 1) {
    const d2 = (x - 7.5) * (x - 7.5) + (y - 7.5) * (y - 7.5);
    if (d2 > 34 && d2 <= 60) RIM.push(y * 16 + x);
  }
}

const turns: string[] = [];

function turned(step: number): string {
  while (turns.length < step) turned(turns.length);
  if (step < turns.length) return turns[step];

  const angle = (step * 90) / TURN_TICKS;
  beginSprite(26, 16);

  const rad = (angle * Math.PI) / 180;
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  const color = angle >= 90 ? GREEN : GOLD;
  for (let t = -4.5; t <= 4.5; t += 0.5) {
    px(Math.floor(8 + s * t - c * 0.5), Math.floor(8 - c * t - s * 0.5), color);
    px(Math.floor(8 + s * t + c * 0.5), Math.floor(8 - c * t + s * 0.5), color);
  }

  box(17, 6, Math.round(8 * (1 - angle / 90)), 4, STEEL);

  const sprite = endSprite();
  turns.push(sprite);
  return sprite;
}

function opening(): Frame {
  if (!still) {
    still = true;
    clear();
    for (const at of RIM) px(8 + (at % 16), at >> 4, STEEL);
  }
  const step = Math.max(0, Math.min(TURN_TICKS, phaseTicks - TURN_DELAY));
  const frame: Frame = { strips: [place(0, 8, 0, turned(step))] };
  if (step >= TURN_TICKS) frame.label = { text: "OPEN", color: TEXT_GREEN, x: 48 };
  return frame;
}

function newLock(): void {
  rules = LEVELS[Math.min(level, LEVELS.length) - 1];
  chamberStep = rules.pins > 5 ? 10 : 12;
  chamberX = Math.floor((LOCK_W - ((rules.pins - 1) * chamberStep + 6)) / 2);

  pins = [];
  for (let i = 0; i < rules.pins; i += 1) {
    pins.push({
      target: 2 + Math.floor(Math.random() * 5),
      speed: rules.slow + Math.random() * (rules.fast - rules.slow),
      height: 0,
      set: false,
      clickedAt: -1,
      fake: -1,
      fakedAt: -1,
    });
  }

  const order = pins.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const i of order.slice(0, rules.fakes)) {
    const pin = pins[i];
    pin.target = 4 + Math.floor(Math.random() * 3);
    pin.fake = 1.5 + Math.random() * (pin.target - 3.5);
  }

  setOrder = [];
  selected = 0;
  lifting = false;
  health = 100;
}

function enter(next: Phase): void {
  phase = next;
  phaseTicks = 0;
  lifting = false;
  still = false;
  setFlash(flash, "none");
}

function miss(pin: Pin): void {
  pin.clickedAt = -1;
  pin.fakedAt = -1;
  lifting = false;
  setFlash(flash, "none");
  health -= WEAR_PER_MISS;
  if (health <= 0) {
    picks -= 1;
    play("snap");
    enter(picks > 0 ? "snap" : "empty");
  } else {
    play("drop");
  }
  touch();
}

function release(): void {
  if (!lifting) return;
  lifting = false;
  const pin = pins[selected];
  if (pin.set) return;
  if (pin.clickedAt < 0) {
    if (pin.fakedAt >= 0) miss(pin);
    return;
  }
  if (tick - pin.clickedAt <= rules.window) {
    pin.set = true;
    pin.height = pin.target;
    pin.clickedAt = -1;
    pin.fakedAt = -1;
    setOrder.push(selected);
    play("set");
    touch();
  } else {
    miss(pin);
  }
}

function turn(): void {
  if (lifting) return;
  if (pins.every((pin) => pin.set)) {
    play("open");
    enter("open");
    return;
  }
  play("rattle");
  const last = setOrder.pop();
  if (last !== undefined) {
    pins[last].set = false;
    touch();
  }
}

export const pinLock: Mode = {
  start(from = 1): void {
    level = from;
    demoFrom = from;
    demoPaused = false;
    picks = PICKS;
    newLock();
    enter("intro");
  },

  step(): void {
    tick += 1;
    phaseTicks += 1;

    if (phase === "play") {
      if (!lifting && tick % 8 === 0 && turns.length <= TURN_TICKS) turned(turns.length);
      ageFlash(flash, tick);
      for (let i = 0; i < pins.length; i += 1) {
        const pin = pins[i];
        if (pin.set) continue;
        if (lifting && i === selected) {
          pin.height = Math.min(TRAVEL, pin.height + pin.speed);
          if (pin.fake >= 0 && pin.fakedAt < 0 && pin.height >= pin.fake) {
            pin.fakedAt = tick;
            setFlash(flash, "fake");
            play("fake");
          }
          if (pin.clickedAt < 0 && pin.height >= pin.target) {
            pin.clickedAt = tick;
            setFlash(flash, "real");
            play("click");
          }
          if (pin.height >= TRAVEL) miss(pin);
          invalidate();
        } else if (pin.height > 0) {
          pin.height = Math.max(0, pin.height - FALL_SPEED);
          invalidate();
        }
      }
    } else if (phase === "intro" && phaseTicks >= 25) {
      enter("play");
    } else if (phase === "open" && phaseTicks < 55) {
      if (phaseTicks <= TURN_DELAY + TURN_TICKS + 1) invalidate();
    } else if (phase === "open") {
      level += 1;
      picks = Math.min(MAX_PICKS, picks + 1);
      newLock();
      enter("intro");
    } else if (phase === "snap" && phaseTicks >= 20) {
      health = 100;
      for (const pin of pins) if (!pin.set) pin.height = 0;
      enter("play");
    } else if (phase === "empty" && phaseTicks >= 50) {
      level = 1;
      picks = PICKS;
      newLock();
      enter("intro");
    }
  },

  input(event: BusyInputEvent): void {
    if (phase !== "play") return;

    if (event.key === "ok") {
      if (event.action === "press") {
        const pin = pins[selected];
        if (!pin.set) {
          pin.clickedAt = -1;
          pin.fakedAt = -1;
          setFlash(flash, "none");
          lifting = true;
        }
      } else if (event.action === "release") {
        release();
      }
      return;
    }

    if (event.key === "start") {
      if (event.action === "short") turn();
      return;
    }

    if (event.key === "encoder" && !lifting) {
      const next = Math.min(pins.length - 1, Math.max(0, selected + event.delta));
      if (next !== selected) {
        if (!pins[selected].set) pins[selected].height = 0;
        selected = next;
        setFlash(flash, "none");
        touch();
      }
    }
  },

  demo(): BusyInputEvent | null | "done" {
    if (level > demoFrom) return "done";
    if (phase !== "play" || tick < demoWait) return null;
    const next = pins.findIndex((pin) => !pin.set);
    if (next < 0) {
      if (!demoPaused) {
        demoPaused = true;
        demoWait = tick + 12;
        return null;
      }
      demoWait = tick + 20;
      return button("start", "short");
    }
    if (lifting) {
      const pin = pins[selected];
      if (pin.clickedAt < 0 || tick - pin.clickedAt < 6) return null;
      demoWait = tick + 12;
      return button("ok", "release");
    }
    demoWait = tick + 7;
    if (selected !== next) return wheel(next > selected ? 1 : -1);
    return button("ok", "press");
  },

  render(): Frame {
    if (phase === "play") return lock();
    if (phase === "intro") return textOnly(`LEVEL ${level}`, TEXT_WHITE);
    if (phase === "open") return opening();
    if (phase === "snap") return textOnly("SNAP!", TEXT_RED);
    return textOnly("NO PICKS", TEXT_AMBER);
  },
};
