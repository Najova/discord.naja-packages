// Copyright (c) 2026 MENZEEKO. Licensed under the Apache License 2.0 (see LICENSE).
// The canvas package's Node part: discord's helper loads it on the first $call[canvas....] (discord.part).
// It draws welcome and rank cards with @napi-rs/canvas (MIT) and the fonts in fonts/ (SIL OFL 1.1, fonts/OFL-*.txt),
// writes them as PNG files in the bot's folder (discord-cards/) and gives the file's path, ready for a message's files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let canvasLib = null;
async function lib() {
  if (canvasLib) return canvasLib;
  try { canvasLib = await import('@napi-rs/canvas'); } catch {
    throw new Error('The canvas package needs @napi-rs/canvas: run npm install in discord/packages/canvas (the installer does this for you).');
  }
  canvasLib.GlobalFonts.registerFromPath(path.join(here, 'fonts', 'Montserrat-ExtraBold.ttf'), 'CardTitle');
  canvasLib.GlobalFonts.registerFromPath(path.join(here, 'fonts', 'Baloo2-SemiBold.ttf'), 'CardText');
  return canvasLib;
}

const OUT = () => path.resolve('discord-cards');
const KEEP = 50; // newest cards kept in discord-cards/
function save(canvas, name) {
  const dir = OUT();
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}-${Date.now().toString(36)}.png`);
  fs.writeFileSync(file, canvas.toBuffer('image/png'));
  const all = fs.readdirSync(dir).filter((n) => n.endsWith('.png')).map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const old of all.slice(KEEP)) { try { fs.unlinkSync(path.join(dir, old.n)); } catch { /* in use */ } }
  return path.relative(process.cwd(), file).split(path.sep).join('/');
}

const colour = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v ?? '')) ? String(v) : fallback);
const opts = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
// a picture from the web (the avatar), or null when it cannot be had in 4 seconds
async function picture(url) {
  if (!/^https:\/\//.test(String(url || ''))) return null;
  try {
    const res = await fetch(String(url).replace(/\.webp(\?|$)/, '.png$1'), { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return await (await lib()).loadImage(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}
// the person of the event, or another member by id
async function who(ctx, where, person) {
  const r = ctx.refOf(where, 'A card');
  const id = person ? ctx.idOf(person) : r.user?.id;
  let member = null;
  if (r.guild) { try { member = await ctx.memberOf(r.guild, id); } catch { /* not a member */ } }
  const user = member?.user || (id === r.user?.id ? r.user : await ctx.client()?.users?.fetch(id).catch(() => null));
  if (!user) throw new Error(`There is nobody with the id ${id}.`);
  return { p: ctx.person(user, member), guild: r.guild };
}
// fits text into a width by making it smaller
function fit(g, text, font, size, width) {
  let s = size;
  do { g.font = `${s}px ${font}`; s -= 2; } while (g.measureText(text).width > width && s > 10);
  return text;
}
function avatar(g, img, name, x, y, r, ring) {
  g.save();
  g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fillStyle = ring; g.fill();
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath(); g.clip();
  if (img) g.drawImage(img, x - r, y - r, r * 2, r * 2);
  else {
    g.fillStyle = '#2b2d31'; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = '#ffffff'; g.font = `${Math.round(r)}px CardTitle`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(name || '?').slice(0, 1).toUpperCase(), x, y + 2);
  }
  g.restore();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

export const calls = {
  // $call[canvas.welcome;where;person;$table[title;WELCOME;text;...;colour;#5865f2;background;#1e1f22]]
  async welcome(ctx, where, person, options) {
    const { createCanvas } = await lib();
    const o = opts(options);
    const { p, guild } = await who(ctx, where, person);
    const accent = colour(o.colour ?? o.color, '#5865f2');
    const c = createCanvas(1024, 400), g = c.getContext('2d');
    g.fillStyle = colour(o.background, '#1e1f22'); g.fillRect(0, 0, 1024, 400);
    g.fillStyle = accent; g.fillRect(0, 0, 14, 400);
    avatar(g, await picture(p.avatar), p.nick, 190, 200, 110, accent);
    g.fillStyle = accent; g.font = '34px CardTitle';
    g.fillText(String(o.title ?? 'WELCOME').slice(0, 40), 360, 140);
    g.fillStyle = '#ffffff';
    g.fillText(fit(g, p.nick, 'CardTitle', 64, 620), 360, 215);
    g.fillStyle = '#b5bac1';
    const text = o.text !== undefined ? String(o.text) : guild ? `Member #${guild.memberCount ?? ''} of ${guild.name}` : '';
    g.fillText(fit(g, text, 'CardText', 32, 620), 360, 275);
    return save(c, `welcome-${p.id}`);
  },
  // $call[canvas.rank;where;person;$call[xp.stats;where;person];$table[colour;#5865f2]]: stats is a table with level, into, need (and xp)
  async rank(ctx, where, person, stats, options) {
    const { createCanvas } = await lib();
    const o = opts(options), s = opts(stats);
    const { p } = await who(ctx, where, person);
    const accent = colour(o.colour ?? o.color, '#5865f2');
    const level = Number(s.level) || 0, into = Math.max(0, Number(s.into) || 0), need = Math.max(1, Number(s.need) || 100);
    const c = createCanvas(934, 282), g = c.getContext('2d');
    g.fillStyle = colour(o.background, '#1e1f22'); g.fillRect(0, 0, 934, 282);
    avatar(g, await picture(p.avatar), p.nick, 141, 141, 86, accent);
    g.fillStyle = '#ffffff';
    g.fillText(fit(g, p.nick, 'CardTitle', 44, 420), 270, 120);
    g.font = '30px CardText'; g.fillStyle = '#b5bac1'; g.textAlign = 'right';
    g.fillText(`${into} / ${need} XP`, 880, 120);
    g.fillStyle = accent; g.font = '52px CardTitle';
    g.fillText(`LEVEL ${level}`, 880, 70);
    g.textAlign = 'left';
    // the bar
    const x = 270, y = 150, w = 610, h = 40, rr = h / 2;
    const bar = (width, fill) => { g.beginPath(); g.moveTo(x + rr, y); g.lineTo(x + width - rr, y); g.arc(x + width - rr, y + rr, rr, -Math.PI / 2, Math.PI / 2); g.lineTo(x + rr, y + h); g.arc(x + rr, y + rr, rr, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fillStyle = fill; g.fill(); };
    bar(w, '#3f4147');
    bar(Math.max(h, Math.round(w * Math.min(1, into / need))), accent);
    if (o.text !== undefined) { g.fillStyle = '#b5bac1'; g.fillText(fit(g, String(o.text), 'CardText', 26, 610), 270, 240); }
    return save(c, `rank-${p.id}`);
  },
};
