/* Example data, all invented, and an in-memory stand-in for saving. It is used when the page runs outside Claude.
   Nothing is stored: reload and it starts again. */
{
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = k => { const d = new Date(Date.now() - 6 * 3600000); d.setDate(d.getDate() + k); return iso(d); };
  const nextWeekday = w => { for (let k = 1; k < 8; k++) { const [y, m, d] = day(k).split('-').map(Number); if (new Date(y, m - 1, d).getDay() === w) return day(k); } };
  const steps = (...t) => t.map((x, i) => typeof x === 'string' ? { text: x, done: false } : { text: x[0], done: true });
  let n = 0;
  const items = new Map();
  const add = (list, group, title, o = {}) => {
    const id = 's' + (++n);
    const t = new Date(Date.now() - 86400000 * 3 - n * 60000).toISOString();
    items.set(id, { title, list, group, due: o.due ?? null, steps: o.steps || [], repeat: o.repeat ?? null, done: false, doneAt: null, createdAt: t, updatedAt: t, urgent: !!o.u });
  };
  const todo = (g, rows) => rows.forEach(r => typeof r === 'string' ? add('todo', g, r) : add('todo', g, r[0], r[1]));

  todo('study', [['Read chapter 3 on tides', { u: 1, due: day(0) }], ['Lighthouse essay', { u: 1, due: day(9), steps: steps(['Find three sources'], 'Rough plan', 'Write it up') }]]);
  todo('career', [['Send invoice to Harbour Cafe', { u: 1, due: day(0) }], ['Price list for spring', { due: day(12) }], 'New photos of the blue bowls', 'Ask Robin about the kiln']);
  todo('home', [['Water the ferns', { u: 1, due: day(0) }], ['Bleed the radiators', { due: day(5) }], 'Oil the garden gate', 'Label the spice jars']);
  todo('personal', [['Post the parcel to Aunt May', { u: 1, due: day(-1) }], ['Eye test', { due: day(8) }], 'Choose a frame for the map']);
  todo('buy', ['Beeswax', 'Garden twine', 'Teapot lid', 'Rain boots', 'Envelopes']);
  todo('plans', [['Kite festival', { due: day(16) }], 'Tidepool walk', 'Night at the observatory']);
  todo('learn', [['Finish the birdsong course', { due: day(20) }], 'Bookbinding', 'Semaphore', 'Whittling']);
  add('routine', null, 'Open the studio', { due: day(0), repeat: { every: 'day', interval: 1 }, steps: steps(['Kettle on'], 'Wedge the clay', 'Sweep') });
  add('routine', null, 'Wind down', { due: day(0), repeat: { every: 'day', interval: 1 }, steps: steps('Rinse the brushes', 'Ten pages') });
  add('routine', null, 'Feed the sourdough', { due: nextWeekday(6), repeat: { every: 'week', interval: 1, weekday: 6 } });
  add('waiting', null, 'Glaze samples from the supplier', { due: day(2) });

  const food = (text, kcal, p, c, f, fluid_ml = 0) => ({ id: 'f' + (++n), text, status: 'done', kcal, p, c, f, fluid_ml, assumptions: ['example number'], convo: [], source: 'estimate' });
  let macros = { v: 1, targets: { kcal: 2200, p: 120, c: 265, f: 73, water: 2500 }, water: [330, 250], foods: [],
    entries: [food('Porridge with pears', 380, 13, 62, 9), food('Lentil soup and bread', 520, 26, 78, 11), food('Oat latte', 130, 3, 16, 6, 240)] };

  const meta = { fromCache: false, hasPendingWrites: false };
  const copy = v => JSON.parse(JSON.stringify(v));
  const itemSubs = new Set(), macroSubs = new Set();
  const itemSnap = () => ({ metadata: meta, docs: [...items].map(([id, v]) => ({ id, data: () => copy(v) })) });
  const macroSnap = () => ({ metadata: meta, exists: true, data: () => copy(macros) });
  const tellItems = () => itemSubs.forEach(f => f(itemSnap()));
  const tellMacros = () => macroSubs.forEach(f => f(macroSnap()));
  const later = f => setTimeout(f, 0);
  const macroDoc = { set: async v => { macros = copy(v); tellMacros(); }, onSnapshot: f => { macroSubs.add(f); later(() => f(macroSnap())); return () => macroSubs.delete(f); } };
  const db = {
    collection: path => path === 'items' ? {
      doc: id => ({ set: async v => { items.set(id, copy(v)); tellItems(); }, delete: async () => { items.delete(id); tellItems(); } }),
      onSnapshot: f => { itemSubs.add(f); later(() => f(itemSnap())); return () => itemSubs.delete(f); },
    } : { doc: () => macroDoc },
    doc: () => ({ onSnapshot: f => { later(() => f({ metadata: meta, exists: false, data: () => null })); return () => {}; } }),
  };
  const sample = async () => { await new Promise(r => setTimeout(r, 1100)); return { text: '{"type":"log","name":"Example food","kcal":350,"p":20,"c":40,"f":11,"fluid_ml":0,"assumptions":["example number"],"source":"estimate"}' }; };
  sample.limits = async () => ({ images: true });
  window.DEMO = { db, sample, user: { id: async () => 'demo' } };
}
