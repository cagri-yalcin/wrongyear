# WrongYear

[![tests](https://github.com/cagri-yalcin/wrongyear/actions/workflows/tests.yml/badge.svg)](https://github.com/cagri-yalcin/wrongyear/actions/workflows/tests.yml)

**It is December 31, 2026. The log says 2027.**

In many programs `yyyy` is the year and `YYYY` is the year that the week belongs to. On most days both are the same, so no test notices. Around New Year they are not. WrongYear shows what a date pattern really writes in ten programs, and finds such patterns in your code.

**[Try it in your browser](https://cagri-yalcin.github.io/wrongyear/)**. Nothing you type is sent anywhere.

![YYYY-MM-dd in Java writes December 31, 2026 as 2027-12-31](docs/demo.png)

## The same day, written by real programs

| Program | Pattern | Dec 31, 2026, 15:05 | Jan 1, 2027, 09:05 |
|---|---|---|---|
| Java, United States or Türkiye | `YYYY-MM-dd` | **2027**-12-31 | 2027-01-01 |
| Java, Germany or UK | `YYYY-MM-dd` | 2026-12-31 | **2026**-01-01 |
| Java | `yyyy-MM-DD` | 2026-12-**365** | 2027-01-01 |
| date, C, Python | `%G-%m-%d` | 2026-12-31 | **2026**-01-01 |
| PHP | `o-m-d H:m` | 2026-12-31 15:**12** | **2026**-01-01 09:**01** |
| PostgreSQL | `YYYY-MM-DD HH24:MM` | 2026-12-31 15:**12** | 2027-01-01 09:**01** |
| .NET | `YYYY-MM-DD` | **YYYY**-12-**DD** | **YYYY**-01-**DD** |
| Moment.js | `yyyy-MM-dd` | 2026-12-**Th** | 2027-01-**Fr** |
| date-fns | `YYYY-MM-dd` | refused, with an explanation | refused |

## When it matters

- **Logs and evidence.** Events of the last week of the year stand in the wrong year. A search by date does not find them, and a timeline puts them a year off.
- **Files that are sorted or deleted by date.** A backup that is called 2027-12-31 in December 2026 looks newest for a year.
- **Invoices, contracts, expiry dates.** A date that is a year off is right again a few days later, and nobody can repeat the fault.

## Search your own code

You need Node.js 20 or newer. There is nothing else to install, and files are only read.

```console
$ npx github:cagri-yalcin/wrongyear --in src
src/Report.java:14  YYYY-MM-dd   (Java, DateTimeFormatter)
  2026-12-31T15:45 is written as 2027-12-31
  YYYY is the year that the week belongs to. Around New Year that can be the year before or the year after.
  probably meant: yyyy-MM-dd
  the year is wrong on 30 days in ten years

9 patterns read, 1 look wrong.
```

It reads Java, Kotlin, Scala, C#, Python, Ruby, C, PHP, shell, SQL, JavaScript and TypeScript. The exit code is 1 if something looks wrong, so it can stand in a check. `wrongyear java YYYY-MM-dd --region TR` answers for one pattern.

## What it looks for

- the year of the week without a week next to it
- the month after the hour, and the minute where the month should be
- the day of the year, or the day of the week, where the day of the month should be
- hours up to 12 without AM or PM
- a fraction of a second after the minute
- letters that mean nothing to the program and are written out as they are

## What to do

1. **Use what is ready**, such as `ISO_LOCAL_DATE` in Java, `isoformat()` in Python, `"o"` in .NET and `toISOString()` in JavaScript.
2. **Test with December 31 and with January 1**, at 15:45, in years such as 2026 and 2027.
3. **Write the year of the week only next to a week**, as in 2026-W53.
4. **If old logs are wrong**, compare them with the time of the file or with another log before you sort by date.

## How it is checked

`bench/real.py` gives random patterns and random days to the real programs, many of them around New Year, and the tool has to write the same, letter by letter. If a program refuses a pattern, the tool has to refuse it, too.

In the last large runs that was 2,889,399 answers, with no difference. Every push asks about 200,000 new ones on GitHub.

Measured with Java 21 (`DateTimeFormatter` and `SimpleDateFormat`, three regions), .NET 8, glibc 2.39, PHP 8.3, PostgreSQL 16, MySQL 8.0, Moment.js 2.31, Day.js 1.11 and date-fns 4.4.

## Limits

- Names of months and days are English. The regions are about weeks only.
- Time zones, and letters that stand for them, are left out. The tool says so when it meets one.
- The search finds patterns that stand in the call itself. A pattern in a variable or a settings file is not found.
- It cannot know what you meant. The month after the hour can be right, if seldom.
- Python and Ruby were not asked themselves. Python hands the pattern to the C library, which was measured on Linux. Ruby has its own code for it.

## Before this

Java's own [documentation](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/format/DateTimeFormatter.html) has both letters, a few lines apart. Error Prone warns about `YYYY` in Java. This one covers ten programs and shows the days.

The fonts are Sofia Sans, Sofia Sans Extra Condensed and JetBrains Mono (OFL).

## Türkçe özet

Birçok programda `yyyy` yıl, `YYYY` ise haftanın ait olduğu yıldır. Yılın çoğu günü ikisi aynıdır, bu yüzden testler fark etmez; yılbaşında ayrılırlar. Java'da `YYYY-MM-dd` 31 Aralık 2026'yı Türkiye ve ABD ayarıyla 2027-12-31, 1 Ocak 2027'yi Almanya ayarıyla 2026-01-01 yazar. WrongYear bir tarih deseninin on programda gerçekte ne yazdığını gösterir, doğrusunu önerir ve koddaki böyle desenleri bulur. Gerçek programlarla 2.889.399 cevap karşılaştırıldı, fark çıkmadı. En sağlam yol hazır ISO biçimlerini kullanmak ve 31 Aralık ile 1 Ocak'ı test etmektir. Saat dilimleri kapsam dışıdır.

## Licence

MIT. Developed with Claude (AI) by İbrahim Çağrı Yalçın.
