// Generates the stand-in pencil sketches in assets/sketches/.
// Run: node tools/make-sketches.mjs
// Each sketch is drawn from simple primitives, every line laid down twice with a
// little jitter, shading done with clipped hatching, on warm paper with grain.
// Replace the generated files with real scans whenever they're ready.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sketches');
mkdirSync(OUT, { recursive: true });

const PAPER = '#ECE7E5';      // #FFFFFF warmed with #B2A5A1
const LEAD = '#32292A';       // graphite, warm
const LEAD2 = '#373A3D';      // graphite, cool (shading)

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sketch(name, w, h, seed, draw) {
  const r = rng(seed);
  const rnd = (a, b) => a + r() * (b - a);
  const parts = [];
  const defs = [];
  let clipId = 0;
  const f = (n) => n.toFixed(1);

  // one pencil stroke: a slightly bowed line with overshoot
  function stroke(x1, y1, x2, y2, { w: sw = 1.1, o = 0.8, j = 1.6, bow = 2.2, c = LEAD } = {}) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const over = rnd(-1, 4);
    const ax = x1 - ux * over + rnd(-j, j), ay = y1 - uy * over + rnd(-j, j);
    const bx = x2 + ux * over + rnd(-j, j), by = y2 + uy * over + rnd(-j, j);
    const b = rnd(-bow, bow) * Math.min(1, len / 120);
    const cx = (ax + bx) / 2 - uy * b, cy = (ay + by) / 2 + ux * b;
    parts.push(`<path d="M${f(ax)} ${f(ay)}Q${f(cx)} ${f(cy)} ${f(bx)} ${f(by)}" stroke="${c}" stroke-width="${f(sw)}" stroke-opacity="${o.toFixed(2)}"/>`);
  }
  // a line drawn twice, the way a hand goes back over it
  function L(x1, y1, x2, y2, k = 1) {
    stroke(x1, y1, x2, y2, { w: 1.5 * k, o: 0.86 });
    stroke(x1, y1, x2, y2, { w: 0.8 * k, o: 0.45, j: 2.6, bow: 3.5 });
  }
  function P(pts, closed = false, k = 1) {
    for (let i = 0; i < pts.length - 1; i++) L(...pts[i], ...pts[i + 1], k);
    if (closed) L(...pts[pts.length - 1], ...pts[0], k);
  }
  // smooth curve through points (Catmull-Rom), drawn twice
  function C(pts, k = 1) {
    for (let pass = 0; pass < 2; pass++) {
      const jj = pass ? 2.2 : 1.1;
      const q = pts.map(([x, y]) => [x + rnd(-jj, jj), y + rnd(-jj, jj)]);
      let d = `M${f(q[0][0])} ${f(q[0][1])}`;
      for (let i = 0; i < q.length - 1; i++) {
        const p0 = q[i - 1] || q[i], p1 = q[i], p2 = q[i + 1], p3 = q[i + 2] || p2;
        d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
      }
      parts.push(`<path d="${d}" stroke="${LEAD}" stroke-width="${f((pass ? 0.7 : 1.2) * k)}" stroke-opacity="${pass ? 0.4 : 0.78}"/>`);
    }
  }
  // sketched ellipse, a touch more than one lap
  function E(cx, cy, rx, ry, { k = 1, from = 0, to = Math.PI * 2.12, laps = 2 } = {}) {
    for (let pass = 0; pass < laps; pass++) {
      const start = from + rnd(-0.3, 0.3);
      const n = Math.max(18, Math.round((Math.abs(to - from) * Math.max(rx, ry)) / 9));
      const wob = rnd(0, Math.PI * 2);
      let d = '';
      for (let i = 0; i <= n; i++) {
        const t = start + ((to - from) * i) / n;
        const rr = 1 + 0.025 * Math.sin(t * 2 + wob) + (pass ? 0.012 : 0);
        const x = cx + Math.cos(t) * rx * rr, y = cy + Math.sin(t) * ry * rr;
        d += (i ? 'L' : 'M') + f(x) + ' ' + f(y);
      }
      parts.push(`<path d="${d}" stroke="${LEAD}" stroke-width="${f((pass ? 0.7 : 1.2) * k)}" stroke-opacity="${pass ? 0.4 : 0.75}"/>`);
    }
  }
  // hatching clipped to a polygon
  function H(poly, { angle = -50, gap = 6, o = 0.55, cross = false, c = LEAD2 } = {}) {
    const id = `c${name}${clipId++}`;
    defs.push(`<clipPath id="${id}"><path d="M${poly.map(([x, y]) => f(x) + ' ' + f(y)).join('L')}Z"/></clipPath>`);
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const R = Math.hypot(maxX - minX, maxY - minY) / 2 + 10;
    const lines = [];
    const doAngle = (deg, op) => {
      const a = (deg * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      for (let t = -R; t <= R; t += gap * rnd(0.8, 1.25)) {
        const px = cx + nx * t, py = cy + ny * t;
        const s = R * rnd(0.85, 1.05);
        const x1 = px - ux * s + rnd(-3, 3), y1 = py - uy * s + rnd(-3, 3);
        const x2 = px + ux * s + rnd(-3, 3), y2 = py + uy * s + rnd(-3, 3);
        lines.push(`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${c}" stroke-width="${f(rnd(0.5, 0.95))}" stroke-opacity="${(op * rnd(0.6, 1)).toFixed(2)}"/>`);
      }
    };
    doAngle(angle, o);
    if (cross) doAngle(angle + 75, o * 0.7);
    parts.push(`<g clip-path="url(#${id})">${lines.join('')}</g>`);
  }
  // loose scribble cluster, for foliage
  function S(cx, cy, rx, ry, loops = 40, k = 0.9) {
    let d = '';
    let x = cx + rnd(-rx, rx) * 0.5, y = cy + rnd(-ry, ry) * 0.5;
    d = `M${f(x)} ${f(y)}`;
    for (let i = 0; i < loops; i++) {
      const a = rnd(0, Math.PI * 2), rr = Math.sqrt(r());
      const nx = cx + Math.cos(a) * rx * rr, ny = cy + Math.sin(a) * ry * rr;
      const c1x = x + rnd(-22, 22), c1y = y + rnd(-22, 22), c2x = nx + rnd(-22, 22), c2y = ny + rnd(-22, 22);
      d += `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(nx)} ${f(ny)}`;
      x = nx; y = ny;
    }
    parts.push(`<path d="${d}" stroke="${LEAD}" stroke-width="${f(0.75 * k)}" stroke-opacity="0.55"/>`);
  }
  // soft graphite smudge
  function smudge(cx, cy, rx, ry, o = 0.18) {
    const id = `g${name}${clipId++}`;
    defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="#B2A5A1" stop-opacity="${o}"/><stop offset="1" stop-color="#B2A5A1" stop-opacity="0"/></radialGradient>`);
    parts.push(`<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id})" stroke="none"/>`);
  }
  // the signature: two pencil slashes
  function sign() {
    const x = w - 70, y = h - 46;
    stroke(x, y + 22, x + 12, y - 4, { w: 1.4, o: 0.7, bow: 1 });
    stroke(x + 13, y + 22, x + 25, y - 4, { w: 1.4, o: 0.7, bow: 1 });
  }

  draw({ L, P, C, E, H, S, smudge, rnd, w, h });
  sign();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs>
<filter id="pencil" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.8"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="${seed + 7}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.16  0 0 0 0 0.16  0.32 0 0 0 -0.06"/></filter>
${defs.join('\n')}
</defs>
<rect width="${w}" height="${h}" fill="${PAPER}"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#pencil)">
${parts.join('\n')}
</g>
<rect width="${w}" height="${h}" filter="url(#grain)"/>
</svg>
`;
  writeFileSync(join(OUT, `${name}.svg`), svg);
  console.log(`${name}.svg  ${(svg.length / 1024).toFixed(0)} KB`);
}

/* ---------------------------------------------------------------- coffee */
sketch('coffee', 1000, 750, 11, ({ L, C, E, H, S, smudge, rnd }) => {
  smudge(500, 520, 380, 140, 0.22);
  // window behind, barely there
  L(90, 90, 90, 470, 0.6); L(90, 90, 360, 90, 0.6); L(225, 90, 225, 470, 0.5); L(90, 280, 360, 280, 0.5);
  H([[95, 95], [220, 95], [220, 275], [95, 275]], { angle: -60, gap: 9, o: 0.25 });
  // table
  L(40, 585, 960, 572); L(40, 604, 960, 592, 0.8);
  for (let i = 0; i < 7; i++) { const y = 625 + i * 16; C([[40, y], [300, y + rnd(-4, 4)], [620, y + rnd(-4, 4)], [960, y - 6]], 0.5); }
  H([[40, 604], [960, 592], [960, 750], [40, 750]], { angle: -20, gap: 8, o: 0.3 });
  // saucer
  E(500, 552, 215, 46); E(500, 548, 132, 26, { k: 0.8 });
  H([[300, 560], [500, 600], [700, 560], [690, 585], [500, 610], [310, 585]], { angle: -35, gap: 5, o: 0.45 });
  // cup body
  C([[392, 382], [398, 450], [418, 512], [446, 536]]);
  C([[608, 382], [602, 450], [582, 512], [554, 536]]);
  E(500, 534, 58, 10, { from: 0, to: Math.PI, laps: 2, k: 0.9 });
  E(500, 382, 108, 25);
  E(500, 386, 94, 19, { k: 0.7 });
  H([[410, 386], [590, 386], [500, 404]], { angle: -10, gap: 3.2, o: 0.75, cross: true, c: '#32292A' });
  // shading on the cup's right side
  H([[548, 392], [605, 390], [598, 455], [580, 512], [552, 536], [540, 470]], { angle: -55, gap: 5, o: 0.6, cross: true });
  // handle
  C([[606, 410], [662, 404], [676, 444], [640, 480], [592, 492]]);
  C([[604, 428], [645, 424], [650, 452], [626, 470], [596, 474]], 0.7);
  // spoon
  L(330, 556, 430, 572, 0.9); E(318, 553, 18, 8, { k: 0.8 });
  // steam
  for (let i = 0; i < 3; i++) {
    const x = 455 + i * 45;
    C([[x, 350], [x - 14, 318], [x + 12, 286], [x - 10, 250], [x + 8, 214]], 0.55);
  }
  // crumbs, a napkin corner
  L(720, 600, 860, 586, 0.7); L(860, 586, 905, 640, 0.7); L(720, 600, 770, 660, 0.7);
  H([[720, 600], [860, 586], [905, 640], [770, 660]], { angle: 30, gap: 7, o: 0.25 });
  S(800, 560, 6, 4, 4, 0.6);
});

/* --------------------------------------------------------------- gopuram */
sketch('gopuram', 800, 1000, 23, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(400, 520, 320, 420, 0.2);
  const ground = 905;
  L(30, ground, 770, ground - 4); L(30, ground + 14, 770, ground + 10, 0.6);
  // base
  P([[215, ground], [215, 770], [585, 770], [585, ground]]);
  L(205, 770, 595, 770); L(205, 758, 595, 758, 0.8);
  // doorway
  C([[355, ground], [355, 830], [400, 800], [445, 830], [445, ground]]);
  H([[360, ground], [360, 832], [400, 806], [440, 832], [440, ground]], { angle: -70, gap: 3.5, o: 0.7, cross: true, c: LEAD });
  for (let x = 240; x < 340; x += 32) P([[x, 880], [x, 800], [x + 20, 800], [x + 20, 880]], true, 0.6);
  for (let x = 465; x < 570; x += 32) P([[x, 880], [x, 800], [x + 20, 800], [x + 20, 880]], true, 0.6);
  // tiers
  let wB = 380, y = 758;
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const th = 80 - i * 4;
    const wT = wB - 30;
    const x1 = 400 - wB / 2, x2 = 400 + wB / 2, x3 = 400 + wT / 2, x4 = 400 - wT / 2;
    P([[x1, y], [x4, y - th], [x3, y - th], [x2, y]]);
    // ledge
    L(x4 - 10, y - th, x3 + 10, y - th); L(x4 - 10, y - th - 7, x3 + 10, y - th - 7, 0.7);
    // niches with figures
    const n = Math.max(3, 7 - Math.floor(i / 1.5));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const nx = x1 + (x2 - x1) * t, top = y - th + 14, bot = y - 8;
      const nw = Math.min(22, (wT / n) * 0.45);
      C([[nx - nw / 2, bot], [nx - nw / 2, top + 8], [nx, top], [nx + nw / 2, top + 8], [nx + nw / 2, bot]], 0.55);
      S(nx, (top + bot) / 2 + 4, nw * 0.28, (bot - top) * 0.3, 5, 0.6);
    }
    // shade the right face
    H([[x3 - 20, y - th], [x3, y - th], [x2, y], [x2 - 30, y]], { angle: -60, gap: 4, o: 0.6, cross: i % 2 === 0 });
    y -= th + 7;
    wB = wT;
  }
  // barrel roof
  const rl = 400 - wB / 2 + 6, rr = 400 + wB / 2 - 6;
  C([[rl, y], [rl - 8, y - 40], [rl + 16, y - 70], [400, y - 78], [rr - 16, y - 70], [rr + 8, y - 40], [rr, y]]);
  E(rl + 6, y - 40, 14, 26, { k: 0.7 }); E(rr - 6, y - 40, 14, 26, { k: 0.7 });
  H([[400, y - 76], [rr - 14, y - 68], [rr + 6, y - 38], [rr, y], [400, y]], { angle: -45, gap: 5, o: 0.45 });
  // kalasams
  for (let k = 0; k < 7; k++) {
    const kx = rl + 14 + ((rr - rl - 28) * k) / 6, ky = y - 80 - Math.sin((k / 6) * Math.PI) * 4;
    E(kx, ky, 7, 6, { k: 0.7 }); L(kx, ky - 6, kx, ky - 26, 0.6); E(kx, ky - 16, 3.5, 3, { k: 0.5, laps: 1 });
  }
  // a palm, some people, birds
  C([[672, ground], [668, 760], [676, 640], [690, 560]], 0.9);
  C([[674, ground], [674, 760], [681, 640], [694, 560]], 0.6);
  for (const [dx, dy] of [[-80, 30], [-60, -20], [70, 20], [60, -30], [10, -50], [-20, 40]]) C([[692, 560], [692 + dx * 0.5, 560 + dy * 0.6 - 15], [692 + dx, 560 + dy]], 0.7);
  for (const px of [120, 150, 520]) { E(px, ground - 52, 5, 6, { k: 0.6 }); L(px, ground - 46, px, ground - 20, 0.6); L(px, ground - 20, px - 5, ground, 0.5); L(px, ground - 20, px + 5, ground, 0.5); }
  for (const [bx, by] of [[150, 200], [180, 180], [620, 260]]) { C([[bx - 10, by], [bx - 4, by - 5], [bx, by]], 0.5); C([[bx, by], [bx + 4, by - 5], [bx + 10, by]], 0.5); }
});

/* ---------------------------------------------------------------- street */
sketch('street', 1000, 720, 37, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(520, 420, 420, 260, 0.2);
  const vx = 540, vy = 360;
  // road
  L(40, 720, vx - 10, vy + 8); L(960, 720, vx + 10, vy + 8);
  for (let i = 0; i < 6; i++) { const t = i / 6, t2 = t + 0.06; L(540 + (vx - 540) * t, 720 + (vy + 10 - 720) * t, 540 + (vx - 540) * t2, 720 + (vy + 10 - 720) * t2, 0.6); }
  // left buildings
  const left = [[40, 140], [190, 210], [300, 250], [390, 290], [455, 318]];
  for (let i = 0; i < left.length - 1; i++) {
    const [xa, ta] = left[i], [xb] = left[i + 1];
    const tb = ta + (vy - ta) * ((xb - xa) / (vx - xa)) * 0.9;
    const ba = 720 - (720 - vy) * ((xa - 40) / (vx - 40)) - 10, bb = 720 - (720 - vy) * ((xb - 40) / (vx - 40)) - 10;
    P([[xa, ba], [xa, ta], [xb, tb], [xb, bb]]);
    // windows
    const cols = 2;
    for (let c = 0; c < cols; c++) for (let rw = 0; rw < 2; rw++) {
      const u = 0.18 + c * 0.42, wx1 = xa + (xb - xa) * u, wx2 = xa + (xb - xa) * (u + 0.22);
      const yt = (x) => ta + (tb - ta) * ((x - xa) / (xb - xa)), yb = (x) => ba + (bb - ba) * ((x - xa) / (xb - xa));
      const v1 = 0.18 + rw * 0.32, v2 = v1 + 0.18;
      const q = [[wx1, yt(wx1) + (yb(wx1) - yt(wx1)) * v1], [wx2, yt(wx2) + (yb(wx2) - yt(wx2)) * v1], [wx2, yt(wx2) + (yb(wx2) - yt(wx2)) * v2], [wx1, yt(wx1) + (yb(wx1) - yt(wx1)) * v2]];
      P(q, true, 0.6);
      if ((c + rw + i) % 2 === 0) H(q, { angle: -70, gap: 3.5, o: 0.6, c: LEAD });
    }
    if (i % 2) H([[xa, ba], [xa, ta], [xb, tb], [xb, bb]], { angle: -30, gap: 9, o: 0.22 });
  }
  // right side: shop with awning, then wall
  P([[960, 640], [960, 170], [700, 285], [700, 520]]);
  P([[700, 285], [640, 315], [640, 470], [700, 520]], false, 0.8);
  P([[960, 330], [690, 380], [700, 420], [960, 390]], true);
  for (let k = 0; k < 7; k++) { const t = k / 7; L(960 - 270 * t, 330 + 50 * t, 960 - 260 * t, 390 + 30 * t, 0.6); }
  H([[960, 330], [690, 380], [700, 420], [960, 390]], { angle: 80, gap: 5, o: 0.45 });
  H([[960, 400], [705, 425], [705, 515], [960, 630]], { angle: -50, gap: 4.5, o: 0.6, cross: true });
  // poles and wires
  L(250, 690, 262, 120, 1.1); L(250, 170, 285, 165, 0.7);
  L(820, 700, 805, 110, 1.1); L(785, 160, 830, 155, 0.7);
  C([[0, 150], [130, 200], [262, 170]], 0.6); C([[262, 170], [420, 250], [540, 250]], 0.5);
  C([[262, 180], [500, 260], [805, 160]], 0.55); C([[805, 160], [900, 200], [1000, 175]], 0.6);
  C([[0, 175], [150, 220], [262, 190]], 0.5);
  // tree mass at the vanishing end
  S(560, 300, 60, 40, 30, 0.8);
  // a figure walking
  E(600, 520, 6, 7, { k: 0.6 }); L(600, 527, 598, 560, 0.7); L(598, 560, 590, 590, 0.6); L(598, 560, 607, 588, 0.6);
});

/* ---------------------------------------------------------------- window */
sketch('window', 800, 1000, 41, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(400, 470, 320, 400, 0.18);
  // wall texture
  for (let i = 0; i < 26; i++) { const y = rnd(40, 960), x = rnd(30, 700); L(x, y, x + rnd(30, 90), y + rnd(-2, 2), 0.35); }
  // arch frame
  C([[250, 760], [250, 330], [280, 230], [400, 180], [520, 230], [550, 330], [550, 760]]);
  C([[275, 750], [275, 335], [302, 250], [400, 208], [498, 250], [525, 335], [525, 750]], 0.7);
  // grill
  for (let x = 310; x <= 490; x += 45) L(x, 290 - Math.sin(((x - 275) / 250) * Math.PI) * 60 + 60, x, 750, 0.75);
  for (let y = 380; y < 750; y += 92) L(275, y, 525, y, 0.75);
  // dark inside
  H([[278, 750], [278, 340], [305, 255], [400, 212], [495, 255], [522, 340], [522, 750]], { angle: -65, gap: 3.6, o: 0.55, cross: true, c: LEAD });
  // shutters swung open
  P([[250, 330], [170, 300], [170, 790], [250, 760]], true);
  P([[550, 330], [630, 300], [630, 790], [550, 760]], true);
  for (let k = 1; k < 9; k++) { L(172, 300 + k * 54, 248, 330 + k * 48, 0.5); L(552, 330 + k * 48, 628, 300 + k * 54, 0.5); }
  H([[550, 330], [630, 300], [630, 790], [550, 760]], { angle: -40, gap: 6, o: 0.35 });
  // sill
  P([[220, 760], [580, 760], [600, 790], [200, 790]], true);
  H([[200, 790], [600, 790], [600, 806], [200, 806]], { angle: -10, gap: 3, o: 0.6 });
  // pot and plant
  P([[350, 760], [338, 690], [462, 690], [450, 760]], true, 0.9);
  E(400, 690, 62, 9, { k: 0.8 });
  H([[420, 692], [462, 692], [450, 758], [425, 758]], { angle: -60, gap: 4, o: 0.5 });
  for (const [dx, dy, s] of [[-70, -90, 1], [-30, -150, 1], [20, -170, 1], [70, -110, 1], [95, -60, 0.8], [-100, -40, 0.8], [0, -110, 0.9]]) {
    C([[400, 690], [400 + dx * 0.4, 690 + dy * 0.5], [400 + dx, 690 + dy]], 0.6);
    E(400 + dx, 690 + dy, 22 * s, 9 * s, { k: 0.6 });
  }
  // cast shadow
  H([[200, 806], [600, 806], [640, 850], [240, 850]], { angle: 10, gap: 6, o: 0.3 });
});

/* ------------------------------------------------------------------ chai */
sketch('chai', 1000, 750, 53, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(520, 470, 400, 180, 0.22);
  // bench
  L(60, 560, 940, 548); L(60, 590, 940, 578, 0.9);
  L(120, 590, 112, 720); L(150, 590, 146, 720, 0.7); L(860, 580, 868, 712); L(830, 582, 834, 712, 0.7);
  for (let i = 0; i < 4; i++) { const y = 566 + i * 6; C([[60, y], [420, y + rnd(-3, 3)], [940, y - 12]], 0.4); }
  // chai glass
  C([[300, 400], [310, 470], [318, 548]]); C([[400, 400], [390, 470], [382, 548]]);
  E(350, 400, 50, 11); E(350, 548, 32, 6, { from: 0, to: Math.PI, k: 0.8 });
  for (let x = 312; x <= 390; x += 13) L(x, 410, x + (350 - x) * 0.15, 540, 0.45);
  H([[304, 432], [397, 432], [383, 546], [318, 546]], { angle: -75, gap: 3.5, o: 0.55 });
  E(350, 432, 46, 9, { k: 0.7 });
  // a second glass behind
  C([[420, 430], [428, 490], [434, 545]], 0.7); C([[490, 430], [482, 490], [478, 545]], 0.7); E(455, 430, 35, 8, { k: 0.6 });
  // kettle
  E(680, 470, 120, 82);
  E(680, 400, 60, 13, { k: 0.8 }); C([[640, 392], [650, 370], [710, 370], [720, 392]], 0.8); E(680, 366, 9, 6, { k: 0.6 });
  C([[570, 470], [530, 452], [500, 420], [488, 396]]); C([[574, 492], [528, 470], [494, 410]], 0.7);
  C([[620, 405], [600, 330], [680, 300], [760, 330], [740, 405]]);
  C([[630, 405], [614, 342], [680, 318], [746, 342], [732, 405]], 0.6);
  H([[700, 395], [790, 430], [800, 480], [770, 530], [700, 552]], { angle: -50, gap: 4.5, o: 0.55, cross: true });
  E(680, 550, 110, 14, { from: 0, to: Math.PI, k: 0.8 });
  // steam from the glass and the spout
  C([[340, 380], [328, 350], [350, 320], [336, 290]], 0.5); C([[486, 388], [478, 360], [494, 330]], 0.5);
  // shadows
  H([[300, 552], [420, 552], [440, 566], [290, 566]], { angle: 0, gap: 2.5, o: 0.5 });
  H([[560, 552], [800, 548], [840, 566], [540, 568]], { angle: 0, gap: 2.5, o: 0.5 });
});

/* ----------------------------------------------------------------- chair */
sketch('chair', 800, 1000, 67, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(400, 560, 300, 360, 0.2);
  // floor tiles
  for (let i = 0; i < 6; i++) L(0, 820 + i * 34, 800, 812 + i * 34, 0.4);
  for (let k = -4; k < 9; k++) L(400 + k * 110, 820, 400 + k * 170, 1000, 0.35);
  // seat
  E(400, 600, 150, 40); E(400, 612, 150, 40, { from: 0, to: Math.PI, k: 0.8 });
  H([[250, 610], [550, 610], [520, 645], [400, 655], [280, 645]], { angle: -20, gap: 3.5, o: 0.6 });
  // legs
  C([[290, 640], [282, 760], [262, 900]]); C([[510, 640], [518, 760], [538, 900]]);
  C([[350, 650], [346, 770], [330, 880]], 0.8); C([[450, 650], [455, 770], [470, 880]], 0.8);
  E(400, 780, 98, 20, { k: 0.6 });
  // back
  C([[275, 598], [262, 470], [282, 330], [400, 292], [518, 330], [538, 470], [525, 598]]);
  C([[300, 594], [290, 474], [306, 352], [400, 318], [494, 352], [510, 474], [500, 594]], 0.75);
  C([[320, 470], [340, 400], [400, 380], [460, 400], [480, 470]], 0.6);
  C([[320, 470], [360, 520], [400, 470], [440, 520], [480, 470]], 0.55);
  H([[505, 340], [538, 470], [525, 598], [500, 594], [510, 474], [494, 352]], { angle: -60, gap: 3.5, o: 0.65, c: LEAD });
  // shadow
  H([[250, 905], [560, 900], [640, 950], [300, 960]], { angle: 5, gap: 5, o: 0.3 });
  // a cup on the seat, a folded paper
  P([[380, 590], [384, 556], [430, 556], [426, 590]], true, 0.7); E(407, 556, 23, 5, { k: 0.6 });
  P([[300, 598], [356, 586], [372, 604], [318, 614]], true, 0.6);
});

/* ------------------------------------------------------------------ tree */
sketch('tree', 1000, 720, 79, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(500, 330, 430, 260, 0.22);
  L(20, 620, 980, 610);
  // trunk
  C([[470, 615], [480, 520], [470, 420], [492, 330]], 1.3); C([[540, 612], [530, 520], [540, 430], [522, 330]], 1.3);
  H([[505, 610], [540, 612], [532, 500], [540, 420], [522, 335], [505, 345]], { angle: -80, gap: 4, o: 0.55, cross: true });
  // branches
  C([[492, 340], [420, 280], [330, 250]]); C([[520, 340], [600, 270], [700, 240]]); C([[505, 335], [500, 250], [520, 170]]);
  C([[440, 290], [400, 210]], 0.7); C([[610, 270], [650, 190]], 0.7);
  // aerial roots
  for (const x of [380, 400, 600, 640, 660]) C([[x, 270], [x + rnd(-6, 6), 420], [x + rnd(-8, 8), 560]], 0.4);
  // canopy
  S(500, 200, 330, 120, 120, 0.85);
  S(330, 230, 140, 70, 40, 0.75); S(690, 220, 140, 70, 40, 0.75);
  H([[220, 230], [780, 230], [740, 300], [500, 320], [260, 300]], { angle: -30, gap: 6, o: 0.35 });
  // bench under it
  L(640, 560, 840, 556); L(640, 572, 840, 568, 0.8); L(650, 572, 646, 612); L(830, 568, 834, 608);
  L(640, 530, 840, 526, 0.8); L(648, 530, 650, 560, 0.6); L(832, 526, 834, 556, 0.6);
  // ground shadow
  H([[260, 615], [760, 612], [700, 650], [320, 652]], { angle: 0, gap: 4, o: 0.35 });
});

/* --------------------------------------------------------------- bicycle */
sketch('bicycle', 1000, 720, 97, ({ L, P, C, E, H, S, smudge, rnd }) => {
  smudge(500, 420, 420, 220, 0.2);
  // wall + ground
  L(0, 600, 1000, 592); for (let i = 0; i < 9; i++) L(0, 80 + i * 58, 1000, 76 + i * 58, 0.3);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const x = (k * 190 + (i % 2) * 95) + 20; L(x, 80 + i * 58, x, 134 + i * 58, 0.25); }
  H([[0, 600], [1000, 592], [1000, 720], [0, 720]], { angle: -15, gap: 7, o: 0.25 });
  // wheels
  const wl = [300, 470], wr = [700, 470], R = 120;
  for (const [cx, cy] of [wl, wr]) {
    E(cx, cy, R, R * 0.98, { k: 1.1 }); E(cx, cy, R - 10, R * 0.98 - 10, { k: 0.6 });
    E(cx, cy, 10, 10, { k: 0.7 });
    for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2; L(cx, cy, cx + Math.cos(t) * (R - 12), cy + Math.sin(t) * (R - 12), 0.3); }
  }
  // frame
  const bb = [480, 480], seat = [440, 300], head = [640, 310];
  L(...wl, ...bb); L(...bb, ...seat); L(...seat, ...wl); L(...seat, ...head); L(...bb, 650, 340); L(...head, ...wr);
  L(seat[0] - 10, seat[1] + 30, seat[0] - 18, seat[1] - 10, 0.9);
  C([[400, 286], [440, 276], [480, 282]], 1.1); C([[402, 292], [440, 286], [478, 290]], 0.6);
  // handlebar + basket
  L(head[0], head[1], head[0] - 12, head[1] - 40); C([[600, 268], [628, 262], [660, 272], [690, 262]]);
  P([[655, 300], [770, 296], [760, 370], [665, 372]], true, 0.9);
  for (let k = 1; k < 6; k++) L(655 + k * 19, 300, 665 + k * 17, 372, 0.4);
  L(660, 335, 765, 333, 0.4);
  // flowers in the basket
  S(712, 280, 34, 18, 14, 0.7);
  // pedal, chain
  E(...bb, 22, 22, { k: 0.8 }); L(bb[0], bb[1], bb[0] + 26, bb[1] + 36, 0.8); L(bb[0] + 14, bb[1] + 36, bb[0] + 40, bb[1] + 36, 0.9);
  C([[300, 462], [400, 466], [480, 458]], 0.5); C([[300, 480], [400, 492], [480, 502]], 0.5);
  // shadow
  H([[180, 596], [820, 592], [760, 630], [240, 632]], { angle: 0, gap: 4, o: 0.35 });
});
