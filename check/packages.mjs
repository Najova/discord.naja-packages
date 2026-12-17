// Copyright (c) 2026 MENZEEKO. Licensed under the Apache License 2.0 (see LICENSE).
// Checks discord's packages (xp, canvas) on the pretend Discord in sim/ (no network, never real
// Discord): a bot for each in a scratch folder, people played from a list, and the lines the bot must send.
//   node check/packages.mjs        (Najova from NAJOVA_EXE, else naja on the PATH; the discord extension from
//                                   DISCORD_NAJA, else a discord.naja folder beside this repository)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgs = path.resolve(here, '..');
const ext = process.env.DISCORD_NAJA || path.resolve(pkgs, '..', 'discord.naja');
const exe = process.env.NAJOVA_EXE || process.env.CONSTRUCT_EXE || 'naja';
const NAMES = ['canvas', 'xp'];
const on = (name) => `extensions:\n  discord:\n    packages:\n      ${name}: true\n`;

const BOTS = {
	xp: {
		bot: ['$use[discord]', '$use[discord/xp]', '$call[xp.setup;$table[min;60;max;60;wait;0]]', '$call[xp.reward;1;VIP]', '$call[xp.rankCommand]', '$call[discord.start;mock-token]'],
		play: [{ message: 'hello there' }, { message: 'how is it going' }, { slash: 'rank' }, { slash: 'rank', options: { member: '@bob' } }],
		want: [/roleAdd: \d+ \+VIP/, /is now level 1! They get the VIP role\./, /embed alice: level 1/, /embed bob: level 0/, /registered: \/rank\(member\)/],
	},
	// packages rework: xp switched on in config.NAIL, settings from the Packages page (env), short names with $use[discord] alone
	'xp switched on': {
		pkg: 'xp',
		bot: ['$use[discord]', '$slash[me;Your XP]', '  $reply[$xpOf xp, level $level]', '$endslash', '$prefix[boost]', '  $giveXp[500]', '  $reply[now level $level]', '$endprefix', '$start[mock-token]'],
		play: [{ message: 'hello there' }, { message: 'how is it going' }, { slash: 'rank' }, { slash: 'me' }, { message: '!boost' }],
		prep(dir) { fs.writeFileSync(path.join(dir, 'config.NAIL'), on('xp')); return { DISCORD_XP_MIN: '60', DISCORD_XP_MAX: '60', DISCORD_XP_WAIT: '0', DISCORD_XP_REWARDS: '1:VIP, 9:Legend', DISCORD_XP_RANK: 'yes' }; },
		want: [/roleAdd: \d+ \+VIP/, /is now level 1! They get the VIP role\./, /embed alice: level 1/, /120 xp, level 1/, /now level 3/, /registered: .*\/rank\(member\)/],
	},
	canvas: {
		needs: 'canvas/node_modules/@napi-rs/canvas',
		bot: ['$use[discord]', '$use[discord/xp]', '$use[discord/canvas]', '$call[xp.setup;$table[min;60;max;60;wait;0;announce;no]]', '$call[discord.slash;card;Your rank card]',
			'$on[discord.Join;member]', '  $let[card;$call[canvas.welcome;$get[member];nil;$table[colour;#f3c13a]]]', '  $call[discord.send;$get[member];$table[content;Welcome!;files;$list[$get[card]]]]', '$endon',
			'$on[discord.Slash;cmd]', '  $let[card;$call[canvas.rank;$get[cmd];nil;$call[xp.stats;$get[cmd]]]]', '  $call[discord.reply;$get[cmd];$table[files;$list[$get[card]]]]', '$endon', '$call[discord.start;mock-token]'],
		play: [{ join: 'newcomer' }, { message: 'hi' }, { message: 'hello' }, { slash: 'card' }],
		want: [/Welcome! \[file welcome-\d+-\w+\.png\]/, /\[file rank-\d+-\w+\.png\]/],
		files: 2,
	},
	// canvas switched on: short names with $use[discord] alone, settings as env
	'canvas switched on': {
		pkg: 'canvas', needs: 'canvas/node_modules',
		bot: ['$use[discord]', '$event[join]', '  $let[c;$context]', '  $reply[$get[c.event];$table[content;Welcome!;files;$list[$welcomeCard]]]', '$endevent',
			'$slash[card;Your rank card]', '  $let[c;$context]', '  $reply[$get[c.event];$table[files;$list[$rankCard[$table[level;2;into;10;need;100]]]]]', '$endslash', '$start[mock-token]'],
		play: [{ join: 'newcomer' }, { slash: 'card' }],
		prep(dir) { fs.writeFileSync(path.join(dir, 'config.NAIL'), on('canvas')); return { DISCORD_CANVAS_COLOUR: '#f3c13a' }; },
		want: [/Welcome! \[file welcome-\d+-\w+\.png\]/, /\[file rank-\d+-\w+\.png\]/],
		files: 2,
	},
};

let bad = 0;
for (const [name, b] of Object.entries(BOTS)) {
	if (!fs.existsSync(path.join(ext, 'extension.json'))) { console.log(`There is no discord extension at ${ext}: set DISCORD_NAJA to the discord.naja folder.`); process.exit(2); }
	if (b.needs && !fs.existsSync(path.join(pkgs, b.needs))) { console.log(`skip ${name} (run npm install in canvas)`); continue; }
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), `dc-pkg-${name.replace(' ', '-')}-`));
	fs.mkdirSync(path.join(dir, 'modules'));
	fs.cpSync(ext, path.join(dir, 'modules', 'discord'), { recursive: true, filter: (s) => !/[\\/](check|node_modules|\.git)$/.test(s.slice(ext.length)) });
	for (const p of NAMES) fs.cpSync(path.join(pkgs, p), path.join(dir, 'modules', 'discord', 'packages', p), { recursive: true });
	fs.writeFileSync(path.join(dir, 'bot.naja'), b.bot.join('\n') + '\n');
	fs.writeFileSync(path.join(dir, 'play.json'), JSON.stringify(b.play));
	const env = { ...process.env, CONSTRUCT_DISCORD_SIM: '1', CONSTRUCT_DISCORD_PLAY: path.join(dir, 'play.json'), CONSTRUCT_DISCORD_DATA: path.join(dir, 'vars.json'), NAJOVA_HOME: path.join(dir, 'home'), ...(b.prep ? b.prep(dir) : {}) };
	delete env.DISCORD_TOKEN;
	const r = spawnSync(exe, ['run', 'bot.naja', '--allow', ...(process.env.CHECK_SAFE ? ['--safe'] : [])], { cwd: dir, env, encoding: 'utf8', timeout: 90000 });
	const out = `${r.stdout}${r.stderr}`;
	const miss = b.want.filter((re) => !re.test(out));
	const cards = b.files ? (fs.existsSync(path.join(dir, 'discord-cards')) ? fs.readdirSync(path.join(dir, 'discord-cards')).length : 0) : 0;
	if (miss.length || (b.files && cards !== b.files) || r.status) {
		bad++;
		console.log(`FAIL ${name}${r.status ? ` (exit ${r.status})` : ''}${b.files ? ` cards ${cards}/${b.files}` : ''}\n  missing: ${miss.map(String).join(', ')}\n${out.split('\n').slice(-25).join('\n')}`);
	} else console.log(`ok   ${name}`);
	fs.rmSync(dir, { recursive: true, force: true });
}
console.log(bad ? `${bad} failed` : 'all packages ok');
process.exit(bad ? 1 : 0);
