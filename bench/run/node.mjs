import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const from = createRequire(`${process.argv[2]}/x.js`), moment = from("moment"), dayjs = from("dayjs"), { format } = from("date-fns");
const ask = { moment: (d, p) => moment(d).format(p), dayjs: (d, p) => dayjs(d).format(p), fns: (d, p) => { try { return format(d, p); } catch { return "-"; } } };
console.warn = () => {};
const out = [];
for (const line of readFileSync(0, "utf8").split("\n").slice(0, -1)) { const [who, , at, pattern] = line.split("\t"); out.push(ask[who](new Date(at.slice(0, 23)), pattern)); }
process.stdout.write(out.join("\n") + "\n");
