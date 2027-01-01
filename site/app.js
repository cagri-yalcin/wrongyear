import { PROGRAMS, look, write, wrong } from "./dates.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const LONG = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }), SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function go() {
  const program = $("program").value, pattern = $("pattern").value, rule = $("rule").value, n = ($("day").value.match(/\d+/g) ?? []).map(Number);
  $("region").hidden = !PROGRAMS[program].weeks;
  for (const id of ["hints", "fixed", "days"]) $(id).replaceChildren();
  if (n.length < 5 || !pattern) { $("now").textContent = ""; $("says").textContent = ""; $("answer").textContent = pattern ? "Choose a day and a time." : "Type a pattern."; $("box").className = ""; return; }
  const t = { y: n[0], M: n[1], d: n[2], H: n[3], m: n[4], s: n[5] ?? 0, us: 0 }, r = write(program, pattern, t, rule), { hints, fixed } = look(program, pattern), better = fixed && write(program, fixed, t, rule).text;
  $("now").textContent = `${LONG.format(Date.UTC(t.y, t.M - 1, t.d))}, ${String(t.H).padStart(2, "0")}:${String(t.m).padStart(2, "0")}`;
  const off = (Boolean(r.error) && !r.left) || (!r.left && better !== null && better !== r.text);
  $("says").textContent = r.left ? "?" : r.error ? "nothing, it stops" : r.text; $("box").className = off ? "off" : "";
  $("answer").textContent = r.left ? `${r.error}.` : r.error ? `An error: ${r.error}.` : off ? "That is not this moment." : hints.length ? "Right at this moment, but not always." : "Nothing looks wrong.";
  $("hints").replaceChildren(...hints.map((h) => el("li", {}, el("code", { textContent: h.token }), ` ${h.text}`)));
  if (fixed) $("fixed").append("You probably mean ", el("code", { textContent: fixed }), better ? `, which writes ${better}.` : ".");
  const days = wrong(program, pattern, rule, t.y, 10);
  if (days.length && hints.some((h) => h.text.includes("week belongs"))) {
    const years = new Map();
    for (const d of days) { const y = d.day.slice(0, 4); years.set(y, [...(years.get(y) ?? []), SHORT.format(new Date(`${d.day}T00:00Z`))]); }
    $("days").append(el("h3", { textContent: `Wrong on ${days.length} days in the next ten years` }), el("dl", {}, ...[...years].map(([y, d]) => el("div", {}, el("dt", { textContent: y }), el("dd", { textContent: d.join(", ") })))));
  }
}
$("program").append(...Object.entries(PROGRAMS).map(([value, p]) => el("option", { value, textContent: p.name })));
$("program").addEventListener("change", () => { $("pattern").value = PROGRAMS[$("program").value].sample; go(); });
$("ask").addEventListener("input", (e) => { if (e.target !== $("program")) go(); });
$("ask").addEventListener("submit", (e) => e.preventDefault());
$("pattern").value = PROGRAMS.java.sample; $("day").value = "2026-12-31T15:45"; $("rule").value = "US";
go();
