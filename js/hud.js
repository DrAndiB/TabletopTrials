// The overlay during an event: one big number, the ladder (who is where, you in yellow), what to do, what just
// happened, and labels pinned to things in the room. Events call these; nothing here knows any rules.
import * as THREE from '../vendor/three.bundle.js';
import { clamp } from './util.js';

const TONE = { gold: '#ffc93c', green: '#7be495', red: '#ff8a65', white: '#ffffff', blue: '#8cc8ff' };

export class Hud {
  constructor(root, R) {
    this.root = root; this.R = R;
    const q = (s) => root.querySelector(s);
    this.numEl = q('#num'); this.subEl = q('#sub'); this.ladEl = q('#ladder'); this.sayEl = q('#say'); this.hintEl = q('#hint');
    this.tagEl = q('#tags'); this.gaugeEl = q('#gauge'); this.triesEl = q('#tries'); this.rushEl = q('#rush'); this.eventEl = q('#event-hud');
    this.comboEl = q('#combo');
    this.v = new THREE.Vector3();
    this.tags = new Map();
    this.clear();
  }
  visible(v) { this.root.classList.toggle('hidden', !v); }
  begin(competitors) {
    this.clear();
    this.rows = new Map();
    this.ladEl.innerHTML = '';
    for (const c of competitors) {
      const d = document.createElement('div');
      d.className = 'lad' + (c.human ? ' me' : '');
      d.innerHTML = `<img src="${c.flag}" alt="${c.name}"><b></b>`;
      this.ladEl.appendChild(d);
      this.rows.set(c.index, { d, b: d.querySelector('b'), text: null, k: null });
    }
    this.visible(true);
  }
  clear() {
    this._num = this._sub = this._hint = this._gauge = this._tries = this._combo = null; this._rush = -1;
    this.sayAt(null);
    this.numEl.textContent = ''; this.subEl.textContent = ''; this.sayEl.innerHTML = ''; this.ladEl.innerHTML = '';
    this.hintEl.classList.remove('on'); this.gaugeEl.classList.remove('on', 'needle'); this.triesEl.innerHTML = ''; this.eventEl.innerHTML = '';
    this.comboEl.classList.remove('on');
    this.rushEl.style.opacity = 0;
    this.rows = new Map();
    for (const t of this.tags.values()) t.d.remove();
    this.tags.clear();
  }
  num(text, sub = '') {
    if (text !== this._num) { this.numEl.textContent = text; this._num = text; }
    if (sub !== this._sub) { this.subEl.textContent = sub; this._sub = sub; }
  }
  // the big number jumps when something is added to it
  bump() { this.numEl.classList.remove('bump'); void this.numEl.offsetWidth; this.numEl.classList.add('bump'); }
  // rows: [{ c, text }] in order, first on top; turn: the index of whoever is throwing now, if they take turns
  ladder(rows, turn = null) {
    rows.forEach((x, k) => {
      const r = this.rows.get(x.c.index);
      if (!r) return;
      if (r.text !== x.text) { r.b.textContent = x.text; r.text = x.text; }
      r.d.classList.toggle('turn', x.c.index === turn);
      if (r.k !== k) {
        r.d.style.transform = `translateY(${k * 100}%)`;
        if (r.k != null && x.c.human && k < r.k) { r.d.classList.remove('up'); void r.d.offsetWidth; r.d.classList.add('up'); }
        r.k = k;
        r.d.classList.toggle('first', k === 0);
      }
    });
  }
  // a word in the middle: tone gold | green | red | white, big for the big ones
  say(text, tone = 'white', { big = false, dur = 0.9, sub = '' } = {}) {
    const d = document.createElement('div');
    d.className = 'say' + (big ? ' big' : '');
    d.style.setProperty('--c', TONE[tone] || tone);
    d.style.animationDuration = `${dur}s`;
    d.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    // never more than two words on top of each other
    while (this.sayEl.children.length > 1) this.sayEl.firstChild.remove();
    this.sayEl.appendChild(d);
    setTimeout(() => d.remove(), dur * 1000);
  }
  // where the words come up, as a share of the height (null: the usual place)
  sayAt(y = null) { if (y !== this._sayAt) { this._sayAt = y; this.sayEl.style.top = y == null ? '' : `${y * 100}%`; } }
  combo(n) {
    if (n === this._combo) return;
    this._combo = n;
    this.comboEl.classList.toggle('on', n > 1);
    if (n > 1) { this.comboEl.innerHTML = `<b>${n}</b> in a row`; this.comboEl.classList.remove('pop'); void this.comboEl.offsetWidth; this.comboEl.classList.add('pop'); }
  }
  // the pill at the bottom: a little animated finger and a few words. kind '' hides it.
  // kinds: tap, tap2, hold, release, slide, slidev, pull, rub, swipe
  hint(kind, text = '') {
    const key = `${kind}|${text}`;
    if (key === this._hint) return;
    this._hint = key;
    this.hintEl.classList.toggle('on', !!kind);
    if (kind) this.hintEl.innerHTML = `<span class="ph-g g-${kind}"><i></i><i></i></span><b>${text}</b>`;
  }
  // a bar under the hint: value 0..1, zone [a, b] is the good part
  // needle: a mark that wanders along the bar instead of a filling one, up under the big number
  // boost: a second, thin bar underneath, 0..1: how much of the top speed is there
  gauge(value, { zone = null, tone = 'gold', label = '', needle = false, boost = null } = {}) {
    if (value == null) { this.gaugeEl.classList.remove('on'); this._gauge = null; return; }
    if (this._gauge == null) this.gaugeEl.innerHTML = '<span></span><div><u></u><i></i></div><s><em>speed</em><q><b></b></q></s>';
    this.gaugeEl.classList.add('on'); this.gaugeEl.classList.toggle('needle', needle);
    const i = this.gaugeEl.querySelector('i'), u = this.gaugeEl.querySelector('u');
    const at = `${(clamp(value, 0, 1) * 100).toFixed(1)}%`; i.style.width = needle ? '' : at; i.style.left = needle ? at : ''; i.style.background = TONE[tone] || tone;
    u.style.display = zone ? '' : 'none';
    if (zone) { u.style.left = `${zone[0] * 100}%`; u.style.width = `${(zone[1] - zone[0]) * 100}%`; }
    const s = this.gaugeEl.querySelector('s'); s.style.display = boost == null ? 'none' : '';
    if (boost != null) { s.classList.toggle('full', boost >= 1); s.querySelector('b').style.width = `${(clamp(boost, 0, 1) * 100).toFixed(0)}%`; }
    const l = this.gaugeEl.querySelector('span');
    if (l.textContent !== label) l.textContent = label;
    this._gauge = 1;
  }
  // the attempts: ['done', 'now', ''] or texts
  tries(list) {
    const key = list.map((x) => `${x.s}${x.text || ''}`).join('|');
    if (key === this._tries) return;
    this._tries = key;
    this.triesEl.innerHTML = list.map((x) => `<span class="${x.s || ''}">${x.text || ''}</span>`).join('');
  }
  // speed lines at the edges of the screen, 0..1
  rush(v) {
    const k = Math.round(clamp(v, 0, 1) * 20) / 20;
    if (k === this._rush) return;
    this._rush = k; this.rushEl.style.opacity = k;
  }
  // a label pinned to a point in the room; html null removes it
  tag(key, html, x = 0, y = 0, z = 0, cls = '') {
    let t = this.tags.get(key);
    if (html == null) { if (t) { t.d.remove(); this.tags.delete(key); } return; }
    if (!t) { t = { d: document.createElement('div'), html: null }; this.tagEl.appendChild(t.d); this.tags.set(key, t); }
    if (t.html !== html || t.cls !== cls) { t.d.className = `tag ${cls}`; t.d.innerHTML = html; t.html = html; t.cls = cls; }
    const el = this.R.renderer.domElement;
    this.v.set(x, y, z).project(this.R.camera);
    const off = this.v.z > 1 || Math.abs(this.v.x) > 1.15 || Math.abs(this.v.y) > 1.15;
    t.d.style.display = off ? 'none' : '';
    if (!off) t.d.style.transform = `translate(${((this.v.x * 0.5 + 0.5) * el.clientWidth).toFixed(1)}px,${((-this.v.y * 0.5 + 0.5) * el.clientHeight).toFixed(1)}px) translate(-50%,-100%)`;
  }
}
