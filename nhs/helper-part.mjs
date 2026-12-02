// Copyright (c) 2026 MENZEEKO. Licensed under the Apache License 2.0 (see LICENSE).
// The nhs package's Node part: discord's helper loads it on the first $call[nhs....] (discord.part).
// Bots run the same on a PC and on Nylon Hosting. On NHS the agent leaves .nhs.json (credits left) in the slot's data folder, which
// also survives restarts and new uploads; on a PC the store is a file beside the bot. A script can read credits, never spend them.
import fs from 'node:fs';
import path from 'node:path';

const hosted = () => process.env.NHS_HOSTED === '1';
const folder = () => (hosted() && process.env.NHS_DATA ? process.env.NHS_DATA : process.cwd());
const file = () => path.join(folder(), 'nhs-store.json');
const MAX = 1024 * 1024; // the store is for a bot's own settings and counts, not files
let store = null;
function load() {
  if (store) return store;
  try { store = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { store = {}; }
  if (!store || typeof store !== 'object' || Array.isArray(store)) store = {};
  return store;
}
function keep() {
  const text = JSON.stringify(store);
  if (Buffer.byteLength(text) > MAX) throw new Error('The nhs store is full (1 MB).');
  fs.writeFileSync(`${file()}.part`, text);
  fs.renameSync(`${file()}.part`, file());
}
const name = (k) => { const s = String(k ?? ''); if (!s || s.length > 100) throw new Error('A store name is 1 to 100 letters.'); return s; };

export const calls = {
  hosted: () => hosted(),
  // credits left, as of the last minute or so; nil on a PC, or before the first report
  credits() {
    if (!hosted()) return null;
    try { const n = JSON.parse(fs.readFileSync(path.join(folder(), '.nhs.json'), 'utf8')).credits; return typeof n === 'number' ? n : null; } catch { return null; }
  },
  get(_, key) { const s = load(), k = name(key); return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : null; },
  set(_, key, value) {
    const s = load(), k = name(key), had = Object.prototype.hasOwnProperty.call(s, k), old = s[k];
    if (value === null || value === undefined) delete s[k]; else s[k] = value;
    try { keep(); } catch (e) { if (had) s[k] = old; else delete s[k]; throw e; }
    return true;
  },
  // a line in the bot's log: the Logs panel on NHS, the console on a PC
  log(_, text) { console.log(`[nhs] ${String(text ?? '').slice(0, 2000)}`); return true; },
};
