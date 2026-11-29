(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = root.classList.contains("still");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ---------- The cast: Rubber Hose Revue characters (MIT, vendored) ----------
     data-cast="name" mounts one character; "a|b" picks one at random per visit. */
  const focus = new Map();
  if (window.RubberHoseRevue) {
    document.querySelectorAll("canvas[data-cast]").forEach((cv) => {
      const m = window.RubberHoseRevue.mount(cv, pick(cv.dataset.cast.split("|")));
      if (m) focus.set(cv, m.focus);
    });
  }

  /* ---------- The toaster: pops a slice with what just happened ---------- */
  const toaster = document.getElementById("toaster");
  let lastToast = 0;
  const toast = (msg, force) => {
    if (!toaster || !toaster.show || !msg) return;
    const now = performance.now();
    if (!force && now - lastToast < 2500) return;
    lastToast = now;
    toaster.show(msg);
  };
  document.addEventListener("revue:react", (e) => toast(e.detail.line, true));

  /* ---------- Every character's own line goes under it ---------- */
  document.addEventListener("hose:line", (e) => {
    const el = e.target;
    const out = (el.id && document.querySelector(`.line[data-line-of~="${el.id}"]`)) ||
      (el.closest(".play__item") && el.closest(".play__item").querySelector(".line"));
    if (out && e.detail && e.detail.text) out.textContent = e.detail.text;
  });

  /* ---------- Robot No. 5 (cut out of a 1941 public-domain cartoon) ---------- */
  const robot = document.querySelector(".robot-cutout");
  if (robot) {
    const lines = ["Robot No. 5!", "Clank!", "Beep."];
    let n = 0;
    robot.addEventListener("click", () => toast(lines[n++ % lines.length], true));
  }

  /* ---------- POW! wherever you click ---------- */
  const pows = document.querySelector(".pows");
  const WORDS = ["POW!", "BAM!", "ZING!", "BOING!", "WHAM!", "ZOWIE!", "BONK!", "SPLAT!", "YOWZA!", "KAPOW!"];
  if (pows && !reduced) {
    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest("hose-input, input, textarea")) return;
      const p = document.createElement("div");
      p.className = "pow";
      p.style.left = e.clientX + "px"; p.style.top = e.clientY + "px";
      p.style.setProperty("--r", `${Math.round(Math.random() * 40 - 20)}deg`);
      const s = document.createElement("span"); s.textContent = pick(WORDS); p.appendChild(s);
      pows.appendChild(p);
      p.addEventListener("animationend", () => p.remove());
      if (pows.childElementCount > 8) pows.firstElementChild.remove();
    });
  }

  /* ---------- The booth: the band and the projector speed ---------- */
  const bandToggle = document.getElementById("band-toggle");
  if (bandToggle && window.RubberHoseRevue) {
    bandToggle.addEventListener("change", () => {
      const on = window.RubberHoseRevue.band(bandToggle.checked);
      if (bandToggle.checked && !on) bandToggle.checked = false;
      if (on) toast("Hit it!", true);
    });
  }
  const speed = document.getElementById("speed");
  if (speed && window.RubberHoseRevue) speed.addEventListener("input", () => window.RubberHoseRevue.setRate(Number(speed.value) / 100));

  /* ---------- The pledge, the headliner, the guestbook, the bop ---------- */
  const pledge = document.getElementById("pledge");
  if (pledge) pledge.addEventListener("change", () => toast(pledge.checked ? "Same here!" : "Aw, shucks.", true));

  const headliner = document.getElementById("headliner");
  if (headliner) headliner.addEventListener("change", () => {
    const act = document.getElementById(headliner.value);
    if (!act) return;
    toast("Curtain up!", true);
    setTimeout(() => act.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }), reduced ? 0 : 700);
  });

  const guest = document.getElementById("guest");
  const hello = document.getElementById("guest-hello");
  if (guest && hello) {
    guest.addEventListener("input", () => {
      const n = (guest.value || "").trim();
      hello.textContent = n ? `Hello, ${n}!` : "";
    });
    guest.addEventListener("change", () => { const n = (guest.value || "").trim(); if (n) toast(`Hi, ${n.split(" ")[0]}!`, true); });
  }

  const bop = document.getElementById("bop");
  if (bop) bop.addEventListener("click", () => {
    toast("To GitHub!", true);
    setTimeout(() => location.assign("https://github.com/Xygarde69"), reduced ? 200 : 1500);
  });

  /* ---------- Greetings as you arrive in each part of the reel ---------- */
  const greeted = new Set();
  const greeter = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting || greeted.has(en.target)) continue;
      greeted.add(en.target); toast(en.target.dataset.greeting);
    }
  }, { threshold: 0.2 });
  for (const [sel, msg] of [["#prologue", "Story time!"], ["#acts", "Robots!"], ["#crew", "The crew!"], ["#telegram", "Say hi!"], [".finale", "Encore!"]]) {
    const el = document.querySelector(sel);
    if (el) { el.dataset.greeting = msg; greeter.observe(el); }
  }

  /* ---------- Hero stickers drift with the pointer ---------- */
  const hero = document.querySelector(".hero");
  const drifters = [...hero.querySelectorAll(".sticker, .scrawl, .marquee")].map((el, i) => ({ el, d: el.classList.contains("marquee") ? 6 : 14 + (i % 4) * 8 }));
  if (!reduced && matchMedia("(pointer: fine)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      for (const { el, d } of drifters) if (!el.closest(".pile")) el.style.transform = `translate(${(-x * d).toFixed(1)}px, ${(-y * d).toFixed(1)}px)`;
    });
  }

  /* ---------- Companion: the thermometer strains as you go down ---------- */
  const thermoBox = document.querySelector(".companion--thermo");
  const thermo = document.getElementById("thermo");
  function companion() {
    if (!thermoBox) return;
    thermoBox.classList.toggle("is-on", scrollY > hero.offsetHeight * 0.5);
    const total = document.documentElement.scrollHeight - innerHeight;
    if (thermo && thermo.set && total > 0) thermo.set(clamp(scrollY / total, 0, 1));
  }

  /* ---------- Iris out on the finale ---------- */
  const finale = document.querySelector(".finale");
  const stage = document.querySelector(".finale__stage");
  const star = document.querySelector(".cast--finale");
  function iris() {
    if (!finale || !star || still || reduced) return;
    const span = finale.offsetHeight - innerHeight;
    const p = clamp((scrollY - finale.offsetTop) / span, 0, 1);
    const sr = stage.getBoundingClientRect(), br = star.getBoundingClientRect();
    const [fx, fy] = focus.get(star) || [0.5, 0.5];
    const cx = br.left + br.width * fx - sr.left, cy = br.top + br.height * fy - sr.top;
    const maxR = Math.hypot(Math.max(cx, sr.width - cx), Math.max(cy, sr.height - cy));
    const t = clamp((p - 0.15) / 0.75, 0, 1), e = 1 - Math.pow(1 - t, 3);
    stage.style.setProperty("--iris", `${(maxR + (br.width * 0.3 - maxR) * e).toFixed(1)}px`);
    stage.style.setProperty("--iris-x", `${cx.toFixed(1)}px`);
    stage.style.setProperty("--iris-y", `${cy.toFixed(1)}px`);
  }

  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; companion(); iris(); }); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* =================================================================
     MORE CLUTTER
     ================================================================= */
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);   // seeded: same mess every visit

  /* ---------- Overprinted giant words ---------- */
  document.querySelectorAll(".overprint").forEach((box) => {
    const words = box.dataset.words.split(" ");
    for (let i = 0; i < words.length * 2; i++) {
      const s = document.createElement("span");
      s.textContent = words[i % words.length];
      if (rnd() < 0.35) s.className = "solid";
      s.style.left = `${(rnd() * 110 - 15).toFixed(1)}%`;
      s.style.top = `${(i / (words.length * 2) * 100 + rnd() * 8 - 4).toFixed(1)}%`;
      s.style.fontSize = `${(4 + rnd() * 9).toFixed(1)}rem`;
      s.style.rotate = `${(rnd() * 40 - 20).toFixed(1)}deg`;
      box.appendChild(s);
    }
  });

  /* ---------- Gears: drawn as geometry, turned by the scroll ---------- */
  const gearPath = (teeth, r) => {
    const R = r, ri = r * 0.82, pts = [];
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2, rr = (i % 4 < 2) ? R : ri;
      pts.push(`${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`);
    }
    const hole = r * 0.28;
    return `M${pts.join("L")}Z M${hole},0 A${hole},${hole} 0 1,0 ${-hole},0 A${hole},${hole} 0 1,0 ${hole},0Z`;
  };
  const gears = [];
  document.querySelectorAll(".gearbox").forEach((box) => {
    const n = Number(box.dataset.gears) || 2, fixed = box.dataset.fixed;
    let dir = 1;
    for (let i = 0; i < n; i++) {
      const size = fixed ? 150 + rnd() * 90 : 160 + rnd() * 260, teeth = Math.round(size / 18);
      const g = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      g.setAttribute("viewBox", "-52 -52 104 104");
      g.setAttribute("class", "gear" + (rnd() < 0.5 ? " solid" : ""));
      g.innerHTML = `<path d="${gearPath(teeth, 50)}" fill-rule="evenodd"/>`;
      g.style.width = g.style.height = size + "px";
      if (fixed) { g.style[fixed] = `${-size / 2}px`; g.style.top = `${10 + i * 48 + rnd() * 10}%`; }
      else { g.style.left = `${(rnd() * 100 - 10).toFixed(1)}%`; g.style.top = `${(i / n * 90 + rnd() * 10).toFixed(1)}%`; }
      box.appendChild(g);
      gears.push({ el: g, k: (dir *= -1) * (60 / teeth) });   // neighbours turn opposite ways, small gears faster
    }
  });
  const turnGears = () => { for (const { el, k } of gears) el.style.rotate = `${(scrollY * k * 0.12).toFixed(1)}deg`; };

  /* ---------- Peek-a-boo cameos ---------- */
  const peeker = new IntersectionObserver((entries) => {
    for (const en of entries) {
      en.target.querySelectorAll(".cameo").forEach((cm) => cm.classList.toggle("is-peek", en.isIntersecting));
    }
  }, { threshold: 0.3 });
  document.querySelectorAll(".prologue, .acts, .crew, .telegram, .act").forEach((sec) => peeker.observe(sec));

  /* ---------- Ransom-note headings ---------- */
  const FACES = [
    ["var(--flourish)", 1.25], ["var(--brush)", 1.1], ["var(--script)", 1.2], ["var(--slab)", 0.85],
    ["var(--fat)", 0.8], ["var(--body)", 0.95], ["var(--type)", 0.85],
  ];
  document.querySelectorAll(".ransom").forEach((h) => {
    const text = h.textContent.trim();
    h.setAttribute("aria-label", text);
    h.textContent = "";
    for (const word of text.split(/\s+/)) {
      const w = document.createElement("span"); w.className = "rw"; w.setAttribute("aria-hidden", "true");
      for (const ch of word) {
        const [ff, scale] = FACES[Math.floor(rnd() * FACES.length)];
        const l = document.createElement("span"); l.className = "rl"; l.textContent = ch;
        const style = rnd();
        l.style.setProperty("--ff", ff);
        l.style.setProperty("--fs", `${(scale * (0.75 + rnd() * 0.45)).toFixed(2)}em`);
        l.style.setProperty("--rr", `${(rnd() * 20 - 10).toFixed(1)}deg`);
        l.style.setProperty("--ry", `${(rnd() * 0.16 - 0.08).toFixed(2)}em`);
        if (ff.includes("slab") || ff.includes("fat") || ff.includes("type")) l.style.setProperty("--tt", rnd() < 0.6 ? "uppercase" : "none");
        if (style < 0.3) { l.style.setProperty("--bg", "var(--ink)"); l.style.setProperty("--fg", "var(--white)"); }
        else if (style < 0.62) { l.style.setProperty("--bg", "var(--white)"); l.style.setProperty("--fg", "var(--ink)"); l.style.setProperty("--bx", "0 0 0 1.5px var(--ink), 2px 4px 8px rgba(0,0,0,.25)"); }
        else if (style < 0.75) { l.style.setProperty("--bg", "var(--fog)"); l.style.setProperty("--fg", "var(--ink)"); }
        w.appendChild(l);
      }
      h.appendChild(w);
    }
  });

  /* ---------- Confetti (canvas-confetti, ISC), in greys ---------- */
  const GREYS = ["#0b0b0b", "#fafafa", "#9a9a9a", "#5a5a5a", "#cfcfcf"];
  const pop = (x, y, n = 40, spread = 70) => {
    if (!window.confetti || reduced) return;
    window.confetti({ particleCount: n, spread, startVelocity: 32, ticks: 160, scalar: 0.9, colors: GREYS,
      origin: { x: x / innerWidth, y: y / innerHeight }, shapes: ["square", "circle"], disableForReducedMotion: true });
  };
  const popAt = (el, n, spread) => { const r = el.getBoundingClientRect(); pop(r.left + r.width / 2, r.top + r.height / 2, n, spread); };
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest(".pile > *, .sticker, hose-input")) pop(e.clientX, e.clientY, 18, 100); });
  document.querySelectorAll("hose-rating").forEach((r) => r.addEventListener("change", () => popAt(r, 70, 90)));
  for (const id of ["pledge", "headliner", "band-toggle"]) { const el = document.getElementById(id); if (el) el.addEventListener("change", () => popAt(el, 90, 100)); }
  if (bop) bop.addEventListener("click", () => { popAt(bop, 160, 140); setTimeout(() => popAt(bop, 120, 180), 250); });
  if (guest) guest.addEventListener("change", () => popAt(guest, 80, 90));

  /* ---------- The sticker pile (Matter.js, MIT) ----------
     Grab any sticker and it comes off the page: throw it and it falls to the bottom of the page and piles up. */
  const pileEl = document.querySelector(".pile");
  if (window.Matter && pileEl && !reduced) {
    const { Engine, Bodies, Body, Composite } = window.Matter;
    const engine = Engine.create({ enableSleeping: true });
    engine.gravity.y = 1.1;
    const live = [];
    let walls = [], running = false, last = 0;

    const docH = () => document.documentElement.scrollHeight, docW = () => document.documentElement.clientWidth;
    function buildWalls() {
      Composite.remove(engine.world, walls);
      const H = docH(), W = docW(), t = 200;
      walls = [
        Bodies.rectangle(W / 2, H + t / 2 - 6, W * 3, t, { isStatic: true }),
        Bodies.rectangle(-t / 2, H / 2, t, H * 3, { isStatic: true }),
        Bodies.rectangle(W + t / 2, H / 2, t, H * 3, { isStatic: true }),
      ];
      Composite.add(engine.world, walls);
      pileEl.style.height = H + "px";
    }
    function step(now) {
      const dt = Math.min(now - last, 32); last = now;
      Engine.update(engine, dt || 16);
      let awake = false;
      for (const s of live) {
        const { x, y } = s.body.position;
        s.el.style.transform = `translate(${(x - s.w / 2).toFixed(1)}px, ${(y - s.h / 2).toFixed(1)}px) rotate(${s.body.angle.toFixed(3)}rad)`;
        if (!s.body.isSleeping) awake = true;
      }
      if (awake || dragging) requestAnimationFrame(step); else running = false;
    }
    const run = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } };

    function lift(el) {                     // take a sticker off the page and give it a body
      if (el.parentElement === pileEl) return live.find((s) => s.el === el);
      const r = el.getBoundingClientRect();
      const x = r.left + scrollX + r.width / 2, y = r.top + scrollY + r.height / 2;
      const w = el.offsetWidth, h = el.offsetHeight;
      const round = el.classList.contains("burst") || el.classList.contains("stamp");
      const body = round
        ? Bodies.circle(x, y, Math.min(w, h) * 0.46, { restitution: 0.55, friction: 0.4, density: 0.002 })
        : Bodies.rectangle(x, y, w, h, { restitution: 0.4, friction: 0.5, chamfer: { radius: 8 }, density: 0.002 });
      Body.setAngle(body, (parseFloat(getComputedStyle(el).rotate) || 0) * Math.PI / 180);
      el.style.width = w + "px"; el.style.height = h + "px";
      pileEl.appendChild(el);
      Composite.add(engine.world, body);
      const s = { el, body, w, h };
      live.push(s);
      el.addEventListener("pointerdown", (e) => grab(e, s));
      return s;
    }

    let dragging = null;
    function grab(e, s) {
      e.preventDefault(); e.stopPropagation();
      dragging = { s, px: e.pageX, py: e.pageY, vx: 0, vy: 0, t: performance.now() };
      Body.setStatic(s.body, false);
      window.Matter.Sleeping.set(s.body, false);
      s.el.setPointerCapture && s.el.setPointerCapture(e.pointerId);
      run();
    }
    addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const d = dragging, now = performance.now(), dt = Math.max(now - d.t, 1);
      d.vx = (e.pageX - d.px) / dt * 16; d.vy = (e.pageY - d.py) / dt * 16;
      d.px = e.pageX; d.py = e.pageY; d.t = now;
      Body.setPosition(d.s.body, { x: e.pageX, y: e.pageY });
      Body.setVelocity(d.s.body, { x: 0, y: 0 });
    });
    addEventListener("pointerup", () => {
      if (!dragging) return;
      Body.setVelocity(dragging.s.body, { x: clamp(dragging.vx, -40, 40), y: clamp(dragging.vy, -40, 40) });
      Body.setAngularVelocity(dragging.s.body, (Math.random() - 0.5) * 0.4);
      dragging = null; run();
    });

    document.querySelectorAll(".sticker").forEach((el) => {
      el.addEventListener("pointerdown", (e) => { if (el.parentElement !== pileEl) { buildWalls(); grab(e, lift(el)); } });
    });
    const dropAll = document.getElementById("drop-all");
    if (dropAll) dropAll.addEventListener("click", () => {
      buildWalls();
      document.querySelectorAll(".sticker").forEach((el) => {
        if (el.parentElement === pileEl) return;
        const s = lift(el);
        Body.setVelocity(s.body, { x: (Math.random() - 0.5) * 14, y: -6 - Math.random() * 8 });
        Body.setAngularVelocity(s.body, (Math.random() - 0.5) * 0.5);
      });
      toast("Look out below!", true);
      run();
    });
    addEventListener("resize", () => { if (live.length) { buildWalls(); run(); } });
  }

  /* =================================================================
     THE PICTURES: public-domain 1928-29 cartoons (Wikimedia Commons)
     ================================================================= */
  const autoplay = !reduced && !still;

  /* mini reels: load and loop only while on screen */
  const reelWatch = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const v = en.target.querySelector("video");
      if (!v) continue;
      if (en.isIntersecting && autoplay) {
        if (!v.src) v.src = v.dataset.src;
        v.play().catch(() => {});
      } else v.pause();
    }
  }, { rootMargin: "120px" });
  document.querySelectorAll(".reel").forEach((r) => {
    reelWatch.observe(r);
    if (!autoplay) r.addEventListener("click", () => {     // reduced motion: they play only when asked
      const v = r.querySelector("video");
      if (!v.src) v.src = v.dataset.src;
      v.paused ? v.play().catch(() => {}) : v.pause();
    });
  });

  addEventListener("scroll", turnGears, { passive: true });
  turnGears();

  /* ---------- Film grain ---------- */
  const cv = document.querySelector(".grain");
  if (cv && cv.getContext) {
    const ctx = cv.getContext("2d"), W = 480, H = 270;
    cv.width = W; cv.height = H;
    const frames = [];
    for (let f = 0; f < (reduced ? 1 : 6); f++) {
      const img = ctx.createImageData(W, H), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      frames.push(img);
    }
    ctx.putImageData(frames[0], 0, 0);
    if (!reduced) {
      let n = 0, last = 0;
      const loop = (ts) => { if (ts - last > 83) { last = ts; n = (n + 1) % frames.length; ctx.putImageData(frames[n], 0, 0); } requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  }
})();
