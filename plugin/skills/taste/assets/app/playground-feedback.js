// Feedback on the playground and the component library: right-click anything
// to say what you think of it. The server adds this script to their pages; what is
// sent is appended to the library's playground/feedback.jsonl. The feedback
// box takes dictation when the server has added dictation.js too.
(() => {

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { all: initial; }
    * { box-sizing: border-box; font: 13px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .ring { position: fixed; border-radius: 6px; box-shadow: 0 0 0 2px #0a84ff; pointer-events: none; display: none; }
    .menu { position: fixed; width: 280px; padding: 5px; border-radius: 10px; pointer-events: auto; display: none;
      background: #ffffff; color: #1d1d1f; box-shadow: 0 0 0 1px rgba(0,0,0,.08), 0 10px 30px rgba(0,0,0,.22); }
    .what { padding: 6px 9px 7px; color: #6e6e73; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    button { display: block; width: 100%; height: 30px; padding: 0 9px; border: 0; border-radius: 6px; background: none; color: inherit; text-align: left; cursor: default; }
    button:hover, button:focus-visible { background: #0a84ff; color: #fff; outline: 0; }
    textarea { display: block; width: 100%; height: 70px; margin: 2px 0 5px; padding: 7px 9px; border: 0; border-radius: 6px; resize: none; outline: 0; background: rgba(118,118,128,.14); color: inherit; }
    .scale { display: flex; margin: 0 4px 5px; padding: 2px; border-radius: 7px; background: rgba(118,118,128,.14); }
    .scale button { flex: 1; height: 26px; padding: 0; border-radius: 5px; text-align: center; font-variant-numeric: tabular-nums; }
    .send { height: 30px; border-radius: 6px; background: #0a84ff; color: #fff; text-align: center; font-weight: 600; }
    .done { padding: 8px 9px; font-weight: 600; }
    @media (prefers-color-scheme: dark) {
      .menu { background: #2c2c2e; color: #fff; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 10px 30px rgba(0,0,0,.5); }
      .what { color: #98989f; }
    }
  </style><div class="ring"></div><div class="menu" role="menu"></div>`;
  const ring = root.querySelector('.ring');
  const menu = root.querySelector('.menu');
  let target = null;

  function nameOf(node) {
    const label = node.getAttribute('aria-label') || node.getAttribute('title') || node.getAttribute('placeholder');
    const text = (node.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const kind = node.getAttribute('role') || ({ BUTTON: 'button', A: 'link', INPUT: 'field', TEXTAREA: 'field', SELECT: 'select' })[node.tagName] || '';
    return [kind, label || text].filter(Boolean).join(': ') || node.tagName.toLowerCase();
  }

  function pathOf(node) {
    const steps = [];
    for (let at = node; at && at.nodeType === 1 && at !== document.documentElement && steps.length < 6; at = at.parentElement) {
      const cls = typeof at.className === 'string' && at.className.trim() ? '.' + at.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      steps.unshift(at.tagName.toLowerCase() + (at.id ? '#' + at.id : cls));
    }
    return steps.join(' > ');
  }

  function close() {
    menu.style.display = 'none';
    ring.style.display = 'none';
    target = null;
  }

  async function send(kind, text, score) {
    const rect = target.getBoundingClientRect();
    const body = {
      page: location.pathname.split('/').pop(),
      kind,
      text: text || '',
      ...(score ? { score } : {}),
      target: { name: nameOf(target), path: pathOf(target), html: target.outerHTML.slice(0, 400), rect: [rect.left, rect.top, rect.width, rect.height].map(Math.round) },
      viewport: [innerWidth, innerHeight],
      scheme: document.documentElement.dataset.theme,
      device: document.documentElement.dataset.device,
      ...(document.querySelector('meta[name="volumes"]') ? { volume: document.documentElement.dataset.volume } : {}),
      ...(location.pathname.split('/')[2] === 'components' ? { component: location.pathname.split('/').pop().replace(/\.html$/, '') } : {}),
    };
    const response = await fetch(`/${location.pathname.split('/')[1]}/api/playground/feedback`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    menu.innerHTML = `<div class="done">${response && response.ok ? 'Sent' : 'Could not send'}</div>`;
    setTimeout(close, response && response.ok ? 700 : 1800);
  }

  function open(event) {
    target = event.target.nodeType === 1 ? event.target : event.target.parentElement;
    const rect = target.getBoundingClientRect();
    Object.assign(ring.style, { display: 'block', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    menu.innerHTML = '';
    const what = document.createElement('div');
    what.className = 'what';
    what.textContent = nameOf(target);
    menu.append(what);
    // A score from 1 to 10 sends at once; Provide feedback opens a box to type in.
    const scale = document.createElement('div');
    scale.className = 'scale';
    scale.setAttribute('role', 'group');
    scale.setAttribute('aria-label', 'Score, 1 to 10');
    for (let score = 1; score <= 10; score += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(score);
      button.addEventListener('click', () => send('score', '', score));
      scale.append(button);
    }
    const say = document.createElement('button');
    say.type = 'button';
    say.setAttribute('role', 'menuitem');
    say.textContent = 'Provide feedback…';
    say.addEventListener('click', () => {
      menu.innerHTML = '';
      menu.append(what);
      const field = document.createElement('textarea');
      field.setAttribute('aria-label', 'Your feedback');
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'send';
      go.textContent = 'Send';
      go.addEventListener('click', () => { if (field.value.trim()) send('feedback', field.value.trim()); });
      field.addEventListener('keydown', (key) => {
        if (key.key === 'Enter' && !key.shiftKey) { key.preventDefault(); go.click(); }
      });
      menu.append(field, go);
      window.dictation?.attach(field);
      field.focus();
    });
    menu.append(scale, say);
    menu.style.display = 'block';
    const width = 280;
    const height = menu.offsetHeight + 80;
    // The Library shows part of a frame that reaches past the window.
    const frame = window.frameElement?.getBoundingClientRect();
    const right = frame ? Math.min(innerWidth, parent.innerWidth - frame.left) : innerWidth;
    menu.style.left = `${Math.max(6, Math.min(event.clientX, right - width - 6))}px`;
    menu.style.top = `${Math.max(6, Math.min(event.clientY, innerHeight - height - 6))}px`;
  }

  addEventListener('contextmenu', (event) => {
    if (event.composedPath().includes(host)) return;
    event.preventDefault();
    open(event);
  }, true);
  addEventListener('pointerdown', (event) => {
    if (target && !event.composedPath().includes(host)) close();
  }, true);
  addEventListener('keydown', (event) => {
    if (target && event.key === 'Escape') close();
  }, true);
  addEventListener('scroll', () => { if (target) close(); }, true);
  addEventListener('DOMContentLoaded', () => document.body.append(host));
  if (document.body) document.body.append(host);
})();
