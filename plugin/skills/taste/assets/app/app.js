const MEDIUM_NAMES = { web: 'Web', ios: 'iOS', android: 'Android', macos: 'macOS', windows: 'Windows', game: 'Game' };
const POLL_MS = 2000;
const el = (id) => document.getElementById(id);
// The instance whose tab this page is, and the address of its own part of
// the site: its rounds and answers are no other tab's.
const HERE = window.site.here;
const api = (rest) => `/${HERE}/api/${rest}`;

let round = null;
let shown = [];
// The options the user has chosen, or 'none' when they reject them all.
let selection = new Set();
let rejectAll = false;
let scores = {};
// Drawings keyed by option id, or 'overall' for one on a blank page: a list
// of strokes in the option's own pixels.
let sketches = {};
// For a motion round, the moment each option was drawn on, in milliseconds.
let sketchAt = {};
let viewerIndex = 0;
// The round's own toggles, such as density or scale, by control id: every
// option shows the same setting, so the user compares like with like.
let controlValues = {};
// Where the user has panned and zoomed to in this round; see viewScript.
let sharedView = null;
// What the user has entered on rounds they stepped away from without
// submitting, by round id, so it is all there when they come back: from
// another round, or from another tab of the site.
const DRAFTS_KEY = `taste-drafts:${HERE}`;
// The round on screen, so coming back from another tab shows it again.
const AT_KEY = `taste-at:${HERE}`;
// Another page of the tab may lead to one round: ./?round=<id>. The page
// then opens on that round, and the address goes back to the tab's own.
const asked = new URLSearchParams(location.search).get('round');
if (asked) {
  sessionStorage.setItem(AT_KEY, asked);
  history.replaceState(null, '', location.pathname);
}
const drafts = new Map(JSON.parse(sessionStorage.getItem(DRAFTS_KEY) ?? '[]'));

function entered() {
  const options = {};
  for (const option of round.options) options[option.id] = el(`feedback-${option.id}`).value;
  return { chosen: [...selection], rejectAll, scores, sketches, sketchAt, view: sharedView, overall: el('overall-feedback').value, options, shownOrder: shown.map((option) => option.id), controls: { ...controlValues } };
}

function keepDraft() {
  if (!round) return;
  drafts.set(round.id, entered());
  sessionStorage.setItem(DRAFTS_KEY, JSON.stringify([...drafts]));
}

function dropDraft(id) {
  drafts.delete(id);
  sessionStorage.setItem(DRAFTS_KEY, JSON.stringify([...drafts]));
}

// A round seen again starts from what was entered: the draft left on it,
// or else its last answer.
function enteredBefore(next) {
  if (drafts.has(next.id)) return drafts.get(next.id);
  // A round the agent asks again starts clean; only an answer still in
  // place, or a draft, comes back.
  const answer = next.answer;
  if (!answer) return null;
  return {
    chosen: [answer.chosen ?? []].flat(),
    rejectAll: answer.verdict === 'none' || answer.verdict === 'unknown',
    scores: answer.scores ?? {},
    sketches: next.strokes ?? {},
    sketchAt: answer.feedback?.sketchAt ?? {},
    view: answer.feedback?.view ?? null,
    overall: answer.feedback?.overall ?? '',
    options: answer.feedback?.options ?? {},
    shownOrder: answer.shownOrder,
    controls: answer.controls,
  };
}
// Motion rounds run every option on one clock the page controls.
let clockSource = '';
let mediaSource = '';
const motion = { speed: 1, paused: false, time: 0, looping: false };
const STEP_MS = 50;

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// In a motion round the clock runs ahead of the option's own code.
// Every option can ring the part the round is about: whatever it marks with
// data-subject, while the Highlight toggle is on.
const HIGHLIGHT_STYLE = '<style>html.taste-highlight [data-subject]{outline:2px solid #0a84ff!important;outline-offset:3px;box-shadow:0 0 0 6px rgba(10,132,255,.22)!important}</style>';
const highlightScript = () =>
  `${HIGHLIGHT_STYLE}<script>document.documentElement.classList.toggle('taste-highlight',${highlighting});addEventListener('message',(e)=>{if(e.data&&'highlight' in e.data)document.documentElement.classList.toggle('taste-highlight',e.data.highlight)});</script>`;
let highlighting = false;

// A click inside an option gives it the keyboard, so each option passes
// on every key it leaves alone, and the page's shortcuts keep working. Keys
// for typing, Tab, Space and Enter on the option's own buttons, and arrows,
// Home and End on its media and widgets stay with the option. The option's
// own handlers run first: a key one of them takes is not passed on.
const KEYS_SCRIPT = `<script>addEventListener('keydown',(e)=>{const t=e.composedPath()[0];const at=(s)=>t.closest?.(s);if(e.key==='Tab'||e.isComposing||t.isContentEditable||at('input,textarea,select'))return;const widget='video,audio,[role=slider],[role=tab],[role=menuitem],[role=listbox],[role=option],[role=radio],[role=checkbox],[role=switch]';if((e.key===' '||e.key==='Enter')&&at('button,a[href],summary,[role=button],'+widget))return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)&&at(widget))return;setTimeout(()=>{if(!e.defaultPrevented)parent.postMessage({optionKey:{key:e.key,code:e.code,shiftKey:e.shiftKey,metaKey:e.metaKey,ctrlKey:e.ctrlKey,altKey:e.altKey}},'*')})},true);</script>`;

// A round with controls tells each option its settings before the option's
// own scripts run, and again on every change: window.tasteControls holds
// them, <html> carries each as data-control-<id>, and a taste-controls event
// fires on window.
// An option the user can pan and zoom shares where it is looking, so the
// spot zoomed to in one option is where the next one opens. It posts
// { optionView } when the user moves it; the app keeps the latest and passes
// it on to every other option. Each option starts with it as
// window.tasteView, and a taste-view event fires on window when it changes.
// What the view holds is up to the options; the graphs kit sends a node, its
// place on screen and the zoom against its own fit.
// The view a round's options share, and the wheel turned over a drawing on
// an option, passed on to the option under it so it can still zoom.
const viewScript = () => `<script>window.tasteView=${JSON.stringify(sharedView)};addEventListener('message',(e)=>{const d=e.data;if(!d)return;if('view' in d){window.tasteView=d.view;dispatchEvent(new CustomEvent('taste-view',{detail:d.view}))}if(d.wheel){const w=d.wheel;(document.elementFromPoint(w.x,w.y)||document.body).dispatchEvent(new WheelEvent('wheel',{clientX:w.x,clientY:w.y,deltaX:w.deltaX,deltaY:w.deltaY,deltaMode:w.deltaMode,ctrlKey:w.ctrlKey,bubbles:true,cancelable:true}))}});</script>`;
const controlsScript = () => round?.controls?.length
  ? `<script>(()=>{const set=(v)=>{window.tasteControls=v;for(const[k,x]of Object.entries(v))document.documentElement.setAttribute('data-control-'+k,x);dispatchEvent(new CustomEvent('taste-controls',{detail:v}))};set(${JSON.stringify(controlValues)});addEventListener('message',(e)=>{if(e.data&&e.data.controls)set(e.data.controls)})})();</script>`
  : '';
// An option with stacked parts or views is shown one slice at a time by
// clipping its frame, so the frame must never scroll: scrolled, a slice
// slides into the place of the next. And its page says how tall it is, so
// a stacked page built taller than the round's viewport, such as each part
// at the viewport's full height, is shown whole instead of cut. Views give
// their own heights, so a round with views keeps its viewport.
const STACK_SCRIPT = '<style>html{overflow:hidden!important}</style><script>for(const type of ["DOMContentLoaded","load"])addEventListener(type,()=>parent.postMessage({optionHeight:document.documentElement.scrollHeight},"*"));</script>';
function useOptionHeight(height) {
  if (!(round?.stacked > 1 && !round.views && height > round.viewport.height)) return;
  round.viewport = { ...round.viewport, height };
  for (const frame of allFrames()) frame.height = height;
  layout();
}

// In a round that holds video or sound, each option is told whether it is
// on screen and whether it is the one heard: the option shown alone, or
// else the one the pointer is over.
let hovered = null;
let mediaStill = false;
const STILL = { shown: false, alone: false, heard: false };
function mediaState(option) {
  const index = shown.indexOf(option);
  const alone = shown.length === 1 || focused === index;
  return { shown: focused === null || focused === index, alone, heard: alone || hovered === option };
}
// An option with views is in several frames, each a copy of it: a copy not
// on screen stops, and only the first is heard.
function tellMedia(frame) {
  const state = mediaStill || frame.hidden ? STILL : mediaState(frame.option);
  const first = frame === frame.parentElement?.querySelector('iframe');
  frame.contentWindow?.postMessage({ ...state, heard: state.heard && first, scale: frame.scale ?? 1 }, '*');
}
function postMediaState(still = false) {
  if (!round?.media) return;
  mediaStill = still;
  allFrames().forEach(tellMedia);
}
// An option draws its own video controls, and is told how far the page has
// shrunk or enlarged it so they keep one size on screen.
function setScale(frame, scale) {
  frame.scale = scale;
  if (round.media) frame.contentWindow?.postMessage({ scale }, '*');
}
function setHovered(option) {
  if (hovered === option) return;
  hovered = option;
  if (!mediaStill) postMediaState();
}
// An option says when it has loaded, and is told what it should be doing
// now, which may have changed since its document was written. It also says
// whether it is nothing but video or sound; see replay.
//
// An option says when the pointer enters and leaves it. Leaving can go
// unreported when the pointer jumps to another option, so entering one
// always takes the sound, and the pointer moving over the page itself gives
// it up.
addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.optionPressed) { passOnPress(); return; }
  if (event.data.optionKey) {
    if (everyFrame().some((frame) => frame.contentWindow === event.source)) {
      const { key, code, shiftKey, metaKey, ctrlKey, altKey } = event.data.optionKey;
      document.body.dispatchEvent(new KeyboardEvent('keydown', {
        key: String(key), code: String(code), shiftKey: !!shiftKey, metaKey: !!metaKey, ctrlKey: !!ctrlKey, altKey: !!altKey, bubbles: true, cancelable: true,
      }));
    }
    return;
  }
  const frame = allFrames().find((candidate) => candidate.contentWindow === event.source);
  if (!frame) return;
  if ('optionTransform' in event.data) {
    frame.view = event.data.optionTransform;
    const card = frame.closest('.card');
    if (card) drawLayer(card);
    return;
  }
  if ('optionView' in event.data) {
    sharedView = event.data.optionView;
    for (const other of everyFrame()) if (other !== frame) other.contentWindow?.postMessage({ view: sharedView }, '*');
    return;
  }
  if ('optionHeight' in event.data) {
    useOptionHeight(event.data.optionHeight);
    return;
  }
  if (event.data.optionReady) {
    frame.onlyMedia = Boolean(event.data.onlyMedia);
    tellMedia(frame);
    return;
  }
  if (!('optionPointer' in event.data)) return;
  if (event.data.optionPointer) setHovered(frame.option);
  else if (hovered === frame.option) setHovered(null);
});
document.addEventListener('pointermove', () => setHovered(null));
// A browser may give the options no sound until the user has pressed
// something, and Safari counts a press for an option only when the page
// passes it on. Every press is passed on to every option, again a moment
// later for the options that the press itself brings up.
function passOnPress() {
  const tell = () => {
    if (round?.media) for (const frame of allFrames()) frame.contentWindow?.postMessage({ pressed: true }, '*');
  };
  for (const wait of [0, 100, 250, 500, 900]) setTimeout(tell, wait);
}
for (const type of ['pointerdown', 'keydown', 'click']) document.addEventListener(type, passOnPress, true);

function frameHtml(option, startAt, still = false) {
  const config = JSON.stringify({ startAt, paused: motion.paused, speed: motion.speed });
  const media = round.media
    ? `<script>window.__optionMedia=${JSON.stringify(still ? STILL : mediaState(option))};\n${mediaSource}</script>`
    : '';
  const script = (round.timelineMs ? `<script>window.__motionClock=${config};\n${clockSource}</script>` : '') + media + controlsScript() + viewScript() + highlightScript() + KEYS_SCRIPT + (round.stacked > 1 || round.views ? STACK_SCRIPT : '');
  const head = option.html.match(/<head[^>]*>/i);
  if (!head) return script + option.html;
  const at = head.index + head[0].length;
  return option.html.slice(0, at) + script + option.html.slice(at);
}

function makeFrame(option, startAt = motion.time, still = false) {
  const frame = document.createElement('iframe');
  frame.sandbox = 'allow-scripts';
  // Lets Chrome give an option sound once the user has pressed anything
  // on the page.
  if (round.media) frame.allow = 'autoplay';
  frame.option = option;
  frame.time = startAt;
  frame.srcdoc = frameHtml(option, startAt, still);
  frame.title = `Option ${shown.indexOf(option) + 1}`;
  frame.width = round.viewport.width;
  frame.height = round.viewport.height;
  return frame;
}

// Small viewports, such as a cropped component, may be enlarged to fill
// the space; whole screens are only ever shrunk.
const MAX_SCALE = 2;

// A stage holds one frame per slice of the option it shows, side by side:
// the whole option, one of its views, or every view of an option alone.
const PART_GAP = 20;
// Light or dark: a round whose options stack light above dark shows one of
// the two at a time, and the user switches between them.
let mode = localStorage.getItem('taste-mode') === 'dark' ? 'dark' : 'light';
const modal = () => round?.stacked === 2;
function setMode(next) {
  mode = next;
  localStorage.setItem('taste-mode', mode);
  updateMode();
  layout();
  if (el('viewer').open) layoutViewer();
}
// The switch is under the question, with the round's own settings, since it
// changes only the options; the one at the top right is the site's.
function updateMode() {
  el('mode').hidden = !modal();
  for (const button of el('mode').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
}
// The views an option is made of, as slices of its document from the top:
// the ones the round names, or the equal parts of a stacked option. In a
// round that stacks light above dark, they are slices of each half.
function viewsOf(r) {
  if (r.views) {
    let top = 0;
    return r.views.map(({ label, height }) => {
      const view = { label, top, height };
      top += height;
      return view;
    });
  }
  const parts = r.stacked > 2 ? r.stacked : 1;
  const height = r.viewport.height / (r.stacked === 2 ? 2 : parts);
  return Array.from({ length: parts }, (_, i) => ({ label: '', top: i * height, height }));
}

// The view the user picked to compare across the options, or null for
// whole options.
let pickedView = null;

// The slices a stage shows now: the picked view; else, for an option shown
// alone, each of its views side by side; else the whole option.
function slicesShown(alone) {
  const views = viewsOf(round);
  const half = modal() ? round.viewport.height / 2 : 0;
  const base = mode === 'dark' ? half : 0;
  const picked = pickedView === null ? null : views[pickedView];
  const slices = picked ? [picked] : alone && views.length > 1 ? views : [{ label: '', top: 0, height: half || round.viewport.height }];
  return slices.map((slice) => ({ ...slice, top: slice.top + base }));
}

// Size a stage to the slices it shows, each in a page of its own: one of
// the option's frames, or the blank page an idea is drawn on. The stage
// keeps the slices, so a drawing over it can be placed; see stageMap.
function fit(stage, maxWidth, maxHeight, maxScale = 1, slices = slicesShown(false)) {
  const { width, height } = round.viewport;
  const frames = [...stage.querySelectorAll('iframe, .blank')];
  const parts = slices.length;
  stage.slices = slices;
  const tallest = Math.max(...slices.map((slice) => slice.height));
  const scale = Math.min(maxScale, (maxWidth - PART_GAP * (parts - 1)) / (width * parts), maxHeight / tallest);
  stage.style.width = `${width * scale * parts + PART_GAP * (parts - 1)}px`;
  stage.style.height = `${tallest * scale}px`;
  stage.classList.toggle('split', parts > 1);
  const radius = (el('options').classList.contains('mobile') ? 22 : 6) / scale;
  frames.forEach((frame, i) => {
    const hide = i >= parts;
    if (frame.hidden !== hide) {
      frame.hidden = hide;
      if (round.media && frame.option) tellMedia(frame);
    }
    if (hide) return;
    setScale(frame, scale);
    const { top, height: sliceHeight } = slices[i];
    const whole = top === 0 && sliceHeight === height;
    // At a fraction of a pixel the stage's background shows as a light line
    // along the frame's edge, so a whole video reaches a pixel past its stage.
    const past = whole && round.media ? 1.5 / (width * devicePixelRatio) : 0;
    frame.style.transform = `translate(${i * (width * scale + PART_GAP)}px, ${-top * scale}px) scale(${scale + past})`;
    // Side by side, each slice has the corners the stage would give it.
    frame.style.clipPath = whole ? '' : `inset(${top}px 0 ${height - top - sliceHeight}px 0${parts > 1 ? ` round ${radius}px` : ''})`;
  });
  // Over slices side by side, the name of each view.
  const names = stage.parentElement.querySelector('.view-names');
  if (!names) return;
  names.hidden = parts < 2 || !slices.some((slice) => slice.label);
  names.style.gap = `${PART_GAP}px`;
  names.replaceChildren(...slices.map((slice) => {
    const name = document.createElement('span');
    name.textContent = slice.label;
    name.style.width = `${width * scale}px`;
    return name;
  }));
}

function setView(index) {
  pickedView = index;
  [...el('view-pick').children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === (index === null ? 0 : index + 1))));
  layout();
}

function renderViewPick(next) {
  const views = next.views ? viewsOf(next) : [];
  el('view-pick').hidden = views.length < 2;
  el('view-pick').replaceChildren(
    ...[null, ...views.keys()].map((index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = index === null ? 'Whole' : views[index].label;
      button.title = index === null ? 'Show each option whole (V)' : `Show only ${views[index].label} of every option (V)`;
      button.setAttribute('aria-pressed', String(index === pickedView));
      button.addEventListener('click', () => setView(index));
      return button;
    }),
  );
}

// Arrange the options in whichever number of columns shows them largest,
// preferring side by side when the sizes are close.
function bestGrid(count, areaWidth, areaHeight, lineHeight, gapX, gapY) {
  const { width } = round.viewport;
  // One view of every option has its own shape to arrange.
  const height = pickedView === null ? round.viewport.height : slicesShown(false)[0].height;
  let best = null;
  for (let cols = count; cols >= 1; cols -= 1) {
    const rows = Math.ceil(count / cols);
    const cellWidth = (areaWidth - gapX * (cols - 1)) / cols;
    const cellHeight = (areaHeight - gapY * (rows - 1)) / rows - lineHeight;
    const scale = Math.min(MAX_SCALE, cellWidth / width, cellHeight / height);
    if (!best || scale > best.scale * 1.15) best = { cols, cellWidth, cellHeight, scale };
  }
  return best;
}

function layout() {
  if (!round) return;
  layoutTester();
  const area = el('options');
  const style = getComputedStyle(area);
  const areaWidth = area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const areaHeight = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // The line under each option may wrap once the option is sized, so size
  // twice, the second time with the line's height as it then is.
  let lineHeight = 86;
  for (let pass = 0; pass < 2; pass += 1) {
    const cards = [...area.children].filter((card) => !card.hidden);
    const grid = bestGrid(cards.length, areaWidth, areaHeight, lineHeight, parseFloat(style.columnGap), parseFloat(style.rowGap));
    area.style.gridTemplateColumns = `repeat(${grid.cols}, auto)`;
    for (const card of cards) {
      const stage = card.querySelector('.stage');
      fit(stage, grid.cellWidth, grid.cellHeight, focused === null ? MAX_SCALE : 1, slicesShown(focused !== null));
      card.style.width = stage.style.width;
      drawLayer(card);
    }
    // Above each option sits its number and title, and the names of its
    // views when they sit side by side; below it, its controls.
    const tallest = Math.max(...cards.map((card) => {
      const names = card.querySelector('.view-names');
      return card.querySelector('.card-line').offsetHeight + card.querySelector('.card-head').offsetHeight + (names.hidden ? 0 : names.offsetHeight + 8) + 8;
    }));
    if (tallest + 8 <= lineHeight) break;
    lineHeight = tallest + 8;
  }
  if (el('viewer').open) layoutViewer();
}

function renderRound(next, counts) {
  round = next;
  // Steps along a scale read best in order and labelled; other rounds are blind.
  shown = next.ordered ? [...next.options] : shuffle(next.options);
  // What the app has now always comes first, so the others read against it.
  shown.sort((a, b) => Boolean(b.current) - Boolean(a.current));
  // Seen again, the options sit where they sat before.
  const before = enteredBefore(next);
  const order = before?.shownOrder ?? [];
  if (order.length === next.options.length && next.options.every((option) => order.includes(option.id))) {
    shown = order.map((id) => next.options.find((option) => option.id === id));
  }
  focused = null;
  pickedView = null;
  hovered = null;
  controlValues = startingControls(next, before);
  sharedView = before?.view ?? null;
  sketching = null;
  renderControls(next);
  selection = new Set((before?.chosen ?? []).filter((id) => next.options.some((option) => option.id === id)));
  rejectAll = before?.rejectAll ?? false;
  scores = { ...before?.scores };
  sketches = { ...before?.sketches };
  sketchAt = { ...before?.sketchAt };
  // Motion waits at the start for the user to try it; Play runs the demonstration.
  // A round about motion that never stops, such as a spinner, plays from the start.
  Object.assign(motion, { speed: 1, paused: !next.autoplay, time: 0, looping: false });
  el('motion').hidden = !next.timelineMs;
  el('motion-scrub').max = String(next.timelineMs ?? 0);
  updateMotionControls();
  const context = next.context.replaceAll('-', ' ');
  // The top bar says first what the round is about, in a few words.
  const subject = next.subject ?? next.topics?.[0]?.split('/').pop().replaceAll('-', ' ') ?? '';
  // Then the scopes the round records; an area's guide decides which.
  el('meta').textContent = [
    ...(subject ? [subject[0].toUpperCase() + subject.slice(1)] : []),
    ...(next.medium ? [MEDIUM_NAMES[next.medium] ?? next.medium] : []),
    ...(next.platform ? [next.platform[0].toUpperCase() + next.platform.slice(1)] : []),
    context[0].toUpperCase() + context.slice(1),
  ].join(' · ');
  el('question').textContent = next.question;
  updateMode();
  el('overall-feedback').value = before?.overall ?? '';
  el('error').textContent = '';
  el('options').className = `options ${next.platform ?? ''}`.trim();
  // A round of one asks the user to confirm a settled design: Yes or No.
  // A rating round shows one thing and asks only for its score.
  const single = shown.length === 1;
  const rating = isRating();
  el('options').classList.toggle('rating', rating);
  el('none').textContent = rating ? 'Don\'t know it' : single ? 'No' : 'None of these';
  el('overall-feedback').placeholder = rating ? 'Why? (optional)' : WHY_PLACEHOLDER;
  el('options').replaceChildren(
    ...shown.map((option, index) => {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.option = option.id;
      card.innerHTML = `
        <div class="card-head">
          <button type="button" class="choose filled secondary" aria-pressed="false" title="${single ? 'Yes, I like it' : `Choose (${index + 1})`}"${rating ? ' hidden' : ''}>${single ? 'Yes' : index + 1}</button>
          ${option.label ? `<span class="option-label" title="${escapeHtml(option.label)}">${escapeHtml(option.label)}</span>` : ''}
          ${option.current ? '<span class="option-current">Current</span>' : ''}
        </div>
        <div class="view-names" hidden></div>
        <div class="stage"></div>
        <div class="card-line">
          <div class="score" role="group" aria-label="Score for option ${index + 1}, 1 to 10">
            ${Array.from({ length: 10 }, (_, i) => `<button type="button" class="score-value" data-score="${i + 1}" aria-pressed="false">${i + 1}</button>`).join('')}
          </div>
          <div class="sketch-tools" role="group" aria-label="Pen for option ${index + 1}">
            <div class="colors">${penSwatches()}</div>
            <button type="button" class="quiet sketch-undo">Undo</button>
            <button type="button" class="quiet sketch-clear">Clear</button>
            <button type="button" class="filled sketch-done">Done</button>
          </div>
          <button type="button" class="icon sketch-toggle" aria-pressed="false" aria-label="Sketch on option ${index + 1}"><svg viewBox="0 0 24 24"><path d="M16.500 2.500l3.500 3.500-9.500 9.500-4.500 1 1-4.500z"/><path d="M6 16.500c-2.500 1-2.500 4 .500 4 3 0 3.500-2 6-2s3 2 5.500 2c1.500 0 2.500-.500 3-1"/></svg><span class="tip">Sketch on it</span></button>
          <button type="button" class="icon note-toggle" aria-pressed="false" aria-controls="feedback-${option.id}" aria-label="Say why for option ${index + 1}"><svg viewBox="0 0 24 24"><path d="M5 5.500h14v10H11l-4 3.500v-3.500H5z"/></svg><span class="tip">Say why</span></button>
          <button type="button" class="icon expand" aria-pressed="false" aria-label="View option ${index + 1} full size"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg><span class="tip">Full size</span></button>
        </div>
        <label class="visually-hidden" for="feedback-${option.id}">Why option ${index + 1} works or doesn't</label>
        <textarea id="feedback-${option.id}" rows="2" placeholder="Why ${index + 1} works, or doesn't" hidden></textarea>`;
      card.querySelector('.stage').append(makeFrame(option));
      const layer = document.createElement('canvas');
      layer.className = 'sketch-layer';
      for (const [type, handler] of [['pointerdown', startStroke], ['pointermove', extendStroke], ['pointerup', endStroke], ['pointercancel', endStroke], ['wheel', passWheel]]) {
        layer.addEventListener(type, handler, type === 'wheel' ? { passive: false } : undefined);
      }
      // Shown alone, an option has its views side by side, each in a frame
      // of its own. They are made once, so switching options is instant.
      for (let part = 1; part < viewsOf(next).length; part += 1) {
        const extra = makeFrame(option, motion.time, true);
        extra.hidden = true;
        card.querySelector('.stage').append(extra);
      }
      card.querySelector('.stage').append(layer);
      const why = before?.options?.[option.id] ?? '';
      if (why) {
        card.querySelector('textarea').value = why;
        card.querySelector('textarea').hidden = false;
        card.querySelector('.note-toggle').setAttribute('aria-pressed', 'true');
      }
      card.querySelector(`.score-value[data-score="${scores[option.id]}"]`)?.setAttribute('aria-pressed', 'true');
      card.querySelector('.choose').addEventListener('click', () => select(option.id));
      card.querySelectorAll('.score-value').forEach((button) =>
        button.addEventListener('click', () => setScore(card, option.id, Number(button.dataset.score))),
      );
      card.querySelector('.note-toggle').addEventListener('click', (event) => toggleNote(card, event.currentTarget));
      card.querySelector('.expand').addEventListener('click', () => openViewer(index));
      card.querySelector('.sketch-toggle').addEventListener('click', () => sketchOn(option.id));
      card.querySelector('.sketch-undo').addEventListener('click', undoStroke);
      card.querySelector('.sketch-clear').addEventListener('click', clearStrokes);
      card.querySelector('.sketch-done').addEventListener('click', stopSketching);
      card.querySelectorAll('.swatch').forEach(useSwatch);
      return card;
    }),
  );
  updateSketchButtons();
  renderTester(next);
  focused = null;
  highlighting = false;
  el('highlight').hidden = !next.options.some((option) => option.html.includes('data-subject'));
  el('highlight').setAttribute('aria-pressed', 'false');
  el('focus-pick').replaceChildren(
    ...[null, ...shown.keys()].map((index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = index === null ? 'All' : String(index + 1);
      button.title = index === null ? 'Show every option' : `Show only ${shown[index].label ?? `option ${index + 1}`}, at its real size (${index + 1})`;
      button.addEventListener('click', () => setFocus(index));
      return button;
    }),
  );
  el('focus-pick').hidden = shown.length < 2;
  renderViewPick(next);
  setFocus(null);
  updateProgress(counts);
  updateSelection();
  el('waiting').hidden = true;
  el('round').hidden = false;
  window.scrollTo(0, 0);
  requestAnimationFrame(layout);
}

// One option alone, at its real size, in the space the options share; the
// bars above and below stay where they are.
let focused = null;
function setFocus(index) {
  if (index !== null && sketching !== null && shown[index].id !== sketching) stopSketching();
  focused = index;
  [...el('options').children].forEach((card, i) => {
    card.hidden = index !== null && i !== index;
    card.classList.toggle('alone', i === index);
    card.querySelector('.expand').setAttribute('aria-pressed', String(i === index));
  });
  [...el('focus-pick').children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === (index === null ? 0 : index + 1))));
  if (index !== null && round.tester) useInTester(shown[index].id);
  postMediaState();
  layout();
}

function controlValueIds(control) {
  return control.values.map((value) => (typeof value === 'string' ? value : value.id));
}

function controlValueLabel(value) {
  if (typeof value !== 'string') return value.label ?? value.id;
  const words = value.replaceAll('-', ' ');
  return words[0].toUpperCase() + words.slice(1);
}

// Each control starts where the user left it on this round, else at its
// default, else at its first value.
function startingControls(next, before) {
  const values = {};
  for (const control of next.controls ?? []) {
    const ids = controlValueIds(control);
    const kept = before?.controls?.[control.id];
    values[control.id] = ids.includes(kept) ? kept : ids.includes(control.default) ? control.default : ids[0];
  }
  return values;
}

function renderControls(next) {
  const host = el('controls');
  host.hidden = !next.controls?.length;
  host.replaceChildren(...(next.controls ?? []).map((control) => {
    const group = document.createElement('div');
    group.className = 'control';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', control.label ?? control.id);
    const name = document.createElement('span');
    name.className = 'control-name';
    name.textContent = control.label ?? controlValueLabel(control.id);
    const values = document.createElement('div');
    values.className = 'control-values';
    values.append(...control.values.map((value) => {
      const id = typeof value === 'string' ? value : value.id;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.value = id;
      button.textContent = controlValueLabel(value);
      button.setAttribute('aria-pressed', String(controlValues[control.id] === id));
      button.addEventListener('click', () => setControl(control.id, id));
      return button;
    }));
    group.append(name, values);
    return group;
  }));
}

function setControl(id, value) {
  if (controlValues[id] === value) return;
  controlValues = { ...controlValues, [id]: value };
  el('controls').querySelectorAll('.control').forEach((group, index) => {
    if (round.controls[index].id !== id) return;
    group.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.value === value)));
  });
  const message = { controls: controlValues };
  everyFrame().forEach((frame) => frame.contentWindow?.postMessage(message, '*'));
  // A frame made later, such as the full-size viewer, is made with the new values.
  keepDraft();
}

function setHighlight(on) {
  highlighting = on;
  el('highlight').setAttribute('aria-pressed', String(on));
  everyFrame().forEach((frame) => frame.contentWindow?.postMessage({ highlight: on }, '*'));
}

// A round about one part of a component may bring the whole component as a
// tester: it sits beside the options and takes on whichever one is picked.
let testerOption = null;
function useInTester(optionId) {
  testerOption = optionId;
  el('tester-pick').querySelectorAll('button').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.option === optionId)),
  );
  el('tester-stage').firstChild?.contentWindow?.postMessage({ option: optionId }, '*');
}

function renderTester(next) {
  const host = el('tester');
  host.hidden = !next.tester;
  el('tester-stage').replaceChildren();
  if (!next.tester) return;
  host.className = `tester ${next.platform ?? ''}`.trim();
  testerOption = shown[0].id;
  const start = `<script>document.documentElement.dataset.option=${JSON.stringify(testerOption)};addEventListener('message',(e)=>{if(e.data&&e.data.option)document.documentElement.dataset.option=e.data.option});</script>`;
  const html = next.tester.html;
  const head = html.match(/<head[^>]*>/i);
  const at = head ? head.index + head[0].length : 0;
  const frame = document.createElement('iframe');
  frame.sandbox = 'allow-scripts';
  frame.srcdoc = html.slice(0, at) + start + controlsScript() + highlightScript() + KEYS_SCRIPT + html.slice(at);
  frame.title = 'The whole component, to try';
  frame.width = next.tester.viewport.width;
  frame.height = next.tester.viewport.height;
  el('tester-stage').append(frame);
  el('tester-pick').replaceChildren(
    ...shown.map((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.option = option.id;
      button.textContent = String(index + 1);
      button.title = `Use ${option.label ?? `option ${index + 1}`} here`;
      button.addEventListener('click', () => useInTester(option.id));
      return button;
    }),
  );
  useInTester(testerOption);
}

function layoutTester() {
  const host = el('tester');
  if (!round?.tester || host.hidden) return;
  const stage = el('tester-stage');
  const { width, height } = round.tester.viewport;
  const work = host.parentElement;
  const scale = Math.min(1, (work.clientHeight - 60) / height, (work.clientWidth * 0.4) / width);
  stage.style.width = `${width * scale}px`;
  stage.style.height = `${height * scale}px`;
  stage.firstChild.style.transform = `scale(${scale})`;
  el('tester-pick').style.maxWidth = `${Math.max(width * scale, 200)}px`;
}

function updateProgress({ pending, answered, before, after }) {
  el('prev-round').disabled = !before;
  el('next-round').disabled = !after;
  el('progress').textContent = round?.answer
    ? `Answered · ${pending} waiting`
    : `${answered} answered · ${pending - 1} more waiting`;
}

// Reloading the document restarts its animations and timed states, such as a
// loading sequence, from the beginning. An option that is nothing but video
// or sound starts again where it stands, with no reload to wait for.
function replay(frame, startAt = 0) {
  frame.time = startAt;
  if (frame.onlyMedia && !round.timelineMs) {
    frame.contentWindow.postMessage({ restart: true }, '*');
    return;
  }
  frame.srcdoc = '';
  frame.srcdoc = frameHtml(frame.option, startAt, frame.hidden);
}

function allFrames() {
  return [...el('options').querySelectorAll('iframe'), ...el('viewer-stage').querySelectorAll('iframe')];
}
function everyFrame() {
  return [...allFrames(), ...el('tester-stage').querySelectorAll('iframe')];
}

function replayAll() {
  motion.paused = false;
  motion.time = 0;
  allFrames().forEach((frame) => replay(frame));
  updateMotionControls();
}

// ---------- Motion controls ----------

function postAll(message) {
  for (const frame of allFrames()) frame.contentWindow?.postMessage(message, '*');
}

// Seeking forward advances each clock; seeking back restarts the option at
// that time. Either way it carries on playing or stays paused as it was.
function seek(time, paused = motion.paused) {
  motion.paused = paused;
  motion.time = Math.min(Math.max(0, time), round.timelineMs);
  motion.looping = false;
  for (const frame of allFrames()) {
    if (frame.time <= motion.time) frame.contentWindow?.postMessage({ paused, seek: motion.time }, '*');
    else replay(frame, motion.time);
    frame.time = motion.time;
  }
  updateMotionControls();
}

// While the scrubber is held the motion waits at the handle, then resumes
// if it was playing.
let playingBeforeScrub = null;
function startScrub() {
  playingBeforeScrub = !motion.paused;
}
function endScrub() {
  if (playingBeforeScrub === null) return;
  const resume = playingBeforeScrub;
  playingBeforeScrub = null;
  seek(Number(el('motion-scrub').value), !resume);
}

function togglePlay() {
  if (motion.paused && motion.time >= round.timelineMs) {
    replayAll();
    return;
  }
  motion.paused = !motion.paused;
  postAll({ paused: motion.paused });
  updateMotionControls();
}

function setSpeed(speed) {
  motion.speed = speed;
  postAll({ speed });
  updateMotionControls();
}

function updateMotionControls() {
  if (!round?.timelineMs) return;
  el('motion-play').innerHTML = motion.paused
    ? '<svg viewBox="0 0 24 24"><path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M8 5.500v13M16 5.500v13" stroke-width="3"/></svg>';
  el('motion-scrub').value = String(Math.min(motion.time, round.timelineMs));
  el('motion-time').textContent = `${(Math.min(motion.time, round.timelineMs) / 1000).toFixed(2)}s`;
  for (const button of el('motion-speeds').children) {
    const current = Number(button.dataset.speed) === motion.speed;
    button.setAttribute('aria-pressed', String(current));
    if (current) el('motion-speed').textContent = button.textContent;
  }
}

function showSpeeds(open) {
  el('motion-speeds').hidden = !open;
  el('motion-speed').setAttribute('aria-expanded', String(open));
}

// The first option's clock drives the scrubber, and the run loops at its end.
window.addEventListener('message', (event) => {
  const time = event.data?.motionTime;
  if (typeof time !== 'number' || !round?.timelineMs) return;
  const frames = allFrames();
  const frame = frames.find((candidate) => candidate.contentWindow === event.source);
  if (!frame) return;
  frame.time = time;
  if (frame !== frames[0] || motion.paused) return;
  motion.time = time;
  if (time < round.timelineMs / 2) motion.looping = false;
  if (time >= round.timelineMs && !motion.looping) {
    motion.looping = true;
    replayAll();
    return;
  }
  updateMotionControls();
});

// A note stays open while it has text, so feedback is never hidden.
function toggleNote(card, button) {
  const note = card.querySelector('textarea');
  const open = note.hidden || note.value.trim() !== '';
  note.hidden = !open;
  button.setAttribute('aria-pressed', String(open));
  if (open) note.focus();
  layout();
}

// Pressing the current score again clears it; scores are optional, except
// in a rating round, where the score is the answer.
function setScore(card, optionId, score) {
  if (scores[optionId] === score) delete scores[optionId];
  else scores[optionId] = score;
  card.querySelectorAll('.score-value').forEach((button) => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.score) === scores[optionId]));
  });
  if (isRating() && rejectAll) toggleRejectAll();
}

// A rating round shows one thing the user is asked to score.
const isRating = () => round?.kind === 'rating';

function select(optionId) {
  if (selection.has(optionId)) selection.delete(optionId);
  else selection.add(optionId);
  rejectAll = false;
  updateSelection();
}

function toggleRejectAll() {
  rejectAll = !rejectAll;
  if (rejectAll) selection.clear();
  // A thing the user does not know has no score.
  if (rejectAll && isRating()) {
    scores = {};
    el('options').querySelectorAll('.score-value').forEach((button) => button.setAttribute('aria-pressed', 'false'));
  }
  updateSelection();
}

// Submitting with nothing chosen keeps the feedback without a pick.
function verdict() {
  if (isRating()) return rejectAll ? 'unknown' : Object.keys(scores).length ? 'rated' : 'skipped';
  if (rejectAll) return 'none';
  return selection.size > 0 ? 'chosen' : 'skipped';
}

function canSubmit() {
  return true;
}

function updateSelection() {
  for (const card of el('options').children) {
    const chosen = selection.has(card.dataset.option);
    card.classList.toggle('selected', chosen);
    const button = card.querySelector('.choose');
    button.setAttribute('aria-pressed', String(chosen));
    const number = shown.findIndex((o) => o.id === card.dataset.option) + 1;
    button.textContent = chosen ? `${number} ✓` : String(number);
  }
  el('none').setAttribute('aria-pressed', String(rejectAll));
  el('none').classList.toggle('active', rejectAll);
  el('submit').disabled = !canSubmit();
  if (el('viewer').open) updateViewerChoose();
}

// On the waiting screen every round that can still be changed shows as a
// small picture of the option chosen; pressing one goes back to it.
const THUMB_WIDTH = 120;
const THUMB_MAX_HEIGHT = 150;
async function showRevisit() {
  const rounds = await (await fetch(api('answered'))).json().catch(() => []);
  el('revisit').replaceChildren(...rounds.map((seen) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = `Go back to ${seen.subject}`;
    const thumb = document.createElement('span');
    thumb.className = 'thumb';
    const scale = THUMB_WIDTH / seen.viewport.width;
    // A round of views is pictured by its first.
    thumb.style.height = `${Math.min(THUMB_MAX_HEIGHT, (seen.views?.[0]?.height ?? seen.viewport.height / seen.stacked) * scale)}px`;
    const frame = document.createElement('iframe');
    // A still picture: nothing in it runs.
    frame.sandbox = '';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.width = seen.viewport.width;
    frame.height = seen.viewport.height;
    frame.style.transform = `scale(${scale})`;
    frame.srcdoc = seen.html;
    thumb.append(frame);
    const name = document.createElement('span');
    name.textContent = seen.subject;
    const picked = document.createElement('span');
    picked.className = 'picked';
    picked.textContent = seen.answered;
    // Every box is the same: a picture area of one height with the picture
    // in the middle of it, then the name and the answer on a line each.
    const shot = document.createElement('span');
    shot.className = 'shot';
    shot.style.height = `${THUMB_MAX_HEIGHT}px`;
    shot.append(thumb);
    name.className = 'name';
    button.append(shot, name, picked);
    button.addEventListener('click', () => visit(0, seen.id));
    return button;
  }));
}

const WAITING_DETAIL = el('waiting-detail').textContent;
const WHY_PLACEHOLDER = el('overall-feedback').placeholder;
let troubled = false;

function showWaiting(counts) {
  round = null;
  updateMode();
  if (el('waiting').hidden || troubled) showRevisit();
  troubled = false;
  el('round').hidden = true;
  el('waiting').hidden = false;
  el('waiting-text').textContent = counts.answered
    ? `No rounds waiting. ${counts.answered} answered so far.`
    : 'No rounds waiting.';
  el('waiting-detail').textContent = WAITING_DETAIL;
}

// With no round on screen and the tab's rounds not readable, the page says
// so, with the server's reason, until they are.
function showTrouble(reason) {
  troubled = true;
  el('waiting').hidden = false;
  el('waiting-text').textContent = 'The rounds cannot be read right now.';
  el('waiting-detail').textContent = reason;
}

// A page left open across a server restart reloads to pick up the new
// version, at once if nothing has been entered and otherwise after this
// answer is sent.
let version = null;

function untouched() {
  return selection.size === 0 && !rejectAll && Object.keys(scores).length === 0 && Object.keys(sketches).length === 0
    && !el('sketch').open && [...document.querySelectorAll('textarea')].every((box) => !box.value.trim());
}

function staleVersion(state) {
  version ??= state.version;
  return state.version !== version;
}

async function checkVersion() {
  if (!HERE) return;
  try {
    // The page also says whether it is in view, so the site knows when the
    // user is sitting with nothing to answer.
    const response = await fetch(api(`position?at=${round?.id ?? ''}&seen=${document.visibilityState === 'visible' ? 1 : 0}`));
    // A reply that is not the state says nothing new: the round on screen
    // stays, with what is entered on it.
    if (!response.ok) return;
    const state = await response.json();
    if (staleVersion(state) && (!round || untouched())) location.reload();
    // Rounds added since may have put one after this.
    else if (round) updateProgress(state);
  } catch {
    // The server may be restarting; try again on the next check.
  }
}
setInterval(checkVersion, 3000);

const titleOf = (id) => id.replaceAll('-', ' ').replace(/^./, (first) => first.toUpperCase());

// The area being trained, with the others to switch to in a list.
function showArea(state) {
  if (!state?.area) return;
  document.title = `${titleOf(state.instance)} · Taste`;
  const pick = el('area-pick');
  pick.hidden = false;
  pick.textContent = titleOf(state.area);
  el('areas').replaceChildren(...(state.areas ?? [{ id: state.area }]).map((area) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = titleOf(area.id);
    if (area.about) button.title = area.about;
    button.setAttribute('aria-pressed', String(area.id === state.area));
    button.addEventListener('click', async () => {
      showAreas(false);
      if (area.id === state.area) return;
      await fetch(api('area'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: area.id }) });
      location.reload();
    });
    return button;
  }));
}

function showAreas(open) {
  el('areas').hidden = !open;
  el('area-pick').setAttribute('aria-expanded', String(open));
}

// The profile being trained, with the others to switch to in a list.
function showProfile(state) {
  if (!state?.profile) return;
  const pick = el('profile-pick');
  pick.hidden = false;
  pick.textContent = `Profile ${state.profile}`;
  el('profiles').replaceChildren(...(state.profiles ?? [state.profile]).map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Profile ${name}`;
    button.setAttribute('aria-pressed', String(name === state.profile));
    button.addEventListener('click', async () => {
      showProfiles(false);
      if (name === state.profile) return;
      await fetch(api('profile'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      location.reload();
    });
    return button;
  }));
}

function showProfiles(open) {
  el('profiles').hidden = !open;
  el('profile-pick').setAttribute('aria-expanded', String(open));
}

function apply(state) {
  showArea(state);
  showProfile(state);
  if (staleVersion(state)) {
    location.reload();
    return;
  }
  if (state.next) {
    renderRound(state.next, state);
    sessionStorage.setItem(AT_KEY, state.next.id);
  } else {
    showWaiting(state);
    sessionStorage.removeItem(AT_KEY);
  }
}

// With no tab open there is nothing to ask for: the tab row takes the page
// to the first that opens.
function start() {
  if (!HERE) {
    el('waiting').hidden = false;
    el('waiting-text').textContent = 'No training is open.';
    el('waiting-detail').textContent = 'A tab appears here as soon as Claude opens one.';
    return;
  }
  poll();
}

// Asks for a round until there is one to show: the round the page last
// showed, when that round is still there, and otherwise the first one
// waiting. A reply that is not the state changes nothing, so the round last
// shown is asked for again and comes back with what was entered on it.
let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  try {
    const last = sessionStorage.getItem(AT_KEY);
    let response = await fetch(api(last ? `visit?from=${last}&step=0` : 'state'));
    if (last && response.status === 404) {
      sessionStorage.removeItem(AT_KEY);
      response = await fetch(api('state'));
    }
    const result = await response.json();
    if (round) return;
    if (response.ok) apply(result);
    else showTrouble(result.error ?? '');
  } finally {
    polling = false;
    if (!round) setTimeout(poll, POLL_MS);
  }
}

async function submit(verdict) {
  if (!round) return;
  const options = {};
  for (const option of round.options) options[option.id] = el(`feedback-${option.id}`).value;
  const body = {
    verdict,
    chosen: verdict === 'chosen' ? [...selection] : [],
    shownOrder: shown.map((option) => option.id),
    scores,
    feedback: { overall: el('overall-feedback').value, options, sketches: sketchesAsShown(), sketchAt, ...(sharedView ? { view: sharedView } : {}) },
    ...(round.controls?.length ? { controls: { ...controlValues } } : {}),
  };
  el('submit').disabled = true;
  const response = await fetch(api(`rounds/${round.id}/answer`), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    el('error').textContent = result.error;
    updateSelection();
    return;
  }
  if (el('viewer').open) el('viewer').close();
  if (el('sketch').open) el('sketch').close();
  stopSketching();
  dropDraft(round.id);
  round = null;
  apply(result);
  // The tab's count of waiting rounds is one fewer now.
  window.site.refresh();
  if (!round) poll();
}

// The previous and next buttons step through the rounds without sending
// anything; what was entered waits on the round.
let visiting = false;
async function visit(step, from = round?.id ?? '') {
  if (visiting || el('sketch').open) return;
  stopSketching();
  visiting = true;
  try {
    keepDraft();
    const response = await fetch(api(`visit?from=${from}&step=${step}`));
    const result = await response.json();
    if (!response.ok) return;
    const waiting = !round;
    round = null;
    apply(result);
    if (!round && !waiting) poll();
  } finally {
    visiting = false;
  }
}
addEventListener('pagehide', keepDraft);

// ---------- Sketches ----------

const PEN_PX = 4;
// Each pen color means the same in every drawing: red marks what is wrong,
// green what is right, and black only shows.
const PEN_COLORS = [['#ff3b30', 'Red', 'Wrong'], ['#34c759', 'Green', 'Right'], ['#1d1d1f', 'Black', 'Show']];
let sketchColor = PEN_COLORS[0][0];
// The option being drawn on, in place; the idea is drawn in its own dialog.
let sketching = null;
let stroke = null;
// The column of its stage the stroke began in; see stageMap.
let strokePart = 0;
let playingBeforeSketch = false;

const penSwatches = () => PEN_COLORS.map(([color, name, meaning]) =>
  `<button type="button" class="swatch" data-color="${color}" aria-label="${name}: ${meaning}" title="${meaning}" aria-pressed="${color === sketchColor}"></button>`).join('');
function useSwatch(swatch) {
  swatch.style.setProperty('--swatch', swatch.dataset.color);
  swatch.addEventListener('click', () => setSketchColor(swatch.dataset.color));
}
function setSketchColor(color) {
  sketchColor = color;
  for (const swatch of document.querySelectorAll('.swatch')) {
    swatch.setAttribute('aria-pressed', String(swatch.dataset.color === color));
  }
}

const cardOf = (id) => [...el('options').children].find((card) => card.dataset.option === id);

// A drawing on an option is kept in the option's own pixels, so it lines
// up at any size. An option that zooms, such as a graph, says where its
// content sits ({ k, x, y }: scale and offset), and each stroke keeps where
// the content sat when it was drawn, so it moves and scales with it.
function follow(stroke, frame) {
  const now = frame?.view;
  if (now && !stroke.view) stroke.view = now;
  const then = stroke.view;
  if (!now || !then) return { factor: 1, at: (point) => point };
  const factor = now.k / then.k;
  return { factor, at: ([x, y]) => [(x - then.x) * factor + now.x, (y - then.y) * factor + now.y] };
}

// Where a point on an option's stage is in the option's own pixels, and
// where the option's pixels are on the stage: it shows slices of the
// option side by side, each in a column of its own. A point on no slice,
// such as one between two columns or under a short one, is nowhere in
// the option.
function stageMap(stage) {
  const scale = stage.querySelector('iframe').scale || 1;
  const { width } = round.viewport;
  const step = width * scale + PART_GAP;
  const columns = stage.slices.map(({ top, height }, i) => ({
    left: i * step,
    width: width * scale,
    height: height * scale,
    toStage: ([x, y]) => [x * scale + i * step, (y - top) * scale],
  }));
  const partAt = ([x, y]) => columns.findIndex((column) => x >= column.left && x <= column.left + column.width && y >= 0 && y <= column.height);
  return {
    scale,
    columns,
    partAt,
    toOption: ([x, y], part = partAt([x, y])) => (part < 0 ? null : [(x - columns[part].left) / scale, y / scale + stage.slices[part].top]),
  };
}

function paint(context, strokes, place) {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const one of strokes) {
    const { points, width } = place(one);
    context.strokeStyle = one.color;
    context.fillStyle = one.color;
    context.lineWidth = width;
    context.beginPath();
    if (points.length === 1) {
      context.arc(points[0][0], points[0][1], width / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.stroke();
  }
}

function drawLayer(card) {
  const layer = card.querySelector('.sketch-layer');
  const stage = card.querySelector('.stage');
  if (!layer || card.hidden) return;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(stage.clientWidth * ratio);
  const height = Math.round(stage.clientHeight * ratio);
  if (layer.width !== width || layer.height !== height) Object.assign(layer, { width, height });
  const context = layer.getContext('2d');
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, width, height);
  const strokes = sketches[card.dataset.option];
  if (!strokes?.length) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const map = stageMap(stage);
  const frames = stage.querySelectorAll('iframe');
  // Each column shows the drawing over its own slice and no more, as the
  // frame under it shows that slice of the option, zoomed as that frame is.
  for (const [part, column] of map.columns.entries()) {
    const frame = frames[part];
    context.save();
    context.beginPath();
    context.rect(column.left, 0, column.width, column.height);
    context.clip();
    paint(context, strokes, (one) => {
      const { factor, at } = follow(one, frame);
      return { points: one.points.map((point) => column.toStage(at(point))), width: Math.max(1, one.width * factor * map.scale) };
    });
    context.restore();
  }
}

// The pen under an option turns the option into a page to draw on, where
// it is, at the zoom it is at. The option stays still under the pen, and a
// moving one holds the moment it was at.
function sketchOn(id) {
  if (sketching === id) { stopSketching(); return; }
  stopSketching();
  sketching = id;
  cardOf(id).classList.add('sketching');
  if (round.timelineMs) {
    playingBeforeSketch = !motion.paused;
    if (playingBeforeSketch) togglePlay();
    sketchAt[id] = Math.round(motion.time);
  }
  updateSketchButtons();
}

function stopSketching() {
  if (sketching === null) return;
  const id = sketching;
  sketching = null;
  stroke = null;
  cardOf(id)?.classList.remove('sketching');
  if (!sketches[id]?.length) {
    delete sketches[id];
    delete sketchAt[id];
  }
  if (round?.timelineMs && playingBeforeSketch && motion.paused) togglePlay();
  playingBeforeSketch = false;
  updateSketchButtons();
}

function pointOf(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  return [event.clientX - rect.left, event.clientY - rect.top];
}
const tenth = (value) => Math.round(value * 10) / 10;

function startStroke(event) {
  const card = event.currentTarget.closest('.card');
  if (card.dataset.option !== sketching) return;
  const stage = card.querySelector('.stage');
  const map = stageMap(stage);
  const at = pointOf(event);
  const part = map.partAt(at);
  if (part < 0) return;
  const point = map.toOption(at, part);
  strokePart = part;
  event.currentTarget.setPointerCapture(event.pointerId);
  const view = stage.querySelectorAll('iframe')[part].view;
  stroke = { color: sketchColor, width: tenth(PEN_PX / map.scale), points: [point.map(tenth)], ...(view ? { view } : {}) };
  (sketches[sketching] ??= []).push(stroke);
  drawLayer(card);
}

function extendStroke(event) {
  if (!stroke) return;
  const card = event.currentTarget.closest('.card');
  const map = stageMap(card.querySelector('.stage'));
  const at = pointOf(event);
  // A stroke stays in the column it began in. Each column is another part
  // of the option, so a point in the next one is far off in the option, and
  // a line to it would cross what the pen never touched.
  if (map.partAt(at) !== strokePart) return;
  const point = map.toOption(at, strokePart).map(tenth);
  const last = stroke.points.at(-1);
  if (Math.hypot(point[0] - last[0], point[1] - last[1]) * map.scale < 1.5) return;
  stroke.points.push(point);
  drawLayer(card);
}

function endStroke() {
  stroke = null;
}

// Zooming still works while drawing: the wheel goes on to the option.
function passWheel(event) {
  const card = event.currentTarget.closest('.card');
  const stage = card.querySelector('.stage');
  const map = stageMap(stage);
  const part = map.partAt(pointOf(event));
  event.preventDefault();
  if (part < 0) return;
  const [x, y] = map.toOption(pointOf(event), part);
  stage.querySelectorAll('iframe')[part].contentWindow?.postMessage({
    wheel: { x, y, deltaX: event.deltaX, deltaY: event.deltaY, deltaMode: event.deltaMode, ctrlKey: event.ctrlKey },
  }, '*');
}

function undoStroke() {
  if (el('sketch').open) { ideaStrokes.pop(); drawIdea(); return; }
  if (sketching === null) return;
  sketches[sketching]?.pop();
  drawLayer(cardOf(sketching));
}

function clearStrokes() {
  if (sketching === null) return;
  delete sketches[sketching];
  drawLayer(cardOf(sketching));
}

// Each drawing as it sits on its option now, which is the view sent with
// the answer, so the drawing and the option line up when opened again.
function sketchesAsShown() {
  return Object.fromEntries(Object.entries(sketches).map(([key, strokes]) => {
    if (key === 'overall') return [key, strokes];
    const frame = cardOf(key)?.querySelector('.stage iframe');
    return [key, strokes.map((one) => {
      const { factor, at } = follow(one, frame);
      return { color: one.color, width: tenth(one.width * factor), points: one.points.map((point) => at(point).map(tenth)) };
    })];
  }));
}

// An idea has no option to sit on, so it is drawn on a blank page of the
// option's size, in a dialog of its own.
let ideaStrokes = [];

function openIdea() {
  stopSketching();
  ideaStrokes = structuredClone(sketches.overall ?? []);
  const stage = document.createElement('div');
  stage.className = 'stage sketch-surface';
  const blank = document.createElement('div');
  blank.className = 'blank';
  blank.style.width = `${round.viewport.width}px`;
  blank.style.height = `${round.viewport.height}px`;
  const canvas = document.createElement('canvas');
  canvas.addEventListener('pointerdown', startIdeaStroke);
  canvas.addEventListener('pointermove', extendIdeaStroke);
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  stage.append(blank, canvas);
  el('sketch-stage').replaceChildren(stage);
  el('sketch').showModal();
  layoutIdea();
}

function ideaStage() {
  return el('sketch-stage').firstChild;
}

function layoutIdea() {
  const host = el('sketch-stage');
  const stage = ideaStage();
  if (!stage) return;
  fit(stage, host.clientWidth - 32, host.clientHeight - 32, 4, [{ label: '', top: 0, height: round.viewport.height }]);
  const canvas = stage.querySelector('canvas');
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(stage.clientWidth * ratio);
  canvas.height = Math.round(stage.clientHeight * ratio);
  drawIdea();
}

const ideaScale = () => ideaStage().clientWidth / round.viewport.width;

function drawIdea() {
  const canvas = ideaStage()?.querySelector('canvas');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  const scale = canvas.width / round.viewport.width;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  paint(context, ideaStrokes, (one) => one);
}

function ideaPoint(event) {
  return pointOf(event).map((value) => tenth(value / ideaScale()));
}

function startIdeaStroke(event) {
  event.currentTarget.setPointerCapture(event.pointerId);
  stroke = { color: sketchColor, width: tenth(PEN_PX / ideaScale()), points: [ideaPoint(event)] };
  ideaStrokes.push(stroke);
  drawIdea();
}

function extendIdeaStroke(event) {
  if (!stroke) return;
  const point = ideaPoint(event);
  const last = stroke.points.at(-1);
  if (Math.hypot(point[0] - last[0], point[1] - last[1]) * ideaScale() < 1.5) return;
  stroke.points.push(point);
  drawIdea();
}

// Closing keeps the drawing; Clear and Undo are how to take it back.
function keepIdea() {
  if (ideaStrokes.length) sketches.overall = ideaStrokes;
  else delete sketches.overall;
  el('sketch-stage').replaceChildren();
  updateSketchButtons();
}

function updateSketchButtons() {
  for (const card of el('options').children) {
    const id = card.dataset.option;
    card.querySelector('.sketch-toggle').setAttribute('aria-pressed', String(Boolean(sketches[id]) || sketching === id));
  }
  el('sketch-idea').setAttribute('aria-pressed', String(Boolean(sketches.overall)));
}

function openViewer(index) {
  setFocus(focused === index ? null : index);
}

function layoutViewer(rebuild = false) {
  const stageHost = el('viewer-stage');
  if (rebuild) {
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.append(makeFrame(shown[viewerIndex]));
    stageHost.replaceChildren(stage);
    const label = shown[viewerIndex].label ? ` · ${shown[viewerIndex].label}` : '';
    el('viewer-title').textContent = `Option ${viewerIndex + 1} of ${shown.length}${label}`;
    updateViewerChoose();
  }
  const stage = stageHost.firstChild;
  const padding = 32;
  fit(stage, stageHost.clientWidth - padding, stageHost.clientHeight - padding);
}

function updateViewerChoose() {
  const chosen = selection.has(shown[viewerIndex]?.id);
  el('viewer-choose').textContent = chosen ? 'Chosen' : `Choose ${viewerIndex + 1}`;
  el('viewer-choose').setAttribute('aria-pressed', String(chosen));
}

function stepViewer(delta) {
  viewerIndex = (viewerIndex + delta + shown.length) % shown.length;
  layoutViewer(true);
}

el('submit').addEventListener('click', () => submit(verdict()));
el('sketch-idea').addEventListener('click', openIdea);
el('sketch-undo').addEventListener('click', undoStroke);
el('sketch-clear').addEventListener('click', () => { ideaStrokes = []; drawIdea(); });
el('sketch-done').addEventListener('click', () => el('sketch').close());
el('sketch').addEventListener('close', keepIdea);
el('sketch-colors').innerHTML = penSwatches();
el('sketch-colors').querySelectorAll('.swatch').forEach(useSwatch);
el('replay-all').addEventListener('click', replayAll);
el('highlight').addEventListener('click', () => setHighlight(!highlighting));
el('motion-play').addEventListener('click', togglePlay);
for (const button of el('mode').querySelectorAll('button')) button.addEventListener('click', () => setMode(button.dataset.mode));
el('area-pick').addEventListener('click', () => showAreas(el('areas').hidden));
el('profile-pick').addEventListener('click', () => showProfiles(el('profiles').hidden));
el('motion-speed').addEventListener('click', () => showSpeeds(el('motion-speeds').hidden));
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.speed')) showSpeeds(false);
  if (!event.target.closest('.profile')) showProfiles(false);
  if (!event.target.closest('.area')) showAreas(false);
});
el('motion-scrub').addEventListener('pointerdown', startScrub);
el('motion-scrub').addEventListener('input', (event) => seek(Number(event.target.value), playingBeforeScrub === null ? motion.paused : true));
el('motion-scrub').addEventListener('change', endScrub);
window.addEventListener('pointerup', endScrub);
for (const button of el('motion-speeds').children) {
  button.addEventListener('click', () => { setSpeed(Number(button.dataset.speed)); showSpeeds(false); });
}
el('skip').addEventListener('click', () => submit('skipped'));
el('prev-round').addEventListener('click', () => visit(-1));
el('next-round').addEventListener('click', () => visit(1));
el('none').addEventListener('click', toggleRejectAll);
el('viewer-prev').addEventListener('click', () => stepViewer(-1));
el('viewer-next').addEventListener('click', () => stepViewer(1));
el('viewer-close').addEventListener('click', () => el('viewer').close());
el('viewer-replay').addEventListener('click', replayAll);
el('viewer-choose').addEventListener('click', () => select(shown[viewerIndex].id));
window.addEventListener('resize', () => {
  layout();
  if (el('sketch').open) layoutIdea();
});

document.addEventListener('keydown', (event) => {
  const typing = event.target.closest('textarea, input') || event.metaKey || event.ctrlKey || event.altKey;
  if (!typing && !el('sketch').open && (event.key === '[' || event.key === ']')) {
    if (!round) {
      if (event.key === '[' && el('revisit').children.length) visit(-1);
      return;
    }
    if (!el(event.key === ']' ? 'next-round' : 'prev-round').disabled) visit(event.key === ']' ? 1 : -1);
    return;
  }
  if (!round) return;
  if (el('sketch').open) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undoStroke();
    }
    return;
  }
  if (sketching !== null) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undoStroke();
      return;
    }
    if (event.key === 'Escape') {
      stopSketching();
      return;
    }
  }
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canSubmit()) {
    event.preventDefault();
    submit(verdict());
    return;
  }
  if (event.target.closest('textarea, input') || event.metaKey || event.ctrlKey || event.altKey) return;
  // Enter on a view's button picks that view; it is not an answer.
  if (event.key === 'Enter' && event.target.closest('#view-pick')) return;
  if (el('viewer').open && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    stepViewer(event.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (round.timelineMs && !el('viewer').open && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    seek(motion.time + (event.key === 'ArrowLeft' ? -STEP_MS : STEP_MS));
    return;
  }
  if (round.timelineMs && event.key === ' ' && !event.target.closest('button')) {
    event.preventDefault();
    togglePlay();
    return;
  }
  if (event.key === 'f' || event.key === 'F' || event.key === 'Escape') {
    setFocus(focused === null && event.key !== 'Escape' ? 0 : null);
    return;
  }
  if ((event.key === 'v' || event.key === 'V') && !el('view-pick').hidden) {
    const count = el('view-pick').children.length - 1;
    setView(pickedView === null ? 0 : pickedView + 1 < count ? pickedView + 1 : null);
    return;
  }
  if ((event.key === 'h' || event.key === 'H') && !el('highlight').hidden) {
    setHighlight(!highlighting);
    return;
  }
  if (focused !== null && !round.timelineMs && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    setFocus((focused + (event.key === 'ArrowLeft' ? -1 : 1) + shown.length) % shown.length);
    return;
  }
  if (focused !== null && event.key === 'Enter') {
    select(shown[focused].id);
    return;
  }
  if (event.key === 'Tab' && modal() && !typing && !el('sketch').open) {
    event.preventDefault();
    setMode(mode === 'dark' ? 'light' : 'dark');
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    replayAll();
    return;
  }
  // In a rating round the number keys give the score, 0 for ten, and Enter
  // sends it.
  if (isRating()) {
    if (/^[0-9]$/.test(event.key)) setScore(el('options').firstElementChild, shown[0].id, Number(event.key) || 10);
    if (event.key === 'Enter') submit(verdict());
    return;
  }
  const number = Number(event.key);
  if (number >= 1 && number <= shown.length) setFocus(focused === number - 1 ? null : number - 1);
  if (event.key === '0') setFocus(null);
});

Promise.all(['/motion-clock.js', '/option-media.js'].map((file) => fetch(file).then((response) => response.text())))
  .then(([clock, media]) => { clockSource = clock; mediaSource = media; })
  .finally(start);
