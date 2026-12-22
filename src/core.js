// core.js — the event bus. Everything in the app talks through this.
// An event is: { id, t (ms timestamp), device, type, data }

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function createBus(device) {
  const subs = new Set();
  return {
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    emit(type, data = {}) {
      const e = { id: uid(), t: Date.now(), device, type, data };
      subs.forEach((fn) => fn(e));
      return e;
    },
  };
}

// A sensor is a plain object: { name, start(emit) -> stop }.
// start may be async. emit(type, data) puts an event on the bus.
export function startSensor(bus, sensor) {
  const stop = Promise.resolve(sensor.start((type, data) => bus.emit(type, data)));
  return () => stop.then((fn) => fn && fn());
}
