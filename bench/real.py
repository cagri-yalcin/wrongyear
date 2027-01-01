"""Gives random patterns and random days to ten real programs and to the tool.

python3 bench/real.py NODE_MODULES_PARENT [--asks 20000] [--seed 1]

Needs root on Ubuntu 24.04 with java 21, dotnet 8, gcc, php, node, PostgreSQL 16 (running) and MySQL 8, whose client is
called as `mysql $MYSQL`; moment, dayjs and date-fns are taken from the folder that is named.
"""

import argparse
import collections
import glob
import json
import os
import pathlib
import random
import re
import shlex
import shutil
import subprocess
import sys

HERE = pathlib.Path(__file__).parent / "run"
WORK = pathlib.Path("/tmp/wrongyear")
SITE = pathlib.Path(__file__).parent.parent / "site" / "dates.js"
CODE = f"""import {{ write }} from "{SITE.resolve().as_uri()}"; import {{ readFileSync }} from "node:fs";
const out = readFileSync(0, "utf8").split("\\n").slice(0, -1).map((line) => {{
  const [who, rule, at, pattern] = line.split("\\t"), n = at.match(/\\d+/g).map(Number);
  const r = write(who, pattern, {{ y: n[0], M: n[1], d: n[2], H: n[3], m: n[4], s: n[5], us: n[6] }}, rule);
  return r.error === undefined ? r.text.replaceAll("\\n", "|").replaceAll("\\t", "~") : r.error.includes("not worked out") ? "?" : "-"; }});
process.stdout.write(out.join("\\n") + "\\n");"""
SIGNS = ["-", "-", "/", ".", " ", ":", ":", "_", ", ", "T"]


def letters(r: random.Random, known: str, most: int, quotes: bool = True) -> str:
    """A pattern in which a letter is repeated."""
    out = ""
    for _ in range(r.randrange(1, 7)):
        out += r.choice(known) * r.choice([1, 2, 2, 2, 3, 4, 4, most])
        out += "'T'" if quotes and r.random() < 0.08 else r.choice([*[s for s in SIGNS if s != "T"], ""])
    return out


def words(r: random.Random, known: list[str]) -> str:
    return "".join(r.choice(known) + r.choice([*SIGNS, ""]) for _ in range(r.randrange(1, 7)))


PG = [
    "YYYY",
    "YYY",
    "YY",
    "Y",
    "Y,YYY",
    "IYYY",
    "IYY",
    "IY",
    "I",
    "MM",
    "MI",
    "MS",
    "US",
    "DDD",
    "DD",
    "D",
    "ID",
    "IDDD",
    "HH24",
    "HH12",
    "HH",
    "SSSS",
]
PG += [
    "SS",
    "IW",
    "WW",
    "W",
    "Q",
    "J",
    "CC",
    "AM",
    "PM",
    "AD",
    "RM",
    "MONTH",
    "MON",
    "DAY",
    "DY",
    "yyyy",
    "mm",
    "dd",
    "hh24",
    "mi",
    "ss",
    "month",
]
PG += [
    "Month",
    "Mon",
    "Day",
    "Dy",
    "dy",
    "am",
    "FMMonth",
    "FMDD",
    "FMMM",
    "FMHH24",
    "DDth",
    "DDTH",
    "FMDDth",
    '"T"',
    '"of day"',
    "iyyy",
    "Mm",
    "hh",
]
MOMENTS = [
    "YYYY",
    "YY",
    "Y",
    "yyyy",
    "yy",
    "y",
    "gggg",
    "gg",
    "GGGG",
    "GG",
    "M",
    "MM",
    "MMM",
    "MMMM",
    "Mo",
    "D",
    "DD",
    "Do",
    "DDD",
    "DDDD",
    "d",
    "dd",
    "ddd",
    "dddd",
    "do",
    "e",
    "E",
    "H",
    "HH",
    "h",
    "hh",
    "k",
    "kk",
    "m",
    "mm",
    "s",
    "ss",
    "S",
    "SS",
    "SSS",
    "a",
    "A",
    "w",
    "ww",
    "W",
    "WW",
    "Q",
    "Qo",
    "[T]",
    "[at]",
    "L1",
]
MAKE = {
    "java": lambda r: letters(r, "yyyuYYYMMMLddDDHHhkKmmsSaEwWQG", 5),
    "simple": lambda r: letters(r, "yyyYYYMMMddDHHhkKmmsSaEuwWFGb", 5),
    "net": lambda r: "-" + letters(r, "yyyyMMMdddHHhmmsftgYDSnT", 5),
    "strftime": lambda r: words(r, ["%" + c for c in "YyCGgmbhBdejHklIMSpPaAuwVUWFDTRr%ntQ"]),
    "php": lambda r: words(r, [*"xXYyomnMFtdjSzHGhgisuvAaDlNwWLxQ", "\\T", "\\a\\t", "YmdHis"]),
    "postgres": lambda r: words(r, PG),
    "mysql": lambda r: words(r, ["%" + c for c in "YyxXmcbMdeDjHkhIlisSfpTraWwvVUu%QzO"]),
    "moment": lambda r: words(r, MOMENTS),
    "dayjs": lambda r: words(
        r,
        [
            *[
                "YYYY",
                "YY",
                "M",
                "MM",
                "MMM",
                "MMMM",
                "D",
                "DD",
                "d",
                "dd",
                "ddd",
                "dddd",
                "H",
                "HH",
                "h",
                "hh",
                "m",
                "mm",
                "s",
                "ss",
                "SSS",
                "a",
                "A",
                "[T]",
                "yyyy",
                "Y",
                "S",
                "G",
            ],
            "[at]",
        ],
    ),
    "fns": lambda r: letters(r, "yyyuRRYMMMddDEHHhkKmmsSawIi", 5),
}


def run(command: list, data: str, **more) -> list[str]:
    done = subprocess.run(command, input=data.encode(), capture_output=True, **more)
    lines = done.stdout.decode().split("\n")[:-1]
    if len(lines) != data.count("\n"):
        sys.exit(f"{command[0]}: {len(lines)} lines for {data.count(chr(10))}\n{done.stderr.decode()[-800:]}")
    return lines


def build() -> None:
    WORK.mkdir(exist_ok=True)
    WORK.chmod(0o755)
    subprocess.run(["gcc", "-O2", HERE / "c.c", "-o", WORK / "c"], check=True)
    subprocess.run(["javac", "-d", WORK, HERE / "Dates.java"], check=True, capture_output=True)
    where = str(pathlib.Path(os.path.realpath(shutil.which("dotnet"))).parent)
    refs = [f"-r:{x}" for x in glob.glob(f"{where}/packs/Microsoft.NETCore.App.Ref/8*/ref/net8.0/*.dll")]
    (WORK / "using.cs").write_text("global using System;\n")
    csc = max(glob.glob(f"{where}/sdk/8*/Roslyn/bincore/csc.dll"))
    subprocess.run(
        ["dotnet", csc, "-nologo", "-nullable", f"-out:{WORK}/net.dll", *refs, WORK / "using.cs", HERE / "net.cs"],
        check=True,
    )
    version = os.path.basename(max(glob.glob(f"{where}/shared/Microsoft.NETCore.App/8*")))
    frame = {"tfm": "net8.0", "framework": {"name": "Microsoft.NETCore.App", "version": version}}
    frame["configProperties"] = {"System.Globalization.Invariant": True}
    (WORK / "net.runtimeconfig.json").write_text(json.dumps({"runtimeOptions": frame}))


def sql(command: list[str], rows: list[list[str]], expression: str) -> list[str]:
    quoted = [(r[2].replace("T", " "), r[3].replace("\\", "\\\\").replace("'", "''")) for r in rows]
    text = "\n".join("SELECT " + expression % q + ";" for q in quoted)
    return run(command, text + "\n")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("modules")
    p.add_argument("--asks", type=int, default=20000)
    p.add_argument("--seed", type=int, default=1)
    a = p.parse_args()
    r = random.Random(a.seed)
    build()
    quiet = {**os.environ, "JAVA_TOOL_OPTIONS": "", "_JAVA_OPTIONS": "", "TZ": "UTC", "LC_ALL": "C.UTF-8"}
    ask = {
        "java": ["java", "-cp", WORK, "Dates"],
        "net": ["dotnet", WORK / "net.dll"],
        "strftime": [WORK / "c"],
        "php": ["php", HERE / "php.php"],
        "moment": ["node", HERE / "node.mjs", str(pathlib.Path(a.modules).resolve())],
    }
    ask |= {"simple": ask["java"], "dayjs": ask["moment"], "fns": ask["moment"]}
    bad = 0
    for who, make in MAKE.items():
        rows = []
        for _ in range(a.asks):
            year = r.choice([1999, 2024, 2025, 2026, 2027, 2028, 2032, r.randrange(1971, 2100)])
            month, day = r.choice(
                [(1, r.randrange(1, 8)), (12, r.randrange(24, 32)), (r.randrange(1, 13), r.randrange(1, 29))]
            )
            clock = [r.choice([0, 1, 9, 11, 12, 13, 23]), r.choice([0, 5, 59, r.randrange(60)]), r.choice([0, 7, 59])]
            at = f"{year}-{month:02}-{day:02}T{clock[0]:02}:{clock[1]:02}:{clock[2]:02}.{r.choice([0, 1000, 123456, 999999, 50000]):06}"
            rule, pattern = r.choice(["US", "TR", "ISO"]) if who in ("java", "simple") else "US", make(r)
            if (who, rule) == ("simple", "ISO"):
                pattern = re.sub("MMM+", "MM", pattern.replace("a", "k"))  # Germany writes pm for PM and Sept for Sep
            rows.append([who, rule, at, pattern])
        data = "".join("\t".join(x) + "\n" for x in rows)
        if who == "postgres":
            there = sql(["su", "postgres", "-c", "psql -qAt"], rows, "to_char(timestamp '%s', E'%s')")
        elif who == "mysql":
            there = sql(
                ["mysql", *shlex.split(os.environ.get("MYSQL", "")), "-N", "--raw"], rows, "DATE_FORMAT('%s', '%s')"
            )
        else:
            there = run(ask[who], data, env=quiet)
        here = run(["node", "--input-type=module", "-e", CODE], data)
        all_of = [
            x for x in zip(rows, there, here, strict=True) if x[2] != "?"
        ]  # "?" are letters that the tool says it leaves out
        off = [(x, y, z) for x, y, z in all_of if y != z]
        bad += len(off)
        count = collections.Counter(y == "-" for y in there)
        print(f"{who:9}{len(all_of) - len(off)} of {len(all_of)} the same, {count[True]} refused")
        for x, y, z in off[:5]:
            print(f"    {x[1]} {x[2]} {x[3]!r}\n        really   {y!r}\n        the tool {z!r}")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
