// Dictation: a mic in the corner of a text box turns speech into text in it.
// Pressing the mic starts listening, and pressing it again stops once the
// last words are in. Typing in the box or leaving it stops at once, and
// nothing heard after that is written.
//
// The mic appears where the browser offers speech recognition (Chrome, Edge
// and Safari) on a secure address such as localhost. If the microphone is
// blocked, the mic says so.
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
  const BLOCKED = 'The microphone is blocked for this page';
  const styled = new WeakSet();
  const attached = new WeakSet();
  // The one session allowed to write. A session that has been cancelled, or
  // replaced by another, may still report words; they are dropped.
  let active = null;

  function style(root) {
    if (styled.has(root)) return;
    styled.add(root);
    const sheet = document.createElement('style');
    sheet.textContent = STYLE;
    (root === document ? document.head : root).append(sheet);
  }

  function label(mic, listening) {
    const name = listening ? 'Stop dictating' : mic.dataset.blocked ? BLOCKED : 'Dictate';
    mic.setAttribute('aria-pressed', String(listening));
    mic.setAttribute('aria-label', name);
    mic.title = name;
  }

  // What is said goes after the text already in the box, and is shown as it
  // is heard. The page hears an input event, as if it had been typed.
  function start(field, mic) {
    const recognition = new Recognition();
    recognition.lang = document.documentElement.lang || navigator.language;
    recognition.continuous = true;
    recognition.interimResults = true;
    const session = { recognition, field, mic };
    const before = field.value.replace(/\s+$/, '');
    const join = before ? ' ' : '';
    recognition.onresult = (event) => {
      if (active !== session) return;
      if (!field.isConnected) return cancel();
      const heard = [...event.results].map((result) => result[0].transcript).join('').trim();
      field.value = before + join + heard;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    recognition.onerror = (event) => {
      if (mic.session !== session) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') mic.dataset.blocked = 'true';
    };
    recognition.onend = () => {
      if (active === session) active = null;
      if (mic.session === session) label(mic, false);
    };
    try {
      recognition.start();
    } catch {
      return;
    }
    delete mic.dataset.blocked;
    active = session;
    mic.session = session;
    label(mic, true);
    field.focus();
  }

  // Stops listening at once and drops anything still to come.
  function cancel() {
    const session = active;
    if (!session) return;
    active = null;
    session.recognition.abort();
    label(session.mic, false);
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
    // stay open and the box keeps its focus.
    mic.addEventListener('pointerdown', (event) => event.preventDefault());
    // Enter or Space on the mic presses it and nothing else: the page's own
    // keys, such as Enter to answer, are not told.
    mic.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    });
    mic.addEventListener('click', () => {
      if (active?.field === field) {
        active.recognition.stop();
        return;
      }
      cancel();
      start(field, mic);
    });
    // Any key but a lone modifier stops, including shortcuts such as
    // Ctrl+Enter to send, so nothing heard later lands in the next round.
    field.addEventListener('keydown', (event) => {
      if (active?.field === field && !['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) cancel();
    });
    field.addEventListener('input', (event) => {
      if (event.isTrusted && active?.field === field) cancel();
    });
    field.addEventListener('blur', () => {
      if (active?.field === field) cancel();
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
