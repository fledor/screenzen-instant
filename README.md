# screenzen-instant

ScreenZen's Firefox add-on waits until a page has fully loaded before it checks
whether the site is blocked. So you see the page for a second before the block
screen shows up. On Arc or Safari that doesn't happen, because the app checks
the URL directly.

This fixes it for Zen and other Firefox-based browsers. It asks the ScreenZen
app before the page loads and goes straight to the block screen if needed.
Everything else still works the way you set it up in ScreenZen: your blocked
sites, unlocks, timers.

Not affiliated with ScreenZen. There's no ScreenZen code in this repo. The build
script copies the add-on from your own ScreenZen app and adds `instant.js`.

## Build

You need macOS with ScreenZen installed.

```
./build.sh
```

This creates `build/screenzen-instant.xpi`.

## Install

1. In `about:config`, set `xpinstall.signatures.required` to `false`
2. In `about:addons`, turn off the original ScreenZen Blocker
3. Click the gear icon, pick "Install Add-on From File" and choose the `.xpi`

When ScreenZen updates, run `./build.sh` again and reinstall.

## How it works

Before a page loads, the add-on sends the URL to the ScreenZen app on
`ws://localhost:53412/websocket`, the same connection the original add-on uses.
The app answers in a few milliseconds. If the site is blocked, the page never
loads and you land on the block screen instead. Sites that change the URL
without reloading, like YouTube, get checked as soon as the URL changes.

If the ScreenZen app isn't running, pages just open normally.

## License

MIT, for the code in this repo.
