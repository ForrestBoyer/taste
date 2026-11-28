# Video

The guide for areas whose things are finished videos a person watches:
the pictures, the cuts, the sound, the words on screen and the cover. It
adds to the general method in [the skill](../../SKILL.md).

A video is judged by watching it, so every option is a video the user
plays on the training page at the size it will be watched, with its sound.
A storyboard, a script or a description of an edit is not an option.

## Scopes

A round or note records its `context`: the kind of video it is, such as
`product-demo` or `travel-recap`. Name the kind, not the one video, so
what is learned carries to other videos of that kind. There is no medium
or platform; where the place a video is posted changes what the user
wants, make it part of the context or give that place an area of its own.

## Topics

| Kind | What it covers | Examples |
| --- | --- | --- |
| `formats/<name>` | A whole kind of video, judged complete | product-demo, travel-recap |
| `parts/<name>` | One section or layer of a video | opening, ending, on-screen-text, music, cover, caption |
| `concepts/<name>` | A quality running through a whole video | pacing, variety, camera-movement, loudness |
| `subjects/<name>` | What is shown: the things, places, looks and settings filmed | backgrounds, lighting, props |

A guide has no topic map: what there is to cover depends on what the
videos are of. Give the area its own `topics.json`, most influential
first: the whole formats, then pacing and structure, then the parts, then
the subjects.

## Putting a video in a round

Add each option with the script, which needs `ffmpeg`:

```bash
node scripts/video-option.mjs <round-id> <option-id> <source video> [--start <seconds>] [--length <seconds>]
```

It creates the round's folder if needed and writes three files there:

| File | What it is |
| --- | --- |
| `<option>.mp4` | A small copy with its sound, which the page plays. Video and sound files in rounds are kept out of Git by the library's `.gitignore`: they are large, and can be made again from the source. |
| `<option>.jpg` | A strip of eight stills across the option. It is kept in Git, so the option can still be read where the video is not, and is what to look at to check an option yourself. |
| `<option>.html` | The option's page: the video, filling the frame. |

It prints the option's `source` (where the video came from, the part
used, its length and whether it has sound) and the size to show it at.
Record `source` on the option in `round.json`. Options show at 360×640, a
phone held upright; give the round the printed size as its `viewport`
only when the video has another shape. Then write
`round.json` as [Rounds](../rounds.md) describes, with the traits that
differ between the options: lengths, counts, timings, orders, the things
shown.

To make an option that does not exist yet, make the video first with the
tools of the project it belongs to, then add it. Keep the sources until
the round is processed.

On the page every option plays silently on a loop. The one the pointer is
over is heard, and an option shown alone (the number keys) starts from its
beginning with sound. Each has a bar to pause and move through it, which
shows only while the pointer moves over it, and Replay starts them all
again at once.
Say in the `question` what to watch for, never how to work the page.

## Designing rounds

- **Change one thing and keep the footage.** Options of one round are cut
  from the same footage wherever the question allows, so the user is
  choosing the edit, the order, the timing or the sound, not which
  recording happened to look better. When the footage itself is the
  question, hold the edit the same.
- **Whole videos for formats, short pieces for parts.** A round about a
  format or about pacing shows complete videos, at most three. A round
  about one part shows only that part with a second or two around it, cut
  with `--start` and `--length`, so several can be compared in the time
  one whole video takes.
- **Sound is part of the option.** Leave the sound as it will be heard,
  unless the round is about the pictures alone and the sound is the same
  in every option. A round about music or loudness holds the pictures the
  same.
- **The first seconds get their own rounds.** What a viewer sees before
  deciding to keep watching is judged on its own, as a part, as well as
  within the whole.
- **Judge it once through, then again.** A video is met once, at speed.
  Ask for the first impression in the question when that is what matters,
  such as "Which would you keep watching?". Details the user finds on a
  second watch are worth a round of their own.
- **Words on screen are judged in the video.** Text is shown at the size
  and for the time it has in the finished video, over the real picture.
  Wording alone may be compared as text only when nothing about its look
  or timing is in question.
- **Covers and captions are parts.** A cover is a still image and a
  caption is text, shown as they appear where the video is posted.
- **Order steps along a scale.** Lengths, speeds, counts and loudness are
  shown `ordered`, shortest or least first.
- **Existing work goes in as the current option.** When the video is made
  from a template or a set of rules, a round that tests one of them marks
  the option made the present way `current` and names the template and
  the part in `improves`. When another option wins, change the template or
  rule, so the next video comes out that way.
- **Check before showing.** Look at each option's strip, and confirm the
  copy has sound when the source does, before the user sees the round.

## Ideas and specifics

An idea says what a video must do for the viewer, such as let them see
what they are looking at before the pace picks up. The seconds, the
counts, the cuts, the track and the things filmed that do it are
specifics. Advice already written into templates and rules is somebody's
guess until a round has tested it: record what the user said as notes, and
treat the rest as options to put up against alternatives.

## Applying

Before making or reviewing a video, read the chain's ideas and the
profile's `specifics.md`, then the preference for the format and for each
part and concept the video involves. Check the finished video against
each idea's bad examples by watching it, start to finish, with sound.
