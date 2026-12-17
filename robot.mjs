// Runs on GitHub. Gets scores from API-Football and writes data.json.
import fs from "node:fs";
const KEY = process.env.API_KEY;
if (!KEY) throw new Error("Add the API_KEY secret in GitHub settings");
// API league id -> position in the site's league list
const ID = {39:0,40:1,45:2,48:3,140:4,143:5,135:6,137:7,78:8,81:9,61:10,66:11,2:12,3:13,848:14,960:15,399:16,12:19,20:20,6:21,29:22,30:22,31:22,32:22,33:22,34:22,253:23,307:24,71:25};
const league = l => l.id in ID ? ID[l.id] : l.country !== "Nigeria" ? undefined : /NNL|National League/i.test(l.name) ? 17 : /Federation|FA Cup/i.test(l.name) ? 18 : undefined;
const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const LIVE = ["1H","HT","2H","ET","BT","P","INT","LIVE"], DONE = ["FT","AET","PEN"], NEXT = ["NS","TBD"];

async function get(date) {
  const r = await fetch(`https://v3.football.api-sports.io/fixtures?date=${date}&timezone=Africa/Lagos`, { headers: { "x-apisports-key": KEY } });
  const j = await r.json();
  if (!r.ok || Object.keys(j.errors || {}).length) throw new Error(JSON.stringify(j.errors || r.status));
  return j.response.flatMap(f => {
    const l = league(f.league), c = f.fixture.status.short;
    const st = LIVE.includes(c) ? "LIVE" : DONE.includes(c) ? "FT" : NEXT.includes(c) ? "NS" : null;
    if (l === undefined || !st) return [];
    return [{ id: f.fixture.id, l, h: f.teams.home.name, a: f.teams.away.name, s: [f.goals.home ?? 0, f.goals.away ?? 0], ev: [], st, min: f.fixture.status.elapsed ?? 0, d: date, k: f.fixture.date.slice(11, 16) }];
  });
}

let old = {};
try { old = JSON.parse(fs.readFileSync("data.json", "utf8")); } catch {}
const today = await get(day(0));
// Tomorrow's list changes little, so fetch it every 2 hours to save requests
let next = old.next || [], nextAt = old.nextAt || 0;
if (Date.now() - nextAt > 72e5 || next[0]?.d !== day(1)) {
  try { next = await get(day(1)); nextAt = Date.now(); } catch (e) { console.log("Tomorrow skipped:", e.message); }
}
next = next.filter(m => m.d === day(1));
fs.writeFileSync("data.json", JSON.stringify({ updated: Date.now(), matches: [...today, ...next], next, nextAt }));
console.log(`Saved ${today.length} today, ${next.length} tomorrow`);
