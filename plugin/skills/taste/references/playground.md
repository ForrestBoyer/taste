# Playground

Part of the [interfaces guide](guides/interfaces.md). A profile's
`playground/` shows its settled decisions working together in two small
apps, so the user can judge how they fit and how related controls
behave, rather than one at a time in rounds. The training site shows it
under Playground in each instance's tab, at `/<instance>/playground`.

The playground is taste, so it lives in the library and starts empty. Build
it once enough is settled to make a believable screen, and grow it from
there.

| File | What it is |
| --- | --- |
| `desktop.html` | A desktop web app that uses the settled desktop decisions |
| `mobile.html` | A phone app that uses the settled mobile decisions |
| `kit.css`, `kit.js` | Optional. Tokens and parts both apps share |
| `README.md` | Which decision and rounds each part follows |

The site serves any `.html`, `.css`, `.js` or `.svg` file in the folder, at
`/<instance>/playground/<file>`. A playground file names another by its
file name alone, as it would opened from disk: `href="kit.css"` and
`from './kit.js'`, never an address that starts with `/`, which belongs to
no tab. Its frame offers Desktop or Mobile and Light or Dark.
It opens the app with `?theme=light` or `?theme=dark`, and posts
`{ theme }` to the app's window when the user switches, so the app can
change theme without losing its state. Switching device or theme in
dark never shows a light frame: the site sets the theme on each playground
page before anything is drawn and colours the empty frame to match, so a
page must take its theme from `data-theme` on the root element and must not
paint a light background of its own first.
`/<instance>/playground?device=mobile&theme=dark` opens the frame in that
state.

Give each app a realistic subject and enough working screens that every
settled decision has a natural place. Everything in it works: it is where
the user tries decisions together.

## Keeping it current

The playground follows the library's rounds and preferences, which stay the
source of truth. Whenever an answered round settles a decision or changes a
settled one:

1. Change the token or component to match.
2. If the decision is new and has a place in either app, add it there.
3. Update the table in the playground's `README.md`, including anything
   you had to decide yourself to join two decisions, and what is waiting on
   an answer.
4. Check both apps headlessly in light and dark: desktop at about 1400, 900
   and 500px wide, mobile in the phone frame.
