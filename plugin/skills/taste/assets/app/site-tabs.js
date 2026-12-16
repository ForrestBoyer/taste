// The row of tabs across the top of every page of the site: one for each
// instance open, with how many of its rounds wait. It is drawn from what
// the page was served with, before the first paint, and kept up to date
// after that.
(() => {
  const POLL_MS = 3000;
  // The instance this page belongs to, from its address: /<instance>/…
  const here = location.pathname.split('/')[1] ?? '';
  const row = document.getElementById('instances');
  const titleOf = (id) => id.replaceAll('-', ' ').replace(/^./, (first) => first.toUpperCase());

  function draw(tabs) {
    row.hidden = tabs.length === 0;
    row.replaceChildren(...tabs.map((tab) => {
      const link = document.createElement('a');
      link.href = `/${tab.name}/`;
      link.textContent = titleOf(tab.name);
      link.title = `${titleOf(tab.area)}, profile ${tab.profile}`;
      if (tab.name === here) link.setAttribute('aria-current', 'page');
      if (tab.pending) {
        const count = document.createElement('span');
        count.className = 'count';
        count.textContent = tab.pending;
        count.setAttribute('aria-label', `${tab.pending} waiting`);
        link.append(count);
      }
      return link;
    }));
    row.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  async function refresh() {
    // The site may be restarting; the next check asks again.
    const site = await fetch('/api/site').then((response) => response.json()).catch(() => null);
    if (!site) return;
    const mine = site.tabs.some((tab) => tab.name === here);
    // A page whose tab has closed, or that was waiting for the first tab
    // to open, goes to the tabs there are.
    if (here ? !mine : site.tabs.length) return location.replace('/');
    draw(site.tabs);
  }

  // The site's light or dark, from the switch at the top right. Until one is
  // chosen it follows the system's; a choice reaches every open page.
  const KEY = 'taste-appearance';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const appear = () => {
    const chosen = localStorage.getItem(KEY);
    document.documentElement.dataset.appearance = chosen === 'light' || chosen === 'dark' ? chosen : system.matches ? 'dark' : 'light';
  };
  system.addEventListener('change', appear);
  addEventListener('storage', (event) => { if (event.key === KEY) appear(); });
  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('#appearance')) return;
    localStorage.setItem(KEY, document.documentElement.dataset.appearance === 'dark' ? 'light' : 'dark');
    appear();
  });
  appear();

  draw(window.siteTabs ?? []);
  setInterval(refresh, POLL_MS);
  window.site = { here, refresh };
})();
