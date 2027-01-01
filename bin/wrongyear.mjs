#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { PROGRAMS, look, write, wrong } from "../site/dates.js";

const HELP = `wrongyear PROGRAM PATTERN [--at MOMENT] [--region US|TR|ISO]     what does this pattern write?
wrongyear --in FILE ...                                          find such patterns in code

  wrongyear java YYYY-MM-dd
  wrongyear --in src

PROGRAM is one of ${Object.keys(PROGRAMS).join(", ")}.
Files and folders are only read. - is the standard input, and then --as says what language it is (java, cs, ...).

  --at      the moment to write, such as 2026-12-31T15:45 (that one)
  --region  the week rule for Java: US, TR or ISO for Germany, the UK and others (US)
  --json    print the result as JSON
  --help    show this

Exit code: 0 nothing looks wrong, 1 something does, 2 could not run`;

const stop = (why) => { console.error(`wrongyear: ${why}`); process.exit(2); };
let o;
try { o = parseArgs({ allowPositionals: true, options: { in: { type: "boolean" }, at: { type: "string", default: "2026-12-31T15:45" }, region: { type: "string", default: "US" }, as: { type: "string", default: "" }, json: { type: "boolean" }, help: { type: "boolean" } } }); } catch (e) { stop(e.message); }
const { values: v, positionals: args } = o;
if (v.help) { console.log(HELP); process.exit(0); }
if (!["US", "TR", "ISO"].includes(v.region)) stop("--region is US, TR or ISO");
const n = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(v.at)?.slice(1).map((x) => Number(x ?? 0));
if (!n || n[1] < 1 || n[1] > 12 || n[2] < 1 || n[2] > new Date(Date.UTC(n[0], n[1], 0)).getUTCDate() || n[3] > 23 || n[4] > 59 || n[5] > 59) stop("--at needs a moment such as 2026-12-31T15:45");
const t = { y: n[0], M: n[1], d: n[2], H: n[3], m: n[4], s: n[5], us: 0 };

const TEXT = `"((?:\\\\.|[^"\\\\\\n])*)"|'((?:\\\\.|[^'\\\\\\n])*)'`, call = (names) => new RegExp(`(?:${names})\\s*(?:${TEXT})`, "g");
/** Calls that take a pattern, by the ending of the file. In JavaScript the import says whose format() it is. */
const CALLS = {
  java: [["java", call("ofPattern\\s*\\(|appendPattern\\s*\\(")], ["simple", call("SimpleDateFormat\\s*\\(")]],
  cs: [["net", call("\\bToString\\s*\\(|\\bTryFormat\\s*\\(")]],
  py: [["strftime", call("strftime\\s*\\(")]], rb: [["strftime", call("strftime\\s*\\(?")]], c: [["strftime", call("strftime\\s*\\([^;\"]*")]], sh: [["strftime", /\bdate\s+(?:-u\s+|-d\s+\S+\s+)*(?:"\+([^"\n]*)"|'\+([^'\n]*)'|\+([^\s)`;|]+))/g]],
  php: [["php", call("(?<![\\w>])(?:gm)?date\\s*\\(|->format\\s*\\(|date_format\\s*\\([^,()]*,")]],
  sql: [["postgres", call("to_char\\s*\\((?:[^'()]|\\([^()]*\\))*,")], ["mysql", call("date_format\\s*\\((?:[^'()]|\\([^()]*\\))*,")]],
};
const SAME = { kt: "java", kts: "java", scala: "java", groovy: "java", vb: "cs", fs: "cs", cc: "c", cpp: "c", h: "c", bash: "sh", phtml: "php", mjs: "js", cjs: "js", jsx: "js", ts: "js", tsx: "js", vue: "js" };
function calls(kind, source) {
  if (kind !== "js") return (CALLS[kind] ?? []).map(([who, regex]) => [who, kind === "sql" ? new RegExp(regex.source, "gi") : regex]);
  const out = [];
  if (/['"]date-fns/.test(source)) out.push(["fns", call("(?<![\\w.])format\\s*\\([^;\"']*,")]);
  if (/['"]dayjs/.test(source) || /\bdayjs\s*\(/.test(source)) out.push(["dayjs", call("\\.format\\s*\\(")]);
  else if (/['"]moment/.test(source) || /\bmoment\s*\(/.test(source)) out.push(["moment", call("\\.format\\s*\\(")]);
  return out;
}
function* files(path) {
  if (path !== "-" && statSync(path).isDirectory()) { for (const e of readdirSync(path, { withFileTypes: true })) if (e.isFile() || (e.isDirectory() && !["node_modules", ".git", "vendor", "target", "dist"].includes(e.name))) yield* files(join(path, e.name)); } else yield path;
}
const found = [];
let seen = 0;
if (v.in) {
  if (!args.length) stop("name files or folders after --in");
  try {
    for (const f of args.flatMap((p) => [...files(p)])) {
      const ending = f === "-" ? v.as : f.split(".").pop().toLowerCase(), kind = SAME[ending] ?? ending;
      if (kind !== "js" && !CALLS[kind]) continue;
      const source = readFileSync(f === "-" ? 0 : f, "utf8");
      for (const [who, regex] of calls(kind, source)) for (const m of source.matchAll(regex)) {
        const pattern = m.slice(1).find((x) => x !== undefined);
        if (who === "net" && !/[yMdHhms]{2}/.test(pattern)) continue;
        if (who === "strftime" && !pattern.includes("%")) continue;
        seen++;
        const r = look(who, pattern);
        if (r.hints.length) found.push({ at: `${f}:${source.slice(0, m.index).split("\n").length}`, program: who, pattern, ...r });
      }
    }
  } catch (e) { stop(e.message); }
} else {
  const [program, pattern] = args;
  if (!PROGRAMS[program] || !pattern) stop("name a program and a pattern, see --help");
  seen = 1;
  found.push({ program, pattern, ...look(program, pattern) });
}
for (const f of found) { const r = write(f.program, f.pattern, t, v.region); f.writes = r.text ?? null; f.error = r.left ? undefined : r.error; f.left = r.left ? r.error : undefined; f.wrongDays = f.hints.some((h) => h.text.includes("week belongs")) ? wrong(f.program, f.pattern, v.region, t.y, 10).length : 0; }
const bad = found.filter((f) => f.hints.length || f.error);
if (v.json) console.log(JSON.stringify(found, null, 2));
else {
  for (const f of found) {
    console.log(`${f.at ? `${f.at}  ` : ""}${f.pattern}   (${PROGRAMS[f.program].name})`);
    console.log(f.left ? `  ${f.left}` : `  ${v.at} is written as ${f.error ? `nothing: ${f.error}` : f.writes}`);
    for (const h of f.hints) console.log(`  ${h.token} ${h.text}`);
    if (f.fixed) console.log(`  probably meant: ${f.fixed}`);
    if (f.wrongDays) console.log(`  the year is wrong on ${f.wrongDays} days in ten years`);
    if (v.in) console.log("");
  }
  if (v.in) console.log(`${seen} patterns read, ${bad.length} look wrong.`);
}
process.exitCode = bad.length ? 1 : 0;
