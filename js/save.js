// What this device remembers: coins, records, the Games level, the hat, the family and the options.
const KEY = 'tabletop-trials.v3';
const BLANK = {
  code: null, hat: 'none', coins: {}, best: {}, seen: {}, level: 1, wins: 0, bag: [],
  easy: false, music: true, quality: 'auto', orient: 'auto',
  party: [{ code: 'LU', easy: false }, { code: 'DE', easy: true }], partyN: 3,
};
// events whose results cannot be compared with those of an earlier version (a longer race, another way to count): the
// number goes up, and the old records go
const FORM = { biathlon: 2, curling: 2 };
let data = null;
export function save() {
  if (!data) {
    data = JSON.parse(JSON.stringify(BLANK));
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') for (const k of Object.keys(BLANK)) if (s[k] != null && Array.isArray(s[k]) === Array.isArray(BLANK[k])) data[k] = s[k];
      // the country picked in the first version
      const old = JSON.parse(localStorage.getItem('tabletop-trials.settings.v1') || 'null');
      if (!data.code) data.code = old?.teams?.[0]?.code || 'LU';
    } catch (e) { /* no storage: play without */ }
    data.code = data.code || 'LU';
    for (const id of Object.keys(FORM)) if (data.best[id] && data.best[id].form !== FORM[id]) delete data.best[id];
  }
  return data;
}
export function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } }

export const coinCount = () => Object.values(save().coins).reduce((a, b) => a + b, 0);
// -> true when it beats the record (a first result is a record too, but not one to shout about)
export function offerBest(def, value, text) {
  const b = save().best, cur = b[def.id];
  if (cur && !(def.better === 'lower' ? value < cur.value - 1e-9 : value > cur.value + 1e-9)) return false;
  b[def.id] = { value, text, ...(FORM[def.id] ? { form: FORM[def.id] } : {}) };
  store();
  return !!cur;
}

// The Games, one after the other: each win opens the next, with stronger rivals
export const GAMES = ['The Playroom Games', 'The House Games', 'The Garden Games', 'The Street Games', 'The School Games', 'The Village Games', 'The Town Games', 'The Country Games', 'The World Games', 'The Moon Games'];
export const gamesName = (n) => (n <= GAMES.length ? GAMES[n - 1] : `${GAMES[GAMES.length - 1]} ${n - GAMES.length + 1}`);
export const gamesLv = (n) => Math.min(4, (n - 1) * 0.4);

// Hats, each opened by a number of coins
export const HATS = [
  { id: 'none', name: 'No hat', need: 0 },
  { id: 'party', name: 'Party hat', need: 1 },
  { id: 'bobble', name: 'Bobble hat', need: 3 },
  { id: 'chef', name: 'Cook\'s hat', need: 6 },
  { id: 'cowboy', name: 'Cowboy hat', need: 9 },
  { id: 'bunny', name: 'Bunny ears', need: 12 },
  { id: 'top', name: 'Top hat', need: 16 },
  { id: 'propeller', name: 'Propeller cap', need: 20 },
  { id: 'viking', name: 'Viking helmet', need: 24 },
  { id: 'unicorn', name: 'Unicorn horn', need: 28 },
  { id: 'duck', name: 'Duck on the head', need: 32 },
  { id: 'crown', name: 'Paper crown', need: 36 },
];
