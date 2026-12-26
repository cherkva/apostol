# Апостол на съвременен български

The Apostle (the book of Epistle readings) of the Bulgarian Orthodox Church as Markdown text, in today's spelling, made from a scan. It is published at https://cherkva.org/epistle/. The [church calendar](https://github.com/cherkva/calendar) links each day to its readings here.

Source: *Апостол, съдържащ подредени апостолски чтения за през всички дни на годината*, published by the Holy Synod, Sofia 1926. It is the book whose pages the Typikon of 1980 and the Patriarchate's yearly calendars refer to.

## Contents

| File | Content | Pages |
| --- | --- | --- |
| [00-nachalo.md](00-nachalo.md) | Title page | – |
| [01-ot-pasha-do-petdesetnitsa.md](01-ot-pasha-do-petdesetnitsa.md) | From Pascha to Pentecost | 1–62 |
| [02-ot-petdesetnitsa-do-velika-sabota.md](02-ot-petdesetnitsa-do-velika-sabota.md) | The weeks after Pentecost, the Triodion | 63–341 |
| [03-obshti-apostoli.md](03-obshti-apostoli.md) | General readings for each kind of saint | 343–368 |
| [04-mesetsoslov/](04-mesetsoslov/) | Fixed days, one file for each month from September to August | 369–542 |
| [05-razni-sluchai.md](05-razni-sluchai.md) | Readings for sacraments, funerals and other needs | 543–576 |
| [06-za-izdanieto.md](06-za-izdanieto.md) | About this edition (not from the book) | – |

Left out: the tables of Pascha at the end of the book (pp. 577–613) and its table of contents.

## How to read the files

- `⟦N⟧` marks the point where page N of the printed book begins. Page 342 holds only an ornament.
- `### Прокимен` is followed by the prokeimenon and its verse, `### Из … — чтение (гл. …)` by the reading.
- A paragraph that begins with `> ` is a direction, printed small in the book.
- Notes named `ред` (`[^ред-1]`) are made for this edition. Most of them mark misprints.
- A line such as `<!-- /may/21/ … -->` or `<!-- #vespers -->` gives the text after it its address.

## What was changed

The words are those of 1926. The spelling is today's: no ѣ, ѫ or final ъ, `в` and `във` by the present rule, and the present form of a word where only its form has changed. Where the words are the same as in the Synod's Bible, its spelling was followed. The stress marks that the book prints are kept as a grave accent. Marks that a reader made with a pencil in the scanned copy are left out. [06-za-izdanieto.md](06-za-izdanieto.md) says the same in Bulgarian, with examples.

## Addresses

| What | Address under `https://cherkva.org/epistle` |
| --- | --- |
| A fixed day | `/may/21/` |
| A day from Pascha to Pentecost | `/pentecostarion/blind-man/` |
| A day of a week after Pentecost | `/weeks/3/monday/` |
| A day of the Triodion | `/triodion/great-friday/#vespers` |
| A general reading | `/general/martyr/#1` |
| A printed page | `/page/151/` |

https://cherkva.org/epistle/addresses.txt lists them all. https://cherkva.org/epistle/readings.txt lists the readings with their printed pages and Bible places. The calendar keeps a copy of it for its tests.

Addresses are permanent. `npm test` compares them with [addresses.tsv](addresses.tsv). After adding one, run `npm run lock`. It refuses to drop or move a published one.

On its first day, 26 December 2026, the site was at `/apostol/`. The same addresses there lead here. [cherkva/cherkva.github.io](https://github.com/cherkva/cherkva.github.io) does that in its `404.html`.

## The site

```
npm ci
npm test         # every link opens a real place, no address is lost
npm run build    # writes _site/
```

The scripts are in [site/](site/). The pages load nothing from other sites. The front page and the pages of days load one file that is not in this repository: `/calendar/bg-orthodox-calendar.js`, which [cherkva/calendar](https://github.com/cherkva/calendar) publishes at the same address, cherkva.org. From it come today's reading, the next date of each page and the folk names for the search. Where the file is missing, only these are missing.

The fonts in [site/fonts/](site/fonts/) are [Sofia Sans](https://github.com/lettersoup/Sofia-Sans) 5.3.1 from Fontsource, unchanged, under the [SIL Open Font License](site/fonts/OFL.txt). GitHub Actions runs the tests on each pull request and publishes `main`. The picture for sharing, `site/social/epistle-bg.png`, is drawn by `social/make.js` in cherkva/calendar.

## How the text was made

A program (Tesseract, with three different models) read each page of the scan three times. The three readings were compared with each other and with the Synod's Bible text, which has nearly the same wording. Claude decided each kind of difference by looking at the scan. At the end 18 pages chosen at random, about 2,900 words, were read against the scan, and no wrong word was found.

No person has proofread the whole text. Check the scan before you rely on the exact wording of a passage.
