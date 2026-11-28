// Runs inside every option of a round that holds video or sound. Several
// options are on screen at once, so only one is heard: the page says which,
// the option shown alone or else the one the pointer is over. An option
// that is not on screen stops, and one newly shown alone starts from its
// beginning.
//
// A browser may give no sound until the user has pressed something, and
// stops a video whose sound a script turns on before that. So an option
// stays silent until the browser has let a short silence play, which is
// tried at the start and at every press, on this option or passed on by the
// page. Until then the option that would be heard says "Click for sound".
(() => {
  const SILENCE = `data:audio/wav;base64,UklGRkMDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YR8DAACA${'gICA'.repeat(266)}`;
  const state = { shown: true, alone: false, heard: false, ...window.__optionMedia };
  const all = () => [...document.querySelectorAll('video, audio')];
  let allowed = false;
  const audible = () => allowed && state.shown && state.heard;

  const hint = document.createElement('div');
  hint.textContent = 'Click for sound';
  hint.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.72);color:#fff;font:600 14px/1.2 system-ui,-apple-system,sans-serif;white-space:nowrap;pointer-events:none;user-select:none;-webkit-user-select:none';
  function showHint() {
    hint.hidden = allowed || !state.shown || !state.heard || !all().length;
    if (!hint.hidden && !hint.isConnected) document.body?.append(hint);
  }

  // When this option last turned a sound on. A stop right after it is the
  // browser refusing the sound, not the user pausing.
  let soundedAt = -Infinity;
  function setSound() {
    for (const media of all()) {
      const mute = !audible();
      if (media.muted === mute) continue;
      media.muted = mute;
      if (!mute) soundedAt = performance.now();
    }
    showHint();
  }
  function refused(media) {
    allowed = false;
    setSound();
    media.play().catch(() => {});
  }
  document.addEventListener('pause', (event) => {
    if (!event.target.muted && state.shown && performance.now() - soundedAt < 1000) refused(event.target);
  }, true);

  function run(fromStart) {
    for (const media of all()) {
      if (!state.shown) { media.pause(); continue; }
      if (fromStart) media.currentTime = 0;
      media.muted = !audible();
      if (!media.muted) soundedAt = performance.now();
      media.play().catch(() => { if (!media.muted) refused(media); });
    }
    showHint();
  }

  // Asks the browser for sound. Safari gives it to each video that is told
  // to play during a press, so every playing one is told again.
  function ask() {
    if (allowed) return;
    for (const media of all()) if (!media.paused) media.play().catch(() => {});
    new Audio(SILENCE).play().then(() => { allowed = true; setSound(); }, () => {});
  }

  addEventListener('message', (event) => {
    if (!event.data) return;
    if (event.data.pressed) { ask(); return; }
    if (!('shown' in event.data)) return;
    const becameAlone = Boolean(event.data.alone) && !state.alone;
    const wasShown = state.shown;
    state.shown = Boolean(event.data.shown);
    state.alone = Boolean(event.data.alone);
    state.heard = Boolean(event.data.heard);
    if (becameAlone || state.shown !== wasShown) run(becameAlone);
    else setSound();
  });

  // A press on this option asks for its sound, and the page passes it on
  // to the other options. A click made for the sound does nothing else: it
  // does not also pause the video, work one of its controls, or take the
  // keyboard from the page.
  let forSound = false;
  function pressed() {
    ask();
    parent.postMessage({ optionPressed: true }, '*');
  }
  document.addEventListener('pointerdown', () => { forSound = !allowed; pressed(); }, true);
  document.addEventListener('mousedown', (event) => { if (forSound) event.preventDefault(); }, true);
  document.addEventListener('keydown', pressed, true);
  document.addEventListener('click', (event) => {
    if (!forSound) return;
    forSound = false;
    pressed();
    event.preventDefault();
    event.stopPropagation();
  }, true);

  // The page cannot see the pointer while it is over an option, so the
  // option reports it, at every move: a browser does not always say when
  // the pointer has left or come back.
  const report = (over) => parent.postMessage({ optionPointer: over }, '*');
  for (const type of ['pointerenter', 'pointermove']) document.documentElement.addEventListener(type, () => report(true));
  document.documentElement.addEventListener('pointerleave', () => report(false));
  ask();
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => run(false));
  else run(false);
})();
