// The events, in the order the menus show them.
import sprint from './sprint.js';
import hurdles from './hurdles.js';
import swimming from './swimming.js';
import diving from './diving.js';
import javelin from './javelin.js';
import polevault from './polevault.js';
import skijump from './skijump.js';
import speedskating from './speedskating.js';
import curling from './curling.js';
import bobsled from './bobsled.js';
import halfpipe from './halfpipe.js';
import biathlon from './biathlon.js';
import climbing from './climbing.js';
import hammer from './hammer.js';
import rings from './rings.js';
import downhill from './downhill.js';
import figure from './figure.js';
import hockey from './hockey.js';

export const EVENTS = [sprint, hurdles, swimming, diving, javelin, polevault, climbing, hammer, rings,
  skijump, speedskating, curling, bobsled, halfpipe, biathlon, downhill, figure, hockey];

export function eventById(id) { return EVENTS.find((e) => e.id === id) || EVENTS[0]; }

// Small menu icons, drawn as inline SVG.
const ICONS = {
  sprint: '<circle cx="40" cy="10" r="6"/><path d="M37 18l-8 15M36 20l9 6 6-3M36 20l-9 3-5 7M29 33l10 7-3 13M29 33l-8 9H11"/>',
  skijump: '<path d="M4 22c14 2 20 10 26 22s12 12 30 12"/><path d="M22 34L58 18"/><circle cx="49" cy="8" r="5"/><path d="M37 28l8-14M44 16l-10 5"/>',
  hurdles: '<circle cx="26" cy="9" r="5"/><path d="M27 16l4 13M28 18l11-2M28 18l-9 5M31 29h13l6 4M31 29l-8 5-7-4M20 44h28M24 44v12M44 44v12"/>',
  javelin: '<circle cx="30" cy="11" r="5"/><path d="M8 30L58 6M29 18l-4 17M28 21l-10 6M28 21l10 5 4-4M25 35l10 7 2 12M25 35l-7 9-8 2"/>',
  biathlon: '<circle cx="20" cy="11" r="5"/><path d="M21 18l3 18M16 22h24M16 22l-3 6M21 22l9 3M24 36l-6 15M24 36l6 15M6 54h36"/><circle cx="53" cy="22" r="7"/><circle cx="53" cy="22" r="1.5"/>',
  swimming: '<circle cx="44" cy="20" r="6"/><path d="M8 30c10-12 22-10 30-2M6 44c6 4 10 4 16 0s10-4 16 0 10 4 16 0 8-4 12-2M10 54c6 4 10 4 16 0s10-4 16 0 10 4 16 0"/>',
  diving: '<path d="M4 12h18M8 12v10"/><path d="M22 6l16 22"/><circle cx="47" cy="31" r="5"/><path d="M38 28c0 8 2 14 6 18M26 54c4 3 8 3 12 0s8-3 12 0 8 3 12 0"/>',
  polevault: '<circle cx="24" cy="10" r="5"/><path d="M6 40L46 6M24 17l-2 15M23 21l7 0M22 32l8 10-2 12M22 32l-6 10-8 4M48 30h14M50 30v26M60 30v26"/>',
  speedskating: '<circle cx="44" cy="12" r="5"/><path d="M40 17L24 26M36 19l-12-2M38 20l6 10M24 26l10 8-2 12M24 26l-10 4-8 8M22 50h18M4 34l4 8"/>',
  bobsled: '<path d="M6 40c16 8 36 8 52-4"/><path d="M14 34h30c6 0 10-4 10-8H22c-6 0-8 4-8 8z"/><circle cx="30" cy="18" r="5"/><path d="M12 46l40-4"/>',
  halfpipe: '<path d="M6 14v18c0 12 10 20 26 20s26-8 26-20V14"/><circle cx="46" cy="10" r="5"/><path d="M44 16l-4 10M36 30l14-6"/>',
  climbing: '<path d="M50 4v56"/><circle cx="42" cy="12" r="3.5"/><circle cx="58" cy="24" r="3.5"/><circle cx="42" cy="38" r="3.5"/><circle cx="24" cy="16" r="5"/><path d="M38 14L28 25l-2 13M28 26l-9 1-5-8M26 38l12 1M26 38l-7 9 2 11"/>',
  hammer: '<circle cx="24" cy="13" r="5"/><path d="M24 19l-3 17M23 23l14 1M22 24l14 3M21 36l8 9-2 13M21 36l-8 9-3 12M37 25L49 14"/><rect x="47" y="4" width="11" height="12" rx="2"/>',
  rings: '<path d="M4 6h56M20 6v10M46 6v10"/><circle cx="20" cy="21" r="5"/><circle cx="46" cy="21" r="5"/><circle cx="31" cy="37" r="5"/><path d="M22 27l4 14 10 8 12 2M34 47l-4 10 10 3"/>',
  downhill: '<path d="M4 26c10-2 12 8 20 14s14 0 22 8 10 8 14 8"/><circle cx="40" cy="12" r="5"/><path d="M36 17l-9 10 9 6-4 9M34 21l12 4M20 34l24 13"/>',
  figure: '<circle cx="34" cy="8" r="5"/><path d="M33 14l-2 16M32 18L16 12M32 18l16-6M31 30l14 6 10-8M31 30l-3 14 2 10M24 56h14M8 60c14 4 34 4 48 0"/>',
  hockey: '<path d="M44 6L30 44c-1 4-3 6-7 6H10"/><path d="M10 50v6h14c6 0 9-3 11-8"/><ellipse cx="50" cy="50" rx="9" ry="4"/><path d="M41 50v4c0 2 4 4 9 4s9-2 9-4v-4"/>',
  curling: '<ellipse cx="32" cy="40" rx="20" ry="8"/><path d="M14 38v-6c0-4 8-8 18-8s18 4 18 8v6M24 24c0-6 8-8 14-6"/>',
};
export function eventIcon(id) {
  return `<svg class="ev-ico" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#1f1a17" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${ICONS[id] || ''}</svg>`;
}
