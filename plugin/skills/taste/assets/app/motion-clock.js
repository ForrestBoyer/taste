// Runs inside each option of a motion round, ahead of the option's own code,
// so the page can slow its motion down, pause it and scrub through it.
//
// The option's timers and CSS animations follow a virtual clock instead of
// real time. The page sets its speed, pauses it and seeks it forward with
// messages; to seek backward it reloads the option starting at that time.
// The clock reports its time back so the page can show it.
(() => {
  const config = window.__motionClock ?? { startAt: 0, paused: false, speed: 1 };
  let now = 0;
  let speed = config.speed;
  let paused = config.paused;
  let sequence = 0;
  const timers = new Map();
  const starts = new WeakMap();
  // The clock ticks on the browser's own timer: animation frames do not run
  // in every sandboxed frame.
  const realSetTimeout = window.setTimeout.bind(window);
  const realSetInterval = window.setInterval.bind(window);
  const realClearTimeout = window.clearTimeout.bind(window);
  const TICK_MS = 16;

  // Timers the user starts while the clock is paused, from their own input
  // or from such a timer, run freely in real time, like their animations.
  let userDepth = 0;
  const freeTimers = new Map();
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'input', 'change']) {
    window.addEventListener(type, () => {
      userDepth += 1;
      realSetTimeout(() => { userDepth -= 1; }, 0);
    }, true);
  }
  const asUser = (callback) => (...args) => {
    userDepth += 1;
    try { callback(...args); } finally { userDepth -= 1; }
  };
  const runsFree = () => paused && userDepth > 0;

  window.setTimeout = (callback, delay = 0, ...args) => {
    sequence += 1;
    if (runsFree()) {
      const id = sequence;
      freeTimers.set(id, realSetTimeout(asUser(() => { freeTimers.delete(id); callback(...args); }), delay));
      return id;
    }
    timers.set(sequence, { at: now + Math.max(0, delay), callback, args });
    return sequence;
  };
  window.setInterval = (callback, delay = 0, ...args) => {
    sequence += 1;
    if (runsFree()) {
      freeTimers.set(sequence, realSetInterval(asUser(() => callback(...args)), delay));
      return sequence;
    }
    const every = Math.max(1, delay);
    timers.set(sequence, { at: now + every, every, callback, args });
    return sequence;
  };
  window.clearTimeout = (id) => {
    timers.delete(id);
    if (freeTimers.has(id)) {
      realClearTimeout(freeTimers.get(id));
      freeTimers.delete(id);
    }
  };
  window.clearInterval = window.clearTimeout;

  // Every animation is held paused and placed at the virtual time elapsed
  // since it was first seen. One that starts while the clock is paused comes
  // from the user trying the option, and runs freely in real time.
  // `capturing` is set while the clock itself runs the option's code, so
  // what that code starts belongs to the clock even when it is paused.
  let capturing = 0;
  function placeAnimations() {
    for (const animation of document.getAnimations()) {
      if (starts.get(animation) === null) continue;
      if (!starts.has(animation) && paused && !capturing) {
        starts.set(animation, null);
        continue;
      }
      if (!starts.has(animation)) {
        starts.set(animation, now);
        animation.pause();
      }
      animation.currentTime = Math.max(0, now - starts.get(animation));
    }
  }

  function nextTimer(until) {
    let next = null;
    for (const [id, timer] of timers) {
      if (timer.at <= until && (!next || timer.at < next[1].at)) next = [id, timer];
    }
    return next;
  }

  function advanceTo(target) {
    for (let next = nextTimer(target); next; next = nextTimer(target)) {
      const [id, timer] = next;
      now = timer.at;
      placeAnimations();
      if (timer.every) timer.at += timer.every;
      else timers.delete(id);
      capturing += 1;
      try {
        timer.callback(...timer.args);
      } catch (error) {
        console.error(error);
      }
      // Record what the callback started as starting now, not at the target.
      placeAnimations();
      capturing -= 1;
    }
    now = Math.max(now, target);
    placeAnimations();
  }

  window.addEventListener('message', (event) => {
    const message = event.data ?? {};
    if (typeof message.speed === 'number') speed = message.speed;
    if (typeof message.paused === 'boolean') paused = message.paused;
    if (typeof message.seek === 'number' && message.seek >= now) advanceTo(message.seek);
  });

  let last = performance.now();
  function tick() {
    const time = performance.now();
    if (!paused) advanceTo(now + (time - last) * speed);
    else for (const animation of document.getAnimations()) if (!starts.has(animation)) starts.set(animation, null);
    last = time;
    window.parent.postMessage({ motionTime: now }, '*');
    realSetTimeout(tick, TICK_MS);
  }

  document.addEventListener('DOMContentLoaded', () => {
    capturing += 1;
    advanceTo(config.startAt);
    capturing -= 1;
    last = performance.now();
    realSetTimeout(tick, TICK_MS);
  });
})();
