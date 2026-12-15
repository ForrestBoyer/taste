// Dictation: a mic in the corner of a text box turns speech into text in it.
// Pressing the mic starts listening; pressing it again, typing or leaving
// the box stops it.
// It appears only where the browser can recognize speech: Chrome, Edge and
// Safari, on a secure address such as localhost.
//
// With data-watch on its script tag it gives every text box on the page a
// mic, including boxes added later. Without it, the page chooses its boxes
// with dictation.attach(field), as the playground's feedback menu does, so
// the user's own components are left as they are.
(() => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const watch = document.currentScript?.hasAttribute('data-watch');
  window.dictation = { attach() {} };
  if (!Recognition || !window.isSecureContext) return;

  const STYLE = `
    .dictate { position: relative; display: block; }
    .dictate:has(> [hidden]), .dictate > [hidden], .dictate > [hidden] + .dictate-mic { display: none; }
    .dictate > textarea, .dictate > input { display: block; width: 100%; padding-right: 36px; }
    .dictate-mic { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; min-width: 0; min-height: 0; margin: 0; padding: 0;
      display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--muted, #8e8e93); cursor: pointer; }
    .dictate > input + .dictate-mic { top: 50%; width: 24px; height: 24px; transform: translateY(-50%); }
    .dictate-mic:hover { color: var(--text, CanvasText); background: var(--well-strong, rgba(118,118,128,.16)); }
    .dictate-mic[aria-pressed="true"] { color: #fff; background: #d93a33; animation: dictate-pulse 1.4s ease-in-out infinite; }
    .dictate-mic svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    @keyframes dictate-pulse { 50% { box-shadow: 0 0 0 4px rgba(217, 58, 51, .25); } }
    @media (prefers-reduced-motion: reduce) { .dictate-mic[aria-pressed="true"] { animation: none; } }`;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/></svg>';
  const styled = new WeakSet();
  const attached = new WeakSet();
  let active = null;

  function style(root) {
    if (styled.has(root)) return;
    styled.add(root);
    const sheet = document.createElement('style');
    sheet.textContent = STYLE;
    (root === document ? document.head : root).append(sheet);
  }

  function label(mic, listening) {
    mic.setAttribute('aria-pressed', String(listening));
    mic.setAttribute('aria-label', listening ? 'Stop dictating' : 'Dictate');
    mic.title = listening ? 'Stop dictating' : 'Dictate';
  }

  // What is said goes after the text already in the box, and is shown as it
  // is heard. The page hears an input event, as if it had been typed.
  function start(field, mic) {
    const recognition = new Recognition();
    recognition.lang = document.documentElement.lang || navigator.language;
    recognition.continuous = true;
    recognition.interimResults = true;
    const before = field.value.replace(/\s+$/, '');
    const join = before ? ' ' : '';
    recognition.onresult = (event) => {
      if (!field.isConnected) return stop();
      const heard = [...event.results].map((result) => result[0].transcript).join('').trim();
      field.value = before + join + heard;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') mic.title = 'The microphone is blocked for this page';
    };
    recognition.onend = () => {
      if (active?.recognition === recognition) active = null;
      label(mic, false);
    };
    try {
      recognition.start();
    } catch {
      return;
    }
    active = { recognition, field };
    label(mic, true);
    field.focus();
  }

  function stop() {
    active?.recognition.stop();
  }

  function attach(field) {
    if (attached.has(field)) return;
    attached.add(field);
    style(field.getRootNode());
    const box = document.createElement('span');
    box.className = 'dictate';
    const mic = document.createElement('button');
    mic.type = 'button';
    mic.className = 'dictate-mic';
    mic.innerHTML = ICON;
    label(mic, false);
    field.replaceWith(box);
    box.append(field, mic);
    // The press stays in the box, so menus that close on a press elsewhere
    // stay open.
    mic.addEventListener('pointerdown', (event) => event.preventDefault());
    mic.addEventListener('click', () => {
      const own = active?.field === field;
      stop();
      if (!own) start(field, mic);
    });
    field.addEventListener('keydown', (event) => {
      if (active?.field === field && !event.metaKey && !event.ctrlKey) stop();
    });
    field.addEventListener('blur', () => {
      if (active?.field === field) stop();
    });
  }

  const TEXT = 'textarea, input:not([type]), input[type="text"], input[type="search"]';
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches(TEXT)) attach(node);
    node.querySelectorAll(TEXT).forEach(attach);
  }

  window.dictation = { attach };
  if (!watch) return;
  const begin = () => {
    scan(document.body);
    new MutationObserver((changes) => {
      for (const change of changes) change.addedNodes.forEach(scan);
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) begin();
  else addEventListener('DOMContentLoaded', begin);
})();
