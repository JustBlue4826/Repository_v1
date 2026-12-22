// activity.js — what the device itself can tell: is this app on screen,
// is anyone touching it, is it online. Emits only when something changes.

export function idleState(lastInput, now, idleMs) {
  return now - lastInput >= idleMs ? 'idle' : 'active';
}

export function activitySensor({ idleMs = 60_000 } = {}) {
  return {
    name: 'activity',
    start(emit) {
      let lastInput = Date.now();
      let current = 'active';
      const onInput = () => { lastInput = Date.now(); check(); };
      const check = () => {
        const s = idleState(lastInput, Date.now(), idleMs);
        if (s !== current) { current = s; emit('activity.' + s); }
      };
      const onVis = () => emit(document.hidden ? 'app.hidden' : 'app.visible');
      const onOnline = () => emit(navigator.onLine ? 'net.online' : 'net.offline');

      const inputs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
      inputs.forEach((ev) => addEventListener(ev, onInput, { passive: true }));
      document.addEventListener('visibilitychange', onVis);
      addEventListener('online', onOnline);
      addEventListener('offline', onOnline);
      const timer = setInterval(check, 5000);
      emit('app.opened');

      return () => {
        inputs.forEach((ev) => removeEventListener(ev, onInput));
        document.removeEventListener('visibilitychange', onVis);
        removeEventListener('online', onOnline);
        removeEventListener('offline', onOnline);
        clearInterval(timer);
      };
    },
  };
}
