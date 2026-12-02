// assembl configurator kit: state.
// One store holds every choice. The rail writes to it, the model and the summary read from it, and the URL hash
// mirrors it so a configuration can be shared or reloaded. Nothing else keeps its own copy of a choice.

/** every control in a schema, flattened: [{ key, type, default, options | min/max/step, group }] */
export function controlsOf(schema) {
  const out = [];
  for (const group of schema.groups) for (const c of group.controls) out.push({ ...c, group: group.id });
  return out;
}

/** a value made safe for a control: an option that exists, or a number clamped to its range and snapped to its step */
export function coerce(control, raw) {
  if (control.type === 'range') {
    const n = Number(raw);
    if (!Number.isFinite(n)) return control.default;
    const step = control.step || 0.01;
    const snapped = Math.round((Math.min(control.max, Math.max(control.min, n)) - control.min) / step) * step + control.min;
    return Number(snapped.toFixed(decimals(step)));
  }
  const values = control.options.map((o) => o.value);
  return values.includes(raw) ? raw : control.default;
}

export function decimals(step) {
  const s = String(step);
  return s.includes('.') ? s.split('.')[1].length : 0;
}

/** the hash for a set of values, keys in schema order, e.g. "shape=rect&length=4.2&interior=white" */
export function encode(schema, values) {
  const p = new URLSearchParams();
  for (const c of controlsOf(schema)) {
    const v = values[c.key];
    p.set(c.key, c.type === 'range' ? Number(v).toFixed(decimals(c.step || 0.01)) : String(v));
  }
  return p.toString();
}

/** values from a hash (with or without "#"); anything missing or invalid falls back to the control's default */
export function decode(schema, hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const out = {};
  for (const c of controlsOf(schema)) out[c.key] = p.has(c.key) ? coerce(c, p.get(c.key)) : c.default;
  return out;
}

/**
 * createStore(schema, { hash: true }) -> { values, set(key, value), setMany(obj), subscribe(fn), encode() }
 * subscribe(fn) calls fn(values, changedKeys, meta) after every change. With hash on, the store reads the starting
 * values from location.hash, writes every change back with history.replaceState (so the back button is not flooded),
 * and follows hand edits of the hash.
 */
export function createStore(schema, { hash = true } = {}) {
  const controls = Object.fromEntries(controlsOf(schema).map((c) => [c.key, c]));
  let values = hash && typeof location !== 'undefined' ? decode(schema, location.hash) : decode(schema, '');
  const subs = new Set();

  function commit(changed, meta = {}) {
    if (!changed.length) return;
    if (hash && typeof history !== 'undefined') {
      const next = '#' + encode(schema, values);
      if (location.hash !== next) history.replaceState(null, '', next);
    }
    for (const fn of subs) fn(values, changed, meta);
  }

  function setMany(obj, meta) {
    const changed = [];
    const next = { ...values };
    for (const [k, raw] of Object.entries(obj)) {
      if (!controls[k]) continue;
      const v = coerce(controls[k], raw);
      if (next[k] !== v) { next[k] = v; changed.push(k); }
    }
    values = next;
    commit(changed, meta);
  }

  if (hash && typeof window !== 'undefined') {
    window.addEventListener('hashchange', () => setMany(decode(schema, location.hash), { source: 'hash' }));
  }

  return {
    get values() { return values; },
    control: (k) => controls[k],
    set: (k, v, meta) => setMany({ [k]: v }, meta),
    setMany,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    encode: () => encode(schema, values),
  };
}
