// Boot, the menus, and the three ways to play: the Games (five events, points, a podium), single events
// (bronze, silver and gold rounds) and Together (one phone, taking turns).
import { GameRenderer } from './render.js';
import { Perf } from './perf.js';
import { Stick } from './stick.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { EVENTS, eventById, eventIcon } from './events/index.js';
import { COUNTRIES, countryByCode } from './data/countries.js';
import { flagURL } from './flags.js';
import { hapticsOn, setHaptics } from './haptics.js';
import { save, store, coinCount, offerBest, lostGoes, noteLost, gamesName, gamesLv, HATS } from './save.js';
import { addGo, addError, logText, logCount, clearLog } from './log.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
// Running inside the Android app (Capacitor): no fullscreen button, the system back button drives the
// menus (window.__ttBack below) and the screen orientation can be picked in the options.
const IN_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const CAN_TOUCH = IN_APP || matchMedia('(any-pointer: coarse)').matches;
document.documentElement.classList.toggle('in-app', IN_APP);
document.documentElement.classList.toggle('can-touch', CAN_TOUCH);
const ORD = ['1st', '2nd', '3rd', '4th'], POINTS = [10, 7, 5, 3];
const TIERS = ['bronze', 'silver', 'gold'], TIER_NAME = ['Bronze', 'Silver', 'Gold'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wins = (name) => `${name} win${/s$/.test(name) ? '' : 's'}`;
const S = save();

// ---------- engine ----------
let quality = params.get('quality') || S.quality;
const R = new GameRenderer($('#game'), quality === 'auto' ? 'medium' : quality);
if (quality === 'auto') R.setQuality(Perf.autoTier(R));
const stick = new Stick($('#stick')), sound = new Sound(), hud = new Hud($('#hud'), R);
const game = new Game(R, stick, sound, hud);
const perf = new Perf(R, { onTierChange: (q) => R.setQuality(q) });
perf.setAuto(quality === 'auto');
perf.cap = params.get('fps') !== 'max';
if (params.get('debug')) perf.toggleOverlay(true);
sound.musicOn = S.music;

let screen = 'boot', warming = false, lastT = performance.now(), run = null, busy = false;
function show(name) {
  screen = name;
  for (const el of $$('.screen')) el.classList.toggle('active', el.id === 'screen-' + name);
  document.body.dataset.screen = name;
}

// ---------- competitors ----------
let number = 1;
function competitor(code, extra = {}) {
  const c = countryByCode(code);
  return { code: c.code, name: c.name, paint: c.paint, seed: (c.code.charCodeAt(0) * 31 + c.code.charCodeAt(1)) * 7 + 1, number: (number++ % 9) + 1, hat: 'none', skill: 0, flag: flagURL(c.code, 72), ...extra };
}
const meAs = (code = S.code) => competitor(code, { hat: S.hat, number: 1 });
const SKILLS = [0.5, 0, -0.5];
function nations(n, not = []) {
  const pool = COUNTRIES.map((c) => c.code).filter((c) => !not.includes(c)), out = [];
  while (out.length < n) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  number = 1;
  return out.map((c, k) => competitor(c, { skill: SKILLS[k] ?? 0 }));
}

// ---------- home ----------
const coin = (kind, cls = '') => `<span class="coin ${kind || 'none'} ${cls}"></span>`;
function renderHome() {
  $('#games-name').textContent = gamesName(S.level);
  $('#coin-count').textContent = `${coinCount()} of ${EVENTS.length * 3} coins`;
  $('#btn-flag').style.backgroundImage = `url(${flagURL(S.code, 152)})`;
  $('#btn-sound').textContent = sound.muted ? '🔇' : '🔊';
  renderHat(HATS.findIndex((h) => h.id === S.hat));
}
let hatI = 0;
function renderHat(i) {
  hatI = (i + HATS.length) % HATS.length;
  const h = HATS[hatI], open = coinCount() >= h.need;
  $('#hat-name').innerHTML = open ? h.name : `${h.name}<br><i>at ${h.need} coin${h.need === 1 ? '' : 's'}</i>`;
  const fig = game.state === 'attract' && game.ev?.me?.fig;
  if (fig) fig.setHat(h.id);
  if (open && S.hat !== h.id) { S.hat = h.id; store(); }
}

async function home() {
  if (busy) return;
  run = null;
  hud.visible(false);
  if (game.state !== 'attract' || game.competitors.find((c) => c.human)?.code !== S.code) {
    busy = true;
    if (screen !== 'boot') { $('#boot').classList.remove('done'); show('loading'); }
    await wait(30);
    await game.load(EVENTS[0], meAs(), nations(3, [S.code]), { attract: true, seed: 3 });
    await warmUp();
    busy = false;
    $('#boot').classList.add('done');
  }
  show('home'); renderHome();
  sound.startMusic();
}
async function warmUp() {
  warming = true;
  try { await R.warmUp(); } catch (e) { console.warn('warm-up skipped', e); }
  warming = false;
  lastT = performance.now();
  perf.resetWindow();
}

// ---------- starting ----------
function startGames() {
  // five events out of a bag that is refilled when it runs low, so nothing comes twice in a row; summer and
  // winter take turns
  const order = [];
  for (let k = 0; k < 5; k++) {
    const season = (k + S.level) % 2 ? 'Summer' : 'Winter';
    const fits = (e) => e.season === season && !order.includes(e.id);
    let pool = EVENTS.filter((e) => fits(e) && !S.bag.includes(e.id));
    if (!pool.length) { S.bag = S.bag.filter((id) => eventById(id).season !== season); pool = EVENTS.filter(fits); }
    if (!pool.length) pool = EVENTS;
    // the very first event is the one that explains itself
    const e = !k && !Object.keys(S.best).length && !coinCount() && S.level === 1 ? EVENTS[0] : pool[Math.floor(Math.random() * pool.length)];
    order.push(e.id); S.bag.push(e.id);
  }
  store();
  const me = meAs(), rivals = nations(3, [S.code]);
  // one rival is good at everything, one comes into their own in summer and one in winter
  rivals.forEach((c, k) => { c.base = k ? -0.2 : 0.5; c.likes = [null, 'Summer', 'Winter'][k]; });
  run = { mode: 'games', events: order, i: 0, me, rivals, lv: gamesLv(S.level), points: new Map([me, ...rivals].map((c) => [c.code, 0])), again: 1, fails: 0 };
  loadEvent();
}
function startEvent(id) {
  run = { mode: 'event', events: [id], i: 0, me: meAs(), rivals: nations(3, [S.code]), fails: 0 };
  setTier();
  run.fails = Math.min(6, lostGoes(id, run.tier));
  loadEvent();
}
// the next round to win: bronze 0, silver 1, gold 2, and 3 for the champions
function setTier() { run.tier = Math.min(3, S.coins[run.events[0]] || 0); run.lv = run.tier; }
function startParty() {
  const ids = EVENTS.map((e) => e.id).sort(() => Math.random() - 0.5).slice(0, S.partyN);
  run = { mode: 'party', events: ids, i: 0, p: 0, lv: 0.6, marks: [], points: S.party.map(() => 0), fails: 0 };
  loadEvent();
}

// ---------- an event ----------
function partyName(k) {
  const P = S.party, n = countryByCode(P[k].code).name, same = P.slice(0, k).filter((o) => o.code === P[k].code).length;
  return same ? `${n} ${same + 1}` : n;
}
// whoever has already had a go runs along at their own mark; other nations fill the empty lanes. Where everybody takes
// turns in the same game (def.shared), the whole family plays it together and nobody else
function partyCast(def) {
  const P = S.party;
  if (def.shared) {
    const all = P.map((p, k) => competitor(p.code, { hat: k ? 'none' : S.hat, number: k + 1, name: partyName(k), hand: true, easy: !!p.easy }));
    run.me = all[0]; run.rivals = all.slice(1);
    return;
  }
  run.fill = run.fill || nations(3, P.map((x) => x.code));
  run.me = competitor(P[run.p].code, { hat: run.p === 0 ? S.hat : 'none', number: run.p + 1, name: partyName(run.p) });
  const played = run.marks.map((m, k) => (m.dnf ? null : competitor(P[k].code, { number: k + 1, name: partyName(k), mark: m.value }))).filter(Boolean);
  run.rivals = [...played, ...run.fill].slice(0, 3);
}

function card(def, ready) {
  const n = run.events.length, party = run.mode === 'party', later = party && run.p > 0;
  $('#card-kicker').textContent = run.mode === 'games' ? `${gamesName(S.level)} · ${run.i + 1} of ${n}` : party ? `Event ${run.i + 1} of ${n}` : run.tier < 3 ? `${TIER_NAME[run.tier]} round` : 'Champions\' round';
  $('#card-icon').innerHTML = later ? `<img src="${flagURL(run.me.code, 200)}" alt="" style="height:64px;border:3px solid #1f1a17;border-radius:10px">` : eventIcon(def.id);
  $('#card-title').textContent = later ? run.me.name : def.name;
  $('#card-goal').textContent = party && def.shared ? 'Everybody throws in turn: pass the phone round' : party ? (later ? `Your go at the ${def.name.toLowerCase()}` : `${run.me.name} first`) : def.goal;
  $('#card-how').innerHTML = def.how.map((h) => `<div class="how"><span class="ph-g g-${h.g}"><i></i><i></i></span><span>${h.text}</span></div>`).join('');
  const top = ready && !party && [...game.ev.ctx.rivals].sort((a, b) => (a.value != null && b.value != null && a.value !== b.value ? (a.value - b.value) * (def.better === 'lower' ? 1 : -1) : (b.skill || 0) - (a.skill || 0)))[0];
  $('#card-rival').innerHTML = top ? `<img src="${top.flag}" alt="">The one to beat: ${top.name}` : '&nbsp;';
  $('#card-foot').innerHTML = ready ? '<button class="btn big yellow" id="card-go">Go!</button>' : '<div class="dots"><i></i><i></i><i></i></div>';
}
let cardReady = false;
async function loadEvent() {
  if (busy) return;
  busy = true;
  const mine = run, def = eventById(run.events[run.i]);
  if (run.mode === 'party') partyCast(def);
  if (run.mode === 'games') for (const c of run.rivals) c.skill = c.base + (c.likes === def.season ? 1.1 : 0);
  cardReady = false; run.nth = 0;
  $('#confetti').innerHTML = '';
  hud.visible(false); sound.stopMusic(0.5);
  card(def, false);
  $('#screen-card').classList.add('solid');
  show('card');
  await wait(60);
  await game.load(def, run.me, run.rivals, { lv: levelNow(), seed: (Math.random() * 1e6) | 0, easy: run.mode === 'party' ? !!S.party[run.p].easy : S.easy });
  await warmUp();
  busy = false;
  if (run !== mine) { home(); return; }
  $('#screen-card').classList.remove('solid');
  cardReady = true;
  card(def, true);
}
// after two lost goes at the same round the rivals quietly ease off, a little more every time
const levelNow = () => Math.max(-0.4, run.lv - Math.min(0.6, Math.max(0, run.fails - 1) * 0.2));
function go() {
  if (screen !== 'card' || !cardReady) return;
  sound.ensure(); sound.click();
  show('none');
  game.start();
  lastT = performance.now();
}
function again() {
  show('none');
  $('#confetti').innerHTML = '';
  if (run.mode === 'event') setTier();
  game.retry({ lv: levelNow(), seed: (Math.random() * 1e6) | 0 });
  lastT = performance.now();
}

function rank(def, results, competitors) {
  const key = (r) => (r.dnf || r.value == null ? Infinity : def.better === 'lower' ? r.value : -r.value);
  const rows = results.map((r, i) => ({ ...r, c: competitors[i] })).sort((a, b) => key(a) - key(b) || (a.c.human ? -1 : 1));
  let place = 0;
  rows.forEach((r, k) => { if (k && key(r) !== key(rows[k - 1])) place = k; r.place = place; });
  return rows;
}

game.onEventEnd = ({ def, results, competitors }) => {
  const rows = rank(def, results, competitors), mine = rows.find((r) => r.c.human);
  const record = !mine.dnf && run.mode !== 'party' && !S.easy && offerBest(def, mine.value, mine.text);
  const now = (run.last = { def, rows, mine, record });
  logGo('done', { text: mine.text, place: mine.place, best: rows.filter((r) => !r.c.human).map((r) => r.text).join(' '), record });
  setTimeout(() => { if (run && run.last === now) showResult(); }, (def.resultsDelay ?? 0.35) * 1000);
};

// a line in the game log for the go that is over, or was given up
function logGo(end, more = {}) {
  const k = game.track;
  if (!k || !run) return;
  game.track = null;
  run.nth = (run.nth || 0) + 1;
  const words = [...k.words].map(([w, n]) => (n > 1 ? `${n}x ${w}` : w)).join(', ');
  addGo({
    id: game.def.id, mode: run.mode, lv: +game.ev.ctx.lv.toFixed(2), easy: !!game.ev.ctx.easy, nth: run.nth, end,
    sec: Math.round(game.time), pauses: k.pauses, feel: k.feel, words, jots: k.jots,
    fps: k.frames > 30 ? Math.round((k.frames * 1000) / k.ms) : 0, slow: k.slow, q: R.qualityName, ...more,
  });
}

const row = (r, extra = '') => `<div class="row${r.c.human ? ' me' : ''}"><span class="p">${r.place + 1}</span><img src="${r.c.flag}" alt=""><span>${r.c.name}</span><span>${r.text}</span>${extra || '<span></span>'}</div>`;
function buttons(list) {
  const box = $('#res-buttons');
  box.innerHTML = '';
  list.forEach((b, k) => {
    const el = document.createElement('button');
    el.className = 'btn' + (k === 0 ? ' yellow' : '');
    el.innerHTML = b.text;
    el.onclick = () => { sound.click(); b.fn(); };
    if (k === 0) el.id = 'res-main';
    box.appendChild(el);
  });
}
function showResult() {
  const { def, rows, mine, record } = run.last;
  hud.visible(false); stick.enable(false);
  if (run.mode === 'party') { partyResult(); return; }
  const won = mine.place === 0 && !mine.dnf, winner = rows[0], before = coinCount();
  $('#res-coin').innerHTML = '';
  let title = won ? 'You win!' : `${ORD[mine.place]} place`, line = mine.sub || '';
  if (run.mode === 'event') {
    $('#res-kicker').textContent = `${def.name} · ${run.tier < 3 ? TIER_NAME[run.tier] : 'Champions\''} round`;
    if (won) {
      run.fails = 0; noteLost(def.id, run.tier, 0);
      if (run.tier < 3) {
        S.coins[def.id] = run.tier + 1; store();
        title = `${TIER_NAME[run.tier]} coin!`;
        $('#res-coin').innerHTML = coin(TIERS[run.tier], 'huge');
        setTimeout(() => sound.slam(true), 180);
      } else title = 'Champion!';
      confetti();
    } else { noteLost(def.id, run.tier, ++run.fails); if (!line) line = `${wins(winner.c.name).replace('win', 'won').replace('wons', 'won')} with ${winner.text}`; }
    $('#res-list').innerHTML = rows.map((r) => row(r)).join('');
    const tier = S.coins[def.id] || 0;
    buttons([{ text: !won ? 'Again' : tier < 3 ? `On to ${TIER_NAME[tier].toLowerCase()}` : 'Play on', fn: again }, { text: 'Events', fn: events }]);
  } else {
    $('#res-kicker').textContent = `${gamesName(S.level)} · ${def.name}`;
    if (mine.place < 3) { $('#res-coin').innerHTML = coin(TIERS[2 - mine.place], 'huge'); setTimeout(() => sound.slam(won), 180); }
    const total = new Map(run.points);
    for (const r of rows) total.set(r.c.code, total.get(r.c.code) + POINTS[r.place]);
    $('#res-list').innerHTML = rows.map((r) => row({ ...r, text: String(r.text).replace(' points', '') }, `<span><em>${total.get(r.c.code)}</em> <span class="pts">+${POINTS[r.place]}</span></span>`)).join('');
    const last = run.i >= run.events.length - 1;
    const list = [{ text: last ? 'The podium' : 'Next event', fn: () => { run.points = total; if (last) podium(); else { run.i++; loadEvent(); } } }];
    if (run.again > 0 && mine.place > 0) list.push({ text: 'Second try<small>one per Games</small>', fn: () => { run.again--; again(); } });
    buttons(list);
  }
  $('#res-title').textContent = title;
  $('#res-line').innerHTML = `${line}${record ? '<br><span class="badge">Your best ever</span>' : ''}`;
  newHat(before);
  show('result');
  sound.result(mine.dnf ? 3 : mine.place, record);
}
// a new hat? say so on the result card, and put it on
function newHat(before) {
  const now = coinCount(), h = HATS.find((x) => x.need > before && x.need <= now);
  if (!h) return;
  $('#res-line').insertAdjacentHTML('beforeend', `<br><span class="badge" style="background:#8a55c9">New hat: ${h.name}!</span>`);
  S.hat = h.id; store();
  run.me.hat = h.id;
  const fig = game.ev?.me?.fig || game.ev?.figOf?.();
  fig?.setHat(h.id);
}

// the end of the Games: the top three on a podium in the last event's room
async function podium() {
  const mine = run;
  const all = [run.me, ...run.rivals].map((c) => ({ c, pts: run.points.get(c.code) })).sort((a, b) => b.pts - a.pts || (a.c === mine.me ? -1 : 1));
  const place = all.findIndex((x) => x.c === run.me), won = place === 0, name = gamesName(S.level), short = all[0].pts - all[place].pts;
  show('none');
  confetti(all[0].c.paint);
  if (won) { S.level++; S.wins++; store(); }
  await game.ceremony(all.slice(0, 3).map((x, k) => ({ c: x.c, place: k, medal: TIERS[2 - k], slot: k })), won ? 'You win the Games!' : wins(all[0].c.name), name);
  if (run !== mine) return;
  $('#res-kicker').textContent = name;
  $('#res-coin').innerHTML = place < 3 ? coin(TIERS[2 - place], 'huge') : '';
  $('#res-title').textContent = won ? 'Champions!' : `${ORD[place]} overall`;
  $('#res-line').textContent = won ? `Next: ${gamesName(S.level)}, with stronger rivals` : short <= 4 ? `Only ${short} point${short === 1 ? '' : 's'} short. So close!` : `Win these to open ${gamesName(S.level + 1)}`;
  $('#res-list').innerHTML = all.map((x, k) => row({ c: { ...x.c, human: x.c === run.me }, place: k, text: `${x.pts} points` })).join('');
  buttons([{ text: won ? 'Next Games' : 'Try again', fn: startGames }, { text: 'Home', fn: home }]);
  show('result');
}

// ---------- together ----------
function partyResult() {
  const { def, mine } = run.last, n = S.party.length;
  if (def.shared) run.marks = S.party.map((_, k) => { const r = run.last.rows.find((x) => x.c.number === k + 1); return { value: r.value, text: r.text, dnf: r.dnf }; });
  else run.marks.push({ value: mine.dnf ? null : mine.value, text: mine.text, dnf: mine.dnf });
  $('#res-coin').innerHTML = '';
  const c = S.party.map((p, k) => ({ ...competitor(p.code), name: partyName(k), k }));
  const rows = rank(def, run.marks, c);
  $('#res-kicker').textContent = def.name;
  $('#res-line').textContent = '';
  if (run.marks.length < n) {
    $('#res-title').textContent = mine.text;
    $('#res-line').textContent = mine.sub || '';
    $('#res-list').innerHTML = rows.map((r) => row({ ...r, c: { ...r.c, human: r.c.k === run.p } })).join('');
    run.p = run.marks.length;
    buttons([{ text: `Pass it to ${partyName(run.p)}`, fn: loadEvent }]);
  } else {
    rows.forEach((r) => { run.points[r.c.k] += POINTS[r.place]; });
    const last = run.i >= run.events.length - 1;
    $('#res-title').textContent = `${wins(rows[0].c.name)}!`;
    $('#res-list').innerHTML = rows.map((r) => row(r, `<span><em>${run.points[r.c.k]}</em> <span class="pts">+${POINTS[r.place]}</span></span>`)).join('');
    buttons([{ text: last ? 'The podium' : 'Next event', fn: last ? partyPodium : () => { run.i++; run.p = 0; run.marks = []; run.fill = null; loadEvent(); } }]);
    sound.result(0);
  }
  show('result');
}
async function partyPodium() {
  const mine = run;
  const all = S.party.map((p, k) => ({ c: competitor(p.code, { name: partyName(k), number: k + 1, hat: k === 0 ? S.hat : 'none' }), pts: run.points[k] })).sort((a, b) => b.pts - a.pts);
  show('none'); confetti(all[0].c.paint);
  await game.ceremony(all.slice(0, 3).map((x, k) => ({ c: x.c, place: k, medal: TIERS[2 - k], slot: k })), `${wins(all[0].c.name)}!`, `${all[0].pts} points`);
  if (run !== mine) return;
  $('#res-kicker').textContent = 'Together'; $('#res-coin').innerHTML = coin('gold', 'huge');
  $('#res-title').textContent = `${wins(all[0].c.name)}!`; $('#res-line').textContent = '';
  $('#res-list').innerHTML = all.map((x, k) => row({ c: x.c, place: k, text: `${x.pts} points` })).join('');
  buttons([{ text: 'Once more', fn: startParty }, { text: 'Home', fn: home }]);
  show('result');
}
function renderParty() {
  const box = $('#party-list');
  box.innerHTML = '';
  S.party.forEach((p, k) => {
    const d = document.createElement('div');
    d.className = 'member';
    d.innerHTML = `<button class="flag-btn" style="background-image:url(${flagURL(p.code, 152)})" aria-label="Country"></button><span>${partyName(k)}</span><label><input type="checkbox" ${p.easy ? 'checked' : ''}>easy</label><button class="x" aria-label="Remove" ${S.party.length < 3 ? 'style="visibility:hidden"' : ''}>✕</button>`;
    d.querySelector('.flag-btn').onclick = () => { sound.click(); country((code) => { p.code = code; store(); renderParty(); show('party'); }, p.code, 'party'); };
    d.querySelector('input').onchange = (e) => { p.easy = e.target.checked; store(); };
    d.querySelector('.x').onclick = () => { sound.click(); S.party.splice(k, 1); store(); renderParty(); };
    box.appendChild(d);
  });
  $('#party-add').style.display = S.party.length >= 4 ? 'none' : '';
  for (const b of $$('#party-n button')) b.classList.toggle('on', +b.dataset.n === S.partyN);
}
$('#party-add').onclick = () => {
  sound.click();
  const used = S.party.map((p) => p.code);
  S.party.push({ code: ['FR', 'BE', 'IT', 'ES', 'LU', 'DE'].find((c) => !used.includes(c)) || 'FR', easy: false });
  store(); renderParty();
};
for (const b of $$('#party-n button')) b.onclick = () => { sound.click(); S.partyN = +b.dataset.n; store(); renderParty(); };

// ---------- events, country, options ----------
function events() { run = null; hud.visible(false); sound.startMusic(); renderEvents(); show('events'); }
function renderEvents() {
  $('#ev-total').textContent = `${coinCount()} / ${EVENTS.length * 3}`;
  const g = $('#event-grid');
  g.innerHTML = '';
  let season = null;
  for (const ev of EVENTS) {
    if (ev.season !== season) { season = ev.season; g.insertAdjacentHTML('beforeend', `<h3>${season}</h3>`); }
    const n = S.coins[ev.id] || 0, b = document.createElement('button'), fresh = !n && !S.best[ev.id] && coinCount() > 0;
    b.className = 'event-card' + (n >= 3 ? ' full' : '');
    b.innerHTML = `${fresh ? '<em>new</em>' : ''}${eventIcon(ev.id)}<b>${ev.name}</b><span class="coins">${TIERS.map((t, k) => coin(k < n ? t : '')).join('')}</span><span class="best">${S.best[ev.id] ? `best ${S.best[ev.id].text}` : ''}</span>`;
    b.onclick = () => { sound.ensure(); sound.click(); startEvent(ev.id); };
    g.appendChild(b);
  }
}
let countryBack = 'home';
function country(pick, now, from) {
  countryBack = from;
  const g = $('#country-grid');
  g.innerHTML = '';
  for (const c of COUNTRIES) {
    const b = document.createElement('button');
    b.className = 'country' + (c.code === now ? ' on' : '');
    b.innerHTML = `<img src="${flagURL(c.code, 96)}" alt="">${c.name}`;
    b.onclick = () => { sound.pick(); pick(c.code); };
    g.appendChild(b);
  }
  show('country');
}
function renderOptions() {
  const now = { easy: S.easy, music: S.music, haptics: hapticsOn(), quality: S.quality, orient: S.orient };
  for (const seg of $$('[data-opt]')) for (const b of seg.children) b.classList.toggle('on', String(now[seg.dataset.opt]) === b.dataset.v);
  renderLog();
}

// ---------- the game log ----------
const logDevice = () => `${IN_APP ? 'app' : 'web'} ${innerWidth}x${innerHeight} at ${devicePixelRatio.toFixed(2)}, ${R.qualityName}${S.quality === 'auto' ? ' (auto)' : ''}`;
const theLog = () => logText({ events: EVENTS, device: logDevice(), coins: `${coinCount()} of ${EVENTS.length * 3}`, level: S.level });
const canSend = IN_APP || !!navigator.share;
let sayT = 0, sure = false;
function renderLog(said = '') {
  const n = logCount();
  clearTimeout(sayT); sure = false;
  $('#log-n').textContent = said || (n ? `${n} ${n === 1 ? 'go' : 'goes'} so far. Kept on this device until you send it` : 'every go you play, kept on this device');
  $('#log-clear').textContent = 'Clear';
  $('#log-send').style.display = canSend ? '' : 'none';
  for (const b of $$('#log-buttons button')) b.disabled = !n;
  if (said) sayT = setTimeout(renderLog, 4000);
}
// the app's own plugin first (SharePlugin.java): Android's web view does not always allow the clipboard
const native = (what, text) => window.Capacitor.nativePromise('TextShare', what, { text });
async function copyLog() {
  const text = theLog();
  let ok = false;
  if (IN_APP) try { await native('copy', text); ok = true; } catch (e) { /* the web way then */ }
  if (!ok) try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* the old way then */ }
  if (!ok) {
    const a = document.createElement('textarea');
    a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
    try { ok = document.execCommand('copy'); } catch (e) { /* no luck */ }
    a.remove();
  }
  renderLog(ok ? 'Copied. Now paste it into a message' : 'This browser does not allow copying');
}
async function sendLog() {
  const text = theLog();
  try { if (IN_APP) await native('share', text); else await navigator.share({ title: 'Tabletop Trials log', text }); } catch (e) { if (e?.name !== 'AbortError') copyLog(); }
}
$('#log-copy').onclick = () => { sound.click(); copyLog(); };
$('#log-send').onclick = () => { sound.click(); sendLog(); };
$('#log-clear').onclick = (e) => {
  sound.click();
  if (sure) { clearLog(); renderLog(); return; }
  renderLog('Tap again to delete the whole log'); sure = true; e.currentTarget.textContent = 'Sure?';
};
for (const seg of $$('[data-opt]')) {
  for (const b of seg.children) {
    b.onclick = () => {
      sound.click();
      const k = seg.dataset.opt, v = b.dataset.v === 'true' ? true : b.dataset.v === 'false' ? false : b.dataset.v;
      if (k === 'haptics') setHaptics(v); else { S[k] = v; store(); }
      if (k === 'music') { sound.musicOn = v; if (v) sound.startMusic(); else sound.stopMusic(0.2); }
      if (k === 'quality') { quality = v; if (v === 'auto') Perf.forgetTier(); R.setRenderScale(1); R.setQuality(v === 'auto' ? Perf.autoTier(R) : v); perf.setAuto(v === 'auto'); }
      if (k === 'orient') orientation(v);
      renderOptions();
    };
  }
}
// Android app: the screen orientation, through the app's own plugin (OrientationPlugin.java), called on
// Capacitor's bridge directly since the game loads no Capacitor JavaScript
function orientation(mode) {
  if (!IN_APP) return;
  try { window.Capacitor.nativePromise('Orientation', 'set', { mode }).catch(() => {}); } catch (e) { /* ignore */ }
}
orientation(S.orient);

function confetti(paint = countryByCode(run?.me?.code || S.code).paint) {
  sound.play('popper');
  const box = $('#confetti');
  box.innerHTML = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = [paint.shirt, paint.shorts, paint.trim, '#ffc93c'];
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('i');
    el.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 4]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.7}s;rotate:${Math.random() * 360}deg`;
    box.appendChild(el);
  }
}

// ---------- buttons and keys ----------
const tap = (id, fn) => { $(id).onclick = () => { sound.ensure(); sound.click(); fn(); }; };
tap('#btn-games', startGames);
tap('#btn-events', () => { renderEvents(); show('events'); });
tap('#btn-party', () => { renderParty(); show('party'); });
tap('#btn-party-go', startParty);
tap('#btn-flag', () => country((code) => { S.code = code; store(); home(); }, S.code, 'home'));
tap('#btn-options', () => { renderOptions(); show('options'); });
tap('#hat-prev', () => renderHat(hatI - 1));
tap('#hat-next', () => renderHat(hatI + 1));
$('#btn-sound').onclick = () => { sound.ensure(); sound.setMuted(!sound.muted); renderHome(); };
$('#btn-fs').onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
$('#screen-card').addEventListener('click', go);
function back() {
  sound.click();
  if (screen === 'country' && countryBack === 'party') { show('party'); return; }
  home();
}
for (const b of $$('[data-back]')) b.onclick = back;
function togglePause() {
  if (screen === 'pause') { game.pause(false); show('none'); lastT = performance.now(); } else if (screen === 'none' && game.pause(true)) show('pause');
}
function quit() { logGo(`left: ${game.ev?.phase}`); game.paused = false; game.state = 'done'; if (run?.mode === 'event') events(); else home(); }
tap('#btn-pause', togglePause);
tap('#btn-resume', togglePause);
tap('#btn-restart', () => {
  // a go given up counts as lost, once it has really begun
  if (run?.mode === 'event' && game.time > 5) noteLost(run.events[0], run.tier, ++run.fails);
  logGo(`started again: ${game.ev?.phase}`); game.paused = false; again();
});
tap('#btn-quit', quit);

window.addEventListener('keydown', (e) => {
  const k = e.code;
  if (k === 'Escape' || k === 'KeyP') {
    if (screen === 'none' || screen === 'pause') togglePause();
    else if (k === 'Escape' && !busy) { if (screen === 'result' || screen === 'card') home(); else if (['events', 'party', 'country', 'options'].includes(screen)) back(); }
  }
  if (k === 'F3') { e.preventDefault(); perf.toggleOverlay(); }
  if ((k === 'Enter' || k === 'Space') && !e.repeat) {
    if (screen === 'card') { e.preventDefault(); go(); } else if (screen === 'result') { e.preventDefault(); $('#res-main')?.click(); }
  }
});
// Android app: the system back button. 'exit' sends the app to the background (MainActivity.java).
window.__ttBack = () => {
  if (screen === 'home') return 'exit';
  if (screen === 'none' || screen === 'pause') togglePause();
  else if (screen === 'card' || screen === 'result') home();
  else if (!['boot', 'loading'].includes(screen)) back();
  return 'ok';
};
window.addEventListener('resize', () => R.resize());
document.addEventListener('visibilitychange', () => { sound.asleep(document.hidden); if (document.hidden && screen === 'none') togglePause(); });

// ---------- main loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (!perf.frameStart(now) || warming) return;
  const dtMs = now - lastT, dt = Math.min(0.1, Math.max(0, dtMs / 1000));
  lastT = now;
  // presses carry real timestamps: map them onto the game clock
  game.clockOffset = now / 1000 - game.time - dt;
  game.update(dt);
  const live = screen === 'none' && game.state === 'running';
  perf.frameDone(dtMs, live);
  if (live && game.track && dtMs < 250) { const k = game.track; k.frames++; k.ms += dtMs; if (dtMs > 34) k.slow++; }
}
window.addEventListener('error', (e) => addError(`${e.message} ${String(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => addError(e.reason?.message || e.reason));

// ---------- boot ----------
(async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('700 16px Rubik')]), wait(1500)]); } catch (e) { /* fonts optional */ }
  const test = params.get('test'), id = params.get('event');
  window.__tt = { game, R, stick, sound, perf, hud, S, EVENTS, HATS, show, screen: () => screen, run: () => run, busy: () => busy, startGames, startEvent, startParty, events, home, go, again, competitor, nations };
  if (test && id) {
    // checks and quick looks: ?test=1&event=sprint&lv=0 loads one event and lets the script drive the clock
    run = { mode: 'event', events: [id], i: 0, me: meAs(), rivals: nations(3, [S.code]), fails: 0, tier: 0, lv: +(params.get('lv') || 0) };
    await game.load(eventById(id), run.me, run.rivals, { lv: run.lv, seed: +(params.get('seed') || 11) });
    await warmUp();
    show('none');
    game.start();
  } else await home();
  $('#boot').classList.add('done');
  window.__tt.step = (sec = 0) => { game.simulate(sec); R.render(); return game.time; };
  window.__tt.ready = true;
  if (test !== '1') requestAnimationFrame(frame);
})().catch((err) => {
  console.error(err);
  window.__bootFailed(String((err && err.message) || err));
});
