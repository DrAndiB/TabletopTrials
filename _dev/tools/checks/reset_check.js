// What is left over from an earlier go after "Start again"? Compares a fresh start with starts after some seconds of play.
(async () => {
  const { game, EVENTS } = __tt, out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const snap = (ev) => {
    const S = {}, seen = new Set();
    const go = (o, path, d) => {
      if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
      if (o.isObject3D || o.isMaterial || o.isTexture || o.isBufferGeometry || o instanceof Element || ArrayBuffer.isView(o)) return;
      for (const k of Object.keys(o)) {
        if (['ctx', 'r', 'fig', 'c', 'cam', 'kit', 'M', 'tmp', 'particles', 'v3', 'm4', 'col'].includes(k)) continue;
        const v = o[k], p = path ? `${path}.${k}` : k;
        if (v === null || ['number', 'boolean', 'string', 'undefined'].includes(typeof v)) S[p] = typeof v === 'number' ? +v.toFixed(4) : v;
        else if (d < 3) { if (Array.isArray(v)) S[`${p}.length`] = v.length; go(v, p, d + 1); }
      }
    };
    go(ev, '', 0); return S;
  };
  const keep = game.onEventEnd; game.onEventEnd = () => {};
  for (const e of EVENTS) {
    __tt.startEvent(e.id);
    for (let i = 0; i < 400 && !(__tt.screen() === 'card' && document.querySelector('#card-go')); i++) await wait(50);
    game.start();
    game.retry({ lv: 1, seed: 5 }); const a = snap(game.ev), left = new Map();
    for (const sec of [2, 6, 11, 17, 23, 30, 45]) {
      game.retry({ lv: 1, seed: 77 });
      const c = CTL(), st = {}, t0 = game.time;
      while (game.time - t0 < sec) game.simulate(1 / 20, () => { c.tick(); BOT[e.id](game.ev, c, st, 0.06); }, true);
      if (c.down) c.release();
      game.retry({ lv: 1, seed: 5 }); const b = snap(game.ev);
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k] && !(Number.isNaN(a[k]) && Number.isNaN(b[k]))) { const q = k.replace(/\.\d+/g, '[]'); if (!left.has(q)) left.set(q, `${q}: ${a[k]} -> ${b[k]}`); }
    }
    out.push(`== ${e.id}: ${[...left.values()].join(' | ') || 'clean'}`);
  }
  game.onEventEnd = keep;
  return out;
})()
