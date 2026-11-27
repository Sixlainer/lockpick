import {
  DIM,
  GOLD,
  GREEN,
  HUE_STEEL,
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
  strip,
  textOnly,
  type Flash,
  type Frame,
  type Strip,
  type Mode,
  wheel,
} from "./core";

const TICKS_PER_SECOND = 20;
const WRONG_COST = 0.2;
const TRIES = 3;
const MAX_TRIES = 4;

const POINTER_X = 20;
const MARK_STEP = 4;

interface Level {
  range: number;
  numbers: number;
  seconds: number;
  fakes: number;
}

const LEVELS: Level[] = [
  { range: 20, numbers: 3, seconds: 85, fakes: 0 },
  { range: 30, numbers: 3, seconds: 85, fakes: 0 },
  { range: 40, numbers: 3, seconds: 85, fakes: 1 },
  { range: 40, numbers: 4, seconds: 85, fakes: 1 },
  { range: 50, numbers: 4, seconds: 75, fakes: 2 },
  { range: 60, numbers: 4, seconds: 70, fakes: 2 },
  { range: 60, numbers: 5, seconds: 70, fakes: 3 },
  { range: 60, numbers: 5, seconds: 65, fakes: 3 },
  { range: 60, numbers: 5, seconds: 55, fakes: 4 },
  { range: 60, numbers: 5, seconds: 50, fakes: 5 },
];

type Phase = "intro" | "play" | "open" | "alarm" | "empty";

let phase: Phase = "intro";
let phaseTicks = 0;
let level = 1;
let rules: Level = LEVELS[0];
let tries = TRIES;
let tick = 0;

let code: number[] = [];
let fakes: number[][] = [];
let found = 0;
let current = 0;
let timeLeft = 0;
let timeFull = 1;

const flash: Flash = { kind: "none", shownAt: -1 };
let demoWait = 0;
let still = false;
let demoFrom = 1;
let demoPaused = false;

function randomNumber(): number {
  return Math.floor(Math.random() * rules.range);
}

function apart(a: number, b: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, rules.range - d);
}

function newLock(): void {
  rules = LEVELS[Math.min(level, LEVELS.length) - 1];
  current = randomNumber();

  code = [];
  fakes = [];
  let previous = current;
  for (let i = 0; i < rules.numbers; i += 1) {
    let n = randomNumber();
    while (apart(n, previous) < 3) n = randomNumber();
    code.push(n);
    previous = n;

    const decoys: number[] = [];
    while (decoys.length < rules.fakes) {
      const d = randomNumber();
      if (apart(d, n) >= 2 && decoys.indexOf(d) < 0) decoys.push(d);
    }
    fakes.push(decoys);
  }

  found = 0;
  timeFull = rules.seconds * TICKS_PER_SECOND;
  timeLeft = timeFull;
  setFlash(flash, "none");
}

function enter(next: Phase): void {
  phase = next;
  phaseTicks = 0;
  still = false;
  setFlash(flash, "none");
}

function turnDial(delta: number): void {
  current = (current + delta + rules.range) % rules.range;
  let kind: Flash["kind"] = "none";
  if (found < code.length) {
    if (current === code[found]) kind = "real";
    else if (fakes[found].indexOf(current) >= 0) kind = "fake";
  }
  setFlash(flash, kind);

  if (kind === "real") play("click");
  else if (kind === "fake") play("fake");
  else play("tick", true);
}

function lockIn(): void {
  if (found >= code.length) return;
  if (current === code[found]) {
    found += 1;
    play("set");
  } else {
    timeLeft -= timeFull * WRONG_COST;
    play("drop");
  }
  still = false;
  invalidate();
}

function pull(): void {
  if (found >= code.length) {
    play("open");
    enter("open");
    return;
  }
  play("rattle");
  if (found > 0) {
    found -= 1;
    still = false;
    invalidate();
  }
}

const MARKS_W = 41;
const MARKS_Y = 12;
const marks: Strip[] = [];

function dialMarks(): Strip {
  const stand = current % 5;
  if (marks[stand]) return marks[stand];

  const cells = new Uint8Array(MARKS_W * 4).fill(46);
  for (let k = stand - 5; k <= stand + 5; k += 1) {
    const column = POINTER_X + (k - stand) * MARK_STEP;
    const first = ((k % 5) + 5) % 5 === 0 ? 0 : 2;
    for (let row = first; row < 4; row += 1) cells[row * MARKS_W + column] = 48 + SHADES;
  }
  const rows: string[] = [];
  for (let row = 0; row < 4; row += 1) {
    rows.push(
      String.fromCharCode.apply(null, cells.subarray(row * MARKS_W, (row + 1) * MARKS_W) as unknown as number[]),
    );
  }
  marks[stand] = strip(0, 0, MARKS_Y, HUE_STEEL, rows);
  return marks[stand];
}

function drawStill(): void {
  if (still) return;
  still = true;
  clear();
  box(POINTER_X - 1, 0, 3, 1, WHITE);
  px(POINTER_X, 1, WHITE);
  for (let i = 0; i < code.length; i += 1) {
    const blink = i === found && tick % 10 < 5;
    box(43 + i * 4, 6, 3, 3, i < found ? GREEN : blink ? WHITE : DIM);
  }
  drawStatus(tries, timeLeft / timeFull);
}

const SPIN_TICKS = 16;
const SWING_TICKS = 18;

function door(t: number): string {
  beginSprite(22, 12);
  const swing = Math.max(0, Math.min(SWING_TICKS, t - SPIN_TICKS));
  const whole = Math.round(22 - (swing * 20) / SWING_TICKS);

  if (swing > 0) {
    box(8, 9, 12, 2, GOLD);
    box(10, 6, 8, 2, GOLD);
    px(9 + (Math.floor(t / 2) % 10), 9, WHITE);
  }

  box(0, 0, whole, 12, DIM);
  box(0, 0, whole, 1, STEEL);
  box(0, 11, whole, 1, STEEL);
  box(whole - 1, 0, 1, 12, STEEL);

  if (swing === 0) {
    const upright = t >= SPIN_TICKS || Math.floor(t / 3) % 2 === 0;
    for (let i = -2; i <= 2; i += 1) {
      if (upright) {
        px(11 + i, 5, WHITE);
        px(11, 5 + i, WHITE);
      } else {
        px(11 + i, 5 + i, WHITE);
        px(11 + i, 5 - i, WHITE);
      }
    }
  }
  return endSprite();
}

function opening(): Frame {
  if (!still) {
    still = true;
    clear();
    box(4, 0, 26, 1, STEEL);
    box(4, 15, 26, 1, STEEL);
    box(4, 0, 1, 16, STEEL);
    box(29, 0, 1, 16, STEEL);
  }
  const frame: Frame = { strips: [place(0, 7, 2, door(phaseTicks))] };
  if (phaseTicks >= SPIN_TICKS + SWING_TICKS) frame.label = { text: "OPEN", color: TEXT_GREEN, x: 51 };
  return frame;
}

export const safeLock: Mode = {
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
      ageFlash(flash, tick);
      if (tick % 5 === 0) {
        still = false;
        invalidate();
      }
    } else if (phase === "intro" && phaseTicks >= 25) {
      enter("play");
    } else if (phase === "open" && phaseTicks < 70) {
      invalidate();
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
    if (event.key === "encoder") turnDial(event.delta);
    else if (event.key === "ok" && event.action === "short") lockIn();
    else if (event.key === "start" && event.action === "short") pull();
  },

  demo(): BusyInputEvent | null | "done" {
    if (level > demoFrom) return "done";
    if (phase !== "play" || tick < demoWait) return null;
    if (found >= code.length) {
      if (!demoPaused) {
        demoPaused = true;
        demoWait = tick + 12;
        return null;
      }
      demoWait = tick + 20;
      return button("start", "short");
    }
    if (current === code[found]) {
      demoWait = tick + 10;
      return button("ok", "short");
    }
    const ahead = (code[found] - current + rules.range) % rules.range;
    const delta = ahead <= rules.range / 2 ? 1 : -1;
    const arriving = ahead === 1 || ahead === rules.range - 1;
    demoWait = tick + (arriving ? 14 : 4);
    return wheel(delta);
  },

  render(): Frame {
    if (phase === "play") {
      drawStill();
      const lit = flashKind(flash, tick);
      return {
        strips: [dialMarks()],
        label: {
          text: String(current),
          color: lit === "none" ? "#6FA8FFFF" : lit === "real" ? TEXT_WHITE : TEXT_AMBER,
          x: POINTER_X,
          y: 7,
        },
      };
    }
    if (phase === "intro") return textOnly(`LEVEL ${level}`, TEXT_WHITE);
    if (phase === "open") return opening();
    if (phase === "alarm") return textOnly("ALARM!", TEXT_RED);
    return textOnly("CAUGHT", TEXT_AMBER);
  },
};
