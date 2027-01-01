import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PROGRAMS, look, write, wrong } from "../site/dates.js";

const EVE = { y: 2026, M: 12, d: 31, H: 15, m: 5, s: 7, us: 123456 }, NEW = { y: 2027, M: 1, d: 1, H: 9, m: 5, s: 7, us: 123456 };
const says = (program, pattern, t, rule) => { const r = write(program, pattern, t, rule); return r.error ? "-" : r.text; };

test("as measured on the real programs", () => {
  for (const [program, pattern, eve, day, rule] of [
    ["java", "YYYY-MM-dd", "2027-12-31", "2027-01-01", "US"], ["java", "YYYY-MM-dd", "2027-12-31", "2027-01-01", "TR"], ["java", "YYYY-MM-dd", "2026-12-31", "2026-01-01", "ISO"],
    ["java", "yyyy-MM-DD", "2026-12-365", "2027-01-01"], ["java", "HH:mm:ss.SSS", "15:05:07.123", "09:05:07.123"], ["java", "ddd", "-", "-"], ["java", "yyyy-MM-ddTHH", "-", "-"], ["java", "yyyy'T'''HH", "2026T'15", "2027T'09"], ["java", "yyyy'T", "-", "-"],
    ["simple", "ss.SSSS", "07.0123", "07.0123"], ["simple", "YYYY w W", "2027 1 5", "2027 1 1", "US"],
    ["strftime", "%G-%m-%d %U %W %V", "2026-12-31 52 52 53", "2026-01-01 00 00 53"], ["strftime", "%Q %e", "%Q 31", "%Q  1"],
    ["php", "o-m-d H:m", "2026-12-31 15:12", "2026-01-01 09:01"], ["php", "jS \\a\\t G", "31st at 15", "1st at 9"],
    ["net", "YYYY-MM-DD", "YYYY-12-DD", "YYYY-01-DD"], ["net", "yyyy-MM-dd hh:mm tt", "2026-12-31 03:05 PM", "2027-01-01 09:05 AM"],
    ["postgres", "IYYY-MM-DD HH24:MM", "2026-12-31 15:12", "2026-01-01 09:01"], ["postgres", "Month|FMMonth|FMDDth|Dy", "December |December|31st|Thu", "January  |January|1st|Fri"],
    ["mysql", "%X-%m-%d %H:%i", "2026-12-31 15:05", "2026-01-01 09:05"], ["mysql", "%D %M %Q", "31st December Q", "1st January Q"],
    ["moment", "yyyy-MM-dd", "2026-12-Th", "2027-01-Fr"], ["moment", "gggg GGGG [at] Do", "2027 2026 at 31st", "2027 2026 at 1st"], ["dayjs", "yyyy-MM-dd", "yyyy-12-Th", "yyyy-01-Fr"],
    ["fns", "RRRR-MM-dd", "2026-12-31", "2026-01-01"], ["fns", "YYYY-MM-dd", "-", "-"],
  ]) { assert.equal(says(program, pattern, EVE, rule), eve, `${program} ${pattern}`); assert.equal(says(program, pattern, NEW, rule), day, `${program} ${pattern}`); }
});

test("what is put right", () => {
  for (const [program, pattern, fixed] of [
    ["java", "YYYY-MM-dd", "yyyy-MM-dd"], ["java", "yyyy-MM-DD HH:MM:SS", "yyyy-MM-dd HH:mm:ss"], ["java", "yyyy-mm-dd hh:mm:ss", "yyyy-MM-dd HH:mm:ss"], ["net", "YYYY-MM-DD", "yyyy-MM-dd"], ["dayjs", "yyyy-MM-dd", "YYYY-MM-DD"], ["moment", "yyyy-MM-dd", "yyyy-MM-DD"],
    ["strftime", "%G-%M-%d", "%Y-%m-%d"], ["php", "o-m-d H:m:s", "Y-m-d H:i:s"], ["postgres", "YYYY-MM-DD HH24:MM:SS", "YYYY-MM-DD HH24:MI:SS"], ["mysql", "%Y-%m-%d %H:%m", "%Y-%m-%d %H:%i"],
  ]) assert.equal(look(program, pattern).fixed, fixed, `${program} ${pattern}`);
});

test("good patterns are left alone", () => {
  for (const [program, pattern] of [["java", "yyyy-MM-dd'T'HH:mm:ss.SSS"], ["java", "yyyyMMddHHmmss"], ["java", "YYYY-'W'ww"], ["java", "EEE, d MMM yyyy h:mm a"], ["java", "mm:ss"], ["java", "yyyy-DDD"], ["net", "yyyy-MM-dd HH:mm:ss.fff"], ["strftime", "%d/%b/%Y:%H:%M:%S"], ["strftime", "%G-W%V-%u"], ["strftime", "%Y-%m-%d %H:%M:%S.%f %Z"], ["php", "D, d M Y H:i:s"], ["postgres", "YYYY-MM-DD HH24:MI:SS"], ["mysql", "%Y-%m-%d %H:%i:%s"], ["moment", "dddd, MMMM Do YYYY"], ["fns", "yyyy-MM-dd HH:mm"]]) assert.deepEqual(look(program, pattern).hints, [], `${program} ${pattern}`);
  for (const [name, p] of Object.entries(PROGRAMS)) { const g = p.good, sep = name === "php" ? " " : " "; assert.equal(says(name, `${g.year}-${g.month}-${g.day}${sep}${g.hour}:${g.minute}:${g.second}`, EVE), "2026-12-31 15:05:07", name); }
});

test("the wrong days", () => {
  assert.deepEqual(wrong("java", "YYYY-MM-dd", "ISO", 2026, 2).map((d) => `${d.day} ${d.writes}`), ["2027-01-01 2026", "2027-01-02 2026", "2027-01-03 2026"]);
  assert.equal(wrong("java", "yyyy-MM-dd", "US", 2026, 2).length, 0);
});

test("the command line", () => {
  const cli = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL("../bin/wrongyear.mjs", import.meta.url)), ...a], { encoding: "utf8" });
  assert.equal(cli("java", "yyyy-MM-dd").status, 0);
  assert.match(cli("java", "YYYY-MM-dd").stdout, /2027-12-31[\s\S]*yyyy-MM-dd[\s\S]*30 days/);
  const dir = mkdtempSync(join(tmpdir(), "wy-"));
  for (const [name, text] of Object.entries({
    "A.java": 'x = DateTimeFormatter.ofPattern("yyyy-MM-dd");\ny = new SimpleDateFormat("YYYY/MM/dd");\n', "b.py": 'd.strftime("%Y-%m-%d")\nd.strftime(\'%G%m%d\')\n', "c.cs": 'now.ToString("yyyy-mm-dd"); n.ToString("X2");\n', "d.php": "<?php echo date('Y-m-d H:m');\n", "e.sql": "select to_char(now(), 'YYYY-MM-DD HH24:MM'), date_format(x, '%Y-%m-%d');\n",
    "f.js": 'import moment from "moment"; moment().format("YYYY-MM-dd");\n', "g.ts": "import { format } from 'date-fns'; format(new Date(), 'yyyy-MM-dd hh:mm');\n", "h.sh": "tar czf b-$(date +%G%m%d).tgz x\n", "i.txt": 'ofPattern("YYYY")\n',
  })) writeFileSync(join(dir, name), text);
  const r = cli("--in", dir), out = r.stdout.replaceAll("\\", "/");
  assert.equal(r.status, 1, r.stderr);
  for (const at of ["A.java:2", "b.py:2", "c.cs:1", "d.php:1", "e.sql:1", "f.js:1", "g.ts:1", "h.sh:1"]) assert.ok(out.includes(`/${at}  `), `${at}\n${out}`);
  assert.match(out, /11 patterns read, 8 look wrong/);
  for (const bad of [[], ["cobol", "yyyy"], ["java"], ["java", "yyyy", "--at", "2026-13-01"], ["--in", "/no/such"], ["--no"]]) assert.equal(cli(...bad).status, 2, bad.join(" "));
});
