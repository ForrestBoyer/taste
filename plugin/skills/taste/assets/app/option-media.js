// Runs inside every option of a round that holds video or sound. Several
// options are on screen at once, so only one is heard: the page says which,
// the option shown alone or else the one the pointer is over. An option
// that is not on screen stops, and one newly shown alone starts from its
// beginning.
(() => {
  const state = { shown: true, alone: false, heard: false, ...window.__optionMedia };
  const all = () => [...document.querySelectorAll('video, audio')];
  const heard = () => state.shown && state.heard;
  const playSilently = (media) => { media.muted = true; media.play().catch(() => {}); };

  function setSound() {
    for (const media of all()) {
      const mute = !heard();
      if (media.muted === mute) continue;
      const wasPlaying = !media.paused;
      media.muted = mute;
      // A browser that will not give sound here stops the video instead.
      if (!mute && wasPlaying) setTimeout(() => { if (media.paused) playSilently(media); }, 150);
    }
  }

  function run(fromStart) {
    for (const media of all()) {
      if (!state.shown) { media.pause(); continue; }
      if (fromStart) media.currentTime = 0;
      media.muted = !heard();
      media.play().catch(() => playSilently(media));
    }
  }

  addEventListener('message', (event) => {
    if (!event.data || !('shown' in event.data)) return;
    const becameAlone = Boolean(event.data.alone) && !state.alone;
    const wasShown = state.shown;
    state.shown = Boolean(event.data.shown);
    state.alone = Boolean(event.data.alone);
    state.heard = Boolean(event.data.heard);
    if (becameAlone || state.shown !== wasShown) run(becameAlone);
    else setSound();
  });
  // The page cannot see the pointer while it is over an option, so the
  // option reports it.
  const report = (over) => parent.postMessage({ optionPointer: over }, '*');
  document.documentElement.addEventListener('pointerenter', () => report(true));
  document.documentElement.addEventListener('pointerleave', () => report(false));
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => run(false));
  else run(false);
})();
