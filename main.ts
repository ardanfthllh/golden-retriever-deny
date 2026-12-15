// Deny Everything: The Golden Retriever Sofa Cushion Contest
// One editorial cartoon, drawn from scratch: a golden retriever sitting
// statue-proud in the middle of an exploded sofa cushion, white fluff
// everywhere (including on its own head), glancing sideways with the
// unshakeable calm of a dog who has never seen that cushion in its life.
// Node stdlib only. The PNG is encoded by hand (zlib + CRC32), the scene
// is rasterised at 2x and box-downsampled for clean anti-aliased edges. Guard: 1024x1024, ≤1MiB.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- canvas
const W = 1024;
const SS = 2; // supersampling factor
const IW = W * SS;
const buf = new Uint8Array(IW * IW * 3);

type RGB = [number, number, number];
function hex(h: string): RGB {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

// palette: warm wall, teal sofa, golden dog, white fluff -- punchy & limited
const WALL = hex("#f4dfba");
const WALL_D = hex("#e8cb9c");
const FLOOR = hex("#c98a5c");
const FLOOR_D = hex("#b2764a");
const RUG = hex("#b84a3c");
const RUG_D = hex("#9c3a2f");
const SOFA = hex("#17808e");
const SOFA_L = hex("#25a0ae");
const SOFA_D = hex("#0e5a66");
const SOFA_XD = hex("#08333b");
const SOFA_LINE = hex("#123f47");
const GOLD = hex("#eda93c");
const GOLD_L = hex("#f7c65e");
const GOLD_D = hex("#c97a24");
const GOLD_XD = hex("#a55f18");
const CREAM = hex("#fff0d2");
const INK = hex("#4a2e1b");
const FLUFF = hex("#ffffff");
const FLUFF_SH = hex("#d9e7ea");
const FLUFF_LINE = hex("#7d969e");
const RED = hex("#d64541");
const NAVY = hex("#22304a");

function put(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= IW || y >= IW) return;
  const i = (y * IW + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function blend(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= IW || y >= IW) return;
  const i = (y * IW + x) * 3;
  buf[i] = buf[i] * (1 - a) + c[0] * a;
  buf[i + 1] = buf[i + 1] * (1 - a) + c[1] * a;
  buf[i + 2] = buf[i + 2] * (1 - a) + c[2] * a;
}

// deterministic RNG (mulberry32) so every run draws the identical picture
let seed = 20261215;
function rnd(): number {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

type Pt = [number, number];

// ---------------------------------------------------------------- shapes
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) put(xx, yy, c);
}

function fillPoly(pts: Pt[], c: RGB): void {
  const p = pts.map(([x, y]): Pt => [x * SS, y * SS]);
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of p) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(IW - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = [];
    for (let i = 0; i < p.length; i++) {
      const [x1, yy1] = p[i];
      const [x2, yy2] = p[(i + 1) % p.length];
      if ((yy1 <= y && yy2 > y) || (yy2 <= y && yy1 > y)) {
        xs.push(x1 + ((y - yy1) / (yy2 - yy1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k])), xb = Math.min(IW - 1, Math.round(xs[k + 1]));
      for (let x = xa; x <= xb; x++) put(x, y, c);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0, alpha = 1): void {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const ext = Math.max(rx, ry) + 2;
  const x0 = Math.floor((cx - ext) * SS), x1 = Math.ceil((cx + ext) * SS);
  const y0 = Math.floor((cy - ext) * SS), y1 = Math.ceil((cy + ext) * SS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
      if (u * u + v * v <= 1) {
        if (alpha >= 1) put(x, y, c); else blend(x, y, c, alpha);
      }
    }
  }
}

function capsule(a: Pt, b: Pt, width: number, c: RGB): void {
  const r = width / 2;
  const x0 = Math.floor((Math.min(a[0], b[0]) - r - 1) * SS);
  const x1 = Math.ceil((Math.max(a[0], b[0]) + r + 1) * SS);
  const y0 = Math.floor((Math.min(a[1], b[1]) - r - 1) * SS);
  const y1 = Math.ceil((Math.max(a[1], b[1]) + r + 1) * SS);
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x / SS, py = y / SS;
      let t = ((px - a[0]) * dx + (py - a[1]) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = a[0] + t * dx - px, qy = a[1] + t * dy - py;
      if (qx * qx + qy * qy <= r * r) put(x, y, c);
    }
  }
}

function strokePath(pts: Pt[], width: number, c: RGB, closed = false): void {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) capsule(pts[i], pts[(i + 1) % pts.length], width, c);
}

function bezier(a: Pt, b: Pt, c1: Pt, d: Pt, steps = 40): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    out.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c1[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c1[1] + t * t * t * d[1],
    ]);
  }
  return out;
}

// Chaikin corner-cutting: turns a handful of control points into a smooth blob
function smooth(pts: Pt[], iter = 3): Pt[] {
  let p = pts;
  for (let k = 0; k < iter; k++) {
    const out: Pt[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}

function shape(pts: Pt[], fill: RGB, line: RGB, lineW = 7): void {
  fillPoly(pts, fill);
  strokePath(pts, lineW, line, true);
}

function roundedRect(x: number, y: number, w: number, h: number, r: number, fill: RGB, line: RGB, lineW = 7): void {
  const pts: Pt[] = [];
  const corners: Pt[] = [[x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r], [x + r, y + r]];
  const starts = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i <= 10; i++) {
      const a = starts[k] + (i / 10) * (Math.PI / 2);
      pts.push([corners[k][0] + Math.cos(a) * r, corners[k][1] + Math.sin(a) * r]);
    }
  }
  shape(pts, fill, line, lineW);
}

function arcPts(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, steps = 36): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

// A puff of cushion stuffing: bumpy blob, white, soft grey-blue outline,
// with a couple of inner curls so it reads as fluff and not as a cloud sticker.
function fluff(cx: number, cy: number, r: number, phase: number): void {
  const pts: Pt[] = [];
  const bumps = 9;
  for (let i = 0; i < bumps * 6; i++) {
    const a = (i / (bumps * 6)) * Math.PI * 2;
    const rr = r * (0.82 + 0.2 * Math.abs(Math.sin(a * bumps * 0.5 + phase)));
    pts.push([cx + Math.cos(a) * rr * 1.12, cy + Math.sin(a) * rr * 0.86]);
  }
  // soft shadow blob underneath, then the white puff
  fillPoly(pts.map(([x, y]): Pt => [x + r * 0.06, y + r * 0.14]), FLUFF_SH);
  shape(pts, FLUFF, FLUFF_LINE, Math.max(3.5, r * 0.1));
  strokePath(arcPts(cx - r * 0.28, cy + r * 0.05, r * 0.3, r * 0.2, Math.PI * 0.15, Math.PI * 1.05), Math.max(3, r * 0.07), FLUFF_SH);
  strokePath(arcPts(cx + r * 0.3, cy - r * 0.12, r * 0.26, r * 0.17, Math.PI * 1.1, Math.PI * 2.0), Math.max(3, r * 0.07), FLUFF_SH);
}

// small stray bit of stuffing drifting in the air
function bit(cx: number, cy: number, r: number, rot: number): void {
  ellipse(cx, cy, r * 1.5, r * 0.8, FLUFF_LINE, rot);
  ellipse(cx, cy - 1.5, r * 1.5 - 2.5, r * 0.8 - 2.5, FLUFF, rot);
}

// ---------------------------------------------------------------- the room
fillRect(0, 0, W, 800, WALL);
fillRect(0, 800, W, 224, FLOOR);
for (let i = 0; i < 6; i++) fillRect(0, 838 + i * 34, W, 3, FLOOR_D); // floorboards
fillRect(0, 792, W, 10, WALL_D); // skirting board
// rug under the sofa
ellipse(512, 905, 430, 105, RUG_D);
ellipse(512, 898, 415, 96, RUG);
ellipse(512, 898, 340, 72, hex("#c65a4a"));

// picture frame, knocked crooked by the blast -- a portrait of the culprit
{
  const cx = 168, cy = 185, ang = -0.13;
  const rot = (x: number, y: number): Pt => [
    cx + (x - cx) * Math.cos(ang) - (y - cy) * Math.sin(ang),
    cy + (x - cx) * Math.sin(ang) + (y - cy) * Math.cos(ang),
  ];
  shape([rot(78, 92), rot(258, 92), rot(258, 278), rot(78, 278)], hex("#8a5a33"), INK, 6);
  shape([rot(96, 110), rot(240, 110), rot(240, 260), rot(96, 260)], hex("#fdf3da"), INK, 4);
  // a bone in the portrait, because of course
  const b1 = rot(128, 172), b2 = rot(208, 198);
  capsule(b1, b2, 38, INK);
  capsule(b1, b2, 28, hex("#e8b04b"));
  for (const [bx, by] of [[122, 158], [134, 186], [202, 184], [214, 212]] as Pt[]) {
    const p = rot(bx, by);
    ellipse(p[0], p[1], 20, 20, INK);
    ellipse(p[0], p[1], 15, 15, hex("#e8b04b"));
  }
}

// a few early drifting bits behind everything
for (let i = 0; i < 26; i++) {
  bit(40 + rnd() * 944, 40 + rnd() * 560, 5 + rnd() * 8, rnd() * Math.PI);
}

// ---------------------------------------------------------------- the sofa
ellipse(512, 872, 440, 52, hex("#000000"), 0, 0.18); // ground shadow

// backrest
roundedRect(150, 352, 724, 330, 56, SOFA, SOFA_LINE, 8);
// back cushions: three panels, the middle one sagging where the dog sits
roundedRect(196, 386, 196, 252, 38, SOFA_L, SOFA_LINE, 6);
roundedRect(632, 386, 196, 252, 38, SOFA_L, SOFA_LINE, 6);
roundedRect(410, 398, 204, 240, 38, hex("#1d8f9c"), SOFA_LINE, 6);
for (const bx of [294, 730]) ellipse(bx, 512, 9, 9, SOFA_D); // buttons
ellipse(512, 530, 9, 9, SOFA_D);

// seat base
roundedRect(150, 648, 724, 196, 34, SOFA_D, SOFA_LINE, 8);
// surviving seat cushions, left and right
roundedRect(212, 622, 222, 104, 30, SOFA_L, SOFA_LINE, 7);
roundedRect(590, 622, 222, 104, 30, SOFA_L, SOFA_LINE, 7);
strokePath([[232, 700], [414, 700]], 5, SOFA_D);
strokePath([[610, 700], [792, 700]], 5, SOFA_D);

// the crime scene: dark burst hole where the middle cushion used to be
ellipse(512, 692, 128, 56, SOFA_XD);
ellipse(512, 684, 108, 44, hex("#0b4450"));

// armrests, plump and smug about surviving
roundedRect(104, 500, 138, 330, 58, SOFA, SOFA_LINE, 8);
roundedRect(782, 500, 138, 330, 58, SOFA, SOFA_LINE, 8);
ellipse(173, 528, 56, 34, SOFA_L);
ellipse(851, 528, 56, 34, SOFA_L);
strokePath(arcPts(173, 540, 52, 30, Math.PI * 0.05, Math.PI * 0.95), 5, SOFA_D);
strokePath(arcPts(851, 540, 52, 30, Math.PI * 0.05, Math.PI * 0.95), 5, SOFA_D);
// little wooden feet
fillRect(196, 838, 30, 40, hex("#7a4a26"));
fillRect(798, 838, 30, 40, hex("#7a4a26"));

// torn fabric flaps peeling back from the burst seam, stitching showing
function flap(pts: Pt[], flip: number): void {
  // pale underside of the torn fabric, so the rip reads against the teal
  shape(pts, hex("#8fd6de"), SOFA_LINE, 6);
  // dashed seam stitching along the tear
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    for (let t = 0.15; t < 0.95; t += 0.28) {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      capsule([x, y], [x + 13 * flip, y + 5], 4.5, CREAM);
    }
  }
}
flap([[434, 626], [326, 566], [382, 656], [308, 702], [428, 734]], -1);
flap([[590, 626], [698, 566], [642, 656], [716, 702], [596, 734]], 1);

// one escaped cushion spring, still boinging on the left
{
  const pts: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    pts.push([330 + Math.sin(t * Math.PI * 7) * 20, 648 - t * 118]);
  }
  strokePath(pts, 6, hex("#5b6b72"));
  ellipse(330, 522, 12, 8, hex("#5b6b72"));
}

// stuffing mound erupting from the hole, behind where the dog will sit
fluff(392, 676, 58, 1.2);
fluff(632, 676, 58, 4.0);
fluff(452, 646, 52, 2.6);
fluff(576, 646, 52, 0.4);
fluff(512, 632, 56, 5.1);

// ---------------------------------------------------------------- the dog
// tail: big feathery plume curling out to the right, mid-wag, unbothered
{
  const tail = bezier([618, 742], [760, 760], [806, 640], [748, 566]);
  strokePath(tail, 86, INK);
  strokePath(tail, 70, GOLD_D);
  strokePath(bezier([630, 730], [742, 738], [778, 646], [736, 588]), 34, GOLD_L);
}

// haunches: seated, knees out, taking up the whole crime scene
shape(smooth([[452, 640], [372, 668], [344, 764], [386, 826], [472, 830], [492, 736]]), GOLD, INK, 7);
shape(smooth([[572, 640], [652, 668], [680, 764], [638, 826], [552, 830], [532, 736]]), GOLD, INK, 7);
// hind paws poking out sideways
ellipse(392, 822, 52, 26, GOLD_L, -0.25);
strokePath(arcPts(392, 822, 52, 26, Math.PI * 0.9, Math.PI * 1.95), 6, INK);
ellipse(632, 822, 52, 26, GOLD_L, 0.25);
strokePath(arcPts(632, 822, 52, 26, Math.PI * 1.05, Math.PI * 2.1), 6, INK);

// torso: chest out, statue-proud
shape(
  smooth([[512, 468], [612, 500], [648, 620], [622, 762], [560, 824], [464, 824], [402, 762], [376, 620], [412, 500]]),
  GOLD, INK, 8,
);
// cream chest ruff with a zigzag feathered edge
{
  const pts: Pt[] = [[512, 500]];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    pts.push([512 + 74 * Math.sin(t * Math.PI * 0.62) + (i % 2 ? -16 : 10), 520 + t * 210]);
  }
  pts.push([512, 756]);
  for (let i = 5; i >= 0; i--) {
    const t = i / 5;
    pts.push([512 - 74 * Math.sin(t * Math.PI * 0.62) + (i % 2 ? 16 : -10), 520 + t * 210]);
  }
  fillPoly(smooth(pts, 1), CREAM);
}
// soft belly shading
ellipse(512, 770, 96, 44, GOLD_D, 0, 0.35);

// front legs: planted dead straight, like a dog posing for a portrait
for (const lx of [456, 568]) {
  capsule([lx, 668], [lx, 800], 66, INK);
  capsule([lx, 668], [lx, 800], 52, GOLD);
  capsule([lx - 12, 690], [lx - 12, 790], 16, GOLD_L);
  // paw
  ellipse(lx, 816, 44, 27, GOLD_L);
  strokePath(arcPts(lx, 816, 44, 27, Math.PI * 0.95, Math.PI * 2.05), 6, INK);
  strokePath([[lx - 15, 830], [lx - 15, 812]], 5, INK);
  strokePath([[lx + 15, 830], [lx + 15, 812]], 5, INK);
}

// collar, because this is clearly a well-kept, innocent pet
strokePath(arcPts(512, 478, 104, 62, Math.PI * 0.12, Math.PI * 0.88), 30, INK);
strokePath(arcPts(512, 478, 104, 62, Math.PI * 0.12, Math.PI * 0.88), 20, RED);
ellipse(512, 548, 17, 17, hex("#f2c14e"));
strokePath(arcPts(512, 548, 17, 17, 0, Math.PI * 2), 4, INK);

// ears: long, floppy, darker gold, framing the denial
shape(smooth([[428, 262], [356, 300], [344, 420], [378, 512], [434, 496], [448, 380]]), GOLD_D, INK, 7);
shape(smooth([[596, 262], [668, 300], [680, 420], [646, 512], [590, 496], [576, 380]]), GOLD_D, INK, 7);
strokePath(bezier([402, 320], [382, 400], [392, 452], [410, 478]), 9, GOLD_XD);
strokePath(bezier([622, 320], [642, 400], [632, 452], [614, 478]), 9, GOLD_XD);

// head, held high
shape(
  smooth([[512, 224], [622, 252], [660, 348], [628, 452], [556, 512], [468, 512], [396, 452], [364, 348], [402, 252]]),
  GOLD, INK, 8,
);
// forehead highlight + cheek fluff tufts
ellipse(512, 292, 92, 52, GOLD_L, 0, 0.55);
for (const s of [-1, 1]) {
  shape(
    [[512 + s * 128, 420], [512 + s * 168, 452], [512 + s * 124, 462], [512 + s * 158, 496], [512 + s * 108, 492]],
    GOLD, INK, 5,
  );
}

// muzzle
ellipse(512, 448, 96, 70, CREAM);
strokePath(arcPts(512, 448, 96, 70, Math.PI * 0.08, Math.PI * 0.92), 6, INK);
// nose
ellipse(512, 414, 40, 28, hex("#33231c"));
ellipse(498, 404, 13, 8, hex("#7a5c4c"), -0.5);
// the mouth: a flat, smug little smirk, curling up on one side only
strokePath([[512, 442], [512, 464]], 6, INK);
strokePath(bezier([512, 464], [478, 480], [452, 476], [440, 462]), 7, INK);
strokePath(bezier([512, 464], [544, 484], [574, 480], [588, 458]), 7, INK);
// one incriminating tuft of fluff still stuck to the corner of the mouth
fluff(596, 472, 26, 2.2);
capsule([578, 462], [556, 452], 5, FLUFF);

// eyes: looking pointedly AWAY from the wreckage, pupils slid sideways
for (const ex of [448, 576]) {
  ellipse(ex, 352, 30, 34, FLUFF);
  strokePath(arcPts(ex, 352, 30, 34, Math.PI * 1.02, Math.PI * 1.98), 7, INK); // upper lid
  ellipse(ex - 13, 346, 13, 15, hex("#2b1c12")); // pupil, slid left
  ellipse(ex - 17, 340, 4.5, 4.5, FLUFF);
}
// raised innocent brows -- the left one higher, for extra sincerity
strokePath(arcPts(448, 306, 40, 22, Math.PI * 1.12, Math.PI * 1.88), 9, GOLD_XD);
strokePath(arcPts(576, 314, 40, 22, Math.PI * 1.12, Math.PI * 1.88), 9, GOLD_XD);
// faint blush of a dog who would never
ellipse(414, 424, 24, 13, hex("#f0a35e"), 0, 0.5);
ellipse(610, 424, 24, 13, hex("#f0a35e"), 0, 0.5);

// evidence worn as a hat: a big puff balanced on top of the head,
// plus one caught on the ear
fluff(452, 222, 52, 0.9);
fluff(664, 330, 34, 3.3);
bit(560, 208, 9, 0.4);

// ---------------------------------------------------------------- the fluff, everywhere
// drifts piled on the armrests and seat
fluff(168, 486, 46, 1.7);
fluff(856, 486, 46, 5.6);
fluff(268, 632, 40, 2.9);
fluff(756, 632, 40, 0.2);
// front mound spilling over the dog's paws and off the sofa edge
fluff(352, 790, 62, 4.4);
fluff(672, 790, 62, 1.1);
fluff(444, 828, 54, 3.8);
fluff(584, 828, 54, 5.9);
fluff(512, 852, 58, 2.4);
// piles on the floor and rug
fluff(150, 900, 66, 0.6);
fluff(874, 900, 66, 3.1);
fluff(292, 942, 52, 5.3);
fluff(736, 942, 52, 1.9);
fluff(512, 958, 48, 4.8);
// airborne puffs, frozen mid-explosion around the perfectly calm dog
fluff(238, 352, 44, 2.1);
fluff(792, 330, 48, 4.9);
fluff(310, 196, 36, 5.8);
fluff(700, 168, 34, 1.4);
fluff(120, 640, 42, 3.6);
fluff(904, 648, 42, 0.8);
fluff(196, 796, 38, 5.0);
fluff(828, 796, 38, 2.7);
// small bits raining down in front
for (let i = 0; i < 34; i++) {
  bit(30 + rnd() * 964, 60 + rnd() * 880, 5 + rnd() * 9, rnd() * Math.PI);
}

// ---------------------------------------------------------------- speech bubble
// The denial, delivered flat. Tiny hand-drawn stroke font, no assets.
const GLYPHS: Record<string, Pt[][]> = {
  W: [[[0, 0], [0.2, 1], [0.5, 0.3], [0.8, 1], [1, 0]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.24, 0.66], [0.76, 0.66]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  C: [[[0.95, 0.22], [0.7, 0.02], [0.35, 0], [0.08, 0.22], [0, 0.5], [0.08, 0.78], [0.35, 1], [0.7, 0.98], [0.95, 0.78]]],
  U: [[[0, 0], [0, 0.72], [0.14, 0.94], [0.5, 1], [0.86, 0.94], [1, 0.72], [1, 0]]],
  S: [[[0.92, 0.18], [0.66, 0.02], [0.3, 0.04], [0.08, 0.24], [0.16, 0.44], [0.5, 0.52], [0.84, 0.6], [0.92, 0.78], [0.68, 0.98], [0.3, 0.98], [0.06, 0.84]]],
  H2: [],
  I: [[[0.5, 0], [0.5, 1]], [[0.15, 0], [0.85, 0]], [[0.15, 1], [0.85, 1]]],
  O: [],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  "?": [[[0.14, 0.24], [0.34, 0.04], [0.68, 0.04], [0.88, 0.24], [0.8, 0.46], [0.5, 0.58], [0.5, 0.74]]],
};
function drawText(text: string, cx: number, cy: number, size: number): void {
  const cw = size * 0.72, gap = size * 0.3;
  const total = text.length * cw + (text.length - 1) * gap;
  let x = cx - total / 2;
  for (const ch of text) {
    if (ch === "O") {
      strokePath(arcPts(x + cw / 2, cy + size / 2, cw / 2, size / 2, 0, Math.PI * 2), size * 0.17, NAVY, true);
    } else {
      for (const line of GLYPHS[ch] ?? []) {
        strokePath(line.map(([u, v]): Pt => [x + u * cw, cy + v * size]), size * 0.17, NAVY);
      }
      if (ch === "?") ellipse(x + cw / 2, cy + size * 0.96, size * 0.09, size * 0.09, NAVY);
    }
    x += cw + gap;
  }
}
{
  // bubble tail first, pointing at the dog's head
  shape([[688, 196], [620, 270], [752, 214]], FLUFF, NAVY, 6);
  roundedRect(606, 52, 376, 164, 54, FLUFF, NAVY, 7);
  drawText("WHAT", 794, 78, 52);
  drawText("CUSHION?", 794, 144, 44);
}

// editorial frame line
strokePath([[14, 14], [1010, 14], [1010, 1010], [14, 1010]], 6, hex("#8a6a44"), true);

// ---------------------------------------------------------------- PNG out
function downsample(): Uint8Array {
  const out = new Uint8Array(W * W * 3);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      for (let ch = 0; ch < 3; ch++) {
        let s = 0;
        for (let dy = 0; dy < SS; dy++)
          for (let dx = 0; dx < SS; dx++)
            s += buf[((y * SS + dy) * IW + x * SS + dx) * 3 + ch];
        out[o + ch] = Math.round(s / (SS * SS));
      }
    }
  }
  return out;
}

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function encodePNG(rgb: Uint8Array): Uint8Array {
  const raw = new Uint8Array(W * (1 + W * 3));
  for (let y = 0; y < W; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, W); v.setUint32(4, W);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
  return png;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "output";
mkdirSync(outDir, { recursive: true });
const png = encodePNG(downsample());
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${png.length} bytes, ${W}x${W})`);
