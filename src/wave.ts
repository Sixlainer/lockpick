import {
  DIM,
  GREEN,
  HUE_GOLD,
  HUE_GREEN,
  HUE_STEEL,
  HUE_WHITE,
  TEXT_AMBER,
  TEXT_GREEN,
  TEXT_RED,
  TEXT_WHITE,
  WHITE,
  box,
  clear,
  button,
  drawStatus,
  invalidate,
  play,
  strip,
  textOnly,
  type Hue,
  type Frame,
  type Mode,
  type Sound,
  type Strip,
  wheel,
} from "./core";

const TICKS_PER_SECOND = 20;
const WRONG_COST = 0.15;
const TRIES = 3;
const MAX_TRIES = 4;

const SCOPE_W = 62;
const WAVELENGTH = 14;
const SHORTEST = 4;
const LONGEST = 40;
const WAVE_Y = 2;
const WAVE_H = 12;
const SWING = 5;

const PULSE_TICKS = 10;
const PULSE_AFTER_SOUND = 12;
const MAX_BEAT = 8;

interface Level {
  range: number;
  channels: number;
  seconds: number;
  drift: number;
}

const LEVELS: Level[] = [
  { range: 16, channels: 3, seconds: 90, drift: 0 },
  { range: 20, channels: 3, seconds: 80, drift: 0 },
  { range: 24, channels: 4, seconds: 90, drift: 0 },
  { range: 24, channels: 4, seconds: 80, drift: 12 },
  { range: 30, channels: 4, seconds: 80, drift: 10 },
  { range: 30, channels: 5, seconds: 90, drift: 10 },
  { range: 36, channels: 5, seconds: 80, drift: 8 },
  { range: 40, channels: 5, seconds: 80, drift: 8 },
  { range: 40, channels: 5, seconds: 70, drift: 6 },
  { range: 40, channels: 5, seconds: 60, drift: 6 },
];

type Phase = "intro" | "play" | "open" | "alarm" | "empty";

let phase: Phase = "intro";
let phaseTicks = 0;
let level = 1;
let rules: Level = LEVELS[0];
let tries = TRIES;
let tick = 0;

let locked = 0;
let target = 0;
let tuned = 0;
let timeLeft = 0;
let timeFull = 1;
let pulseAt = 0;
let driftAt = 0;
let still = false;
let demoWait = 0;
let demoFrom = 1;
let demoPaused = false;

function done(): boolean {
  return locked >= rules.channels;
}

function newChannel(): void {
  do {
    target = Math.floor(Math.random() * rules.range);
  } while (Math.abs(target - tuned) < 4);
  driftAt = tick + rules.drift * TICKS_PER_SECOND;
}

function newLock(): void {
  rules = LEVELS[Math.min(level, LEVELS.length) - 1];
  locked = 0;
  tuned = Math.floor(rules.range / 2);
  newChannel();
  timeFull = rules.seconds * TICKS_PER_SECOND;
  timeLeft = timeFull;
}

function enter(next: Phase): void {
  phase = next;
  phaseTicks = 0;
  still = false;
  pulseAt = tick + 3;
  invalidate();
}

function pulse(): void {
  const off = Math.min(MAX_BEAT, Math.abs(tuned - target));
  play(`beat${off}` as Sound);
  pulseAt = tick + PULSE_TICKS;
}

function tune(delta: number): void {
  if (done()) return;
  const next = Math.min(rules.range - 1, Math.max(0, tuned + delta));
  if (next === tuned) return;
  tuned = next;
  pulseAt = tick + 2;
  invalidate();
}

function lockIn(): void {
  if (done()) return;
  if (tuned === target) {
    locked += 1;
    play("set");
    if (!done()) newChannel();
  } else {
    timeLeft -= timeFull * WRONG_COST;
    play("drop");
  }
  pulseAt = tick + PULSE_AFTER_SOUND;
  still = false;
  invalidate();
}

function open(): void {
  if (done()) {
    play("open");
    enter("open");
    return;
  }
  play("rattle");
  pulseAt = tick + PULSE_AFTER_SOUND;
  if (locked > 0) {
    locked -= 1;
    newChannel();
    still = false;
    invalidate();
  }
}

let pictures: Record<number, string[]> = {};
let picturesKept = 0;
const PICTURES_KEPT = 24;

function picture(length: number, swing: number): string[] {
  const key = length * 8 + swing;
  const ready: string[] | undefined = pictures[key];
  if (ready) return ready;

  const cells = new Uint8Array(WAVE_H * length).fill(46);
  const turn = (2 * Math.PI) / length;
  let rowBefore = Math.round(SWING + swing * Math.sin(-turn));
  for (let i = 0; i < length; i += 1) {
    const row = Math.round(SWING + swing * Math.sin(turn * i));
    cells[row * length + i] = 52;
    for (let fill = rowBefore + 1; fill < row; fill += 1) cells[fill * length + i] = 52;
    for (let fill = row + 1; fill < rowBefore; fill += 1) cells[fill * length + i] = 52;
    rowBefore = row;
  }

  const rows: string[] = [];
  for (let row = 0; row < WAVE_H; row += 1) {
    let text = String.fromCharCode.apply(
      null,
      cells.subarray(row * length, row * length + length) as unknown as number[],
    );
    while (text.length < 72 + length) text += text;
    rows.push(text.slice(0, 72 + length));
  }
  if (picturesKept >= PICTURES_KEPT) {
    pictures = {};
    picturesKept = 0;
  }
  pictures[key] = rows;
  picturesKept += 1;
  return rows;
}

const lockBands: Record<number, Strip> = {};
let ourBands: Record<number, Strip> = {};
let ourBandsLength = 0;
let ourBandsKept = 0;
const OUR_BANDS_KEPT = 48;

function cut(slot: number, length: number, swing: number, run: number, width: number, hue: Hue): Strip {
  const start = run % length;
  const rows = picture(length, swing);
  const piece: string[] = [];
  for (let row = 0; row < WAVE_H; row += 1) piece.push(rows[row].slice(start, start + width));
  return strip(slot, 0, WAVE_Y, hue, piece);
}

function lockBand(run: number): Strip {
  const key = run % WAVELENGTH;
  let ready: Strip | undefined = lockBands[key];
  if (ready === undefined) {
    ready = cut(0, WAVELENGTH, SWING, run, SCOPE_W, HUE_STEEL);
    lockBands[key] = ready;
  }
  return ready;
}

function ourBand(run: number): Strip {
  const length = ourLength();
  if (length !== ourBandsLength || ourBandsKept >= OUR_BANDS_KEPT) {
    ourBands = {};
    ourBandsLength = length;
    ourBandsKept = 0;
  }
  const key = run % length;
  let ready: Strip | undefined = ourBands[key];
  if (ready === undefined) {
    ready = cut(1, length, SWING, run, SCOPE_W, HUE_GOLD);
    ourBands[key] = ready;
    ourBandsKept += 1;
  }
  return ready;
}

function ourLength(): number {
  const off = tuned - target;
  return Math.max(SHORTEST, Math.min(LONGEST, WAVELENGTH - off));
}

function drawStill(): void {
  if (still) return;
  still = true;
  clear();
  for (let i = 0; i < rules.channels; i += 1) {
    const blink = i === locked && tick % 10 < 5;
    box(i * 4, 14, 3, 2, i < locked ? GREEN : blink ? WHITE : DIM);
  }
  drawStatus(tries, timeLeft / timeFull);
}

const RUN_SHIFT = 1;

function scope(): Strip[] {
  const run = tick >> RUN_SHIFT;
  if (done()) return [cut(0, WAVELENGTH, SWING, run, SCOPE_W, HUE_GREEN)];
  if (tuned === target) return [cut(0, WAVELENGTH, SWING, run, SCOPE_W, HUE_WHITE)];
  return [lockBand(run), ourBand(run)];
}

const RUSH_TICKS = 20;
const FADE_TICKS = 12;
const OPEN_WORD_AT = 36;

function opening(): Frame {
  if (phaseTicks >= OPEN_WORD_AT) {
    clear();
    box(0, WAVE_Y + SWING, 20, 1, GREEN);
    box(52, WAVE_Y + SWING, 20, 1, GREEN);
    return { label: { text: "OPEN", color: TEXT_GREEN } };
  }
  if (!still) {
    still = true;
    clear();
  }
  const fading = Math.max(0, phaseTicks - RUSH_TICKS);
  const swing = Math.max(0, SWING - Math.floor((fading * (SWING + 1)) / FADE_TICKS));
  return { strips: [cut(0, WAVELENGTH, swing, tick, 72, HUE_GREEN)] };
}

export const waveLock: Mode = {
  start(from = 1): void {
    level = from;
    demoFrom = from;
    demoPaused = false;
    tries = TRIES;
    newLock();
    enter("intro");
  },

  step(): void {
    tick += 1;
    phaseTicks += 1;

    if (phase === "play") {
      timeLeft -= 1;
      if (timeLeft <= 0) {
        tries -= 1;
        play("alarm");
        enter(tries > 0 ? "alarm" : "empty");
        return;
      }
      if (tick % 5 === 0) still = false;
      if (!done()) {
        if (rules.drift > 0 && tick >= driftAt) {
          const direction = target === 0 ? 1 : target === rules.range - 1 ? -1 : Math.random() < 0.5 ? 1 : -1;
          target += direction;
          driftAt = tick + rules.drift * TICKS_PER_SECOND;
        }
        if (tick >= pulseAt) pulse();
      }
      invalidate();
    } else if (phase === "intro" && phaseTicks >= 25) {
      enter("play");
    } else if (phase === "open" && phaseTicks < 75) {
      if (phaseTicks <= OPEN_WORD_AT + 1) invalidate();
    } else if (phase === "open") {
      level += 1;
      tries = Math.min(MAX_TRIES, tries + 1);
      newLock();
      enter("intro");
    } else if (phase === "alarm" && phaseTicks >= 30) {
      timeLeft = timeFull;
      enter("play");
    } else if (phase === "empty" && phaseTicks >= 50) {
      level = 1;
      tries = TRIES;
      newLock();
      enter("intro");
    }
  },

  input(event: BusyInputEvent): void {
    if (phase !== "play") return;
    if (event.key === "encoder") tune(event.delta);
    else if (event.key === "ok" && event.action === "short") lockIn();
    else if (event.key === "start" && event.action === "short") open();
  },

  demo(): BusyInputEvent | null | "done" {
    if (level > demoFrom) return "done";
    if (phase !== "play" || tick < demoWait) return null;
    if (done()) {
      if (!demoPaused) {
        demoPaused = true;
        demoWait = tick + 12;
        return null;
      }
      demoWait = tick + 20;
      return button("start", "short");
    }
    if (tuned === target) {
      demoWait = tick + 14;
      return button("ok", "short");
    }
    const arriving = Math.abs(target - tuned) === 1;
    demoWait = tick + (arriving ? 16 : 6);
    return wheel(target > tuned ? 1 : -1);
  },

  render(): Frame {
    if (phase === "play") {
      drawStill();
      return { strips: scope() };
    }
    if (phase === "intro") return textOnly(`LEVEL ${level}`, TEXT_WHITE);
    if (phase === "open") return opening();
    if (phase === "alarm") return textOnly("ALARM!", TEXT_RED);
    return textOnly("LOCKOUT", TEXT_AMBER);
  },
};
