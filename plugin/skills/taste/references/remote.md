# Using the site from anywhere

By default the training site is only on the computer that runs it, at
`http://127.0.0.1:<port>/`. Keep it that way unless the user asks to use it
remotely: from their phone, or from another computer. Then serve it at a
hostname on their own domain through a Cloudflare Tunnel, with Cloudflare
Access letting only them through:

```bash
node scripts/site.mjs remote --hostname taste.example.com   # the first time
node scripts/site.mjs remote                                # after that
node scripts/site.mjs remote off                            # back to local only
```

Once on, it stays on until turned off, across restarts of the site and of
the computer. `site.mjs open` and `site.mjs list` then print each tab's
remote address beside its local one; give the user the remote one. Turn it
off when the user says they are back or no longer need it.

The computer has to be on and awake for the site to answer. The agent
training the tab runs on that same computer, and the user drives it from
their phone with whatever reaches that computer's sessions.

## Who can open it

Only the email addresses the Access policy allows. The site itself stays on
`127.0.0.1`, where nothing else on the network reaches it, and the tunnel
connects out to Cloudflare, so no port is opened on the computer or the
router. Anyone else opening the address gets Cloudflare's sign-in page and
never reaches the site.

`site.mjs remote` checks this every time it turns on: when the address
answers without asking for a sign-in, it stops the tunnel again and says
so, so the site is never left open to the internet.

## Setting it up

Done once for each person; a second computer needs only steps 2 and 3. Walk
the user through what is missing, one step at a time. `site.mjs remote` says
which step is missing when it fails.

1. **A domain on Cloudflare.** The user needs a domain whose DNS Cloudflare
   runs. One they own can be added to a free Cloudflare account by
   switching its nameservers to Cloudflare's; or they can buy one through
   Cloudflare Registrar, at cost. The site gets a hostname under it, such
   as `taste.example.com`.
2. **Install cloudflared** on the computer that runs the site:
   `brew install cloudflared` on a Mac, the installer from
   [Cloudflare's downloads page](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
   on Windows, or the package for the Linux distribution.
3. **Log this computer in:** run `cloudflared tunnel login`. It opens a
   browser where the user signs in to Cloudflare and picks the domain.
4. **Turn on Zero Trust**, once: in the Cloudflare dashboard, open Zero
   Trust, choose a team name, and choose the Free plan. Cloudflare asks for
   payment details even on the Free plan and does not charge them.
5. **Choose how the user signs in.** In Zero Trust, Integrations, Identity
   providers, add One-time PIN (a code sent to their email), or Google to
   sign in with a Google account.
6. **Protect the hostname with Access.** In Zero Trust, Access,
   Applications, create a self-hosted application for the hostname from
   step 1. Give it one policy: Allow, where the user's email address is
   the only one included. Set the session duration to one month, so a
   phone does not have to sign in again each day.
7. **Run `node scripts/site.mjs remote --hostname <hostname>`.** It creates
   a tunnel named `taste` and points the hostname at it, then waits until
   the address asks for a sign-in. Have the user open the address it
   prints on their phone, sign in, and bookmark it.

When cloudflared is somewhere the skill cannot find it, set
`TASTE_CLOUDFLARED` to its command line. What cloudflared prints is in
`remote.log`, beside the library pointer in `~/.config/taste/`.
