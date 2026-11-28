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
  // What the user has paused stays paused until it starts from its
  // beginning again.
  let userPaused = false;

  const hint = document.createElement('div');
  hint.textContent = 'Click for sound';
  hint.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.72);color:#fff;font:600 14px/1.2 system-ui,-apple-system,sans-serif;white-space:nowrap;pointer-events:none;user-select:none;-webkit-user-select:none';
  function showHint() {
    hint.hidden = allowed || !state.shown || !state.heard || !all().length;
    if (!hint.hidden && !hint.isConnected) document.body?.append(hint);
  }

  // When this option last turned a sound on. A stop right after it is the
  // browser refusing the sound, unless this script made the stop itself.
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
    if (state.shown && !userPaused) media.play().catch(() => {});
  }
  document.addEventListener('pause', (event) => {
    const media = event.target;
    if (media.paused && !media.muted && state.shown && performance.now() - soundedAt < 1000) refused(media);
  }, true);
  function stop(media) {
    soundedAt = -Infinity;
    media.pause();
  }

  // A browser that refuses a sound says so; a start that this script's own
  // stop cut short is not a refusal.
  function play(media) {
    media.play().catch((error) => { if (error.name === 'NotAllowedError' && !media.muted) refused(media); });
  }
  function run(fromStart) {
    if (fromStart) userPaused = false;
    for (const media of all()) {
      if (fromStart) media.currentTime = 0;
      if (!state.shown || userPaused) { stop(media); continue; }
      media.muted = !audible();
      if (!media.muted) soundedAt = performance.now();
      play(media);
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

  // How far the page has shrunk or enlarged this option on screen.
  let scale = 1;
  let bar = null;

  addEventListener('message', (event) => {
    if (!event.data) return;
    if (event.data.pressed) { ask(); return; }
    if (event.data.restart) { run(true); bar?.update(); return; }
    if ('scale' in event.data) { scale = event.data.scale; bar?.size(); }
    if (!('shown' in event.data)) return;
    const becameAlone = Boolean(event.data.alone) && !state.alone;
    const wasShown = state.shown;
    state.shown = Boolean(event.data.shown);
    state.alone = Boolean(event.data.alone);
    state.heard = Boolean(event.data.heard);
    if (becameAlone || state.shown !== wasShown) run(becameAlone);
    else setSound();
    bar?.update();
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

  // An option that is nothing but one video with controls gets this bar in
  // place of the browser's, which stays over the picture for seconds. This
  // one shows while the pointer moves over the option and goes as soon as
  // the pointer rests, so the option can be listened to with nothing on it.
  const REST_MS = 700;
  const TOUCH_REST_MS = 2500;
  const STEP_SECONDS = 1;
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13M16 5.5v13" stroke-width="3"/></svg>';
  const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  function makeBar(video) {
    video.controls = false;
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483646';
    const root = host.attachShadow({ mode: 'open' });
    // Every length is a multiple of --u, one pixel on screen whatever the
    // option's scale.
    root.innerHTML = `<style>
      .shade { padding: calc(var(--u) * 26) calc(var(--u) * 10) calc(var(--u) * 6); background: linear-gradient(transparent, rgba(0, 0, 0, .62)); opacity: 0; transition: opacity .12s; pointer-events: none; }
      .shade.on { opacity: 1; }
      .row { display: flex; align-items: center; gap: calc(var(--u) * 8); color: #fff; font: 600 calc(var(--u) * 12)/1 system-ui, -apple-system, sans-serif; font-variant-numeric: tabular-nums; user-select: none; -webkit-user-select: none; }
      .on .row { pointer-events: auto; }
      button { all: unset; flex: none; display: grid; place-items: center; width: calc(var(--u) * 32); height: calc(var(--u) * 32); border-radius: 50%; cursor: pointer; }
      button:hover { background: rgba(255, 255, 255, .2); }
      button:focus-visible, .track:focus-visible { outline: calc(var(--u) * 2) solid #fff; outline-offset: calc(var(--u) * -2); }
      svg { width: calc(var(--u) * 20); height: calc(var(--u) * 20); fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
      .track { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; height: calc(var(--u) * 32); padding: 0 calc(var(--u) * 6); border-radius: calc(var(--u) * 6); cursor: pointer; touch-action: none; }
      .rail { flex: 1; height: calc(var(--u) * 4); border-radius: calc(var(--u) * 2); background: rgba(255, 255, 255, .34); overflow: hidden; }
      .played { width: calc(var(--at, 0) * 100%); height: 100%; background: #fff; }
      .thumb { position: absolute; left: calc(var(--at, 0) * (100% - var(--u) * 12)); width: calc(var(--u) * 12); height: calc(var(--u) * 12); border-radius: 50%; background: #fff; box-shadow: 0 0 calc(var(--u) * 3) rgba(0, 0, 0, .4); }
      .time { flex: none; padding-right: calc(var(--u) * 4); }
      .narrow .time { display: none; }
    </style>
    <div class="shade"><div class="row">
      <button type="button"></button>
      <div class="track" role="slider" tabindex="0" aria-label="Position in the video" aria-valuemin="0"><div class="rail"><div class="played"></div></div><div class="thumb"></div></div>
      <span class="time"></span>
    </div></div>`;
    const shade = root.querySelector('.shade');
    const button = root.querySelector('button');
    const track = root.querySelector('.track');
    const rail = root.querySelector('.rail');
    const time = root.querySelector('.time');

    let dragging = false;
    let resume = false;
    let stopped = null;
    function update() {
      const length = video.duration || 0;
      const now = Math.min(video.currentTime, length);
      track.style.setProperty('--at', length ? now / length : 0);
      time.textContent = `${clock(now)} / ${clock(length)}`;
      track.setAttribute('aria-valuemax', length.toFixed(1));
      track.setAttribute('aria-valuenow', now.toFixed(1));
      track.setAttribute('aria-valuetext', `${clock(now)} of ${clock(length)}`);
      // While the track is held the video waits, and the button keeps
      // showing what it will do once the track is let go.
      const next = dragging ? !resume : video.paused;
      if (next === stopped) return;
      stopped = next;
      button.innerHTML = stopped ? PLAY : PAUSE;
      button.setAttribute('aria-label', stopped ? 'Play' : 'Pause');
    }
    function size() {
      host.style.setProperty('--u', `${1 / scale}px`);
      shade.classList.toggle('narrow', innerWidth * scale < 230);
    }
    function toggle() {
      if (video.paused) {
        userPaused = false;
        run(false);
      } else {
        userPaused = true;
        stop(video);
      }
      update();
    }

    let resting = 0;
    let ticking = 0;
    function show(restMs) {
      shade.classList.add('on');
      update();
      if (!ticking) ticking = setInterval(update, 50);
      clearTimeout(resting);
      resting = setTimeout(hide, restMs);
    }
    function hide() {
      clearTimeout(resting);
      if (dragging || root.activeElement) return;
      shade.classList.remove('on');
      clearInterval(ticking);
      ticking = 0;
    }
    // A browser can report a move when only the picture under a still
    // pointer has changed, so a move counts when the pointer's place has.
    let place = '';
    document.documentElement.addEventListener('pointermove', (event) => {
      const at = `${event.screenX},${event.screenY}`;
      if (at === place) return;
      place = at;
      show(event.pointerType === 'touch' ? TOUCH_REST_MS : REST_MS);
    });
    let touch = false;
    document.documentElement.addEventListener('pointerdown', (event) => {
      touch = event.pointerType === 'touch';
      show(touch ? TOUCH_REST_MS : REST_MS);
    });
    document.documentElement.addEventListener('pointerleave', hide);
    root.addEventListener('focusin', () => show(REST_MS));
    root.addEventListener('focusout', () => show(REST_MS));

    // A press on the video or its bar leaves the keyboard with the page,
    // whose keys switch between the options.
    for (const target of [video, host]) target.addEventListener('mousedown', (event) => event.preventDefault());
    // A touch on the picture brings the bar up; a click on it pauses or plays.
    video.addEventListener('click', () => { if (!touch) toggle(); });
    button.addEventListener('click', toggle);

    function seek(seconds) {
      if (!video.duration) return;
      video.currentTime = Math.min(Math.max(0, seconds), video.duration);
      update();
    }
    function seekToPointer(event) {
      const box = rail.getBoundingClientRect();
      seek(((event.clientX - box.left) / box.width) * video.duration);
    }
    track.addEventListener('pointerdown', (event) => {
      if (forSound || event.button) return;
      dragging = true;
      resume = !video.paused;
      stop(video);
      track.setPointerCapture(event.pointerId);
      seekToPointer(event);
    });
    track.addEventListener('pointermove', (event) => { if (dragging) seekToPointer(event); });
    function release() {
      if (!dragging) return;
      dragging = false;
      if (resume) run(false);
      update();
      show(touch ? TOUCH_REST_MS : REST_MS);
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(type, release);
    track.addEventListener('keydown', (event) => {
      const to = { ArrowLeft: video.currentTime - STEP_SECONDS, ArrowRight: video.currentTime + STEP_SECONDS, Home: 0, End: video.duration }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      seek(to);
      show(REST_MS);
    });

    for (const type of ['play', 'pause', 'durationchange', 'seeked']) video.addEventListener(type, update);
    addEventListener('resize', size);
    size();
    update();
    document.body.append(host);
    return { update, size };
  }

  // The page restarts an option that is nothing but video or sound where it
  // stands, and reloads any other. It answers with what this option should
  // be doing now, which may have changed while the option loaded.
  function begin() {
    const parts = [...document.body.children].filter((part) => part !== hint);
    const onlyMedia = parts.length > 0 && parts.every((part) => part.matches('video, audio'));
    const controlled = document.querySelectorAll('video[controls]');
    if (onlyMedia && controlled.length === 1) bar = makeBar(controlled[0]);
    run(false);
    parent.postMessage({ optionReady: true, onlyMedia }, '*');
  }
  ask();
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', begin);
  else begin();
})();
