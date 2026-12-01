// The choices the Playground, Library and Kitchen sink pages share: device,
// appearance and volume. They are remembered, and drawn in the page's bar.
(() => {
  const CHOICES = {
    device: ['Device', { desktop: 'Desktop', mobile: 'Mobile' }],
    theme: ['Appearance', { light: 'Light', dark: 'Dark' }],
    volume: ['Volume', { low: 'Low', medium: 'Medium', high: 'High' }],
  };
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

  const groups = {};
  function draw(bar, offered, chosen) {
    for (const choice of offered) {
      const [label, values] = CHOICES[choice];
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
        button.addEventListener('click', () => {
          view[choice] = value;
          localStorage.setItem('playground', JSON.stringify(view));
          chosen(choice, value);
        });
        group.append(button);
      }
      bar.append(group);
    }
  }

  function press(choice, value) {
    for (const button of groups[choice].querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.value === value);
    slideTo(groups[choice], groups[choice].querySelector('[aria-pressed="true"]'));
  }

  // Appearance and volume reach a page in place, so whatever you were doing
  // in it stays put.
  const tell = (frame) => frame.contentWindow?.postMessage({ theme: view.theme, volume: view.volume }, '*');

  window.choices = { view, groups, draw, press, tell, slideTo, setQuery, read, query };
})();
