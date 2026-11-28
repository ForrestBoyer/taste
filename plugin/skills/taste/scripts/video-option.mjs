#!/usr/bin/env node
// Puts one video into a round as an option: a small copy the training page
// can play, a strip of stills that stays in the library's history, and the
// option's page. See references/guides/video.md.
//
//   node scripts/video-option.mjs <round-id> <option-id> <source video>
//        [--start <seconds>] [--length <seconds>] [--width <pixels>]
//        [--library <folder>] [--area <id>] [--profile <name>]
//
// Prints the facts of the source, to record on the option in round.json.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { requireLibrary, roundsDir, useArea, useProfile } from './lib/store.mjs';

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    library: { type: 'string' },
    area: { type: 'string' },
    profile: { type: 'string' },
    start: { type: 'string' },
    length: { type: 'string' },
    width: { type: 'string', default: '720' },
  },
});
const [roundId, optionId, source] = positionals;
if (!roundId || !/^[a-z0-9]+$/.test(optionId ?? '') || !source) {
  console.error('Usage: node scripts/video-option.mjs <round-id> <option-id> <source video> [--start <s>] [--length <s>] [--width <px>]');
  process.exit(1);
}
if (args.area) useArea(args.area);
if (args.profile) useProfile(args.profile);
const library = requireLibrary(args.library);
const folder = path.join(roundsDir(library), roundId);
await fs.mkdir(folder, { recursive: true });

const run = (command, list) => execFileSync(command, list, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const probe = (file) => JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file]));

const original = probe(source);
const picture = original.streams.find((stream) => stream.codec_type === 'video');
if (!picture) throw new Error(`${source} holds no video.`);
const cut = [...(args.start ? ['-ss', args.start] : []), ...(args.length ? ['-t', args.length] : [])];
const width = Math.min(Number(args.width), picture.width);

// The copy: twice the width it is shown at, so it stays sharp, small enough
// to load at once, with its sound, ready to play before it has fully arrived.
const video = path.join(folder, `${optionId}.mp4`);
run('ffmpeg', ['-y', '-v', 'error', ...cut, '-i', source,
  '-vf', `scale=${width}:-2`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', video]);
const copy = probe(video);
const seconds = Number(copy.format.duration);

// The strip: eight stills across the whole option. It is what stays in Git,
// so the option can still be read where the video itself is not.
const STILLS = 8;
const SHOWN_WIDTH = 360;
run('ffmpeg', ['-y', '-v', 'error', '-i', video,
  '-vf', `fps=${STILLS}/${seconds},scale=160:-2,tile=${STILLS}x1`, '-frames:v', '1', '-q:v', '4', path.join(folder, `${optionId}.jpg`)]);

await fs.writeFile(path.join(folder, `${optionId}.html`), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; height: 100%; background: #000; }
  video { display: block; width: 100%; height: 100%; object-fit: contain; }
</style>
</head>
<body>
<video src="${optionId}.mp4" loop playsinline controls preload="auto" data-subject></video>
</body>
</html>
`);

console.log(JSON.stringify({
  id: optionId,
  file: `${optionId}.html`,
  source: {
    path: path.resolve(source),
    ...(args.start ? { start: Number(args.start) } : {}),
    seconds: Math.round(seconds * 10) / 10,
    sound: copy.streams.some((stream) => stream.codec_type === 'audio'),
  },
  // The size to show it at: a phone's width, at the video's own shape.
  viewport: { width: SHOWN_WIDTH, height: Math.round((SHOWN_WIDTH * picture.height) / picture.width) },
}, null, 2));
