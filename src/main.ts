import {
  DIM,
  TEXT_WHITE,
  TICK_MS,
  WHITE,
  box,
  clear,
  invalidate,
  present,
  px,
  shutdown,
  type Frame,
  type Mode,
} from "./core";
import { pinLock } from "./pins";
import { safeLock } from "./safe";
import { waveLock } from "./wave";

const MODES: { name: string; mode: Mode }[] = [
  { name: "PINS", mode: pinLock },
  { name: "SAFE", mode: safeLock },
  { name: "WAVE", mode: waveLock },
];

const DEMO: number = -1;
const DEMO_LEVELS = [3, 2, 3];
let demoTicks = 0;
let demoOver = false;

let choice = 0;
let active: Mode | null = null;

function renderMenu(): Frame {
  clear();
  for (let i = 0; i < 3; i += 1) {
    px(4 - i, 5 + i, WHITE);
    px(4 - i, 9 - i, WHITE);
    px(67 + i, 5 + i, WHITE);
    px(67 + i, 9 - i, WHITE);
  }
  const left = 36 - MODES.length * 2 + 1;
  for (let i = 0; i < MODES.length; i += 1) box(left + i * 4, 14, 2, 1, i === choice ? WHITE : DIM);
  return { label: { text: MODES[choice].name, color: TEXT_WHITE, y: 7 } };
}

function render(): Frame {
  return active ? active.render() : renderMenu();
}

function demoStep(): void {
  demoTicks += 1;
  if (active) {
    const event = active.demo();
    if (event === "done") {
      active = null;
      choice = 0;
      demoOver = true;
      invalidate();
    } else if (event) {
      active.input(event);
    }
    return;
  }
  if (demoOver || demoTicks < 20 || demoTicks % 10 !== 0) return;
  if (choice !== DEMO) {
    choice += 1;
    invalidate();
  } else {
    active = MODES[choice].mode;
    active.start(DEMO_LEVELS[choice]);
  }
}

function main(): void {
  let stopped = false;
  let clock = Date.now();

  const pump = () => {
    if (stopped) return;
    const now = Date.now();
    for (let steps = 0; now - clock >= TICK_MS && steps < 6; steps += 1) {
      clock += TICK_MS;
      if (DEMO >= 0) demoStep();
      if (active) active.step();
    }
    if (now - clock >= TICK_MS) clock = now;
    present(render, pump);
  };

  pump();
  const timer = setInterval(pump, TICK_MS);

  const unbind = listen("input", (event) => {
    if (stopped) return;

    if (event.key === "back") {
      if (event.action !== "short") return;
      if (active) {
        active = null;
        invalidate();
        pump();
        return;
      }
      stopped = true;
      clearInterval(timer);
      shutdown(() => setTimeout(unbind, 0));
      return;
    }

    if (active) {
      active.input(event);
    } else if (event.key === "encoder") {
      choice = (choice + event.delta + MODES.length) % MODES.length;
      invalidate();
    } else if (event.action === "short") {
      active = MODES[choice].mode;
      active.start();
    }
    pump();
  });
}

main();
