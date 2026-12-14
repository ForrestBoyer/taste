// Graph kit for taste rounds: real data, a force simulation, a canvas view with
// zoom, pan, hover on nodes and edges, selection and, when a style asks, dragging nodes, and label
// placement that never lets labels overlap. An option supplies only its style.
(function () {
  const K = {};

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  K.rng = rng;

  K.prepare = (graph) => {
    const byId = new Map();
    const nodes = graph.nodes.map((n, i) => {
      const o = { ...n, i, deg: 0, inDeg: 0, outDeg: 0, x: 0, y: 0, vx: 0, vy: 0, fx: null, fy: null };
      byId.set(n.id, o);
      return o;
    });
    const edges = [];
    for (const e of graph.edges) {
      const s = byId.get(e.source), t = byId.get(e.target);
      if (!s || !t || s === t) continue;
      edges.push({ ...e, s, t });
      s.deg++; t.deg++; s.outDeg++; t.inDeg++;
    }
    const nbrs = nodes.map(() => new Set());
    for (const e of edges) { nbrs[e.s.i].add(e.t.i); nbrs[e.t.i].add(e.s.i); }
    const pairs = new Map();
    for (const e of edges) {
      const k = e.s.i < e.t.i ? `${e.s.i}-${e.t.i}` : `${e.t.i}-${e.s.i}`;
      const list = pairs.get(k) ?? [];
      list.push(e);
      pairs.set(k, list);
    }
    for (const list of pairs.values()) list.forEach((e, j) => { e.multi = list.length; e.multiIndex = j; });
    const maxDeg = Math.max(1, ...nodes.map((n) => n.deg));
    for (const n of nodes) n.weight = n.deg / maxDeg;
    [...nodes].sort((a, b) => b.deg - a.deg || a.i - b.i).forEach((n, r) => { n.rank = r; });
    return { name: graph.name, start: graph.start, nodes, edges, nbrs, byId, maxDeg };
  };

  // A d3-style velocity Verlet simulation: links, many-body, gravity or lanes,
  // collision, and an optional gentle wander so a graph can stay alive.
  class Simulation {
    constructor(g, opt = {}) {
      this.g = g;
      this.o = Object.assign({
        charge: -70, linkDistance: 42, linkStrength: 0.5, gravity: 0.03, radius: () => 6, pad: 3,
        lane: null, laneStrength: 0.35, alphaFloor: 0, alphaDecay: 0.0228, velocityDecay: 0.42, wander: 0, seed: 7,
      }, opt);
      this.alpha = 1;
      this.alphaTarget = this.o.alphaFloor;
      this.time = 0;
      const random = rng(this.o.seed);
      const golden = Math.PI * (3 - Math.sqrt(5));
      g.nodes.forEach((n, i) => {
        const r = 10 * Math.sqrt(0.5 + i);
        n.x = r * Math.cos(i * golden);
        n.y = r * Math.sin(i * golden);
        if (this.o.lane) n.x = this.o.lane(n).x + (random() - 0.5) * this.o.lane(n).width;
        n.phase = random() * Math.PI * 2;
        n.r = this.o.radius(n);
      });
      // A placed layout is computed once and does not simulate.
      if (this.o.place) { this.o.place(g); this.alpha = 0; this.placed = true; }
    }
    reheat(alpha = 0.3) { this.alpha = Math.max(this.alpha, alpha); }
    get active() { return !this.placed && this.alpha > Math.max(0.002, this.alphaTarget * 0.999) || this.o.wander > 0; }
    tick() {
      const { nodes, edges } = this.g;
      const o = this.o, a = this.alpha;
      for (const e of edges) {
        const s = e.s, t = e.t;
        let dx = t.x + t.vx - s.x - s.vx, dy = t.y + t.vy - s.y - s.vy;
        let l = Math.hypot(dx, dy) || 1e-6;
        const strength = o.linkStrength / Math.min(s.deg, t.deg);
        l = ((l - o.linkDistance) / l) * a * strength;
        dx *= l; dy *= l;
        const bias = s.deg / (s.deg + t.deg);
        t.vx -= dx * bias; t.vy -= dy * bias;
        s.vx += dx * (1 - bias); s.vy += dy * (1 - bias);
      }
      const n = nodes.length;
      for (let i = 0; i < n; i++) {
        const p = nodes[i];
        for (let j = i + 1; j < n; j++) {
          const q = nodes[j];
          let dx = q.x - p.x, dy = q.y - p.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1e-6) { dx = (Math.random() - 0.5) * 1e-3; dy = (Math.random() - 0.5) * 1e-3; d2 = dx * dx + dy * dy; }
          if (d2 < 640000) {
            const f = (o.charge * a) / d2;
            p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f;
          }
          const min = p.r + q.r + o.pad;
          if (d2 < min * min) {
            const d = Math.sqrt(d2);
            const push = ((min - d) / d) * 0.5;
            p.vx -= dx * push; p.vy -= dy * push; q.vx += dx * push; q.vy += dy * push;
          }
        }
      }
      for (const p of nodes) {
        if (o.lane) {
          const lane = o.lane(p);
          const half = lane.width / 2 - p.r;
          const off = p.x - lane.x;
          if (Math.abs(off) > half) p.vx -= (off - Math.sign(off) * half) * o.laneStrength;
          p.vx -= off * 0.004 * a;
          p.vy -= p.y * o.gravity * a;
        } else {
          p.vx -= p.x * o.gravity * a;
          p.vy -= p.y * o.gravity * a;
        }
        if (o.wander) {
          const t = this.time / 1000;
          p.vx += Math.cos(t * 0.31 + p.phase) * o.wander;
          p.vy += Math.sin(t * 0.23 + p.phase * 1.7) * o.wander;
        }
      }
      for (const p of nodes) {
        if (p.fx != null) { p.x = p.fx; p.y = p.fy; p.vx = p.vy = 0; continue; }
        p.vx *= 1 - o.velocityDecay; p.vy *= 1 - o.velocityDecay;
        p.x += p.vx; p.y += p.vy;
      }
      this.alpha += (this.alphaTarget - this.alpha) * o.alphaDecay;
      this.time += 16;
    }
    warm(until = 0.06) { let k = 0; while (this.alpha > until && k++ < 600) this.tick(); }
  }
  K.Simulation = Simulation;

  // Draw helpers.
  K.roundRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  K.arrow = (ctx, x, y, angle, size, open) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * Math.cos(angle - 0.42), y - size * Math.sin(angle - 0.42));
    if (!open) ctx.lineTo(x - size * 0.72 * Math.cos(angle), y - size * 0.72 * Math.sin(angle));
    ctx.lineTo(x - size * Math.cos(angle + 0.42), y - size * Math.sin(angle + 0.42));
    if (open) ctx.stroke(); else { ctx.closePath(); ctx.fill(); }
  };
  K.withAlpha = (hex, alpha) => {
    const h = hex.replace('#', '');
    const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${alpha})`;
  };

  // Mounts a graph view on the whole page. datasets: { id: graph }.
  // style: { layout(g, dataset) -> simulation options, palette(theme),
  //   drawEdge, drawNode, label, hud } — see the option files.
  K.mount = ({ datasets, style, defaults }) => {
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    const dpr = Math.max(1, window.devicePixelRatio || 1) * 1.5;
    let W = 0, H = 0;
    const view = { k: 1, tx: 0, ty: 0 };
    let controls = Object.assign({}, defaults, window.tasteControls);
    let g = null, sim = null, P = null;
    let hover = null, hoverEdge = null, selected = null, drag = null, pan = null;
    let dirty = true;
    const widths = new Map();

    function size() {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      dirty = true;
    }

    function load() {
      const id = controls.scale in datasets ? controls.scale : Object.keys(datasets)[0];
      g = K.prepare(datasets[id]);
      g.scale = id;
      P = style.palette(controls.theme === 'dark' ? 'dark' : 'light');
      document.documentElement.style.background = P.bg;
      style.setControls?.(controls);
      sim = new Simulation(g, motion(style.layout(g, id)));
      sim.warm(style.warmUntil ?? 0.08);
      hover = hoverEdge = selected = null;
      fit(false);
      useView(window.tasteView);
      dirty = true;
    }

    // A "motion" control, when the round has one, decides whether the graph
    // keeps drifting or settles still.
    function motion(opt) {
      if (controls.motion === 'still') opt.wander = 0;
      else if (controls.motion === 'drift') opt.wander = opt.wander || 0.012;
      return opt;
    }

    function bounds() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const n of g.nodes) {
        x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r);
        x1 = Math.max(x1, n.x + n.r); y1 = Math.max(y1, n.y + n.r);
      }
      if (style.extraBounds) [x0, y0, x1, y1] = style.extraBounds(g, [x0, y0, x1, y1]);
      return { x0, y0, x1, y1 };
    }
    function fit() {
      const b = bounds();
      const m = style.margin ?? { top: 70, right: 60, bottom: 60, left: 60 };
      const k = Math.min((W - m.left - m.right) / (b.x1 - b.x0 || 1), (H - m.top - m.bottom) / (b.y1 - b.y0 || 1), style.maxFit ?? 2.4);
      view.k = k;
      view.fitK = k;
      view.tx = m.left + (W - m.left - m.right - (b.x1 - b.x0) * k) / 2 - b.x0 * k;
      view.ty = m.top + (H - m.top - m.bottom - (b.y1 - b.y0) * k) / 2 - b.y0 * k;
      dirty = true;
      tellView();
    }
    // The view is shared with the round's other options, so a spot zoomed to
    // here is where the next option opens. It travels as the node nearest the
    // middle of the screen, where that node sits, and the zoom against the
    // option's own fit, so options with different layouts open on the same
    // part of the graph.
    let sharing = 0;
    function shareView(fitted = false) {
      clearTimeout(sharing);
      sharing = setTimeout(() => {
        if (!g || window.parent === window) return;
        if (fitted) { window.tasteView = { scale: g.scale, fit: true }; parent.postMessage({ optionView: window.tasteView }, '*'); return; }
        let best = null, bestD = Infinity;
        for (const n of g.nodes) {
          const d = Math.hypot(sx(n.x) - W / 2, sy(n.y) - H / 2);
          if (d < bestD) { best = n; bestD = d; }
        }
        if (!best) return;
        window.tasteView = { scale: g.scale, node: best.id, x: sx(best.x) / W, y: sy(best.y) / H, zoom: view.k / view.fitK };
        parent.postMessage({ optionView: window.tasteView }, '*');
      }, 120);
    }
    // The page is told where the graph sits ({ k, x, y }: scale and offset)
    // whenever that changes, so a drawing over the option can move with it.
    let told = null;
    function tellView() {
      if (window.parent === window || (told && told.k === view.k && told.x === view.tx && told.y === view.ty)) return;
      told = { k: view.k, x: view.tx, y: view.ty };
      parent.postMessage({ optionTransform: told }, '*');
    }
    function useView(v) {
      if (!v || !g || v.scale !== g.scale) return;
      if (v.fit) { fit(); return; }
      const n = g.byId.get(v.node);
      if (!n) return;
      view.k = view.fitK * v.zoom;
      view.tx = v.x * W - n.x * view.k;
      view.ty = v.y * H - n.y * view.k;
      dirty = true;
      tellView();
    }
    addEventListener('taste-view', (ev) => useView(ev.detail));

    const sx = (x) => x * view.k + view.tx;
    const sy = (y) => y * view.k + view.ty;
    const wx = (x) => (x - view.tx) / view.k;
    const wy = (y) => (y - view.ty) / view.k;

    function nodeAt(x, y) {
      let best = null, bestD = Infinity;
      for (const n of g.nodes) {
        const r = Math.max(6, n.r * view.k + 3);
        const d = Math.hypot(sx(n.x) - x, sy(n.y) - y);
        if (d < r && d < bestD) { best = n; bestD = d; }
      }
      return best;
    }

    // The edge under the pointer, when no node is: within a few pixels of
    // the path the style draws (style.edgePoints, in graph coordinates), or
    // of the straight line between its ends.
    function edgeAt(x, y) {
      let best = null, bestD = 6;
      for (const e of g.edges) {
        const pts = (style.edgePoints?.(e) ?? [e.s, e.t]).map((p) => ({ x: sx(p.x), y: sy(p.y) }));
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len));
          const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
          if (d < bestD) { best = e; bestD = d; }
        }
      }
      return best;
    }

    // Hovering an edge lights it and the two nodes it joins.
    function stateOf(n) {
      if (hoverEdge) return n === hoverEdge.s || n === hoverEdge.t ? 'neighbor' : 'dim';
      const focus = hover ?? selected;
      if (!focus) return 'normal';
      if (n === focus) return 'focus';
      if (g.nbrs[focus.i].has(n.i)) return 'neighbor';
      return 'dim';
    }
    function edgeState(e) {
      if (hoverEdge) return e === hoverEdge ? 'focus' : 'dim';
      const focus = hover ?? selected;
      if (!focus) return 'normal';
      return e.s === focus || e.t === focus ? 'focus' : 'dim';
    }

    function measure(text, font) {
      const key = `${font}|${text}`;
      if (!widths.has(key)) { ctx.font = font; widths.set(key, ctx.measureText(text).width); }
      return widths.get(key);
    }

    // Labels go where they fit, most important first; a label that would
    // overlap a placed label or another node is left out.
    function placeLabels() {
      const L = style.label;
      const cell = 40;
      const grid = new Map();
      const boxes = [];
      const add = (b) => {
        boxes.push(b);
        for (let gx = Math.floor(b.x0 / cell); gx <= Math.floor(b.x1 / cell); gx++)
          for (let gy = Math.floor(b.y0 / cell); gy <= Math.floor(b.y1 / cell); gy++) {
            const key = `${gx},${gy}`;
            if (!grid.has(key)) grid.set(key, []);
            grid.get(key).push(b);
          }
      };
      const hits = (b, self) => {
        for (let gx = Math.floor(b.x0 / cell); gx <= Math.floor(b.x1 / cell); gx++)
          for (let gy = Math.floor(b.y0 / cell); gy <= Math.floor(b.y1 / cell); gy++)
            for (const o of grid.get(`${gx},${gy}`) ?? []) {
              if (o.node === self) continue;
              if (b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0) return true;
            }
        return false;
      };
      for (const b of style.reserved?.(W, H) ?? []) add({ ...b, node: null });
      for (const n of g.nodes) {
        const x = sx(n.x), y = sy(n.y), r = n.r * view.k;
        add({ x0: x - r - 1, y0: y - r - 1, x1: x + r + 1, y1: y + r + 1, node: n, isNode: true });
      }
      const order = [...g.nodes].sort((a, b) => {
        const rank = (n) => ({ focus: 3, neighbor: 2, normal: 1, dim: 0 }[stateOf(n)]);
        return rank(b) - rank(a) || b.deg - a.deg;
      });
      const placed = [];
      for (const n of order) {
        const st = stateOf(n);
        if (!L.show(n, st, g, view)) continue;
        const text = L.text(n);
        const font = L.font(n, st);
        const w = measure(text, font), h = L.size(n, st);
        const x = sx(n.x), y = sy(n.y), r = n.r * view.k, gap = L.gap ?? 5;
        // The style's preferred spots first, then the diagonals, so a busy
        // hub still finds a clear place for its name.
        const d = r * 0.7 + gap;
        const spots = [...((typeof L.spots === 'function' ? L.spots(n) : L.spots) ?? ['right', 'left', 'below', 'above']), 'belowRight', 'aboveRight', 'belowLeft', 'aboveLeft'].map((spot) => ({
          right: [x + r + gap, y - h / 2],
          left: [x - r - gap - w, y - h / 2],
          below: [x - w / 2, y + r + gap - 1],
          above: [x - w / 2, y - r - gap - h + 1],
          belowRight: [x + d, y + d - 2],
          aboveRight: [x + d, y - d - h + 2],
          belowLeft: [x - d - w, y + d - 2],
          aboveLeft: [x - d - w, y - d - h + 2],
        }[spot])).filter(Boolean);
        for (const [lx, ly] of spots) {
          const b = { x0: lx - 2, y0: ly - 1, x1: lx + w + 2, y1: ly + h + 1, node: n };
          if (b.x0 < 4 || b.x1 > W - 4 || b.y0 < (style.labelTop ?? 56) || b.y1 > H - 4) continue;
          if (hits(b, n) && st !== 'focus') continue;
          add(b);
          placed.push({ n, text, font, x: lx, y: ly + h / 2, w, h, st });
          break;
        }
      }
      return placed;
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = P.bg;
      ctx.fillRect(0, 0, W, H);
      if (style.background) style.background(ctx, { g, P, view, sx, sy, W, H });
      const pos = (n) => ({ x: sx(n.x), y: sy(n.y), r: n.r * view.k });
      const states = ['dim', 'normal', 'focus'];
      for (const want of states) for (const e of g.edges) {
        const st = edgeState(e);
        if (st !== want) continue;
        style.drawEdge(ctx, e, pos(e.s), pos(e.t), st, P, view);
      }
      const order = [...g.nodes].sort((a, b) => ({ dim: 0, normal: 1, neighbor: 2, focus: 3 }[stateOf(a)] - { dim: 0, normal: 1, neighbor: 2, focus: 3 }[stateOf(b)]));
      for (const n of order) style.drawNode(ctx, n, pos(n), stateOf(n), P, view, n === selected);
      for (const l of placeLabels()) style.drawLabel(ctx, l, P);
      style.overlay?.(ctx, { g, P, view, sx, sy, W, H, hover, hoverEdge, selected, measure });
      (style.hud ?? K.hud)(ctx, style, { g, P, W, H, selected, measure, view, sx, sy });
    }

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now;
      if (style.animate) { style.animate(dt); dirty = true; }
      if (sim.active) { sim.tick(); dirty = true; }
      if (dirty) { draw(); dirty = false; tellView(); }
      requestAnimationFrame(frame);
    }

    canvas.addEventListener('pointerdown', (ev) => {
      canvas.setPointerCapture(ev.pointerId);
      const n = nodeAt(ev.clientX, ev.clientY);
      if (n) drag = { n, moved: false, x: ev.clientX, y: ev.clientY, tx: view.tx, ty: view.ty };
      else pan = { x: ev.clientX, y: ev.clientY, tx: view.tx, ty: view.ty, moved: false };
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (drag) {
        if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) <= 3) return;
        // Nodes stay where the layout put them unless the style is for
        // arranging them by hand: a drag that starts on a node pans instead.
        if (!style.dragNodes) {
          pan = { x: drag.x, y: drag.y, tx: drag.tx, ty: drag.ty, moved: true };
          drag = null;
          view.tx = pan.tx + ev.clientX - pan.x; view.ty = pan.ty + ev.clientY - pan.y;
          dirty = true;
          return;
        }
        if (!drag.moved) {
          drag.moved = true;
          sim.alphaTarget = Math.max(sim.o.alphaFloor, 0.25);
          sim.reheat(0.25);
        }
        drag.n.fx = wx(ev.clientX); drag.n.fy = wy(ev.clientY);
        if (sim.placed) { drag.n.x = drag.n.fx; drag.n.y = drag.n.fy; }
        dirty = true;
        return;
      }
      if (pan) {
        pan.moved ||= Math.hypot(ev.clientX - pan.x, ev.clientY - pan.y) > 3;
        view.tx = pan.tx + ev.clientX - pan.x; view.ty = pan.ty + ev.clientY - pan.y;
        dirty = true;
        return;
      }
      const n = nodeAt(ev.clientX, ev.clientY);
      const e = n ? null : edgeAt(ev.clientX, ev.clientY);
      if (n !== hover || e !== hoverEdge) { hover = n; hoverEdge = e; dirty = true; canvas.style.cursor = n ? 'pointer' : 'default'; }
    });
    const end = () => {
      if (drag) {
        if (!drag.moved) selected = selected === drag.n ? null : drag.n;
        else {
          if (!style.pinOnDrop) { drag.n.fx = drag.n.fy = null; }
          sim.alphaTarget = sim.o.alphaFloor;
        }
        drag = null;
      } else if (pan && !pan.moved) selected = null;
      else if (pan) shareView();
      pan = null;
      dirty = true;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => { if (!drag && !pan && (hover || hoverEdge)) { hover = hoverEdge = null; dirty = true; } });
    canvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const f = Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0022));
      const k = Math.min(12, Math.max(0.15, view.k * f));
      const x = wx(ev.clientX), y = wy(ev.clientY);
      view.k = k; view.tx = ev.clientX - x * k; view.ty = ev.clientY - y * k;
      dirty = true;
      shareView();
    }, { passive: false });
    canvas.addEventListener('dblclick', (ev) => { if (!nodeAt(ev.clientX, ev.clientY)) { fit(); shareView(true); } });

    addEventListener('taste-controls', (ev) => {
      const next = Object.assign({}, defaults, ev.detail);
      const reload = next.scale !== controls.scale;
      const moved = next.motion !== controls.motion;
      controls = next;
      if (reload) load();
      else {
        style.setControls?.(controls);
        if (moved) motion(sim.o);
        P = style.palette(controls.theme === 'dark' ? 'dark' : 'light'); document.documentElement.style.background = P.bg; dirty = true; }
    });
    addEventListener('resize', () => { size(); fit(); useView(window.tasteView); });
    size();
    load();
    requestAnimationFrame(frame);
  };

  const KIND_NAMES = { workflow: 'Workflows', subject: 'Subjects', principle: 'Principles', root: 'Root', factory: '.factory', docs: 'docs', 'layered-idea-graphs': 'layered-idea-graphs', tests: 'tests' };
  const EDGE_NAMES = { extends: 'extends', loads: 'loads', links: 'links to' };
  // Level of detail: at the fitted view about a dozen of the most connected
  // nodes are named; zooming in names more, in proportion to the area gained.
  K.named = (n, g, view) => {
    if (g.nodes.length <= 40) return true;
    const z = view.k / (view.fitK || view.k);
    return n.rank < (10 + g.nodes.length * 0.02) * z * z;
  };
  K.kindName = (k) => KIND_NAMES[k] ?? k;

  // The same heads-up content in every option: what the graph is, what each
  // mark means, and the selected node's details. Each style draws it in its
  // own type and colour.
  K.hud = (ctx, style, { g, P, W, H, selected, measure }) => {
    const F = P.font;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.text;
    ctx.font = `600 17px ${F}`;
    ctx.fillText(g.name, 24, 36);
    const tw = measure(g.name, `600 17px ${F}`);
    ctx.fillStyle = P.muted;
    ctx.font = `13px ${F}`;
    ctx.fillText(`${g.nodes.length} nodes · ${g.edges.length} edges`, 24 + tw + 12, 36);
    const kinds = [...new Set(g.nodes.map((n) => n.kind))];
    const types = [...new Set(g.edges.map((e) => e.type))];
    let x = 24;
    const y = H - 24;
    ctx.font = `12px ${F}`;
    for (const kind of kinds) {
      style.swatch(ctx, kind, x + 6, y - 4, P);
      ctx.fillStyle = P.muted;
      const name = `${K.kindName(kind)} ${g.nodes.filter((n) => n.kind === kind).length}`;
      ctx.fillText(name, x + 16, y);
      x += 16 + measure(name, `12px ${F}`) + 18;
    }
    x += 8;
    for (const type of types) {
      style.edgeSwatch(ctx, type, x, y - 4, P);
      ctx.fillStyle = P.muted;
      const name = EDGE_NAMES[type] ?? type;
      ctx.fillText(name, x + 28, y);
      x += 28 + measure(name, `12px ${F}`) + 18;
    }
    if (!selected) return;
    const lines = [];
    const words = (selected.about || selected.id).split(' ');
    let line = '';
    ctx.font = `12px ${F}`;
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (measure(next, `12px ${F}`) > 248) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    const shown = lines.slice(0, 4);
    const cw = 280, ch = 70 + shown.length * 17;
    const cx = W - cw - 20, cy = H - ch - 20;
    ctx.fillStyle = P.panel;
    ctx.strokeStyle = P.panelLine;
    ctx.lineWidth = 1;
    K.roundRect(ctx, cx, cy, cw, ch, P.panelRadius ?? 10);
    ctx.fill(); ctx.stroke();
    style.swatch(ctx, selected.kind, cx + 22, cy + 25, P);
    ctx.fillStyle = P.text;
    ctx.font = `600 14px ${F}`;
    ctx.fillText(selected.label, cx + 34, cy + 30);
    ctx.fillStyle = P.muted;
    ctx.font = `12px ${F}`;
    shown.forEach((l, i) => ctx.fillText(l, cx + 16, cy + 54 + i * 17));
    const out = g.edges.filter((e) => e.s === selected).length, inn = g.edges.filter((e) => e.t === selected).length;
    ctx.fillText(`${inn} in · ${out} out`, cx + 16, cy + ch - 14);
  };

  window.GraphKit = K;
})();
