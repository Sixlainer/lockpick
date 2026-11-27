import manifest from "./appmeta/manifest.json";

export const APP = manifest.id;
const API = `http://${__BUSY_ADDR__}/api`;

export const W = 72;
export const H = 16;
export const TICK_MS = 50;

export const LEVELS = 4;
export type Hue = number;
export const HUE_STEEL: Hue = 0;
export const HUE_GOLD: Hue = 1;
export const HUE_GREEN: Hue = 2;
export const HUE_WHITE: Hue = 3;
export const HUE_RED: Hue = 4;
export const HUE_AMBER: Hue = 5;

const HUES: [number, number, number][] = [
  [0x8a, 0x93, 0xa0],
  [0xff, 0xc4, 0x00],
  [0x30, 0xe0, 0x60],
  [0xff, 0xff, 0xff],
  [0xff, 0x30, 0x30],
  [0xff, 0x9a, 0x00],
];
const SHADE_CHARS = "bcdefghijklmnopqrstuvwxy";

const SHADE_CODES = new Uint8Array(SHADE_CHARS.length);
for (let i = 0; i < SHADE_CHARS.length; i += 1) SHADE_CODES[i] = SHADE_CHARS.charCodeAt(i);

export function shade(hue: Hue, level: number): number {
  return SHADE_CODES[hue * LEVELS + level - 1];
}

export const NONE = 46;
export const DIM = 97;
export const STEEL = shade(HUE_STEEL, LEVELS);
export const GOLD = shade(HUE_GOLD, LEVELS);
export const GREEN = shade(HUE_GREEN, LEVELS);
export const WHITE = shade(HUE_WHITE, LEVELS);
export const RED = shade(HUE_RED, LEVELS);
export const AMBER = shade(HUE_AMBER, LEVELS);

export const TEXT_WHITE = "#FFFFFFFF";
export const TEXT_GREEN = "#30E060FF";
export const TEXT_RED = "#FF3030FF";
export const TEXT_AMBER = "#FF9A00FF";

function hex(value: number): string {
  const text = Math.round(value).toString(16).toUpperCase();
  return text.length < 2 ? `0${text}` : text;
}

const PALETTE: string[] = [". c none", "a c #39414A"];
for (let hue = 0; hue < HUES.length; hue += 1) {
  for (let level = 1; level <= LEVELS; level += 1) {
    const k = level / LEVELS;
    const rgb = HUES[hue];
    PALETTE.push(
      `${String.fromCharCode(shade(hue, level))} c #${hex(rgb[0] * k)}${hex(rgb[1] * k)}${hex(rgb[2] * k)}`,
    );
  }
}

const NL = "\\n";
const BODY_HEAD = `{"application_name":"${APP}","priority":50,"elements":[`;
const PALETTE_TEXT = PALETTE.join(NL);
const SCREEN_HEAD =
  `{"id":"scr","type":"xpmbitmap","x":0,"y":0,"align":"top_left","data":"` +
  `! XPM2${NL}${W} ${H} ${PALETTE.length} 1${NL}${PALETTE_TEXT}${NL}`;
const LABEL_HEAD = `{"id":"msg","type":"text","font":"normal","align":"center","z_index":3,`;

export type Sound =
  | "click"
  | "fake"
  | "set"
  | "drop"
  | "snap"
  | "open"
  | "rattle"
  | "tick"
  | "alarm"
  | "beat0"
  | "beat1"
  | "beat2"
  | "beat3"
  | "beat4"
  | "beat5"
  | "beat6"
  | "beat7"
  | "beat8";

export interface Label {
  text: string;
  color: string;
  x?: number;
  y?: number;
}

export interface Strip {
  id: number;
  text: string;
}

export interface Frame {
  label?: Label | null;
  strips?: Strip[];
}

export interface Mode {
  start(from?: number): void;
  step(): void;
  input(event: BusyInputEvent): void;
  render(): Frame;
  demo(): BusyInputEvent | null | "done";
}

export function wheel(delta: 1 | -1): BusyInputEvent {
  return { key: "encoder", action: delta > 0 ? "clockwise" : "counterclockwise", delta };
}

export function button(key: "ok" | "start", action: "press" | "release" | "short"): BusyInputEvent {
  return { key, action };
}

let stopped = false;
let audioBusy = false;

export function play(sound: Sound, droppable = false): void {
  if (stopped || (droppable && audioBusy)) return;
  audioBusy = true;
  const done = () => {
    audioBusy = false;
  };
  fetch(`${API}/audio/play`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ application_name: APP, path: `sounds/${sound}.snd` }),
  }).then(done, done);
}

const buf = new Uint8Array(W * H);
const saved = new Uint8Array(W * H);
let painted = true;

export function clear(): void {
  buf.fill(NONE);
  painted = true;
}

export function snapshot(): void {
  saved.set(buf);
}

export function restore(): void {
  buf.set(saved);
  painted = true;
}

let target = buf;
let targetW = W;
let targetH = H;

export function px(x: number, y: number, color: number): void {
  if (x >= 0 && x < targetW && y >= 0 && y < targetH) target[y * targetW + x] = color;
}

export function box(x: number, y: number, w: number, h: number, color: number): void {
  const left = Math.max(0, x);
  const right = Math.min(targetW, x + w);
  if (left >= right) return;
  for (let row = Math.max(0, y); row < Math.min(targetH, y + h); row += 1) {
    target.fill(color, row * targetW + left, row * targetW + right);
  }
}

export function column(x: number, from: number, to: number, color: number): void {
  for (let y = from; y < to; y += 1) px(x, y, color);
}

export function drawStatus(lives: number, gauge: number): void {
  for (let i = 0; i < lives; i += 1) box(64, 1 + i * 4, 2, 2, WHITE);
  const full = 13;
  const filled = Math.max(0, Math.min(full, Math.round(gauge * full)));
  box(69, 1, 2, full, DIM);
  box(69, 1 + full - filled, 2, filled, gauge > 0.67 ? GREEN : gauge > 0.34 ? AMBER : RED);
}

export interface Flash {
  kind: "none" | "real" | "fake";
  shownAt: number;
}

const FLASH_TICKS = 6;

export function setFlash(flash: Flash, kind: Flash["kind"]): void {
  flash.kind = kind;
  flash.shownAt = -1;
  invalidate();
}

export function flashKind(flash: Flash, tick: number): Flash["kind"] {
  if (flash.kind !== "none" && flash.shownAt < 0) flash.shownAt = tick;
  return flash.kind;
}

export function ageFlash(flash: Flash, tick: number): void {
  if (flash.kind !== "none" && flash.shownAt >= 0 && tick - flash.shownAt >= FLASH_TICKS) {
    setFlash(flash, "none");
  }
}

export function textOnly(text: string, color: string): Frame {
  clear();
  return { label: { text, color } };
}

const STRIP_PALETTES: string[] = [];
for (let hue = 0; hue < HUES.length; hue += 1) {
  let palette = ". c none";
  for (let level = 1; level <= LEVELS; level += 1) {
    const k = level / LEVELS;
    const rgb = HUES[hue];
    palette += `${NL}${level} c #${hex(rgb[0] * k)}${hex(rgb[1] * k)}${hex(rgb[2] * k)}`;
  }
  STRIP_PALETTES.push(palette);
}
let stripsMade = 0;
const STRIP_HEADS = [
  `{"id":"w0","type":"xpmbitmap","align":"top_left","z_index":1,`,
  `{"id":"w1","type":"xpmbitmap","align":"top_left","z_index":2,`,
];
const STRIP_HIDDEN = STRIP_HEADS.map(
  (head) => `${head}"x":-300,"y":-300,"data":"! XPM2${NL}1 1 1 1${NL}. c none${NL}."}`,
);

export function strip(slot: number, x: number, y: number, hue: Hue, rows: string[]): Strip {
  const text = [
    STRIP_HEADS[slot],
    `"x":${x},"y":${y},"data":"! XPM2${NL}${rows[0].length} ${rows.length} ${LEVELS + 1} 1${NL}`,
    STRIP_PALETTES[hue],
    NL,
    rows.join(NL),
    '"}',
  ].join("");
  stripsMade += 1;
  return { id: stripsMade, text };
}

const scratch = new Uint8Array(W * H);

export function beginSprite(width: number, height: number): void {
  target = scratch;
  targetW = width;
  targetH = height;
  scratch.fill(NONE, 0, width * height);
}

export function endSprite(): string {
  const rows: string[] = [];
  for (let y = 0; y < targetH; y += 1) {
    rows.push(
      String.fromCharCode.apply(null, scratch.subarray(y * targetW, y * targetW + targetW) as unknown as number[]),
    );
  }
  const sprite = [
    `"data":"! XPM2${NL}${targetW} ${targetH} ${PALETTE.length} 1${NL}`,
    PALETTE_TEXT,
    NL,
    rows.join(NL),
    '"}',
  ].join("");
  target = buf;
  targetW = W;
  targetH = H;
  return sprite;
}

export function place(slot: number, x: number, y: number, sprite: string): Strip {
  stripsMade += 1;
  return { id: stripsMade, text: [STRIP_HEADS[slot], `"x":${x},"y":${y},`, sprite].join("") };
}

let dirty = true;
let inFlight = 0;
const DEPTH = 2;
const shown = { strips: [0, 0], label: "" };
const NO_STRIP = -1;

export function invalidate(): void {
  dirty = true;
}

export function present(render: () => Frame, then: () => void): void {
  if (inFlight >= DEPTH || !dirty || stopped) return;
  dirty = false;

  const frame = render();
  const pieces: string[] = [BODY_HEAD];

  if (painted) {
    painted = false;
    const rows: string[] = [];
    for (let y = 0; y < H; y += 1) {
      rows.push(String.fromCharCode.apply(null, buf.subarray(y * W, y * W + W) as unknown as number[]));
    }
    pieces.push(SCREEN_HEAD, rows.join(NL), '"}', ",");
  }

  for (let i = 0; i < STRIP_HEADS.length; i += 1) {
    const band = frame.strips && frame.strips[i];
    const id = band ? band.id : NO_STRIP;
    if (id !== shown.strips[i]) {
      pieces.push(band ? band.text : STRIP_HIDDEN[i], ",");
      shown.strips[i] = id;
    }
  }

  const label = frame.label;
  const text = label
    ? `"x":${label.x ?? 36},"y":${label.y ?? 8},"color":"${label.color}","text":${JSON.stringify(label.text)}}`
    : `"x":-300,"y":-300,"color":"${TEXT_WHITE}","text":"-"}`;
  if (text !== shown.label) {
    pieces.push(LABEL_HEAD, text, ",");
    shown.label = text;
  }
  if (pieces.length === 1) return;
  pieces[pieces.length - 1] = "]}";

  inFlight += 1;
  const done = () => {
    inFlight -= 1;
    if (!stopped) then();
  };
  fetch(`${API}/display/draw`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: pieces.join(""),
  }).then(done, done);
}

export function shutdown(then: () => void): void {
  stopped = true;
  fetch(`${API}/display/draw?application_name=${APP}`, { method: "DELETE" }).then(then, then);
}
