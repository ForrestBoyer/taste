# Using the site from anywhere

The training site runs on one computer, any computer with the skill: a Mac,
a Windows PC or Linux. To answer rounds from a phone away from home, or
from another computer, that computer serves the site through
[Tailscale](https://tailscale.com) at its private HTTPS address:

```bash
node scripts/site.mjs remote       # serve it, and print the address
node scripts/site.mjs remote off   # stop
```

Once on, it stays on, across restarts of the site, until turned off.
`site.mjs open` and `site.mjs list` then print each tab's remote address
beside its local one. Give the user the remote one when they are away.

## Who can open it

Only devices signed in to the same tailnet. The site itself stays on
`127.0.0.1`, where nothing else on the network can reach it, and Tailscale
carries the traffic encrypted between the user's devices. Nothing is open to
the internet: this is `tailscale serve`, never `tailscale funnel`. Anyone
the user invites to their tailnet could open it too, so a tailnet shared
with other people should limit who reaches this computer with Tailscale's
access controls.

## Setting it up

Walk the user through what is missing, one step at a time. `site.mjs
remote` says which step is missing when it fails.

1. **Install Tailscale on the computer that runs the site.** From
   [tailscale.com/download](https://tailscale.com/download): the Mac App
   Store or `brew install --cask tailscale` on a Mac, the installer on
   Windows, or the install script on Linux. Open it and sign in. A free
   personal account is enough.
2. **Install Tailscale on the phone**, from the App Store or Google Play,
   and sign in to the same account. Any other computer that should open the
   site does the same.
3. **Turn on HTTPS for the tailnet**, once. In the
   [admin console's DNS page](https://login.tailscale.com/admin/dns), turn
   on MagicDNS, then HTTPS Certificates. The first `site.mjs remote` may
   instead print a link that does this; the user opens it and it runs
   again. Turning HTTPS on publishes the computer's tailnet name, such as
   `desk.tail1234.ts.net`, in the public certificate logs. The name gives
   no access.
4. **Run `node scripts/site.mjs remote`** and have the user open the printed
   address on the phone and bookmark it.
5. **Keep the computer awake.** The site answers only while the computer
   runs. A Mac set to sleep when idle (System Settings, Energy), or a PC on a
   sleep timer (Power settings), stops the site when it sleeps. Each
   `site.mjs open` and `wait.mjs` starts it again after a restart.

The agent training the tab runs on that same computer. The user drives it
from the phone with whatever reaches that computer's sessions, such as
Claude Code's Remote Control.

When Tailscale is somewhere the skill cannot find it, set `TASTE_TAILSCALE`
to its command line.

## Without Tailscale

To judge on a phone on the same Wi-Fi, without setting anything up: run
`node scripts/site.mjs stop`, then `node scripts/server.mjs --host 0.0.0.0`
in the background, and give the user `http://<this computer's local
address>:<port>/`. Anyone on that network can answer rounds, so stop it
when they are done.
