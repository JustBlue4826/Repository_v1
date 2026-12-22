// main.js — wires everything together and draws the screen.
import { createBus, startSensor } from './core.js';
import { createStore, deviceId } from './store.js';
import { activitySensor } from './sensors/activity.js';
import { cameraSensor, W, H } from './sensors/camera.js';
import { gistSync } from './sync/gist.js';
import { runRules } from './rules.js';

const $ = (id) => document.getElementById(id);
const device = deviceId();
const bus = createBus(device);
const store = createStore();

// --- every event: save it, update "now", check rules ---
const now = {};
bus.on((e) => {
  const [group, value] = e.type.split('.');
  now[group] = value;
  store.addEvent(e);
  const msg = runRules(e, store.get());
  if (msg) { $('banner').textContent = msg; $('banner').hidden = false; }
});

startSensor(bus, activitySensor());

// --- camera: off until you press the button ---
const preview = $('preview').getContext('2d');
let stopCamera = null;
const camera = cameraSensor({
  onFrame({ motion, bgDiff, gray }) {
    $('camNumbers').textContent =
      `motion ${motion.toFixed(1)} · vs empty seat ${bgDiff == null ? '—' : bgDiff.toFixed(1)}`;
    const img = preview.createImageData(W, H);
    gray.forEach((v, i) => img.data.set([v, v, v, 255], i * 4));
    preview.putImageData(img, 0, 0);
  },
});
$('camToggle').onclick = () => {
  if (stopCamera) { stopCamera(); stopCamera = null; $('camToggle').textContent = 'Turn camera on'; return; }
  stopCamera = startSensor(bus, camera);
  $('camToggle').textContent = 'Turn camera off';
};
$('camCalibrate').onclick = () => camera.calibrate();

// --- should / shouldn't ---
const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
$('saveLists').onclick = () => {
  store.setLists(lines($('should').value), lines($('shouldnt').value));
  bus.emit('lists.saved');
};

// --- sync ---
let sync = null;
function setupSync() {
  const token = localStorage.getItem('monitor.token');
  if (!token) { sync = null; $('syncStatus').textContent = 'off'; return; }
  sync = gistSync({
    token,
    gistId: localStorage.getItem('monitor.gist'),
    onGistId: (id) => { localStorage.setItem('monitor.gist', id); $('gistId').value = id; },
  });
}
async function syncNow() {
  if (!sync) return;
  try {
    const remote = await sync.pull();
    if (remote) store.merge(remote);
    await sync.push(store.get());
    $('syncStatus').textContent = 'synced ' + new Date().toLocaleTimeString();
  } catch (err) { $('syncStatus').textContent = String(err.message); }
}
$('saveSync').onclick = () => {
  localStorage.setItem('monitor.token', $('token').value.trim());
  if ($('gistId').value.trim()) localStorage.setItem('monitor.gist', $('gistId').value.trim());
  setupSync(); syncNow();
};
$('syncNow').onclick = syncNow;
$('gistId').value = localStorage.getItem('monitor.gist') || '';
setupSync(); syncNow();
setInterval(syncNow, 60_000);

// --- drawing ---
const fmt = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function render(state) {
  const { should, shouldnt } = state.lists;
  if (document.activeElement !== $('should')) $('should').value = should.join('\n');
  if (document.activeElement !== $('shouldnt')) $('shouldnt').value = shouldnt.join('\n');
  $('now').textContent = Object.entries(now).map(([k, v]) => `${k}: ${v}`).join('   ') || '—';
  const onlyMine = $('onlyMine').checked;
  $('timeline').innerHTML = state.events
    .filter((e) => !onlyMine || e.device === device)
    .slice(-150).reverse()
    .map((e) => `<li><time>${fmt(e.t)}</time> <b>${e.type}</b> <small>${e.device}</small></li>`)
    .join('');
}
store.onChange(render);
$('onlyMine').onchange = () => render(store.get());
$('device').textContent = device;
render(store.get());

// installable + works offline
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
