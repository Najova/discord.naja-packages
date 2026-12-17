// Copyright (c) 2026 MENZEEKO. Licensed under the Apache License 2.0 (see LICENSE).
// Checks the packages for Discord.naja 0.1 against a fake Discord on this computer (a fake gateway and REST API; the
// real Discord is never reached). Every package's extension.nail is checked against its files, then xp runs in two
// bots: one with every setting, one with none. A package still written for 0.0.7 (extension.json) is named and left out.
//   NAJA=<a Workbench naja.exe> node check/packages.mjs
// It uses discord.naja next to this folder, or the folder DISCORD_NAJA names, and the ws package from its check/
// folder (npm install there first). Without NAJA it runs the naja on the PATH.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pkgs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ext = path.resolve(process.env.DISCORD_NAJA || path.join(pkgs, "..", "discord.naja"));
const naja = process.env.NAJA || "naja";
const stop = (why) => (console.log(why), process.exit(2));
if (!fs.existsSync(path.join(ext, "extension.nail"))) stop(`There is no Discord.naja 0.1 at ${ext}: set DISCORD_NAJA to its folder.`);
let WebSocketServer;
try {
	({ WebSocketServer } = createRequire(path.join(ext, "check", "package.json"))("ws"));
} catch {
	stop(`The ws package is missing: run npm install in ${path.join(ext, "check")}.`);
}

const checks = [];
const check = (name, ok, extra = "") => checks.push([name, !!ok, extra]);

// ---- each package's files --------------------------------------------------------------------------------------
const ready = [];
for (const name of fs.readdirSync(pkgs).sort()) {
	const dir = path.join(pkgs, name);
	if (fs.existsSync(path.join(dir, "extension.nail"))) ready.push(name);
	else if (fs.existsSync(path.join(dir, "extension.json"))) console.log(`skip ${name}: still written for Discord.naja 0.0.7`);
}
check("there is a package for Discord.naja 0.1", ready.length > 0);
for (const name of ready) {
	const dir = path.join(pkgs, name);
	const nail = fs.readFileSync(path.join(dir, "extension.nail"), "utf8").replace(/\r\n/g, "\n");
	const value = (key) => (nail.match(new RegExp(`^${key}: "(.*)"$`, "m")) || [])[1];
	check(`${name}: its id is discord/${name}`, value("id") === `discord/${name}`, value("id"));
	check(`${name}: its version is three numbers`, /^\d+\.\d+\.\d+$/.test(value("version") || ""), value("version"));
	check(`${name}: has a README and a licence`, fs.existsSync(path.join(dir, "README.md")) && fs.existsSync(path.join(dir, "LICENSE")));
	const entry = path.join(dir, value("entry") || "main.naja");
	const code = fs.existsSync(entry) ? fs.readFileSync(entry, "utf8") : "";
	const hidden = (code.match(/^\$private\[(.*)\]/m) || ["", ""])[1].split(";");
	const made = [...code.matchAll(/^\$function\[([^;\]]+)/gm)].map((m) => m[1]).filter((f) => !hidden.includes(f)).sort();
	const adds = [...((nail.match(/^adds:\n((?:> .*\n?)+)/m) || ["", ""])[1]).matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
	check(`${name}: adds: names the functions it makes`, made.length > 0 && made.join() === adds.join(), `adds ${adds}; makes ${made}`);
}

// ---- one bot against the fake Discord --------------------------------------------------------------------------
const people = { 111: "sam", 222: "pat", 333: "lee" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// steps: { say, by, in } a message (in "dm": a direct message), or { slash, by, in, options } a slash command. Each is
// sent 250 ms after the one before. Gives every call the bot made, with the step it came after, and what it printed.
async function play(settings, files, steps) {
	const calls = [];
	let at = -1;
	const rest = http.createServer((req, res) => {
		let body = "";
		req.on("data", (d) => (body += d));
		req.on("end", () => {
			calls.push({ step: at, method: req.method, path: req.url, reason: req.headers["x-audit-log-reason"], body: body ? JSON.parse(body) : null });
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify(req.method === "POST" && req.url.endsWith("/messages") ? { id: "sent" + calls.length, channel_id: req.url.split("/")[2] } : {}));
		});
	});
	await new Promise((r) => rest.listen(0, "127.0.0.1", r));
	const wss = new WebSocketServer({ host: "127.0.0.1", port: 0 });
	await new Promise((r) => wss.on("listening", r));
	const gateway = `ws://127.0.0.1:${wss.address().port}`;

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnaja-pkg-"));
	const mod = path.join(dir, "modules", "discord");
	fs.mkdirSync(mod, { recursive: true });
	for (const f of ["main.naja", "extension.nail", "core"]) fs.cpSync(path.join(ext, f), path.join(mod, f), { recursive: true });
	fs.cpSync(path.join(pkgs, "xp"), path.join(dir, "packages", "xp"), { recursive: true });
	fs.writeFileSync(path.join(dir, "config.NAIL"), `name: "testbot"\nmain: "main.naja"\nextensions:\n  discord:\n    packages:\n      xp: on\n${settings}`);
	fs.writeFileSync(path.join(dir, "main.naja"), "$botStart[$env[DISCORD_TOKEN];g1]\n");
	for (const [name, code] of Object.entries(files)) {
		fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
		fs.writeFileSync(path.join(dir, name), code);
	}

	let out = "";
	const bot = spawn(naja, ["run", "main.naja"], { cwd: dir, env: { ...process.env, DISCORD_TOKEN: "test-token", DISCORD_NAJA_GATEWAY: gateway, DISCORD_NAJA_API: `http://127.0.0.1:${rest.address().port}` } });
	bot.stdout.on("data", (d) => (out += d));
	bot.stderr.on("data", (d) => (out += d));
	const closed = new Promise((r) => {
		bot.on("close", () => r());
		bot.on("error", (e) => ((out += `could not run ${naja}: ${e.message}`), r()));
	});
	const online = new Promise((r) =>
		wss.on("connection", (ws) => {
			let s = 0;
			const send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
			send({ op: 10, d: { heartbeat_interval: 5000 } });
			ws.on("message", (m) => {
				const { op } = JSON.parse(m);
				if (op === 1) send({ op: 11 });
				if (op !== 2) return;
				const event = (t, d) => send({ op: 0, t, s: ++s, d });
				event("READY", { v: 10, session_id: "s1", resume_gateway_url: gateway, user: { id: "999", username: "TestBot", bot: true }, application: { id: "555" }, guilds: [{ id: "g1", unavailable: true }] });
				r(event);
			});
		}),
	);
	const event = await Promise.race([online, closed, wait(15000)]);
	if (event) {
		await wait(800);
		for (const [i, step] of steps.entries()) {
			at = i;
			const who = { id: step.by, username: people[step.by] || "robot", bot: !!step.bot };
			const place = step.in === "dm" ? { channel_id: "dmc" } : { channel_id: "c1", guild_id: step.in || "g1" };
			const mentions = [...(step.say || "").matchAll(/<@(\d+)>/g)].map((m) => ({ id: m[1], username: people[m[1]] }));
			if (step.say) event("MESSAGE_CREATE", { id: `m${i}`, ...place, content: step.say, author: who, mentions, ...(step.in === "dm" ? {} : { member: { roles: [] } }) });
			else event("INTERACTION_CREATE", { id: `i${i}`, token: "tok", type: 2, ...place, member: { user: who, permissions: "0" }, data: { name: step.slash, options: step.options || [] } });
			await wait(250);
		}
		await wait(500);
	}
	bot.kill();
	await closed;
	for (const ws of wss.clients) ws.terminate();
	wss.close();
	rest.close();
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
	const after = (i) => calls.filter((c) => c.step === i);
	// what the bot answered to step i: its words, or its embed
	const answer = (i) => {
		const c = after(i).find((c) => c.method === "POST" && c.body);
		const d = c && (c.body.data || c.body);
		return d && d.embeds && d.embeds[0] ? `${d.embeds[0].title}: ${d.embeds[0].description}` : d && d.content;
	};
	return { calls, after, answer, out };
}
const shown = [];

// ---- xp --------------------------------------------------------------------------------------------------------
if (ready.includes("xp")) {
	const files = {
		"prefix/me.naja": "$prefix[me]\n$say[$xp XP, level $level, $xpToNext to go]\n",
		"prefix/boost.naja": "$prefix[boost]\n$let[now;$giveXp[$word[1];$mention[1]]]\n$say[level $get[now]]\n",
	};
	const rank = (by, member) => ({ slash: "rank", by, options: member ? [{ name: "member", type: 6, value: member }] : [] });

	// every setting: 100 XP a message, no wait, the message in its own channel, roles at levels 1 and 3
	const a = await play('discord:\n  prefix: "?"\n  xp:\n    min: 100\n    max: 100\n    wait: 0\n    announce: "{user} is level {level} now"\n    channel: "c-levels"\n    rewards:\n      1: "r-one"\n      3: "r-three"\n', files, [
		{ say: "hello", by: "111" }, // 0: 100 XP, level 1
		{ say: "hello again", by: "111" }, // 1: 200 XP, still level 1
		rank("111"), // 2
		{ say: "?me", by: "111" }, // 3: a command gives no XP
		{ say: "beep", by: "444", bot: true }, // 4
		rank("111", "444"), // 5
		{ say: "psst", by: "222", in: "dm" }, // 6
		rank("111", "222"), // 7
		{ say: "?boost 600 <@222>", by: "111" }, // 8: level 3 starts at 100 + 155 + 220 = 475 XP
		{ say: "?boost -5000 <@222>", by: "111" }, // 9
		rank("111", "222"), // 10
		{ say: "other server", by: "111", in: "g2" }, // 11
		{ say: "?me", by: "111", in: "g2" }, // 12
	]);
	const levelUps = (i) => a.after(i).filter((c) => c.path === "/channels/c-levels/messages").map((c) => c.body.content).join("|");
	const roles = (i) => a.after(i).filter((c) => c.method === "PUT" && c.path.includes("/roles/")).map((c) => c.path.replace("/guilds/", "")).sort().join("|");
	const put = a.calls.find((c) => c.method === "PUT" && c.path.endsWith("/commands"));
	check("xp: /rank is put on the server with its option", put && put.body.length === 1 && put.body[0].name === "rank" && put.body[0].options[0].name === "member" && !put.body[0].options[0].required, JSON.stringify(put && put.body));
	check("xp: a new level is said in the channel from the settings, in the settings' words", levelUps(0) === "111 is level 1 now", levelUps(0));
	check("xp: the role for level 1 is given, with the reason", roles(0) === "g1/members/111/roles/r-one" && a.after(0).some((c) => c.reason === "Reached%20level%201"), roles(0));
	check("xp: the next message adds XP and says nothing at the same level", a.after(1).length === 0 && a.answer(2) === "Level 1: <@111> has 200 XP, 55 more for the next level.", a.answer(2));
	check("xp: a prefix command gives no XP; $xp, $level and $xpToNext", a.answer(3) === "200 XP, level 1, 55 to go", a.answer(3));
	check("xp: bots get no XP", a.answer(5) === "Level 0: <@444> has 0 XP, 100 more for the next level.", a.answer(5));
	check("xp: direct messages give no XP", a.answer(7) === "Level 0: <@222> has 0 XP, 100 more for the next level.", a.answer(7));
	check("xp: $giveXp past several levels gives the last level and the roles on the way", levelUps(8) === "222 is level 3 now" && roles(8) === "g1/members/222/roles/r-one|g1/members/222/roles/r-three" && a.after(8).some((c) => c.body && c.body.content === "level 3"), `${levelUps(8)} ${roles(8)}`);
	check("xp: $giveXp below 0 takes XP away, never under 0", a.after(9).some((c) => c.body && c.body.content === "level 0") && a.answer(10) === "Level 0: <@222> has 0 XP, 100 more for the next level.", a.answer(10));
	check("xp: XP is kept for each server", a.answer(12) === "100 XP, level 1, 155 to go", a.answer(12));
	check("xp: no command stopped with a mistake", !/mistake|could not/.test(a.out));

	// no settings: 15 to 25 XP, then a minute's wait, and the level-up message where they wrote
	const b = await play('discord:\n  prefix: "?"\n', files, [
		{ say: "hello", by: "333" }, // 0
		{ say: "?me", by: "333" }, // 1
		{ say: "hello again", by: "333" }, // 2: too soon
		{ say: "?me", by: "333" }, // 3
		{ say: "?boost 100 <@333>", by: "333" }, // 4
	]);
	const first = Number((b.answer(1) || "").split(" ")[0]);
	check("xp with no settings: a message gives 15 to 25 XP", first >= 15 && first <= 25, b.answer(1));
	check("xp with no settings: the next message has to wait", !!b.answer(3) && b.answer(3) === b.answer(1), b.answer(3));
	check("xp with no settings: the level-up message goes where they wrote", b.after(4).some((c) => c.path === "/channels/c1/messages" && /<@333> reached level 1!/.test(c.body.content)), JSON.stringify(b.after(4).map((c) => c.body)));
	check("xp with no settings: no command stopped with a mistake", !/mistake|could not/.test(b.out));
	shown.push(a.out, b.out);
}

let failed = 0;
for (const [name, ok, extra] of checks) {
	if (!ok) failed++;
	console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !extra ? "" : `  (${extra})`}`);
}
if (failed) console.log("--- what the bots printed:\n" + shown.join("\n---\n"));
console.log(`${checks.length - failed} of ${checks.length} passed`);
process.exit(failed ? 1 : 0);
