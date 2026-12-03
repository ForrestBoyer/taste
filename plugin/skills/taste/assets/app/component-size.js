// The natural size of a component's page. The page is laid out in a frame as
// large as a small window, and what it draws is found, so the Library can show
// that part of the frame and no empty window around it.
(() => {
  const SCREEN = { desktop: [900, 560], mobile: [366, 820] };
  // Room below what is drawn at rest, for what the page opens.
  const ROOM = 320;
  // The shortest frame of a page that holds something to its foot: room for
  // the feedback menu.
  const SHORTEST = 280;

  // The body ends where its content does, and nothing in the page takes the
  // scrolling meant for the page around it until it is pressed.
  const STYLE = `
    html, body { height: auto !important; min-height: 0 !important; }
    html { overflow: hidden !important; scrollbar-width: none; }
    :root[data-held][data-cut] { overflow-y: auto !important; }
    :root:not([data-held]) [data-scrolls] { overflow-y: hidden !important; overscroll-behavior: auto !important; }
  `;

  function prepare(frame) {
    const doc = frame.contentDocument;
    const style = doc.createElement('style');
    style.textContent = STYLE;
    doc.head.append(style);
  }

  const union = (a, b) => (a ? { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) } : b);
  const within = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
  const REPLACED = /^(svg|img|canvas|video|input|textarea|select)$/i;

  // Where the page draws something, what is cut off by its own edges left
  // out. A full-window layer, such as the dimming behind a dialog, is not
  // something drawn at a place.
  function drawn(win, limit = Infinity) {
    const doc = win.document;
    const all = { left: 0, top: 0, right: win.innerWidth, bottom: limit };
    let found = null;
    const add = (rect, clip) => {
      const seen = within(rect, clip);
      if (seen.right - seen.left >= 1 && seen.bottom - seen.top >= 1) found = union(found, seen);
    };
    const visit = (node, clip) => {
      const style = win.getComputedStyle(node);
      if (style.display === 'none' || style.opacity === '0') return;
      const rect = node.getBoundingClientRect();
      if (style.position === 'fixed') {
        clip = all;
        // Waiting outside the window to be brought in.
        if (rect.top >= win.innerHeight || rect.bottom <= 0) return;
        if (rect.width >= win.innerWidth && rect.height >= win.innerHeight) {
          // The feedback menu draws in a tree of its own.
          for (const child of [...node.children, ...(node.shadowRoot?.children ?? [])]) visit(child, clip);
          return;
        }
      }
      const shown = style.visibility !== 'hidden';
      const replaced = REPLACED.test(node.tagName);
      const filled = replaced || style.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) || style.boxShadow !== 'none' || (style.borderStyle !== 'none' && style.borderWidth !== '0px');
      const cuts = style.overflowX !== 'visible' || style.overflowY !== 'visible';
      if (shown && filled) add(rect, clip);
      if (replaced) return;
      if (cuts) {
        // What is inside a filled box that cuts off is inside it.
        if (shown && filled) return;
        clip = within(rect, clip);
      }
      if (shown) {
        for (const child of node.childNodes) {
          if (child.nodeType !== 3 || !child.data.trim()) continue;
          const range = doc.createRange();
          range.selectNodeContents(child);
          add(range.getBoundingClientRect(), clip);
        }
      }
      for (const child of node.children) visit(child, clip);
    };
    for (const child of doc.body.children) visit(child, all);
    return found;
  }

  // The panels held to the window, the ones waiting to be opened too, and
  // whether one is a whole screen.
  function heldToWindow(win) {
    const panels = [];
    let whole = false;
    for (const node of win.document.body.querySelectorAll('*')) {
      const style = win.getComputedStyle(node);
      if (style.position !== 'fixed' || node.shadowRoot || !node.offsetHeight) continue;
      const covers = node.offsetWidth >= win.innerWidth && node.offsetHeight >= win.innerHeight;
      if (!covers) panels.push(node);
      else if (node.childElementCount && style.visibility !== 'hidden' && style.opacity !== '0') whole = true;
      else if (node.childElementCount) panels.push(node);
    }
    return { panels, whole };
  }

  const flow = (win) => Math.ceil(win.document.body.getBoundingClientRect().bottom);

  function markScrollers(win) {
    for (const node of win.document.body.querySelectorAll('*')) {
      if (node.scrollHeight <= node.clientHeight + 1 || !node.clientHeight) {
        delete node.dataset.scrolls;
      } else if (node.dataset.scrolls === undefined) {
        const { overflowY } = win.getComputedStyle(node);
        if (overflowY === 'auto' || overflowY === 'scroll') node.dataset.scrolls = '';
      }
    }
  }

  // Sets the frame's height and gives the part of it to show.
  function measure(frame, device) {
    const win = frame.contentWindow;
    const doc = win.document;
    const [, screen] = SCREEN[device];
    const setHeight = (height) => { frame.style.height = `${Math.round(height)}px`; return height; };
    const places = [...doc.querySelectorAll('[data-scrolls]')].map((node) => [node, node.scrollTop]);
    let height = setHeight(screen);
    const { panels, whole } = heldToWindow(win);
    let full = whole;
    let held = whole;
    let tied = false;
    if (!whole && panels.length) {
      held = true;
      const heights = panels.map((node) => node.getBoundingClientRect().height);
      const tallest = Math.max(...heights);
      setHeight(screen * 0.7);
      full = panels.some((node, at) => Math.abs(node.getBoundingClientRect().height - heights[at]) > 1);
      height = setHeight(full ? screen : Math.min(screen, Math.max(SHORTEST, flow(win), tallest + 112)));
    } else if (!whole) {
      const at = flow(win);
      setHeight(screen * 2);
      tied = Math.abs(flow(win) - at) > 1;
      setHeight(screen);
      // What fills the window's height is one window tall.
      if (!tied) height = setHeight(Math.max(height, flow(win) + ROOM));
    }
    markScrollers(win);
    for (const [node, top] of places) node.scrollTop = top;
    // What is held to the window is as tall as a window, whatever it holds.
    const cut = held && flow(win) > height + 1;
    if (cut) doc.documentElement.dataset.cut = ''; else delete doc.documentElement.dataset.cut;
    const box = boxOf(win, device, held ? height : Infinity);
    // On a phone only a small thing is narrower than the phone.
    if (whole || (device === 'mobile' && (held || box.right - box.left > win.innerWidth * 0.6))) Object.assign(box, { left: 0, right: win.innerWidth });
    if (full) Object.assign(box, { top: 0, bottom: height });
    if (held && device === 'mobile') box.bottom = height;
    return { height, flow: held || tied ? null : flow(win), box };
  }

  // The part of the frame to show: what is drawn, and a margin no wider than
  // a phone's.
  function boxOf(win, device, limit = Infinity) {
    const style = win.getComputedStyle(win.document.body);
    const pad = Math.min(16, Math.max(parseFloat(style.paddingLeft) || 0, limit === Infinity && device !== 'mobile' ? 0 : 16));
    const ink = drawn(win, limit) ?? { left: 0, top: 0, right: win.innerWidth, bottom: flow(win) };
    return {
      left: Math.max(0, Math.floor(ink.left - pad)),
      top: Math.max(0, Math.floor(ink.top - pad)),
      right: Math.min(win.innerWidth, Math.ceil(ink.right + pad)),
      bottom: Math.min(limit, Math.max(Math.ceil(ink.bottom + pad), pad ? 0 : flow(win))),
    };
  }

  window.componentSize = { SCREEN, prepare, measure, drawn, flow };
})();
