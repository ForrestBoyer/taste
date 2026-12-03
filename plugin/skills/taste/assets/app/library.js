// The Library page: every component of the library on one page that scrolls,
// each at its natural size, packed tightly within its category. Filters at the
// left hide what is not wanted, and the categories there go to one. A
// component's page is loaded when it comes near and kept from then on; the
// rest load while the page is still.
(() => {
  const { view } = choices;
  const { SCREEN } = componentSize;
  const page = document.getElementById('page');
  const sink = document.getElementById('stage');
  const openButton = document.getElementById('open');
  const menu = document.getElementById('groups');
  const search = document.getElementById('search');
  const devices = document.getElementById('devices');
  const place = `library:${site.here}`;
  const filterKey = 'library-filter';
  // Sizes are kept for the width they were measured at, so the page is laid
  // out as it will be before anything has loaded.
  const sizesKey = `library-sizes:${site.here}`;
  const AT_ONCE = 6;
  const AT_REST = 3;
  const STILL_MS = 250;
  const VOLUMES = ['low', 'medium', 'high'];
  // Columns a quarter of a phone wide, so a phone is four of them and a small
  // thing takes little more than its own width.
  const GAP = { x: 16, y: 20 };
  const COLUMN = (SCREEN.mobile[0] + GAP.x) / 4;
  const NAME = 22;

  let components = [];
  let groups = [];
  let items = [];
  let width = 0;
  let sizes = {};
  let laidOut = '';
  let lastScroll = 0;
  let lastLaidOut = 0;
  let loading = 0;

  const widthOf = (device) => Math.min(SCREEN[device][0], width);
  const sizeKey = (item, volume = view.volume) => `${item.component.id} ${item.device}${item.component.volumes ? ` ${volume}` : ''}`;

  function readSizes() {
    const saved = choices.read(sizesKey);
    const same = saved.width === width && saved.sizes && saved.columns;
    sizes = same ? saved.sizes : {};
    settled = same ? saved.columns : {};
    laidOut = same ? saved.laidOut : laidOut;
  }
  let saving;
  function saveSizes() {
    clearTimeout(saving);
    saving = setTimeout(() => { try { localStorage.setItem(sizesKey, JSON.stringify({ width, sizes, columns: settled, laidOut })); } catch { /* Measured again next time. */ } }, 400);
  }

  // ---- Keeping the reader's place ----

  const barBottom = () => sink.getBoundingClientRect().top;

  // What the reader is looking at: the highest component that starts in the
  // upper part of the window, or else the one they are inside.
  function anchor() {
    const top = barBottom();
    let first = null;
    let inside = null;
    for (const item of items) {
      const rect = item.node.getBoundingClientRect();
      const offset = rect.top - top;
      if (offset >= 0 ? offset < (first?.offset ?? sink.clientHeight) : false) first = { item, offset };
      else if (offset < 0 && rect.bottom > top && offset > (inside?.offset ?? -Infinity)) inside = { item, offset };
    }
    return first && (!inside || first.offset < sink.clientHeight * 0.6) ? first : inside ?? first;
  }

  function putBack(at) {
    if (!at) return;
    const rect = at.item.node.getBoundingClientRect();
    // Inside one that is now too short to be there, its top is shown.
    const offset = at.offset < 0 && at.offset + rect.height < 80 ? 0 : at.offset;
    const by = rect.top - barBottom() - offset;
    if (Math.abs(by) < 1) return;
    sink.scrollTop += by;
  }

  // Size changes of one moment are made together, and the place kept once.
  const changed = new Set();
  let applying = 0;
  function applySoon(item) {
    changed.add(item);
    applying ||= requestAnimationFrame(applyNow);
  }
  function applyNow() {
    cancelAnimationFrame(applying);
    applying = 0;
    if (!changed.size) return;
    const at = held ?? anchor();
    for (const item of changed) layOut(item);
    changed.clear();
    arrangeItems();
    lastLaidOut = performance.now();
    putBack(at);
  }
  // While the volume is changing the place is the one it was pressed at.
  let held = null;

  // ---- One component ----

  function layOut(item) {
    // Until it has been measured at this volume it keeps the size it had.
    const seen = VOLUMES.map((volume) => sizes[sizeKey(item, volume)]).filter(Boolean);
    const size = sizes[sizeKey(item)] ?? seen[0];
    item.known = Boolean(size);
    const { device } = item;
    const box = { left: 0, top: 0, right: widthOf(device), bottom: device === 'mobile' ? 420 : 320, ...size?.box };
    // As wide as all the volumes seen, so a switch moves nothing sideways.
    for (const each of seen) {
      box.left = Math.min(box.left, each.box.left);
      box.right = Math.max(box.right, each.box.right);
    }
    const high = Math.max(40, box.bottom - box.top + item.grown);
    const widest = box.right - box.left;
    item.span = Math.min(columns(), Math.ceil((widest + GAP.x) / COLUMN));
    item.high = high;
    item.node.style.width = `${item.span * COLUMN - GAP.x}px`;
    item.box.style.width = `${widest}px`;
    item.box.style.height = `${high}px`;
    const over = item.over ?? box;
    const left = Math.min(box.left, over.left);
    const top = Math.min(box.top, over.top);
    const right = Math.max(left + widest, over.right);
    const bottom = Math.max(box.top + high, over.bottom);
    const more = right > box.left + widest + 1 || left < box.left - 1 || bottom > box.top + high + 1 || top < box.top - 1;
    item.box.classList.toggle('over', more);
    Object.assign(item.view.style, { left: `${left - box.left}px`, top: `${top - box.top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    if (item.frame) {
      item.frame.style.left = `${-left}px`;
      item.frame.style.top = `${-top}px`;
    }
  }

  // Each component goes as high up as it fits, into a gap left beside an
  // earlier one if there is room, so short ones fill in around tall ones. Its
  // column is settled once and kept for every volume, so a switch only moves
  // things up and down.
  const columns = () => Math.max(1, Math.floor((width + GAP.x) / COLUMN));
  const itemKey = (item) => `${item.component.id} ${item.device}`;
  let settled = {};
  function arrangeItems() {
    for (const group of groups) {
      const placed = [];
      const shown = group.items.filter((item) => !item.hidden);
      group.node.hidden = !shown.length;
      let known = true;
      // The highest place in these columns where it is clear of all placed.
      const topIn = (column, span, high) => {
        let top = 0;
        for (let moved = true; moved;) {
          moved = false;
          for (const other of placed) {
            if (other.column < column + span && column < other.column + other.span && other.top < top + high && top < other.bottom) {
              top = other.bottom;
              moved = true;
            }
          }
        }
        return top;
      };
      for (const item of shown) {
        const span = Math.min(item.span, columns());
        const high = NAME + item.high + GAP.y;
        let column = settled[itemKey(item)];
        if (column === undefined || column + span > columns()) {
          column = 0;
          let best = Infinity;
          for (let each = 0; each + span <= columns(); each += 1) {
            const top = topIn(each, span, high);
            if (top < best) { best = top; column = each; }
          }
        }
        // It is settled when its own size and those before it are known.
        known &&= item.known;
        if (known && settled[itemKey(item)] === undefined) {
          settled[itemKey(item)] = column;
          saveSizes();
        }
        const top = topIn(column, span, high);
        placed.push({ column, span, top, bottom: top + high });
        item.node.style.transform = `translate(${column * COLUMN}px, ${top}px)`;
      }
      group.row.style.height = `${Math.max(0, ...placed.map(({ bottom }) => bottom - GAP.y))}px`;
    }
  }

  function measure(item) {
    if (!item.loaded) return;
    const result = componentSize.measure(item.frame, item.device);
    item.grown = 0;
    item.height = result.height;
    item.over = null;
    const key = sizeKey(item, item.volume);
    const kept = sizes[key];
    const same = kept && kept.flow === result.flow && ['left', 'top', 'right', 'bottom'].every((side) => kept.box[side] === result.box[side]);
    if (!same) {
      sizes[key] = { box: result.box, flow: result.flow };
      saveSizes();
    }
    applySoon(item);
  }

  // After the reader does something in a component, what it opened or closed.
  function follow(item) {
    if (!item.loaded) return;
    const win = item.frame.contentWindow;
    const size = sizes[sizeKey(item, item.volume)];
    if (!size) return;
    const ink = componentSize.drawn(win, size.flow === null ? win.innerHeight : Infinity);
    const box = size.box;
    const grown = size.flow === null ? 0 : componentSize.flow(win) - size.flow;
    const over = ink && {
      left: Math.min(box.left, Math.max(0, Math.floor(ink.left - 8))),
      top: Math.min(box.top, Math.max(0, Math.floor(ink.top - 8))),
      right: ink.right > box.right ? Math.min(win.innerWidth, Math.ceil(ink.right + 8)) : box.right,
      bottom: ink.bottom > box.bottom + grown ? Math.ceil(ink.bottom + 12) : box.bottom + grown,
    };
    if (over && over.bottom > item.height) {
      item.height = over.bottom + 40;
      item.frame.style.height = `${item.height}px`;
    }
    item.grown = grown;
    item.over = over;
    applySoon(item);
  }

  function watch(item) {
    const win = item.frame.contentWindow;
    let timers = [];
    const soon = () => {
      for (const timer of timers) clearTimeout(timer);
      timers = [0, 60, 250, 500, 900].map((wait) => setTimeout(() => follow(item), wait));
    };
    for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup', 'input', 'contextmenu', 'blur']) win.addEventListener(type, soon, true);
    let over = null;
    win.addEventListener('pointerover', (event) => { if (event.target !== over) { over = event.target; soon(); } }, true);
    win.addEventListener('pointerdown', () => { setOpen(false); win.document.documentElement.dataset.held = ''; }, true);
    win.document.documentElement.addEventListener('pointerleave', () => { delete win.document.documentElement.dataset.held; soon(); });
    // A page may fire `volume` for its own redrawing, so only a change counts.
    win.addEventListener('volume', () => {
      const { volume } = win.document.documentElement.dataset;
      if (volume === item.volume) return;
      item.volume = volume;
      settle(item);
    });
  }

  // Measures what it draws, and again once that has come to rest.
  function settle(item) {
    clearTimeout(item.settling);
    item.view.classList.remove('rest');
    requestAnimationFrame(() => measure(item));
    item.settling = setTimeout(() => {
      measure(item);
      item.view.classList.add('rest');
    }, 600);
  }

  function load(item) {
    loading += 1;
    const frame = item.frame = document.createElement('iframe');
    frame.title = item.component.name;
    frame.style.width = `${widthOf(item.device)}px`;
    frame.style.height = `${SCREEN[item.device][1]}px`;
    item.volume = view.volume;
    frame.src = `components/${item.component.id}.html?${new URLSearchParams({ device: item.device, theme: view.theme, volume: view.volume })}`;
    let done = false;
    const free = () => { if (!done) { done = true; loading -= 1; pump(); } };
    frame.addEventListener('load', async () => {
      item.loaded = true;
      componentSize.prepare(frame);
      watch(item);
      tell(item);
      // One frame to draw in, before its size is taken.
      await new Promise((resolve) => setTimeout(resolve, 30));
      measure(item);
      item.view.classList.add('ready');
      settle(item);
      free();
    });
    frame.addEventListener('error', free);
    item.view.append(frame);
    layOut(item);
  }

  // Tells a loaded page the choices as they are now.
  function tell(item) {
    settle(item);
    item.told = { theme: view.theme, volume: view.volume };
    choices.tell(item.frame);
  }
  const isStale = (item) => item.loaded && (item.told.theme !== view.theme || item.told.volume !== view.volume);

  // ---- What to do next ----

  const near = new Set();
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const item = items.find(({ node }) => node === target);
      if (item) near[isIntersecting ? 'add' : 'delete'](item);
    }
    pump();
  }, { root: sink, rootMargin: '150% 0px' });

  const distance = (item) => {
    const rect = item.node.getBoundingClientRect();
    return Math.max(0, rect.top - innerHeight, -rect.bottom);
  };
  const nearestOf = (list) => list.map((item) => [distance(item), item]).sort((a, b) => a[0] - b[0])[0]?.[1];

  let pumping = 0;
  function pump() {
    clearTimeout(pumping);
    const still = performance.now() - lastScroll > STILL_MS;
    for (const item of near) if (isStale(item)) tell(item);
    for (;;) {
      const closeBy = [...near].filter((item) => !item.frame && !item.hidden);
      if (closeBy.length && loading < AT_ONCE) { load(nearestOf(closeBy)); continue; }
      if (closeBy.length || !still) break;
      const stale = items.filter(isStale);
      if (stale.length) {
        for (let left = 8; left && stale.length; left -= 1) tell(stale.splice(stale.indexOf(nearestOf(stale)), 1)[0]);
        pumping = setTimeout(pump, 16);
        return;
      }
      if (document.hidden || loading >= AT_REST) break;
      const rest = items.filter((item) => !item.frame && !item.hidden);
      if (!rest.length) return;
      load(nearestOf(rest));
    }
    if (!still) pumping = setTimeout(pump, STILL_MS);
  }

  // ---- The whole page ----

  // Puts nodes in order, touching only those out of place: a frame that moves
  // in the page loads again.
  function arrange(parent, nodes) {
    for (const child of [...parent.children]) if (!nodes.includes(child)) child.remove();
    let next = parent.firstChild;
    for (const node of nodes) {
      if (node === next) next = next.nextSibling;
      else parent.insertBefore(node, next);
    }
  }

  function build(found) {
    const at = anchor();
    const groupsBefore = new Map(groups.map((group) => [group.name, group]));
    const before = new Map(items.map((item) => [`${item.component.id} ${item.device}`, item]));
    seen.disconnect();
    near.clear();
    components = found;
    items = [];
    groups = [];
    // A new list of components is laid out anew.
    const list = found.map(({ id, group, devices }) => [id, group, devices]).join(' ');
    if (list !== laidOut) settled = {};
    laidOut = list;
    saveSizes();
    for (const component of components) {
      let group = groups.at(-1);
      if (group?.name !== component.group) {
        group = groupsBefore.get(component.group);
        if (!group) {
          const node = document.createElement('section');
          node.className = 'lib-group';
          const heading = document.createElement('h2');
          heading.textContent = component.group;
          const row = document.createElement('div');
          row.className = 'lib-items';
          node.append(heading, row);
          group = { name: component.group, node, row };
        }
        group.items = [];
        groups.push(group);
      }
      for (const device of component.devices) {
        const item = before.get(`${component.id} ${device}`) ?? { device, grown: 0 };
        item.component = component;
        if (!item.node) {
          item.node = document.createElement('article');
          item.node.className = 'lib-item';
          item.node.dataset.device = device;
          const heading = document.createElement('h3');
          item.box = document.createElement('div');
          item.box.className = 'lib-box';
          item.view = document.createElement('div');
          item.view.className = 'lib-view';
          item.box.append(item.view);
          item.node.append(heading, item.box);
        }
        item.node.querySelector('h3').textContent = component.name;
        group.items.push(item);
        items.push(item);
      }
    }
    for (const group of groups) arrange(group.row, group.items.map(({ node }) => node));
    arrange(sink, groups.map(({ node }) => node));
    filter();
    for (const item of items) layOut(item);
    arrangeItems();
    for (const item of items) seen.observe(item.node);
    page.classList.toggle('bare', !items.length);
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'pg-empty';
      empty.textContent = 'No components yet';
      sink.append(empty);
    }
    drawMenu();
    if (at && items.includes(at.item)) putBack(at);
  }

  function refit() {
    const now = Math.floor(sink.clientWidth - parseFloat(getComputedStyle(sink).paddingLeft) - parseFloat(getComputedStyle(sink).paddingRight));
    if (now === width || now <= 0) return;
    const at = anchor();
    width = now;
    readSizes();
    for (const item of items) {
      item.over = null;
      item.grown = 0;
      if (item.frame) item.frame.style.width = `${widthOf(item.device)}px`;
      layOut(item);
    }
    arrangeItems();
    putBack(at);
    for (const item of items) if (item.loaded) measure(item);
  }

  // ---- Choices and groups ----

  let release;
  function chosen(choice, value) {
    held = anchor();
    clearTimeout(release);
    choices.press(choice, value);
    page.dataset.theme = view.theme;
    if (choice === 'volume') for (const item of items) { item.over = null; item.grown = 0; changed.add(item); }
    applyNow();
    pump();
    // Let go once everything near has drawn at the new volume.
    release = setTimeout(() => { held = null; }, 1200);
  }

  function currentGroup() {
    const line = barBottom() + 80;
    const shown = groups.filter((group) => !group.node.hidden);
    let current = shown[0];
    for (const group of shown) if (group.node.getBoundingClientRect().top <= line) current = group;
    return current;
  }

  // ---- Filters and categories ----

  let filters = { device: 'all', ...choices.read(filterKey) };
  delete filters.words;

  // Hides what the filters leave out; its frame is kept for when it is back.
  function filter() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const item of items) {
      const { name, group } = item.component;
      item.hidden = (filters.device !== 'all' && item.device !== filters.device)
        || !words.every((word) => `${name} ${group}`.toLowerCase().includes(word));
      item.node.hidden = item.hidden;
    }
    for (const button of devices.querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.value === filters.device);
    choices.slideTo(devices, devices.querySelector('[aria-pressed="true"]'), false);
  }

  function refilter() {
    filter();
    arrangeItems();
    drawMenu();
    sink.scrollTop = 0;
    pump();
  }

  function drawMenu() {
    const shown = groups.map((group) => [group, group.items.filter((item) => !item.hidden).length]).filter(([, count]) => count);
    menu.replaceChildren(...shown.map(([group, count]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.group = group.name;
      const name = document.createElement('span');
      name.textContent = group.name;
      const number = document.createElement('small');
      number.textContent = count;
      button.append(name, number);
      button.addEventListener('click', () => {
        setOpen(false);
        goTo(group);
      });
      return button;
    }));
    if (!shown.length) {
      const none = document.createElement('div');
      none.className = 'lib-none';
      none.textContent = 'No matches';
      menu.append(none);
    }
    marked = undefined;
    markGroup();
  }

  let marked;
  function markGroup() {
    const now = currentGroup();
    if (now === marked) return;
    const animate = marked !== undefined;
    marked = now;
    openButton.querySelector('span').textContent = marked?.name ?? 'No matches';
    let row = null;
    for (const button of menu.querySelectorAll('button')) {
      if (button.dataset.group === marked?.name) { button.setAttribute('aria-current', 'true'); row = button; } else button.removeAttribute('aria-current');
    }
    choices.slideTo(menu, row, animate);
    if (row && (row.offsetTop < menu.scrollTop || row.offsetTop + row.offsetHeight > menu.scrollTop + menu.clientHeight)) row.scrollIntoView({ block: 'nearest' });
  }

  function goTo(group) {
    held = null;
    sink.scrollTop += group.node.getBoundingClientRect().top - barBottom();
    sink.focus({ preventScroll: true });
  }

  function setOpen(open) {
    if (open === page.classList.contains('open')) return;
    page.classList.toggle('open', open);
    openButton.setAttribute('aria-expanded', open);
    if (open) { marked = undefined; markGroup(); }
  }

  search.addEventListener('input', refilter);
  search.addEventListener('keydown', (event) => { if (event.key === 'Enter') setOpen(false); });
  for (const button of devices.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      filters.device = button.dataset.value;
      try { localStorage.setItem(filterKey, JSON.stringify(filters)); } catch { /* Kept for this visit only. */ }
      refilter();
    });
  }
  openButton.addEventListener('click', () => setOpen(!page.classList.contains('open')));
  addEventListener('pointerdown', (event) => { if (!event.target.closest('#side, #open')) setOpen(false); });
  addEventListener('keydown', (event) => { if (event.key === 'Escape' && page.classList.contains('open')) { setOpen(false); openButton.focus(); } });

  let saveAt;
  sink.addEventListener('scroll', () => {
    // Sizes that change scroll the page too, which is not the reader's doing.
    if (performance.now() - lastLaidOut > 100) lastScroll = performance.now();
    markGroup();
    pump();
    clearTimeout(saveAt);
    saveAt = setTimeout(() => {
      const at = anchor();
      if (at) localStorage.setItem(place, JSON.stringify({ component: at.item.component.id, device: at.item.device, offset: Math.round(at.offset) }));
    }, 200);
  }, { passive: true });
  // The reader's own scrolling takes the place over from a change under way.
  for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) sink.addEventListener(type, () => { held = null; }, { passive: true });

  addEventListener('resize', refit);
  // Components made or changed in order since the page was drawn join it when
  // you are back.
  addEventListener('focus', async () => {
    const found = await fetch('api/components').then((response) => (response.ok ? response.json() : null)).catch(() => null);
    if (found && JSON.stringify(found) !== JSON.stringify(components)) build(found);
  });
  addEventListener('visibilitychange', pump);

  page.dataset.theme = view.theme;
  choices.draw(document.getElementById('bar'), ['theme', 'volume'], chosen);
  choices.press('theme', view.theme);
  choices.press('volume', view.volume);
  // The scrollbar is there from the start, so its width is never taken later.
  sink.style.overflowY = 'scroll';
  refit();
  build(stageData);
  const wanted = choices.query.get('component');
  const left = wanted ? { component: wanted, offset: 0 } : choices.read(place);
  const item = items.find(({ component, device }) => component.id === left.component && (!left.device || device === left.device));
  if (item) { putBack({ item, offset: left.offset }); markGroup(); }
  choices.setQuery('component');
  sink.focus({ preventScroll: true });
})();
