# Monitor (template)

A small web app with no AI in it. It watches what it can (the device and, if you allow, the camera), keeps a timeline, shows your should / shouldn't lists, and syncs across devices. It's meant to be the base for a real monitor later.

No build step, no libraries. Plain HTML + JS modules.

## Files

```
index.html            the screen
style.css
src/main.js           wires everything together + draws
src/core.js           event bus: every sensor emits events into it
src/store.js          saved data (localStorage) + merge logic for sync
src/rules.js          EMPTY slot for the future monitor logic
src/sensors/activity.js   app visible/hidden, idle/active, online/offline
src/sensors/camera.js     motion + presence from pixel differences (no AI)
src/sync/gist.js      sync through one secret GitHub Gist
sw.js, manifest.json  installable app + works offline
test/                 unit tests (node) + browser test (playwright, fake webcam)
```

## Event

Everything is an event: `{ id, t, device, type, data }`, e.g. `camera.away`, `activity.idle`, `app.hidden`.

## Extending

**New sensor:** make a file in `src/sensors/` exporting an object `{ name, start(emit) }`. `start` calls `emit('mything.state', data)` whenever something changes and returns a stop function. Then in `main.js`: `startSensor(bus, mySensor())`. Add the file to `FILES` in `sw.js`.

**Monitor logic:** add a function to the array in `src/rules.js`. It gets `(event, state)` and returns a message string or `null`. The message shows as a banner.

**Other sync backend:** write an object with `pull()` and `push(state)` like `src/sync/gist.js` and swap it in `main.js`.

After changing files, bump `VERSION` in `sw.js` so installed copies update.

## Tests

```
npm test                      # logic
python3 test/browser_test.py  # real Chrome, fake webcam, PC + phone sizes
```

## Camera numbers

- `motion`: how much the picture changed since 1 second ago (0-255). 4 or more = moving.
- `vs empty seat`: how different the picture is from the saved empty-seat photo. 12 or more = someone there.

Thresholds are in `classify()` in `src/sensors/camera.js`. Lighting changes will throw them off; re-save the empty seat when the light changes.
