/*!
 * Rubber Hose Revue characters and orchestra, for the web page.
 * The drawing, choreography and music code is copied verbatim from
 * "The Rubber Hose Revue" by Lucas Van De Weerd (MIT, see ./LICENSE),
 * https://github.com/Gitguy268/rubber-hose-revue (cartoon.html, asteroids.html).
 * Only changes: drawRock/drawUfo take their look target and state as arguments, and the code
 * sits inside closures so several characters can share a page.
 * The wrapper at the bottom is new: it crops one character out of the original 800x600 frame
 * onto a transparent canvas, keeps one shared clock, and lets a click jump a character to one
 * of the gags already in its choreography.
 */
(function () {
  'use strict';
  const W = 800, H = 600;
  const BPM = 120, BEAT = 60 / BPM;
  const LOOP = 16 * BEAT;
  const DRAW_FPS = 12, FILM_FPS = 24;
  const SMEAR = 34;
  const VOLUME = 0.5;
  const INK = '#0c0c0c', PAPER = '#f1f1f1';
  const GROUND = 468;
  const MOON = { x: 650, y: 110, r: 62 };
  const TAU = Math.PI * 2;
  const clampG = (v, a, b) => Math.max(a, Math.min(b, v));

  function makeStage(ctx) {
    let BOIL = 0;
    // ---- from cartoon.html (helpers, ink, limbs, eyes, gloves, smears) ----

    const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };  // repeatable 0..1
    const lerp = (a, b, k) => a + (b - a) * k;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

    const ell = (cx, cy, rx, ry, rot = 0, n = 22) => Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU, x = Math.cos(a) * rx, y = Math.sin(a) * ry, c = Math.cos(rot), s = Math.sin(rot);
      return [cx + x * c - y * s, cy + x * s + y * c];
    });
    const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
    const bez = (p0, p1, p2, p3, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
    });
    const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

    function ink(pts, o = {}) {
      const { w = 3, fill = null, stroke = INK, close = false, seed = 1, j = 1.3, v = 0.35 } = o;
      const n = pts.length, P = [];
      for (let i = 0; i < (close ? n : n - 1); i++) {            // split long edges so straight lines wobble too
        const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.round(dist(a, b) / 22));
        for (let q = 0; q < k; q++) P.push([lerp(a[0], b[0], q / k), lerp(a[1], b[1], q / k)]);
      }
      if (!close) P.push([pts[n - 1][0], pts[n - 1][1]]);
      const s = seed * 12.9898 + BOIL * 78.233, pa = hash(s) * TAU, pb = hash(s + 1) * TAU, pc = hash(s + 2) * TAU;
      for (let i = 0; i < P.length; i++) {
        P[i][0] += j * (Math.sin(i * 0.9 + pa) + 0.6 * Math.sin(i * 2.3 + pb));
        P[i][1] += j * (Math.cos(i * 0.8 + pb) + 0.6 * Math.sin(i * 2.1 + pc));
      }
      if (fill) {
        ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      }
      if (!stroke || !w) return;
      ctx.strokeStyle = stroke; ctx.lineCap = ctx.lineJoin = 'round';
      for (let i = 0; i < (close ? P.length : P.length - 1); i++) {   // one stroke per segment so the weight can vary
        const a = P[i], b = P[(i + 1) % P.length];
        ctx.lineWidth = w * (1 + v * Math.sin(i * 0.55 + pc));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }

    // A rubber hose limb: one curve, no elbows or knees. s = -1 gives an S-bend.
    function hose(a, b, bend, w, seed, s = 1, color = INK) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const pts = bez(a, [a[0] + dx * 0.33 + nx * bend, a[1] + dy * 0.33 + ny * bend],
                         [a[0] + dx * 0.66 + nx * bend * s, a[1] + dy * 0.66 + ny * bend * s], b);
      if (color !== INK) ink(pts, { w: w + 4.5, seed, j: 0.9, v: 0.12 });       // outline for white limbs
      ink(pts, { w, seed, j: 0.9, v: 0.12, stroke: color });
    }

    // White oval with a black pupil that has a wedge cut out of it. lx, ly: where it looks (-1..1).
    function pieEye(x, y, rx, ry, lx, ly, seed) {
      ink(ell(x, y, rx, ry, 0, 14), { fill: PAPER, w: 2, close: true, seed, j: 0.6 });
      const px = x + lx * rx * 0.32, py = y + ly * ry * 0.3 + ry * 0.15, r = rx * 0.6, R = ry * 0.55;
      ink(ell(px, py, r, R, 0, 12), { fill: INK, w: 0, close: true, seed: seed + 1, j: 0.4 });
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px + r * 0.5, py - R * 1.05); ctx.lineTo(px + r * 1.05, py - R * 0.35); ctx.fill();
    }

    // The classic three-dart white glove.
    function glove(p, ang, seed, r = 13) {
      const c = Math.cos(ang), s = Math.sin(ang);
      ink(ell(p[0] - s * r * 0.85, p[1] + c * r * 0.85, r * 0.5, r * 0.4, ang, 10), { fill: PAPER, w: 2.2, close: true, seed: seed + 1 });  // thumb
      ink(ell(p[0], p[1], r, r * 0.86, ang, 16), { fill: PAPER, w: 2.5, close: true, seed });
      for (let i = -1; i <= 1; i++) {
        const ox = -s * i * r * 0.34, oy = c * i * r * 0.34;
        ink([[p[0] + ox - c * r * 0.5, p[1] + oy - s * r * 0.5], [p[0] + ox + c * r * 0.05, p[1] + oy + s * r * 0.05]], { w: 1.5, seed: seed + 3 + i, j: 0.4 });
      }
    }

    // Smear frame: one stretched drawing that covers the whole move, with speed lines behind it.
    function smear(prev, cur, r, fill, seed) {
      const d = Math.min(dist(prev, cur), 110), ang = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]), c = Math.cos(ang), s = Math.sin(ang);
      const from = [cur[0] - c * d, cur[1] - s * d];
      ink(ell((from[0] + cur[0]) / 2, (from[1] + cur[1]) / 2, d / 2 + r, r * 0.72, ang, 26), { fill, w: 2.5, close: true, seed });
      for (let i = -1; i <= 1; i++) {
        const ox = -s * i * r * 0.7, oy = c * i * r * 0.7, a = r + 10, b = r + 34 - 8 * Math.abs(i);
        ink([[from[0] + ox - c * a, from[1] + oy - s * a], [from[0] + ox - c * b, from[1] + oy - s * b]], { w: 1.6, seed: seed + i });
      }
    }

    // ---- from cartoon.html (choreography) ----

    const SAW = [88, 84, 85, 88, 86, 83, 84, 86];             // one note every two beats
    const SAW_GLIDE = 0.15;                                    // fraction of the note spent sliding
    function sawPitch(beat) {                                  // shared by the sound and by the drawing of the blade
      const i = Math.floor(beat / 2) % 8, u = clamp((beat / 2 % 1) / SAW_GLIDE, 0, 1);
      return lerp(SAW[(i + 7) % 8], SAW[i], u * u * (3 - 2 * u));
    }

    function stretchK(beat) {
      if (beat < 12 || beat > 14.6) return 0;
      if (beat < 12.6) { const u = (beat - 12) / 0.6 - 1; return 1 + 2.2 * u * u * u + 1.2 * u * u; }   // shoots out and overshoots
      if (beat < 13.4) return 1 + 0.03 * Math.sin((beat - 12.6) * Math.PI * 5);                         // tickles the moon
      if (beat < 13.7) { const u = (beat - 13.4) / 0.3; return 1 - u * u; }                             // snaps back
      const u = (beat - 13.7) / 0.9; return -0.14 * Math.sin(u * Math.PI * 4) * (1 - u);                // and wobbles like rubber
    }

    // Where every part of the dancer is at loop time t (seconds). Pure, so the previous drawing can be compared for smears.
    function pose(t) {
      const beat = ((t / BEAT) % 16 + 16) % 16, ph = beat % 1, bi = Math.floor(beat);
      const up = Math.sin(Math.PI * ph);                       // 0 on the beat, 1 halfway between beats
      const hop = up * (bi === 7 ? 2.1 : 1);                   // a big "hey!" jump ends the second bar
      const squash = Math.pow(1 - up, 4);                      // flattens as the feet land on the beat
      const sway = Math.sin(beat * Math.PI / 2);               // side to side over four beats
      const x = 462 + sway * 44, lift = hop * 20;
      const by = GROUND - 92 - lift + squash * 12;             // body centre
      const sx = 1 + 0.2 * squash - 0.07 * hop, sy = 1 - 0.2 * squash + 0.1 * hop;
      const shY = by - 30 * sy;                                // shoulder height
      const kick = bi % 2 ? 1 : -1;                            // feet take turns to kick
      const spin = bi === 11 ? ph : 0, turn = Math.cos(TAU * spin);   // one full turn on the last beat of bar three; turn is 1 when facing us
      const foot = (side) => side === kick ? [x + side * (26 + 62 * up) * turn, GROUND - 4 - 52 * up - lift * 0.5] : [x + side * 26 * turn, GROUND - 4 - lift * 0.7];
      const swing = Math.sin(beat * Math.PI);
      let handL = [x - 80 + 12 * swing, shY + 8 - 58 * swing], handR = [x + 80 + 12 * swing, shY + 8 + 58 * swing];
      if (bi === 7) { handL = [lerp(handL[0], x - 66, up), lerp(handL[1], shY - 96, up)]; handR = [lerp(handR[0], x + 66, up), lerp(handR[1], shY - 96, up)]; }
      if (bi === 11) {                                         // arms fly out level and go round with the body
        const k = Math.min(1, 4 * ph, 4 * (1 - ph));
        handL = [lerp(handL[0], x - 92 * turn, k), lerp(handL[1], shY - 6, k)]; handR = [lerp(handR[0], x + 92 * turn, k), lerp(handR[1], shY - 6, k)];
      }
      // the boater leaves the head a moment after each landing; on the "hey!" jump it flies off, flips once and lands on the next beat
      const hatLift = bi === 7 ? 78 * up : 12 * Math.max(0, Math.sin(TAU * (ph - 0.12))), hatFlip = bi === 7 ? TAU * ph : 0;
      const sk = stretchK(beat);
      handR = [lerp(handR[0], MOON.x - 34, sk), lerp(handR[1], MOON.y + 44, sk)];
      return { beat, ph, up, hop, squash, sway, x, lift, by, sx, sy, shY, kick, sk, spin, turn, hatLift, hatFlip, handL, handR, footL: foot(-1), footR: foot(1), head: [x + sway * 12, by - 70 * sy - hop * 4] };
    }

    // The dog: 0 = bowing away, 1 = head thrown back in a howl (beats 9 to 11).
    function dogPose(beat) {
      const u = (beat - 9) / 2;
      return { howl: u > 0 && u < 1 ? clamp(Math.min(u, 1 - u) * 5, 0, 1) : 0 };
    }

    // ---- from cartoon.html (moon, dog and saw, notes, dancer) ----

    function drawMoon(beat) {
      const tap = clamp(1 - Math.abs(beat - 13) / 0.6, 0, 1), tickled = beat > 12.5 && beat < 13.5, r = MOON.r;
      const g = ctx.createRadialGradient(MOON.x, MOON.y, r * 0.9, MOON.x, MOON.y, r * 2.4);
      g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(MOON.x - r * 2.5, MOON.y - r * 2.5, r * 5, r * 5);
      ctx.save(); ctx.translate(MOON.x, MOON.y + Math.sin(beat * Math.PI) * 3); ctx.scale(1 + tap * 0.08, 1 - tap * 0.1);
      ink(ell(0, 0, r, r, 0, 30), { fill: PAPER, w: 3, close: true, seed: 10 });
      for (const [x, y, a, b] of [[-30, -34, 9, 7], [36, -22, 6, 5], [34, 30, 7, 5]]) ink(ell(x, y, a, b, 0, 10), { fill: '#d6d6d6', w: 1.5, stroke: '#999', close: true, seed: 11 + x });
      if (tickled) {                                             // eyes squeezed shut: > <
        ink([[-30, -14], [-16, -7], [-30, 0]], { w: 3, seed: 12 }); ink([[30, -14], [16, -7], [30, 0]], { w: 3, seed: 13 });
      } else for (const s of [-1, 1]) {
        if (s > 0 && beat % 8 > 3 && beat % 8 < 3.6) ink(arc(20, -4, 9, Math.PI * 1.1, Math.PI * 1.9, 6), { w: 3, seed: 15 });   // a wink near the end of bars one and three
        else pieEye(s * 20, -8, 9, 14, -0.8, 0.9, 12 + s * 2);                                                              // watching the dancer
      }
      ink(bez([-26, 18], [-12, 34 + tap * 12], [12, 34 + tap * 12], [26, 18], 10), { w: 3, seed: 16 });
      ink(arc(-28, 17, 5, 2.2, 4.4, 4), { w: 2, seed: 17 }); ink(arc(28, 17, 5, -1.3, 0.9, 4), { w: 2, seed: 18 });
      ctx.restore();
    }

    // ---------- The dog and his saw ----------
    function sawGeom(bend, e) {                                  // bend follows the pitch; the blade keeps its S-curve
      const h = [198, 386], tip = [262 + bend * 20, 256], vib = Math.sin(e * 40) * 1.5;
      const mid = bez(h, [h[0] + 46 + bend * 30 + vib, h[1] - 44], [tip[0] - 46 - bend * 30 - vib, tip[1] + 44], tip, 22);
      const L = [], R = [];
      mid.forEach(([x, y], i) => {
        const p = mid[Math.max(0, i - 1)], q = mid[Math.min(mid.length - 1, i + 1)], d = dist(p, q) || 1;
        const nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d, w = lerp(11, 4, i / (mid.length - 1)), tooth = i % 2 ? 4 : 0;
        L.push([x + nx * w, y + ny * w]); R.push([x - nx * (w + tooth), y - ny * (w + tooth)]);   // every other point pokes out: teeth
      });
      return { h, tip, outline: [...L, ...R.reverse()], bm: mid[9] };
    }

    function drawDog(beat, e) {
      const ph = beat % 1, bob = Math.pow(1 - Math.sin(Math.PI * ph), 3) * 5, cx = 166, top = 380;
      const wag = Math.sin(beat * TAU), watching = beat > 12 && beat < 14.4;
      const saw = sawGeom((sawPitch(beat) - 85.5) / 2.5, e);
      hose([cx - 24, top - 12], [cx - 62, top - 48 + 12 * wag], 16 * wag, 6, 60, -1);                      // tail
      for (const s of [0, 1]) {                                                                           // feet tap in turn
        const tap = Math.floor(beat) % 2 === s ? Math.sin(Math.PI * ph) * 10 : 0, fx = cx - 10 + s * 32, fy = top + 48 - tap;
        hose([cx - 4 + s * 16, top - 10], [fx, fy - 6], s ? -8 : 8, 7, 61 + s, 1, PAPER);
        ink(ell(fx + 8, fy, 15, 9, -tap * 0.04, 14), { fill: PAPER, w: 2.5, close: true, seed: 63 + s });
      }
      hose([cx + 18, top - 60 + bob], saw.tip, -22, 7, 65, 1, PAPER);                                      // far arm steadies the tip
      ink(ell(cx, top - 36 + bob * 0.5, 29, 38), { fill: PAPER, w: 3, close: true, seed: 66 });           // body
      ink(ell(cx - 12, top - 28 + bob * 0.5, 9, 12, 0.3, 12), { fill: INK, w: 0, close: true, seed: 67 });  // spot
      const howl = dogPose(beat).howl;
      ctx.save(); ctx.translate(cx + 6, top - 98 + bob); ctx.rotate(-0.8 * howl);                        // nose to the sky
      ink(ell(0, 0, 27, 26), { fill: PAPER, w: 3, close: true, seed: 68 });                               // head
      ink(ell(24, 9, 19, 13, 0, 16), { fill: PAPER, w: 3, close: true, seed: 69 });                       // muzzle
      ink(ell(11, 7, 13, 10, 0, 12), { fill: PAPER, w: 0, close: true, seed: 69 });                       // hides the seam between them
      ink(ell(41, 3, 7, 5.5, 0, 10), { fill: INK, w: 1, close: true, seed: 70 });                         // nose
      if (howl > 0.3) {                                                                                   // mouth a round "oo", with the sound coming out
        ink(ell(33, 19, 7, 3 + 7 * howl, 0.2, 10), { fill: INK, w: 1.5, close: true, seed: 71 });
        for (let i = -1; i <= 1; i++) ink([[54, 18 + i * 9], [66 + 4 * Math.sin(beat * TAU * 2), 20 + i * 15]], { w: 2, seed: 84 + i });
      } else ink(bez([10, 15], [20, 24], [34, 22], [40, 14], 8), { w: 2, seed: 71 });
      if (watching) { pieEye(2, -8, 6, 10, 1, -1, 72); pieEye(17, -9, 6, 10, 1, -1, 74); }                // stares at the long arm
      else for (const x of [2, 17]) ink(arc(x, -5, 6, Math.PI * 1.1, Math.PI * 1.9, 6), { w: 2.5, seed: 72 + x });   // eyes shut, lost in the music
      const ea = 0.25 + 0.3 * Math.sin(beat * Math.PI - 0.8) + 0.8 * howl;                               // ear flops behind the beat and still hangs down in a howl
      ink(ell(-20 - Math.sin(ea) * 22, -14 + Math.cos(ea) * 22, 10, 25, ea), { fill: INK, w: 2, close: true, seed: 76 });
      ctx.restore();
      ink(saw.outline, { fill: '#dedede', w: 2, close: true, seed: 77, j: 0.5 });                         // blade
      ink(ell(saw.h[0], saw.h[1], 13, 9, -0.5, 12), { fill: '#3a3a3a', w: 2.5, close: true, seed: 78 });  // handle between the knees
      glove(saw.tip, -1, 79, 10);
      const slide = Math.sin(beat * Math.PI) * 24, a = [saw.bm[0] - 54 + slide, saw.bm[1] + 9], b = [saw.bm[0] + 66 + slide, saw.bm[1] - 7];
      ink([a, b], { w: 3, seed: 80 }); ink([[a[0], a[1] - 5], [b[0], b[1] - 5]], { w: 1.2, stroke: PAPER, seed: 81 });   // bow and its hair
      hose([cx + 14, top - 52 + bob], b, 30, 7, 82, 1, PAPER);                                            // near arm bows
      glove(b, 0, 83, 10);
    }

    function drawNotes(beat) {                                   // eighth notes drift up from the saw
      for (let k = 0; k < 3; k++) {
        const age = (beat / 2 + k / 3) % 1, x = 292 + 46 * age + 9 * Math.sin(age * 9 + k), y = 240 - 120 * age;
        ctx.globalAlpha = clamp(Math.min(age * 6, 3 * (1 - age)), 0, 1);
        ink(ell(x, y, 6, 4.5, -0.4, 10), { fill: INK, w: 1, close: true, seed: 90 + k });
        ink([[x + 5, y - 1], [x + 5, y - 20], [x + 12, y - 14]], { w: 2, seed: 93 + k });
      }
      ctx.globalAlpha = 1;
    }

    function drawHead(p) {
      const look = clamp(p.sk, 0, 1);                            // watches the hand when it goes for the moon
      const fc = p.turn, fs = Math.sin(TAU * p.spin);            // how much of the face we can see, and which way it has slid
      ctx.save(); ctx.translate(p.head[0], p.head[1]); ctx.rotate(p.sway * 0.14 - look * 0.25); ctx.scale(p.sx, p.sy);
      ink(ell(0, 0, 36, 35, 0, 26), { fill: INK, w: 2, close: true, seed: 40 });
      if (fc > 0.08) {                                           // otherwise it is the back of his head
        ctx.save(); ctx.translate(fs * 22, 0); ctx.scale(fc, 1);
        for (const e of [ell(-12, -6, 14, 19), ell(12, -6, 14, 19), ell(0, 13, 29, 17)]) ink(e, { fill: PAPER, w: 0, close: true, seed: 41 });   // white face
        if (p.beat % 4 > 3.7 && !look) for (const s of [-1, 1]) ink(arc(s * 12, -4, 8, Math.PI * 1.15, Math.PI * 1.85, 6), { w: 2.5, seed: 42 + s });   // blink
        else for (const s of [-1, 1]) pieEye(s * 12, -7, 8.5, 14, look * 0.9 + p.sway * 0.4, -look, 43 + s * 2);
        ink(ell(0, 9, 7, 5, 0, 10), { fill: INK, w: 1, close: true, seed: 47 });
        const open = 3 + 7 * Math.min(p.hop, 1.3);               // grin opens wider at the top of each hop
        ink([...bez([-21, 14], [-12, 20], [12, 20], [21, 14], 8), ...bez([21, 14], [14, 22 + open * 2], [-14, 22 + open * 2], [-21, 14], 8)], { fill: INK, w: 2, close: true, seed: 48 });
        ink(ell(0, 19 + open, 8, open * 0.42, 0, 10), { fill: '#9a9a9a', w: 0, close: true, seed: 49 });   // tongue
        ctx.restore();
      }
      // straw boater, turned about its own middle so it can flip in the air
      ctx.translate(0, -38 - p.hatLift); ctx.rotate(0.1 + p.hatFlip); ctx.translate(0, 38);
      ink([[-17, -30], [-16, -50], [16, -50], [17, -30]], { fill: PAPER, w: 2.5, close: true, seed: 50 });
      ink([[-17, -37], [17, -37], [17, -43], [-17, -43]], { fill: INK, w: 0, close: true, seed: 51 });
      ink(ell(0, -30, 30, 5.5, 0, 18), { fill: PAPER, w: 2.5, close: true, seed: 52 });
      ctx.restore();
    }

    function shoe(f, side, tilt, seed) {
      ink(ell(f[0] + side * 8, f[1], 21, 11, -side * tilt, 16), { fill: INK, w: 2, close: true, seed });
      ink(arc(f[0] + side * 12, f[1] - 1, 9, -2.2, -1.1, 4), { stroke: PAPER, w: 2, seed: seed + 1, j: 0.5 });   // shine
    }

    function drawDancer(p, q) {                                  // p: this drawing's pose, q: the previous drawing's
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(p.x, GROUND + 10, Math.max(20, 52 - p.lift * 0.6), 7, 0, 0, TAU); ctx.fill();
      const hipY = p.by + 28 * p.sy, kL = p.kick < 0 ? p.up : 0, kR = p.kick > 0 ? p.up : 0;
      hose([p.x - 13 * p.turn, hipY], [p.footL[0] + 6, p.footL[1] - 8], kL ? -22 * kL : 10 + 14 * p.squash, 8, 31);
      hose([p.x + 13 * p.turn, hipY], [p.footR[0] - 6, p.footR[1] - 8], kR ? 22 * kR : -10 - 14 * p.squash, 8, 32);
      if (dist(p.footL, q.footL) > SMEAR) smear(q.footL, p.footL, 13, INK, 33); else shoe(p.footL, -1, kL * 0.6, 33);
      if (dist(p.footR, q.footR) > SMEAR) smear(q.footR, p.footR, 13, INK, 35); else shoe(p.footR, 1, kR * 0.6, 35);
      ctx.save(); ctx.translate(p.x, p.by); ctx.scale(p.sx, p.sy);
      ink(ell(0, 0, 30, 40), { fill: INK, w: 2, close: true, seed: 37 });                                 // pear-shaped body
      for (const s of [-1, 1]) {                                                                          // two buttons, which ride round the body in a spin
        const a = TAU * p.spin + s * 0.7;
        if (Math.cos(a) > 0.1) ink(ell(15.5 * Math.sin(a), 14, 5 * Math.cos(a) + 1, 7, 0, 10), { fill: PAPER, w: 0, close: true, seed: 38 + s });
      }
      ctx.restore();
      if (p.spin) for (const k of [0, 1]) {                                                               // whirl lines
        const a = TAU * p.spin * 2 + k * Math.PI;
        ink(arc(p.x, p.by - 20 + k * 50, 66, a, a + 1.1, 6).map(([x, y]) => [x, p.by - 20 + k * 50 + (y - (p.by - 20 + k * 50)) * 0.28]), { w: 2, seed: 58 + k });
      }
      drawHead(p);
      const shL = [p.x - 20 * p.sx * p.turn, p.shY], shR = [p.x + 20 * p.sx * p.turn, p.shY], wave = 16 * Math.sin(p.beat * Math.PI + 1);
      hose(shL, p.handL, wave, 8, 53);
      // the rubber arm gets thinner as it gets longer, and wobbles in an S while it is out
      const len = dist(shR, p.handR), out = clamp(p.sk, 0, 1);
      hose(shR, p.handR, -wave * (1 - out) + (Math.abs(p.sk) > 0.02 ? 16 * Math.sin(p.beat * TAU * 3) : 0), 8 * clamp(Math.sqrt(95 / len), 0.5, 1), 54, out > 0.3 ? -1 : 1);
      for (const [h, g, sh, seed] of [[p.handL, q.handL, shL, 55], [p.handR, q.handR, shR, 60]]) {
        if (dist(h, g) > SMEAR) smear(g, h, 13, PAPER, seed);
        else glove(h, Math.atan2(h[1] - sh[1], h[0] - sh[0]), seed);
      }
    }

    // ---- from asteroids.html (cannonballs with faces, the mechanical top hat) ----

    const cog = (cx, cy, r, a) => Array.from({ length: 16 }, (_, i) => { const R = i % 2 ? r : r * 0.66, t = a + i / 16 * TAU; return [cx + Math.cos(t) * R, cy + Math.sin(t) * R]; });

    function drawRock(k, look) {
      { const x = k.x, y = k.y;
        const R = k.r, tilt = Math.sin(k.t * 1.3) * 0.3;
        ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
        ink(ell(0, 0, R, R, 0, 12 + k.size * 5), { fill: '#151515', w: 3, close: true, seed: k.seed });
        ink(arc(0, 0, R * 0.8, 3.4, 4.5, 6), { stroke: '#bdbdbd', w: R * 0.08 + 1, seed: k.seed + 1 });   // shine
        const la = Math.atan2(look.y - y, look.x - x) - tilt, lx = Math.cos(la), ly = Math.sin(la);       // eyes follow the plane
        const b = k.size === 3 ? 1 : -1;
        for (const s of [-1, 1]) {
          pieEye(s * R * 0.3, -R * 0.12, R * 0.19, R * 0.28, lx, ly, k.seed + 3 + s);
          ink([[s * R * 0.12, -R * (0.44 - 0.1 * b)], [s * R * 0.5, -R * (0.44 + 0.1 * b)]], { stroke: PAPER, w: R * 0.05 + 1, seed: k.seed + 6 + s, j: 0.5 });   // brow
        }
        if (k.size === 3) {                                       // toothy grimace
          const m = [...bez([-R * 0.42, R * 0.32], [-R * 0.2, R * 0.42], [R * 0.2, R * 0.42], [R * 0.42, R * 0.32], 6),
                     ...bez([R * 0.42, R * 0.32], [R * 0.22, R * 0.66], [-R * 0.22, R * 0.66], [-R * 0.42, R * 0.32], 6)];
          ink(m, { fill: PAPER, w: 0, close: true, seed: k.seed + 9, j: 0.6 });
          for (let i = -2; i <= 2; i++) ink([[i * R * 0.13, R * 0.36], [i * R * 0.13, R * 0.56]], { w: 1.5, seed: k.seed + 10 + i, j: 0.4 });
        } else ink(ell(0, R * 0.45, R * (k.size === 2 ? 0.16 : 0.2), R * (k.size === 2 ? 0.14 : 0.26), 0, 10), { fill: PAPER, w: 0, close: true, seed: k.seed + 9, j: 0.4 });   // "oh!" or a scream
        ctx.restore();
      }
    }

    // The mechanical top hat: riveted band, cogs on the brim, stovepipe, aerial on a spring.
    function drawUfo(u) {
      if (!u) return;
      ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(Math.sin(u.t * 3) * 0.12);
      ink(ell(0, 13, 26, 9, 0, 16), { fill: '#8c8c8c', w: 2.5, close: true, seed: 300 });                 // saucer belly
      for (let i = -1; i <= 1; i++) ink(ell(i * 13, 17, 3, 3, 0, 8), { fill: Math.floor(u.t * 6 + i + 9) % 2 ? PAPER : INK, w: 1, close: true, seed: 301 + i, j: 0.3 });   // lamps
      for (const s of [-1, 1]) ink(cog(s * 34, 8, 9, u.t * 4 * s), { fill: '#bdbdbd', w: 2, close: true, seed: 303 + s, j: 0.4 });   // cogs turn opposite ways
      ink(ell(0, 8, 37, 8, 0, 20), { fill: '#262626', w: 2.5, close: true, seed: 305 });                  // brim
      ink([[-17, 8], [-19, -28], [19, -28], [17, 8]], { fill: '#1b1b1b', w: 2.5, close: true, seed: 306 });   // crown
      ink([[-17.6, 2], [-18.2, -8], [18.2, -8], [17.6, 2]], { fill: PAPER, w: 1.5, close: true, seed: 307, j: 0.5 });   // hat band,
      ctx.fillStyle = INK; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 7, -3, 1.5, 0, TAU); ctx.fill(); }   // riveted on
      ink(ell(0, -28, 19, 4.5, 0, 14), { fill: '#444', w: 2, close: true, seed: 308, j: 0.6 });           // lid
      ink(rect(7, -41, 7, 12), { fill: '#666', w: 2, close: true, seed: 312, j: 0.5 });                   // stovepipe
      const sp = Math.sin(u.t * 9) * 3;
      ink([[-9, -30], [-13, -34], [-5, -38], [-13, -42], [-9, -46 + sp]], { w: 1.5, seed: 313, j: 0.4 });   // spring
      ink(ell(-9, -49 + sp, 3.5, 3.5, 0, 8), { fill: PAPER, w: 1.5, close: true, seed: 314, j: 0.3 });
      ctx.restore();
    }

    return {
      boil: (b) => { BOIL = b; },
      pose, drawMoon, drawDog, drawNotes, drawDancer, drawRock, drawUfo,
    };
  }

  /* The orchestra, in its own closure (it only needs the Web Audio context). */
  const Orchestra = (function () {
    const lerp = (a, b, k) => a + (b - a) * k;
    const clamp = clampG;
    // ---- from cartoon.html (the orchestra) ----
    let AC = null, master = null, muted = false;
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

    // Everything plays through a narrow band, like a gramophone horn, over a bed of surface crackle.
    function wire(ac) {
      AC = ac;
      master = ac.createGain(); master.gain.value = muted ? 0 : VOLUME;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400;
      master.connect(hp).connect(lp).connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) * 0.02 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.8 : 0);
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(master); src.start();
    }

    // One plucked note. `from` slides the pitch in from another note over `glide` seconds.
    function tone(type, midi, at, dur, vol, from = midi, glide = 0.1) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(hz(from), at);
      if (from !== midi) o.frequency.exponentialRampToValueAtTime(hz(midi), at + glide);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g).connect(master); o.start(at); o.stop(at + dur + 0.02);
    }

    const SAW = [88, 84, 85, 88, 86, 83, 84, 86];             // one note every two beats
    const SAW_GLIDE = 0.15;                                    // fraction of the note spent sliding
    function sawPitch(beat) {                                  // shared by the sound and by the drawing of the blade
      const i = Math.floor(beat / 2) % 8, u = clamp((beat / 2 % 1) / SAW_GLIDE, 0, 1);
      return lerp(SAW[(i + 7) % 8], SAW[i], u * u * (3 - 2 * u));
    }
    function sawNote(i, at) {
      const dur = 2 * BEAT, o = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), depth = AC.createGain();
      o.frequency.setValueAtTime(hz(SAW[(i + 7) % 8]), at); o.frequency.linearRampToValueAtTime(hz(SAW[i]), at + dur * SAW_GLIDE);
      lfo.frequency.value = 6; depth.gain.value = hz(SAW[i]) * 0.012; lfo.connect(depth).connect(o.frequency);
      // each note cross-fades into the next (it starts on the last one's pitch), so it reads as one long bowed tone
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.11, at + 0.04);
      g.gain.setValueAtTime(0.11, at + dur); g.gain.linearRampToValueAtTime(0.0001, at + dur + 0.04);
      o.connect(g).connect(master); o.start(at); o.stop(at + dur + 0.05); lfo.start(at); lfo.stop(at + dur + 0.05);
    }

    // The dog's howl: one voice that swoops up, holds, and sags. Lasts two beats.
    function howlNote(at) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz(69), at); o.frequency.exponentialRampToValueAtTime(hz(81), at + 0.3);
      o.frequency.setValueAtTime(hz(81), at + 0.5); o.frequency.exponentialRampToValueAtTime(hz(74), at + 1);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.13, at + 0.06);
      g.gain.setValueAtTime(0.13, at + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, at + 1);
      o.connect(g).connect(master); o.start(at); o.stop(at + 1.02);
    }

    // Chords: [bass root, bass fifth, right-hand stab]
    const CH = { C: [48, 43, [60, 64, 67]], A7: [45, 52, [61, 64, 67]], D7: [50, 45, [60, 62, 66]], G7: [43, 50, [59, 62, 65]] };
    const PROG = ['C', 'C', 'C', 'C', 'A7', 'A7', 'A7', 'A7', 'D7', 'D7', 'G7', 'G7', 'C', 'C', 'G7', 'G7'];
    const VAMP = ['C', 'C', 'G7', 'G7', 'C', 'C', 'G7', 'G7'];
    // Melody: [beat, length in beats, MIDI note]. Short-long-short figures give the ragtime syncopation.
    const MELODY = [
      [0, .25, 76], [.25, .5, 79], [.75, .25, 76], [1, .5, 84], [1.5, .5, 79], [2, .25, 81], [2.25, .5, 79], [2.75, .25, 76], [3, 1, 79],
      [4, .25, 76], [4.25, .5, 81], [4.75, .25, 76], [5, .5, 85], [5.5, .5, 81], [6, .25, 83], [6.25, .5, 81], [6.75, .25, 79], [7, 1, 76],
      [8, .25, 78], [8.25, .5, 81], [8.75, .25, 78], [9, .5, 86], [9.5, .5, 84], [10, .25, 83], [10.25, .5, 86], [10.75, .25, 83], [11, 1, 79],
      [14, .25, 88], [14.25, .25, 84], [14.5, .5, 79], [15, .25, 79], [15.25, .25, 83], [15.5, .5, 86],   // bar 4 opens with the slide whistle instead
    ];

    // Schedules everything that starts within beat b (counted from the start of the title card) at audio time `at`.
    function scheduleBeat(b, at) {
      const vamp = b < 8, lb = vamp ? b : (b - 8) % 16, prog = vamp ? VAMP : PROG, [root, fifth, stab] = CH[prog[lb]];
      if (lb % 2 === 0) tone('square', lb % 4 === 0 || prog[lb] !== prog[lb - 2] ? root : fifth, at, 0.3, 0.15);   // oom
      else stab.forEach((m) => tone('square', m, at, 0.16, 0.055));                                               // pah
      if (vamp) { if (b === 7) { tone('triangle', 79, at, 0.2, 0.18); tone('triangle', 74, at + BEAT / 2, 0.2, 0.18); } return; }
      for (const [s, d, m] of MELODY) if (Math.floor(s) === lb) tone('triangle', m, at + (s - lb) * BEAT, d * BEAT * 0.95, 0.19);
      if (lb % 2 === 0) sawNote(lb / 2, at);
      if (lb === 9) howlNote(at);
      if (lb === 12) { tone('sine', 96, at, 0.3, 0.15, 72, 0.28); tone('triangle', 100, at + 0.6 * BEAT, 0.3, 0.17); }   // arm goes up; "ding" on the moon
      if (lb === 13) { tone('sine', 62, at + 0.4 * BEAT, 0.2, 0.16, 96, 0.14); tone('sine', 60, at + 0.75 * BEAT, 0.35, 0.14, 67, 0.3); }  // snap back, boing
    }
    return {
      wire, scheduleBeat,
      get ctx() { return AC; },
      mute(m) { muted = m; if (master) master.gain.value = m ? 0 : VOLUME; },
    };
  })();

  /* ================= new: the page wrapper ================= */

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = { rate: 1, band: null };          // band: { start, next } while the orchestra plays
  const stages = [];
  const mod = (v, m) => ((v % m) + m) % m;

  // crop: the part of the original frame (or the character's own space) a canvas shows.
  // focus: where the face is, as a fraction of the crop (the page aims its iris there).
  // gag: what a click does. It only jumps to moments already in the choreography.
  const SCENES = {
    dancer: {
      crop: { x: 290, y: -50, w: 520, h: 548 }, focus: [0.33, 0.62], still: 12.9 * BEAT, loop: true,
      draw(S, t, f) {
        const beat = mod(t, LOOP) / BEAT;
        S.boil(Math.floor(f / 2)); S.drawMoon(beat);
        S.boil(f); S.drawDancer(S.pose(t), S.pose(t - 1 / DRAW_FPS));
      },
      gag(st, x, y) {
        if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 50) return st.jumpTo(12 * BEAT, 'Hee hee hee!');
        st.n = (st.n || 0) + 1;
        return st.n % 2 ? st.jumpTo(7 * BEAT - 0.05, 'HEY!') : st.jumpTo(11 * BEAT - 0.05, 'WHEEE!');
      },
    },
    dog: {
      crop: { x: 60, y: 110, w: 310, h: 392 }, focus: [0.37, 0.44], still: 10 * BEAT, loop: true,
      draw(S, t, f) { const beat = mod(t, LOOP) / BEAT; S.boil(f); S.drawDog(beat, t); S.drawNotes(beat); },
      gag(st) { return st.jumpTo(9 * BEAT, 'AWOOOOO!'); },
    },
    cannonballs: {
      crop: { x: 0, y: 0, w: 360, h: 150 }, focus: [0.5, 0.5], still: 0.4, boost: 7,
      cast: [{ x: 70, y: 92, r: 30, size: 2, seed: 11 }, { x: 180, y: 78, r: 54, size: 3, seed: 23 }, { x: 292, y: 100, r: 22, size: 1, seed: 37 }],
      draw(S, t, f, st) {
        S.boil(f);
        const panic = st.boosted();                 // everyone screams (the small one's face) while they panic
        for (const k of this.cast) S.drawRock(Object.assign({}, k, { t: t + k.seed, size: panic ? 1 : k.size }), st.look);
      },
      gag(st) { st.boost(1600); return 'YIKES!'; },
    },
    tophat: {
      crop: { x: -64, y: -64, w: 128, h: 100 }, focus: [0.5, 0.5], still: 0.3, boost: 6,
      draw(S, t, f) { S.boil(f); S.drawUfo({ x: 0, y: 0, t }); },
      gag(st) { st.boost(1800); return 'Whirrrr!'; },
    },
  };

  function mount(canvas, name) {
    const scene = SCENES[name];
    if (!scene || !canvas.getContext) return null;
    const ctx = canvas.getContext('2d'), S = makeStage(ctx), c = scene.crop;
    canvas.style.aspectRatio = c.w + ' / ' + c.h;
    let view = 1, visible = false, raf = 0, last = performance.now(), lastFilm = -1, boostUntil = 0;

    const st = {
      scene, lt: scene.still, offset: 0, n: 0,
      look: { x: c.x + c.w / 2, y: c.y + c.h * 2 },   // cannonballs watch the pointer
      time() {
        const AC = Orchestra.ctx;
        return scene.loop && clock.band && AC ? AC.currentTime - clock.band.start + this.offset : this.lt;
      },
      jumpTo(target, line) {
        const d = mod(target - mod(this.time(), LOOP), LOOP);
        if (scene.loop && clock.band) this.offset += d; else this.lt += d;
        lastFilm = -1; if (reduce.matches) paint(0);
        return line;
      },
      boost(ms) { boostUntil = performance.now() + ms; lastFilm = -1; },
      boosted() { return performance.now() < boostUntil; },
      settle() { this.lt = this.time(); this.offset = 0; },
    };

    function size() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
      view = canvas.width / c.w; lastFilm = -1;
      paint(0);                                       // never show an empty canvas
    }
    function paint(film) {
      const t = st.time(), f = Math.floor(t * DRAW_FPS + 1e-6);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(view, 0, 0, view, -c.x * view, -c.y * view);
      scene.draw(S, f / DRAW_FPS, f, st);
    }
    function frame(now) {
      raf = 0;
      if (!visible || reduce.matches) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1); last = now;
      st.lt += dt * clock.rate * (now < boostUntil ? scene.boost || 1 : 1);
      const film = Math.floor(now / 1000 * FILM_FPS);
      if (film === lastFilm) return;
      lastFilm = film;
      paint(film);
    }
    function play() { if (!raf && visible && !reduce.matches) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; play(); }, { rootMargin: '100px' }).observe(canvas);
    reduce.addEventListener('change', () => { size(); play(); });
    if (name === 'cannonballs') addEventListener('pointermove', (ev) => {
      const r = canvas.getBoundingClientRect();
      st.look.x = c.x + (ev.clientX - r.left) / r.width * c.w; st.look.y = c.y + (ev.clientY - r.top) / r.height * c.h;
    }, { passive: true });
    canvas.addEventListener('click', (ev) => {
      const r = canvas.getBoundingClientRect();
      const line = scene.gag(st, c.x + (ev.clientX - r.left) / r.width * c.w, c.y + (ev.clientY - r.top) / r.height * c.h);
      canvas.dispatchEvent(new CustomEvent('revue:react', { bubbles: true, detail: { name, line } }));
    });
    size();
    stages.push(st);
    return { focus: scene.focus, stage: st };
  }

  /* The band: the Revue's own ragtime, scheduled on the audio clock; the dancing follows it. */
  let timer = 0;
  function band(on) {
    if (on) {
      if (!Orchestra.ctx) {
        try { Orchestra.wire(new (window.AudioContext || window.webkitAudioContext)()); } catch (err) { return false; }
      }
      const AC = Orchestra.ctx;
      AC.resume();
      clock.band = { start: AC.currentTime + 0.12, next: 8 };  // beat 8: straight into the tune, past the title vamp
      for (const s of stages) s.offset = 0;
      const pump = () => {
        const b = clock.band; if (!b) return;
        while (b.start + (b.next - 8) * BEAT < AC.currentTime + 0.3) { Orchestra.scheduleBeat(b.next, b.start + (b.next - 8) * BEAT); b.next++; }
      };
      pump(); clearInterval(timer); timer = setInterval(pump, 60);
      return true;
    }
    for (const s of stages) s.settle();
    clock.band = null; clearInterval(timer);
    if (Orchestra.ctx) Orchestra.ctx.suspend();
    return false;
  }
  document.addEventListener('visibilitychange', () => {
    const AC = Orchestra.ctx; if (!AC || !clock.band) return;
    document.hidden ? AC.suspend() : AC.resume();
  });

  window.RubberHoseRevue = {
    mount, band,
    setRate(r) { clock.rate = clampG(r, 0.1, 4); },
    get playing() { return !!clock.band; },
  };
})();
