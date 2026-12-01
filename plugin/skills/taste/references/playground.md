# Playground

Part of the [interfaces guide](guides/interfaces.md). A profile's
`playground/` shows its settled decisions working together in two small
apps, so the user can judge how they fit and how related controls
behave, rather than one at a time in rounds. The training site shows it
under Playground in each instance's tab, at `/<instance>/playground`.

Beside it, the profile's [component library](#component-library) in
`components/` shows each component alone. The site shows it in two
sections: Library, at `/<instance>/library`, one component at a time, and
[Kitchen sink](#kitchen-sink), at `/<instance>/kitchen-sink`, all of them on
one page. Both are in the tabs of areas whose guide has a playground
(`playground` in [`guides.json`](guides.json)). A tab opened with `--work`
has none of the three sections.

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
no tab. Its frame offers the [choices](#what-a-page-receives) Desktop or Mobile,
Light or Dark, and Low, Medium or High volume.
`/<instance>/playground?device=mobile&theme=dark&volume=high` opens it in
that state. A page that takes volumes says so in its head; without this the
frame offers none for it:

```html
<meta name="volumes" content="low medium high">
```

Give each app a realistic subject and enough working screens that every
settled decision has a natural place. Everything in it works: it is where
the user tries decisions together. Everything in it that holds an amount of
content follows the volume, as [Volumes](#volumes) says.

## What a page receives

The pages of the playground and of the component library receive the same
things in the same way. The site sets them on the root element before
anything is drawn:

| Attribute | Values |
| --- | --- |
| `data-theme` | `light`, `dark` |
| `data-volume` | `low`, `medium`, `high` |
| `data-device` | `desktop`, `mobile` |

When the user switches theme or volume, the attribute changes in place and
the window gets an event of that name, `theme` or `volume`, whose `detail`
is the new value. The page does not load again, so nothing the user was
doing is lost. The choices are remembered and shared by the three
sections.

```js
draw(document.documentElement.dataset.volume || 'medium');
addEventListener('volume', (event) => draw(event.detail));
```

- Take the theme from `data-theme`, and paint no light background first: a
  dark page then never shows a light frame.
- On `volume`, change the data in place. The same screen stays open, and
  the same item stays selected where it still exists. The site puts
  scrolled elements back where they were, so keep those elements.
- Draw at once on `volume`, also while the page is not in view: pages the
  user has seen are kept.
- Use no `message` listener and no autofocus.
- Dispatch no `volume` or `theme` event without a change of its value.

## Component library

Each component the profile has worked on has one page, alone and working,
independent of the rest. It is called the component library to keep it
apart from the taste library that holds it; on the site its sections are
Library and Kitchen sink.

| File in `components/` | What it is |
| --- | --- |
| `<id>.html` | One component. The id is lowercase words joined by hyphens |
| `groups.json` | Optional. The order of the groups, as a list of their names |
| `<name>.js`, `.css`, `.svg` | Optional. What several components share |
| `README.md` | Which decision and rounds each component follows |

A component page says what it is in its head. There is no other list, so a
file added is a component added. Write each line as here, `name` before
`content`:

```html
<title>Departures board</title>
<meta name="group" content="Boards">
<meta name="devices" content="desktop mobile">
<meta name="volumes" content="low medium high">
```

| Declared | Means |
| --- | --- |
| `title` | Its name in the list |
| `group` | The heading it is listed under. Groups that `groups.json` leaves out follow by name |
| `devices` | Where the component belongs: `desktop`, `mobile` or both. With only one, the section offers no Desktop or Mobile |
| `volumes` | Present, exactly as above, only when the component has [volumes](#volumes). Without it the section offers none |

Library lists the components by group, with a search, and shows one at a
time at its real size: on the whole stage for desktop, in the playground's
phone for mobile. A long component scrolls as it would in use. Include only
as much around it as it needs to make sense, and leave room for what it
opens.

### Kitchen sink

Kitchen sink shows every component on one page that scrolls, in Library's
groups and order, each under its name and at its natural size, short ones
stacked beside tall ones. It draws the same component files, so a component
added or changed for Library is there too, and there is nothing else to keep
in step. Light or Dark and Low, Medium or High apply to the whole page, and
the reader's place is kept. A component declared for both devices is shown
once for each. Components work as they do alone, and right-clicking one
gives the same feedback.

Each page is laid out as it would be on Library's stage, and the part of it
that draws something is shown, with the page's own margin:

| The page | Shown |
| --- | --- |
| Takes its height from its content | Whole, with nothing left to scroll |
| Fills the window's height, or has a panel held to the window | As tall as one window: 720px on a desktop, 820px on a phone, less where a small panel needs less |
| Is for a phone | At a phone's width, or less for a small thing |

What a component opens lies over what is below it, and what it adds to its
own content moves what is below it down. A list that scrolls inside a
component scrolls once the component is pressed, until the pointer leaves
it, so scrolling the page is never caught by one.

Two of its files do this: `assets/app/component-size.js` finds the size, and
`assets/app/kitchen-sink.js` lays out and loads. A page is loaded when it is
near and kept from then on, and the rest load while the page is not being
scrolled. Sizes are remembered in the browser, so a page opened again is
laid out before anything has loaded.

### The files

Files are served at `/<instance>/components/<file>`, with no folders inside.
Name one beside the page by its file name, and the playground's as
`../playground/kit.css`; the playground reaches these as
`../components/<file>`. Write a part both use once, in a file both load, so
a change reaches both.

## Volumes

A volume is how much content a thing holds. Give volumes to anything that
holds a number of things or an amount of text, such as a list, a table, a
menu, a chart or a conversation, and none to a thing whose content does not
vary, such as a toggle.

| Volume | Content |
| --- | --- |
| Low | Very few, as on someone's first day: one or two things and the shortest text. Holding nothing at all is an empty state, a component of its own |
| Medium | What a typical person has |
| High | What the heaviest real user has, where the layout strains: many things, the longest real names, the largest numbers, every series |

Choose the amounts for each component from what its app would really hold:
high for a set of tabs is not high for a table. Make low part of medium and
medium part of high, so what is on screen stays where it was when the user
switches.

## Keeping it current

The area's agent keeps both current. They follow the taste library's rounds
and preferences, which stay the source of truth. Whenever an answered round settles a decision or changes a
settled one:

1. Change the token or component to match.
2. If the decision is new and has a place in either app, add it there.
3. Change the component's page in the component library to match, or add a
   page when it has none.
4. Update the table in each `README.md`, including anything you had to
   decide yourself to join two decisions, and what is waiting on an answer.
5. Check both apps and each changed component headlessly, in light and dark
   and at every volume they have: desktop at about 1400, 900 and 500px wide,
   mobile in the phone frame. Look at each changed component in Kitchen sink
   too: that it is shown whole, and what it opens.
