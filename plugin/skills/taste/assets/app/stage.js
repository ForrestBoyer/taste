// The stage of the Playground and Library pages. It shows one page at a time
// as the choices say, keeping the ones shown before as they were left.
(() => {
  const { view, groups, press, tell, slideTo, setQuery, read, query } = choices;
  // More pages than this are not kept; the one left longest ago goes first.
  const KEPT = 24;
  const stage = document.getElementById('stage');
  choices.draw(document.getElementById('bar'), ['device', 'theme', 'volume'], (choice, value) => {
    if (choice === 'device') return show(shown);
    press(choice, value);
    stage.dataset.theme = view.theme;
    for (const { frame } of kept.values()) tell(frame);
  });

  const kept = new Map();
  let shown = null;

  // The device a page shows in: the one chosen, or the only one it has.
  const deviceOf = (page) => (page.devices.includes(view.device) ? view.device : page.devices[0]);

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
