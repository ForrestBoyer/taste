// The stage of the Playground and Library pages. It holds the choices both
// share (device, appearance and volume), remembers them, and shows one page
// at a time, keeping the ones shown before as they were left.
(() => {
  const CHOICES = {
    device: ['Device', { desktop: 'Desktop', mobile: 'Mobile' }],
    theme: ['Appearance', { light: 'Light', dark: 'Dark' }],
    volume: ['Volume', { low: 'Low', medium: 'Medium', high: 'High' }],
  };
  // More pages than this are not kept; the one left longest ago goes first.
  const KEPT = 24;
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const saved = read('playground');
  const query = new URLSearchParams(location.search);
  const view = { device: 'desktop', theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', volume: 'medium' };
  for (const [choice, [, values]] of Object.entries(CHOICES)) {
    view[choice] = [query.get(choice), saved[choice]].find((value) => value in values) ?? view[choice];
    query.delete(choice);
  }
  // What the address asked for is now chosen, so a reload keeps later choices.
  const setQuery = (name, value) => {
    if (value) query.set(name, value); else query.delete(name);
    history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}`);
  };
  setQuery('');

  // Moves the mark of the current one in a row or list to it.
  function slideTo(list, current, animate = true) {
    let mark = list.querySelector(':scope > .slide');
    if (!mark) {
      mark = document.createElement('span');
      mark.className = 'slide';
      list.prepend(mark);
      animate = false;
    }
    mark.hidden = !current?.offsetWidth;
    if (mark.hidden) return;
    mark.classList.toggle('moves', animate);
    mark.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`;
    mark.style.width = `${current.offsetWidth}px`;
    mark.style.height = `${current.offsetHeight}px`;
  }

  const bar = document.getElementById('bar');
  const stage = document.getElementById('stage');
  const groups = {};
  for (const [choice, [label, values]] of Object.entries(CHOICES)) {
    const group = groups[choice] = document.createElement('div');
    group.className = 'pg-seg';
    group.dataset.choice = choice;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    for (const [value, name] of Object.entries(values)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.value = value;
      button.textContent = name;
      button.addEventListener('click', () => choose(choice, value));
      group.append(button);
    }
    bar.append(group);
  }

  const kept = new Map();
  let shown = null;

  // The device a page shows in: the one chosen, or the only one it has.
  const deviceOf = (page) => (page.devices.includes(view.device) ? view.device : page.devices[0]);
  const tell = (frame) => frame.contentWindow?.postMessage({ theme: view.theme, volume: view.volume }, '*');

  function press(choice, value) {
    for (const button of groups[choice].querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.value === value);
    slideTo(groups[choice], groups[choice].querySelector('[aria-pressed="true"]'));
  }

  function choose(choice, value) {
    view[choice] = value;
    localStorage.setItem('playground', JSON.stringify(view));
    if (choice === 'device') return show(shown);
    // Appearance and volume change in place, so whatever you were doing in
    // the page stays put.
    press(choice, value);
    stage.dataset.theme = view.theme;
    for (const { frame } of kept.values()) tell(frame);
  }

  // Makes a page's frame, or finds the one it has.
  function ready(page) {
    const device = deviceOf(page);
    const key = `${page.id} ${device}`;
    let entry = kept.get(key);
    if (!entry) {
      const frame = document.createElement('iframe');
      frame.title = page.name;
      frame.src = `${page.src(device)}?${new URLSearchParams({ device, theme: view.theme, volume: view.volume })}`;
      // A choice made while the page was still loading reaches it now.
      frame.addEventListener('load', () => tell(frame));
      const box = document.createElement('div');
      box.className = 'pg-view away';
      if (device === 'mobile') {
        const phone = document.createElement('div');
        phone.className = 'phone';
        phone.append(frame);
        box.append(phone);
      } else box.append(frame);
      stage.append(box);
      entry = { frame, box };
    }
    kept.delete(key);
    kept.set(key, entry);
    for (const [old, { box }] of kept) {
      if (kept.size <= KEPT) break;
      if (old === key || !box.classList.contains('away')) continue;
      box.remove();
      kept.delete(old);
    }
    fit();
    return entry;
  }

  function show(page) {
    shown = page;
    const device = deviceOf(page);
    const entry = ready(page);
    for (const { box } of kept.values()) box.classList.toggle('away', box !== entry.box);
    stage.dataset.theme = view.theme;
    groups.device.hidden = page.devices.length < 2;
    groups.volume.hidden = !(typeof page.volumes === 'function' ? page.volumes(device) : page.volumes);
    press('device', device);
    press('theme', view.theme);
    press('volume', view.volume);
  }

  function fit() {
    for (const phone of stage.querySelectorAll('.phone')) phone.style.transform = `scale(${Math.min(1, (stage.clientHeight - 24) / 844, (stage.clientWidth - 40) / 390)})`;
  }
  new ResizeObserver(fit).observe(stage);

  window.stage = { show, ready, slideTo, setQuery, read, query };
})();
