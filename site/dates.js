/** Writes a date the way ten programs do, token by token. A moment is { y, M, d, H, m, s, us }. */

const MONTHS = "January February March April May June July August September October November December".split(" ");
const DAYS = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
const ROMAN = "I II III IV V VI VII VIII IX X XI XII".split(" ");
const pad = (n, k) => String(n).padStart(k, "0");
const th = (n) => `${n}${["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]}`;
const serial = (y, M, d) => Math.round(Date.UTC(y, M - 1, d) / 864e5);
const weekday = (t) => (((serial(t.y, t.M, t.d) + 4) % 7) + 7) % 7;
const inYear = (t) => serial(t.y, t.M, t.d) - serial(t.y, 1, 1) + 1;
const quarter = (t) => Math.ceil(t.M / 3);
const h12 = (t) => t.H % 12 || 12;
const noon = (t) => (t.H < 12 ? "AM" : "PM");

/** Week rules: the first day (0 is Sunday), and how many days of January the first week must have. */
export const WEEKS = { US: [0, 1], TR: [1, 1], ISO: [1, 4] };
export function week(t, [first, min]) {
  const start = (y) => { const jan = serial(y, 1, 1), off = (((jan + 4) % 7) - first + 14) % 7; return jan - off + (7 - off >= min ? 0 : 7); };
  const day = serial(t.y, t.M, t.d), year = day >= start(t.y + 1) ? t.y + 1 : day < start(t.y) ? t.y - 1 : t.y;
  return { year, week: Math.floor((day - start(year)) / 7) + 1 };
}
/** Weeks counted from the first day `first` of the year on, with a week 0 before it. */
const plain = (t, first) => Math.floor((inYear(t) + 6 - ((weekday(t) - first + 7) % 7)) / 7);
const inMonth = (t, [first, min]) => { const off = (((serial(t.y, t.M, 1) + 4) % 7) - first + 14) % 7; return Math.floor((t.d - 1 + off) / 7) + (7 - off >= min ? 1 : 0); };

class Stop extends Error {}
const stop = (why) => { throw new Stop(why); };
const two = (n, k, name) => (k > 2 ? stop(`${name.repeat(k)} is too long`) : pad(n, k));
const year = (n, k) => (k === 2 ? pad(n % 100, 2) : pad(n, k));
const text = (word, k, most = 5) => (k > most ? stop("a name is asked for with too many letters") : k === 5 ? word[0] : k === 4 ? word : word.slice(0, 3));

/** Patterns in which a run of the same letter is one token, and '' quotes text. */
function runs(pattern, table, other, quotes = "'") {
  const out = [];
  for (let i = 0; i < pattern.length; ) {
    const c = pattern[i], from = i;
    if (quotes.includes(c)) {
      let said = "", open = true;
      for (i++; i < pattern.length; i++) { if (pattern[i] === c) { if (quotes.length === 1 && pattern[i + 1] === c) { said += c; i++; } else { open = false; i++; break; } } else said += pattern[i]; }
      if (open) out.push({ from, to: i, kind: "error", run: () => stop("a quotation mark is not closed") });
      else out.push({ from, to: i, kind: "text", run: () => (quotes.length === 1 && i - from === 2 ? c : said) });
      const value = said, lone = quotes.length === 1 && i - from === 2;
      if (!open) out.at(-1).run = () => (lone ? c : value);
      continue;
    }
    while (pattern[i] === c) i++;
    const k = i - from, entry = /[A-Za-z]/.test(c) ? table[c] : undefined;
    if (entry) out.push({ from, to: i, kind: typeof entry[0] === "function" ? entry[0](k) : entry[0], run: (t, w) => entry[1](t, k, w) });
    else out.push({ from, to: i, ...other(c, k) });
  }
  return out;
}
const letter = (c, k) => (/[A-Za-z]/.test(c) ? { kind: "error", run: () => stop(`${c} is not a letter of this pattern`) } : { kind: "text", run: () => c.repeat(k) });

const javaTable = {
  y: ["year", (t, k) => year(t.y, k)], u: ["year", (t, k) => year(t.y, k)],
  Y: ["weekyear", (t, k, w) => year(week(t, w).year, k)],
  M: ["month", (t, k) => (k < 3 ? pad(t.M, k) : text(MONTHS[t.M - 1], k))], L: ["month", (t, k) => (k < 3 ? pad(t.M, k) : text(MONTHS[t.M - 1], k))],
  d: ["day", (t, k) => two(t.d, k, "d")], D: ["yearday", (t, k) => (k > 3 ? stop("DDDD is too long") : pad(inYear(t), k))],
  H: ["hour", (t, k) => two(t.H, k, "H")], k: ["hour", (t, k) => two(t.H || 24, k, "k")], h: ["hour12", (t, k) => two(h12(t), k, "h")], K: ["hour12", (t, k) => two(t.H % 12, k, "K")],
  m: ["minute", (t, k) => two(t.m, k, "m")], s: ["second", (t, k) => two(t.s, k, "s")], S: ["fraction", (t, k) => (k > 9 ? stop("too many S") : pad(t.us, 6).padEnd(9, "0").slice(0, k))],
  a: ["noon", (t, k) => (k > 1 ? stop("aa is too long") : noon(t))], E: ["weekday", (t, k) => text(DAYS[weekday(t)], k)],
  w: ["week", (t, k, w) => two(week(t, w).week, k, "w")], W: ["week", (t, k, w) => (k > 1 ? stop("WW is too long") : String(inMonth(t, w)))],
  Q: ["quarter", (t, k) => (k < 3 ? pad(quarter(t), k) : k === 3 ? `Q${quarter(t)}` : k === 4 ? `${th(quarter(t))} quarter` : k === 5 ? String(quarter(t)) : stop("too many Q"))],
  G: ["era", (t, k) => (k < 4 ? "AD" : k === 4 ? "Anno Domini" : k === 5 ? "A" : stop("too many G"))],
};
const simpleTable = {
  y: ["year", (t, k) => year(t.y, k)], Y: ["weekyear", (t, k, w) => year(week(t, w).year, k)],
  M: ["month", (t, k) => (k < 3 ? pad(t.M, k) : k === 3 ? MONTHS[t.M - 1].slice(0, 3) : MONTHS[t.M - 1])], d: ["day", (t, k) => pad(t.d, k)], D: ["yearday", (t, k) => pad(inYear(t), k)],
  H: ["hour", (t, k) => pad(t.H, k)], k: ["hour", (t, k) => pad(t.H || 24, k)], h: ["hour12", (t, k) => pad(h12(t), k)], K: ["hour12", (t, k) => pad(t.H % 12, k)],
  m: ["minute", (t, k) => pad(t.m, k)], s: ["second", (t, k) => pad(t.s, k)], S: ["fraction", (t, k) => pad(Math.floor(t.us / 1000), k)], a: ["noon", (t) => noon(t)],
  E: ["weekday", (t, k) => (k < 4 ? DAYS[weekday(t)].slice(0, 3) : DAYS[weekday(t)])], u: ["weekday", (t, k) => pad(weekday(t) || 7, k)],
  w: ["week", (t, k, w) => pad(week(t, w).week, k)], W: ["week", (t, k, w) => pad(inMonth(t, w), k)], F: ["weekday", (t, k) => pad(Math.ceil(t.d / 7), k)], G: ["era", () => "AD"],
};
const netTable = {
  y: ["year", (t, k) => (k < 3 ? pad(t.y % 100, k) : pad(t.y, k))], M: ["month", (t, k) => (k < 3 ? pad(t.M, k) : k === 3 ? MONTHS[t.M - 1].slice(0, 3) : MONTHS[t.M - 1])],
  d: [(k) => (k < 3 ? "day" : "weekday"), (t, k) => (k < 3 ? pad(t.d, k) : k === 3 ? DAYS[weekday(t)].slice(0, 3) : DAYS[weekday(t)])],
  H: ["hour", (t, k) => pad(t.H, Math.min(k, 2))], h: ["hour12", (t, k) => pad(h12(t), Math.min(k, 2))], m: ["minute", (t, k) => pad(t.m, Math.min(k, 2))], s: ["second", (t, k) => pad(t.s, Math.min(k, 2))],
  f: ["fraction", (t, k) => (k > 7 ? stop("more than seven f") : pad(t.us, 6).padEnd(7, "0").slice(0, k))], t: ["noon", (t, k) => noon(t).slice(0, Math.min(k, 2))], g: ["era", () => "A.D."],
};

const FNS = {
  y: ["year", (t, k) => year(t.y, k)], u: ["year", (t, k) => pad(t.y, k)], R: ["weekyear", (t, k) => pad(week(t, WEEKS.ISO).year, k)],
  Y: ["weekyear", (t, k) => (k === 2 || k === 4 ? stop(`${"Y".repeat(k)} is refused, use ${"y".repeat(k)}`) : pad(week(t, WEEKS.US).year, k))],
  M: ["month", (t, k) => (k < 3 ? pad(t.M, k) : k === 3 ? MONTHS[t.M - 1].slice(0, 3) : k === 5 ? MONTHS[t.M - 1][0] : MONTHS[t.M - 1])], d: ["day", (t, k) => pad(t.d, k)],
  D: ["yearday", (t, k) => (k < 3 ? stop(`${"D".repeat(k)} is refused, use ${"d".repeat(k)}`) : pad(inYear(t), k))], E: ["weekday", (t, k) => { const n = DAYS[weekday(t)]; return k < 4 ? n.slice(0, 3) : k === 5 ? n[0] : k === 6 ? n.slice(0, 2) : n; }],
  H: ["hour", (t, k) => pad(t.H, k)], h: ["hour12", (t, k) => pad(h12(t), k)], K: ["hour12", (t, k) => pad(t.H % 12, k)], k: ["hour", (t, k) => pad(t.H || 24, k)], m: ["minute", (t, k) => pad(t.m, k)], s: ["second", (t, k) => pad(t.s, k)],
  S: ["fraction", (t, k) => pad(Math.trunc(Math.floor(t.us / 1000) * 10 ** (k - 3)), k)], a: ["noon", (t, k) => (k === 3 ? noon(t).toLowerCase() : k === 4 || k > 5 ? (t.H < 12 ? "a.m." : "p.m.") : k === 5 ? noon(t)[0].toLowerCase() : noon(t))],
  w: ["week", (t, k) => pad(week(t, WEEKS.US).week, k)], I: ["week", (t, k) => pad(week(t, WEEKS.ISO).week, k)], i: ["weekday", (t, k) => { const n = weekday(t); return k < 3 ? pad(n || 7, k) : k === 3 ? DAYS[n].slice(0, 3) : k === 5 ? DAYS[n][0] : k === 6 ? DAYS[n].slice(0, 2) : DAYS[n]; }],
};

const STRF = {
  Y: ["year", (t) => String(t.y)], y: ["year", (t) => pad(t.y % 100, 2)], C: ["year", (t) => pad(Math.floor(t.y / 100), 2)], G: ["weekyear", (t) => String(week(t, WEEKS.ISO).year)], g: ["weekyear", (t) => pad(week(t, WEEKS.ISO).year % 100, 2)],
  m: ["month", (t) => pad(t.M, 2)], b: ["month", (t) => MONTHS[t.M - 1].slice(0, 3)], h: ["month", (t) => MONTHS[t.M - 1].slice(0, 3)], B: ["month", (t) => MONTHS[t.M - 1]], d: ["day", (t) => pad(t.d, 2)], e: ["day", (t) => String(t.d).padStart(2)], j: ["yearday", (t) => pad(inYear(t), 3)],
  H: ["hour", (t) => pad(t.H, 2)], k: ["hour", (t) => String(t.H).padStart(2)], I: ["hour12", (t) => pad(h12(t), 2)], l: ["hour12", (t) => String(h12(t)).padStart(2)], M: ["minute", (t) => pad(t.m, 2)], S: ["second", (t) => pad(t.s, 2)], p: ["noon", noon], P: ["noon", (t) => noon(t).toLowerCase()],
  a: ["weekday", (t) => DAYS[weekday(t)].slice(0, 3)], A: ["weekday", (t) => DAYS[weekday(t)]], u: ["weekday", (t) => String(weekday(t) || 7)], w: ["weekday", (t) => String(weekday(t))],
  V: ["week", (t) => pad(week(t, WEEKS.ISO).week, 2)], U: ["week", (t) => pad(plain(t, 0), 2)], W: ["week", (t) => pad(plain(t, 1), 2)],
  F: ["date", (t) => `${t.y}-${pad(t.M, 2)}-${pad(t.d, 2)}`], D: ["date", (t) => `${pad(t.M, 2)}/${pad(t.d, 2)}/${pad(t.y % 100, 2)}`], T: ["time", (t) => `${pad(t.H, 2)}:${pad(t.m, 2)}:${pad(t.s, 2)}`], R: ["time", (t) => `${pad(t.H, 2)}:${pad(t.m, 2)}`],
  r: ["time12", (t) => `${pad(h12(t), 2)}:${pad(t.m, 2)}:${pad(t.s, 2)} ${noon(t)}`],
  ...Object.fromEntries([..."zZcxXsfNEO+"].map((c) => [c, ["later", () => stop(`%${c} is not worked out here`)]])),
  "%": ["text", () => "%"], n: ["text", () => "\n"], t: ["text", () => "\t"],
};
const MYSQL = {
  Y: STRF.Y, y: STRF.y, x: ["weekyear", (t) => String(week(t, WEEKS.ISO).year)], X: ["weekyear", (t) => String(sunday(t).year)], m: STRF.m, c: ["month", (t) => String(t.M)], b: STRF.b, M: ["month", (t) => MONTHS[t.M - 1]], d: STRF.d, e: ["day", (t) => String(t.d)], D: ["day", (t) => th(t.d)], j: STRF.j,
  H: STRF.H, k: ["hour", (t) => String(t.H)], h: STRF.I, I: STRF.I, l: ["hour12", (t) => String(h12(t))], i: ["minute", (t) => pad(t.m, 2)], s: STRF.S, S: STRF.S, f: ["fraction", (t) => pad(t.us, 6)], p: STRF.p, T: STRF.T, r: STRF.r,
  a: STRF.a, W: ["weekday", (t) => DAYS[weekday(t)]], w: STRF.w, v: STRF.V, V: ["week", (t) => pad(sunday(t).week, 2)], U: ["week", (t) => pad(plain(t, 0), 2)], u: ["week", (t) => pad(mondayZero(t), 2)], "%": ["text", () => "%"],
};
/** MySQL, modes 2 and 1: weeks from the first Sunday on, and weeks with four days of the year but with a week 0. */
function sunday(t) { const n = plain(t, 0); return n ? { year: t.y, week: n } : { year: t.y - 1, week: plain({ y: t.y - 1, M: 12, d: 31 }, 0) }; }
function mondayZero(t) { const off = (((serial(t.y, 1, 1) + 4) % 7) + 6) % 7; return Math.floor((inYear(t) - 1 + off) / 7) + (7 - off >= 4 ? 1 : 0); }
function percent(table, other) {
  return (pattern) => {
    const out = [];
    for (let i = 0; i < pattern.length; i++) {
      const c = pattern[i + 1];
      if (pattern[i] !== "%" || c === undefined) { const p = pattern[i]; out.push({ from: i, to: i + 1, kind: "text", run: () => p }); continue; }
      const e = table[c];
      out.push(e ? { from: i, to: i + 2, kind: e[0], run: e[1] } : { from: i, to: i + 2, kind: "stray", run: () => other(c) });
      i++;
    }
    return out;
  };
}

const PHP = {
  x: STRF.Y, X: ["year", (t) => `+${t.y}`],
  Y: STRF.Y, y: STRF.y, o: STRF.G, m: STRF.m, n: ["month", (t) => String(t.M)], M: STRF.b, F: STRF.B, t: ["day", (t) => String(serial(t.M === 12 ? t.y + 1 : t.y, (t.M % 12) + 1, 1) - serial(t.y, t.M, 1))], d: STRF.d, j: ["day", (t) => String(t.d)], S: ["text", (t) => th(t.d).slice(-2)], z: ["yearday", (t) => String(inYear(t) - 1)],
  H: STRF.H, G: ["hour", (t) => String(t.H)], h: STRF.I, g: ["hour12", (t) => String(h12(t))], i: ["minute", (t) => pad(t.m, 2)], s: STRF.S, u: ["fraction", (t) => pad(t.us, 6)], v: ["fraction", (t) => pad(Math.floor(t.us / 1000), 3)], A: STRF.p, a: STRF.P,
  D: STRF.a, l: STRF.A, N: STRF.u, w: STRF.w, W: STRF.V, L: ["text", (t) => (new Date(Date.UTC(t.y, 1, 29)).getUTCMonth() === 1 ? "1" : "0")],
};
const PHP_LATER = "BeITPpOZcrU";
function php(pattern) {
  const out = [];
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i], from = i;
    if (c === "\\") { const n = pattern[i + 1] ?? ""; if (n) i++; out.push({ from, to: i + 1, kind: "text", run: () => n || "\\" }); } else if (PHP_LATER.includes(c)) out.push({ from, to: i + 1, kind: "error", run: () => stop(`${c} is not worked out here`) });
    else out.push(PHP[c] ? { from, to: i + 1, kind: PHP[c][0], run: PHP[c][1] } : { from, to: i + 1, kind: /[A-Za-z]/.test(c) ? "stray" : "text", run: () => c });
  }
  return out;
}

const fix = (word, n) => (s) => s.padEnd(n), long = (list, i, n) => (t) => list[i(t)].padEnd(n);
const PGN = {
  YYYY: ["year", (t) => String(t.y)], "Y,YYY": ["year", (t) => `${Math.floor(t.y / 1000)},${pad(t.y % 1000, 3)}`], YYY: ["year", (t) => pad(t.y % 1000, 3)], YY: ["year", (t) => pad(t.y % 100, 2)], Y: ["year", (t) => String(t.y % 10)],
  IYYY: ["weekyear", (t) => String(week(t, WEEKS.ISO).year)], IYY: ["weekyear", (t) => pad(week(t, WEEKS.ISO).year % 1000, 3)], IY: ["weekyear", (t) => pad(week(t, WEEKS.ISO).year % 100, 2)], I: ["weekyear", (t) => String(week(t, WEEKS.ISO).year % 10)],
  MM: ["month", (t) => pad(t.M, 2)], MI: ["minute", (t) => pad(t.m, 2)], MS: ["fraction", (t) => pad(Math.floor(t.us / 1000), 3)], US: ["fraction", (t) => pad(t.us, 6)], DDD: ["yearday", (t) => pad(inYear(t), 3)], DD: ["day", (t) => pad(t.d, 2)], D: ["weekday", (t) => String(weekday(t) + 1)], ID: ["weekday", (t) => String(weekday(t) || 7)], IDDD: ["yearday", (t) => pad((week(t, WEEKS.ISO).week - 1) * 7 + (weekday(t) || 7), 3)],
  HH24: ["hour", (t) => pad(t.H, 2)], HH12: ["hour12", (t) => pad(h12(t), 2)], HH: ["hour12", (t) => pad(h12(t), 2)], SSSS: ["second", (t) => String(t.H * 3600 + t.m * 60 + t.s)], SSSSS: ["second", (t) => String(t.H * 3600 + t.m * 60 + t.s)], SS: ["second", (t) => pad(t.s, 2)],
  IW: ["week", (t) => pad(week(t, WEEKS.ISO).week, 2)], WW: ["week", (t) => pad(Math.ceil(inYear(t) / 7), 2)], W: ["week", (t) => String(Math.ceil(t.d / 7))], Q: ["quarter", (t) => String(quarter(t))], J: ["day", (t) => String(serial(t.y, t.M, t.d) + 2440588)], CC: ["year", (t) => pad(Math.ceil(t.y / 100), 2)],
  AM: ["noon", noon], PM: ["noon", noon], AD: ["era", () => "AD"], BC: ["era", () => "AD"], RM: ["month", (t) => ROMAN[t.M - 1], 4], MONTH: ["month", (t) => MONTHS[t.M - 1].toUpperCase(), 9], MON: ["month", (t) => MONTHS[t.M - 1].slice(0, 3).toUpperCase()], DAY: ["weekday", (t) => DAYS[weekday(t)].toUpperCase(), 9], DY: ["weekday", (t) => DAYS[weekday(t)].slice(0, 3).toUpperCase()],
};
const PGWORDS = [...Object.keys(PGN).flatMap((k) => [[k, k], [k.toLowerCase(), k]]), ["Month", "MONTH"], ["Mon", "MON"], ["Day", "DAY"], ["Dy", "DY"]].sort((a, b) => b[0].length - a[0].length);
function postgres(pattern) {
  const out = [];
  for (let i = 0; i < pattern.length; ) {
    const from = i;
    if (pattern[i] === '"') { let said = ""; for (i++; i < pattern.length && pattern[i] !== '"'; i++) { if (pattern[i] === "\\" && i + 1 < pattern.length) i++; said += pattern[i]; } i++; out.push({ from, to: Math.min(i, pattern.length), kind: "text", run: () => said }); continue; }
    if (/^(FX|fx|TM|tm|TZ|tz|OF|FF\d|ff\d|[AaPp]\.[Mm]\.|[AaBb]\.[DdCc]\.)/.test(pattern.slice(i))) { out.push({ from, to: pattern.length, kind: "error", run: () => stop(`${pattern.slice(from, from + 2)} is not worked out here`) }); break; }
    const fm = /^(FM|fm)/.test(pattern.slice(i)) ? 2 : 0, hit = PGWORDS.find(([w]) => pattern.startsWith(w, i + fm));
    if (fm && !hit) { i += 2; out.push({ from, to: i, kind: "text", run: () => "" }); continue; }
    if (!hit) { const c = pattern[i++]; out.push({ from, to: i, kind: /[A-Za-z]/.test(c) && c !== "T" ? "stray" : "text", run: () => c }); continue; }
    i += fm + hit[0].length;
    const [kind, run, wide] = PGN[hit[1]], word = hit[0], suffix = /^(TH|th)/.test(pattern.slice(i)) ? pattern.slice(i, i + 2) : "";
    if (suffix) i += 2;
    out.push({ from, to: i, kind, run: (t) => {
      let s = run(t);
      if (/^[A-Z]/i.test(s)) { if (word === word.toLowerCase()) s = s.toLowerCase(); else if (word !== word.toUpperCase()) s = s[0] + s.slice(1).toLowerCase(); return wide && !fm ? s.padEnd(wide).slice(0, Math.max(wide, s.length)) : s; }
      if (fm && /^\d+$/.test(s) && !["MS", "US"].includes(hit[1])) s = String(Number(s));
      if (suffix) { const e = th(Number(s.replace(",", "").slice(-2))).slice(-2); s += suffix === "TH" ? e.toUpperCase() : e; }
      return s;
    } });
  }
  return out;
}

const MOMENT_TOKENS = /(\[[^[]*\])|(\\)?([Hh]mm(ss)?|Mo|MM?M?M?|Do|DDDo|DD?D?D?|ddd?d?|do?|w[o|w]?|W[o|W]?|Qo?|N{1,5}|YYYYYY|YYYYY|YYYY|YY|y{2,4}|yo?|gg(ggg?)?|GG(GGG?)?|e|E|a|A|hh?|HH?|kk?|mm?|ss?|S{1,9}|x|X|zz?|ZZ?|.)/g;
const gg = (t) => week(t, WEEKS.US), GG = (t) => week(t, WEEKS.ISO), frac = (k) => ["fraction", (t) => pad(Math.floor(t.us / 1000), 3).padEnd(9, "0").slice(0, k)];
const MOMENT = {
  YYYY: ["year", (t) => String(t.y)], YY: STRF.y, Y: ["year", (t) => String(t.y)], YYYYY: ["year", (t) => pad(t.y, 5)], YYYYYY: ["year", (t) => `+${pad(t.y, 6)}`], ...Object.fromEntries(["y", "yy", "yyy", "yyyy"].map((k) => [k, ["year", (t) => String(t.y)]])), yo: ["year", (t) => th(t.y)],
  gg: ["weekyear", (t) => pad(gg(t).year % 100, 2)], gggg: ["weekyear", (t) => String(gg(t).year)], ggggg: ["weekyear", (t) => pad(gg(t).year, 5)], GG: ["weekyear", (t) => pad(GG(t).year % 100, 2)], GGGG: ["weekyear", (t) => String(GG(t).year)], GGGGG: ["weekyear", (t) => pad(GG(t).year, 5)],
  M: ["month", (t) => String(t.M)], MM: STRF.m, MMM: STRF.b, MMMM: STRF.B, Mo: ["month", (t) => th(t.M)], D: ["day", (t) => String(t.d)], DD: STRF.d, Do: ["day", (t) => th(t.d)], DDD: ["yearday", (t) => String(inYear(t))], DDDD: STRF.j, DDDo: ["yearday", (t) => th(inYear(t))],
  d: STRF.w, do: ["weekday", (t) => th(weekday(t))], dd: ["weekday", (t) => DAYS[weekday(t)].slice(0, 2)], ddd: STRF.a, dddd: STRF.A, e: STRF.w, E: STRF.u,
  H: ["hour", (t) => String(t.H)], HH: STRF.H, h: ["hour12", (t) => String(h12(t))], hh: STRF.I, k: ["hour", (t) => String(t.H || 24)], kk: ["hour", (t) => pad(t.H || 24, 2)], m: ["minute", (t) => String(t.m)], mm: STRF.M, s: ["second", (t) => String(t.s)], ss: STRF.S, a: STRF.P, A: STRF.p,
  hmm: ["time12", (t) => `${h12(t)}${pad(t.m, 2)}`], Hmm: ["time", (t) => `${t.H}${pad(t.m, 2)}`], hmmss: ["time12", (t) => `${h12(t)}${pad(t.m, 2)}${pad(t.s, 2)}`], Hmmss: ["time", (t) => `${t.H}${pad(t.m, 2)}${pad(t.s, 2)}`],
  w: ["week", (t) => String(gg(t).week)], ww: ["week", (t) => pad(gg(t).week, 2)], wo: ["week", (t) => th(gg(t).week)], W: ["week", (t) => String(GG(t).week)], WW: ["week", (t) => pad(GG(t).week, 2)], Wo: ["week", (t) => th(GG(t).week)], Q: ["quarter", (t) => String(quarter(t))], Qo: ["quarter", (t) => th(quarter(t))],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => ["S".repeat(k), frac(k)])), N: ["era", () => "AD"], NN: ["era", () => "AD"], NNN: ["era", () => "AD"], NNNN: ["era", () => "Anno Domini"], NNNNN: ["era", () => "AD"],
};
const DAYJS_TOKENS = /\[([^\]]+)]|YYYY|YY|M{1,4}|D{1,2}|d{1,4}|H{1,2}|h{1,2}|a|A|m{1,2}|s{1,2}|Z{1,2}|SSS/g;
const DAYJS = { ...Object.fromEntries(["YYYY", "YY", "M", "MM", "MMM", "MMMM", "D", "DD", "d", "dd", "ddd", "dddd", "H", "HH", "h", "hh", "a", "A", "m", "mm", "s", "ss", "SSS"].map((k) => [k, MOMENT[k]])) };
function matched(regex, table) {
  return (pattern) => {
    const out = [];
    let at = 0;
    const plainly = (to) => { for (; at < to; at++) { const c = pattern[at]; out.push({ from: at, to: at + 1, kind: /[A-Za-z]/.test(c) ? "stray" : "text", run: () => c }); } };
    for (const m of pattern.matchAll(regex)) {
      plainly(m.index);
      const word = m[0], from = m.index, to = from + word.length, e = table[word];
      at = to;
      if (e) out.push({ from, to, kind: e[0], run: e[1] });
      else if (word[0] === "[" && word.length > 1) out.push({ from, to, kind: "text", run: () => word.slice(1, -1) });
      else if (word[0] === "\\" && word.length > 1) out.push({ from, to, kind: "text", run: () => word.slice(1) });
      else if (/^[xXzZ]/.test(word)) out.push({ from, to, kind: "error", run: () => stop(`${word} is not worked out here`) });
      else out.push({ from, to, kind: /[A-Za-z]/.test(word) ? "stray" : "text", run: () => word });
    }
    plainly(pattern.length);
    return out;
  };
}
const fns = (pattern) => runs(pattern, FNS, letter);
const net = (pattern) => runs(pattern, netTable, (c, k) => ({ kind: /[A-Za-z]/.test(c) ? "stray" : "text", run: () => c.repeat(k) }), "'\"");

export const PROGRAMS = {
  java: { name: "Java, DateTimeFormatter", weeks: true, tokens: (p) => runs(p, javaTable, letter), good: { year: "yyyy", month: "MM", day: "dd", hour: "HH", minute: "mm", second: "ss" }, sample: "YYYY-MM-dd" },
  simple: { name: "Java, SimpleDateFormat", weeks: true, tokens: (p) => runs(p, simpleTable, letter), good: { year: "yyyy", month: "MM", day: "dd", hour: "HH", minute: "mm", second: "ss" }, sample: "YYYY-MM-dd" },
  strftime: { name: "date, C, Python (strftime)", tokens: percent(STRF, (c) => `%${c}`), good: { year: "%Y", month: "%m", day: "%d", hour: "%H", minute: "%M", second: "%S" }, sample: "%G-%m-%d" },
  php: { name: "PHP, date()", tokens: php, good: { year: "Y", month: "m", day: "d", hour: "H", minute: "i", second: "s" }, sample: "o-m-d H:m" },
  net: { name: ".NET, ToString()", tokens: net, good: { year: "yyyy", month: "MM", day: "dd", hour: "HH", minute: "mm", second: "ss" }, sample: "yyyy-mm-dd" },
  postgres: { name: "PostgreSQL, to_char()", tokens: postgres, good: { year: "YYYY", month: "MM", day: "DD", hour: "HH24", minute: "MI", second: "SS" }, sample: "IYYY-MM-DD HH24:MM" },
  mysql: { name: "MySQL, DATE_FORMAT()", tokens: percent(MYSQL, (c) => c), good: { year: "%Y", month: "%m", day: "%d", hour: "%H", minute: "%i", second: "%s" }, sample: "%X-%m-%d %H:%m" },
  moment: { name: "Moment.js", tokens: (p) => (/(^|[^\\])(LT|[Ll])/.test(p.replace(/\[[^[]*\]/g, "")) ? [{ from: 0, to: p.length, kind: "error", run: () => stop("L is not worked out here") }] : matched(MOMENT_TOKENS, MOMENT)(p)), good: { year: "YYYY", month: "MM", day: "DD", hour: "HH", minute: "mm", second: "ss" }, sample: "GGGG-MM-DD" },
  dayjs: { name: "Day.js", tokens: matched(DAYJS_TOKENS, DAYJS), good: { year: "YYYY", month: "MM", day: "DD", hour: "HH", minute: "mm", second: "ss" }, sample: "yyyy-MM-dd" },
  fns: { name: "date-fns", tokens: fns, good: { year: "yyyy", month: "MM", day: "dd", hour: "HH", minute: "mm", second: "ss" }, sample: "RRRR-MM-dd" },
};

/** { text }, or { error } if the program stops, or { error, left: true } for letters that this tool leaves out. */
export function write(program, pattern, t, rule = "US") {
  try { return { text: PROGRAMS[program].tokens(pattern).map((x) => x.run(t, WEEKS[rule])).join("") }; } catch (e) { if (e instanceof Stop) return e.message.includes("not worked out") ? { error: e.message, left: true } : { error: e.message }; throw e; }
}

/** The days from `y` on, for `years` years, on which the year of the week is not the year: [{ day, writes }]. */
export function wrong(program, pattern, rule, y, years) {
  const at = PROGRAMS[program].tokens(pattern).find((x) => x.kind === "weekyear"), out = [];
  if (!at) return out;
  for (let n = serial(y, 1, 1); n < serial(y + years, 1, 1); n++) {
    const d = new Date(n * 864e5), t = { y: d.getUTCFullYear(), M: d.getUTCMonth() + 1, d: d.getUTCDate(), H: 12, m: 0, s: 0, us: 0 };
    if (t.M !== 1 && t.M !== 12) continue;
    let said;
    try { said = at.run(t, WEEKS[rule]); } catch { return []; }
    if (Number(said) % 100 !== t.y % 100 && said.length > 1) out.push({ day: `${t.y}-${pad(t.M, 2)}-${pad(t.d, 2)}`, writes: said });
  }
  return out;
}

/** What is probably not meant, and the pattern with it put right. */
export function look(program, pattern) {
  const { tokens, good } = PROGRAMS[program], all = tokens(pattern), kinds = new Set(all.map((x) => x.kind)), out = [];
  const real = all.filter((x) => x.kind !== "text"), said = (x) => pattern.slice(x.from, x.to);
  const change = new Map(), hint = (x, to, why) => { out.push({ token: said(x), to, text: why }); if (to) { change.set(x, to); meant.set(x, Object.keys(good).find((k) => good[k] === to)); } };
  const meant = new Map();
  real.forEach((x, i) => {
    const before = meant.get(real[i - 1]) ?? real[i - 1]?.kind, hour = ["hour", "hour12"];
    if (x.kind === "weekyear" && !kinds.has("week")) hint(x, good.year, "is the year that the week belongs to. Around New Year that can be the year before or the year after.");
    else if (x.kind === "month" && hour.includes(before) && /^(MM?|%[mM]|m|mm)$/.test(said(x))) hint(x, good.minute, "is the month. After the hour you probably mean the minute.");
    else if (x.kind === "minute" && !hour.includes(before) && !hour.includes(real[i + 1]?.kind) && real[i + 1]?.kind !== "second" && !kinds.has("month")) hint(x, good.month, "is the minute. Here you probably mean the month.");
    else if (x.kind === "yearday" && (kinds.has("month") || (before === "minute" && !kinds.has("day")))) hint(x, good.day, "is the day of the year, from 1 to 366. Next to a month you probably mean the day of the month.");
    else if (x.kind === "hour12" && !kinds.has("noon")) hint(x, good.hour, "counts to 12 only. Without AM or PM, 3 in the afternoon looks like 3 at night.");
    else if (x.kind === "fraction" && before === "minute" && !kinds.has("second")) hint(x, good.second, "is a fraction of a second. After the minute you probably mean the second.");
    else if (x.kind === "weekday" && kinds.has("month") && !kinds.has("day") && !kinds.has("yearday") && said(x).length < 4) hint(x, good.day, "is the day of the week. You probably mean the day of the month.");
  });
  for (let i = 0; i < all.length; i++) {
    if (all[i].kind !== "stray") continue;
    let j = i;
    while (all[j + 1]?.kind === "stray" && said(all[j + 1]) === said(all[i])) j++;
    const word = pattern.slice(all[i].from, all[j].to), to = /^[yY]+$/.test(word) ? good.year : /^[dD]+$/.test(word) ? good.day : "";
    out.push({ token: word, to, text: "means nothing to this program. It is written out as it is." });
    if (to) { change.set(all[i], to); for (let k = i + 1; k <= j; k++) change.set(all[k], ""); }
    i = j;
  }
  const fixed = all.map((x) => change.get(x) ?? said(x)).join("");
  return { hints: out, fixed: fixed === pattern ? null : fixed };
}
