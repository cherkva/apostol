import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { site } from '../site/build.js';
import { ALSO } from '../site/names.js';
import { broken, current, likeness, locked } from '../site/lock.js';

const SITE_FOLDER = new URL('../site/', import.meta.url);
const files = site();
const html = [...files].filter(([f]) => f.endsWith('.html'));
const ids = new Map(html.map(([f, text]) => [f, [...text.matchAll(/ id="([^"]+)"/g)].map(m => m[1])]));

test('every link inside the site opens an existing page and place', () => {
  const bad = [];
  let count = 0;
  for (const [from, text] of html) {
    for (const [, link] of text.matchAll(/(?:href="|content="0; url=)([^"]*)"/g)) {
      const url = new URL(link, `https://cherkva.org/epistle/${from.replace(/index\.html$/, '')}`);
      if (url.origin !== 'https://cherkva.org' || !url.pathname.startsWith('/epistle/')) continue;
      count++;
      const path = url.pathname.slice('/epistle/'.length);
      const to = !path || path.endsWith('/') ? `${path}index.html` : path;
      if (/^(style\.css|favicon\.svg|fonts\/.+)$/.test(to)) {
        if (!existsSync(new URL(to, SITE_FOLDER))) bad.push(`${from}: ${link}`);
        continue;
      }
      if (!files.has(to) || (url.hash && !ids.get(to).includes(decodeURIComponent(url.hash.slice(1))))) bad.push(`${from}: ${link}`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(count > 10000);
});

test('the pages load nothing from other sites', () => {
  const css = readFileSync(new URL('style.css', SITE_FOLDER), 'utf8');
  const loads = html.flatMap(([f, text]) =>
    [...text.matchAll(/<link rel="(?!canonical)[^>]*href="([^"]+)"|<(?:script|img|iframe)[^>]*src="([^"]+)"/g)].map(m => `${f}: ${m[1] ?? m[2]}`));
  assert.ok(loads.length > html.length);
  // The page for wrong addresses can open at any depth, so its links are whole addresses of this site.
  // The icons are drawings inside the styles. The w3.org address in them is the name of the SVG format, and nothing is loaded from it.
  const own = ['https://cherkva.org/epistle/', "xmlns='http://www.w3.org/2000/svg'"];
  assert.deepEqual([...loads, css].filter(s => /(https?:)?\/\//.test(own.reduce((t, o) => t.replaceAll(o, ''), s))), []);
});

test('the only file from outside this repository is the calendar, and it is there for the days', () => {
  const scripts = new Map(html.map(([f, text]) => [f, [...text.matchAll(/<script defer src="([^"]+)"/g)].map(m => m[1])]));
  const wrong = [...scripts].filter(([f, list]) => {
    const root = '../'.repeat(f.split('/').length - 1) || './';
    return list.length && list.join() !== `/calendar/bg-orthodox-calendar.js,${root}script.js`;
  });
  assert.deepEqual(wrong, []);
  assert.ok(existsSync(new URL('script.js', SITE_FOLDER)));
  const dated = [...scripts].filter(([, list]) => list.length).map(([f]) => f);
  for (const f of ['index.html', 'may/21/index.html', 'weeks/3/monday/index.html', 'triodion/great-friday/index.html', 'pentecostarion/pascha/index.html']) assert.ok(dated.includes(f), f);
  for (const f of ['may/index.html', 'general/martyr/index.html', 'occasions/index.html', 'page/342/index.html']) assert.ok(!dated.includes(f), f);
});

test('the search knows every page, every verse and the names that people use', () => {
  const { books, pages } = JSON.parse(files.get('search.json'));
  const bySlug = new Map(pages.map(p => [p[0], p]));
  for (const [slug, name] of Object.entries(ALSO)) assert.equal(bySlug.get(slug)?.[4], name, slug);
  assert.equal(pages.flatMap(p => p[3]).length, 542);
  for (const [slug] of pages) assert.ok(files.has(`${slug}/index.html`), slug);
  const unknown = pages.flatMap(p => p[3]).flatMap(([, spans]) => spans).filter(([book]) => !books[book.replace(/^\d /, '')]);
  assert.deepEqual(unknown, []);
});

test('a page shows the place in the Bible and says how the text was read', () => {
  const page = files.get('december/26/index.html');
  assert.match(page, /class="source">[^<]*<span class="place">\(гл\. 2, 11–18\)<\/span>/);
  const printed = html.filter(([, text]) => text.includes('class="reading"'));
  assert.ok(printed.length > 480, `${printed.length}`);
  assert.deepEqual(printed.filter(([, text]) => !text.includes('<p class="made">Текстът е разчетен с изкуствен интелект')).map(([f]) => f), []);
});

test('a day without a reading says so, and one with a reading does not', () => {
  const none = html.filter(([, text]) => text.includes('<p class="none">')).map(([f]) => f);
  assert.ok(none.includes('march/26/index.html') || files.get('march/26/index.html').includes('class="rubric"'));
  assert.deepEqual(none.filter(f => files.get(f).includes('class="reading"')), []);
  const empty = html.filter(([f, text]) => /^[a-z]+\/\d+\/index\.html$/.test(f) && !/^(weeks|page)\//.test(f) && !text.includes('class="reading"') && !text.includes('<p class="none">') && !text.includes('class="rubric"'));
  assert.deepEqual(empty.map(([f]) => f), []);
});

test('from a printed page one can go to the pages beside it', () => {
  const beside = n => [...files.get(`page/${n}/index.html`).matchAll(/<a rel="(prev|next)" href="\.\.\/\.\.\/page\/(\d+)\/"/g)].map(m => +m[2]);
  assert.deepEqual([beside(1), beside(342), beside(576)], [[2], [341, 343], [575]]);
});

test('the list of readings has the printed page of each, in the order of the book', () => {
  const lines = files.get('readings.txt').trim().split('\n').map(l => l.split('\t')), at = Object.fromEntries(lines.map(([a, page, ref]) => [a, `${page} ${ref}`]));
  assert.equal(lines.filter(l => l[2]).length, 542);
  // Pages that the Typikon and the Patriarchate's calendars name for these readings.
  assert.equal(at['weeks/17/sunday/'], '185 2 Кор. 6, 16 – 7, 1');
  assert.equal(at['december/6/'], '424 Евр. 13, 17–21');
  assert.equal(at['triodion/great-friday/#ninth-hour'], '338 Евр. 10, 19–31');
  const pages = lines.filter(l => l[1]).map(l => +l[1]);
  assert.deepEqual(pages, [...pages].sort((a, b) => a - b));
});

test('every font in the styles is in the repository, and the other way round', () => {
  const css = readFileSync(new URL('style.css', SITE_FOLDER), 'utf8');
  const used = [...css.matchAll(/url\(fonts\/([^)]+)\)/g)].map(m => m[1]).sort();
  assert.deepEqual(readdirSync(new URL('fonts/', SITE_FOLDER)).sort(), ['OFL.txt', ...used].sort());
});

test('a page asks early for exactly the fonts that it uses', () => {
  const wrong = html.filter(([, text]) => text.includes('style.css') && (text.match(/rel="preload"/g) ?? []).length !== (/<em>/.test(text) ? 6 : 4));
  assert.deepEqual(wrong.map(([f]) => f), []);
});

test('every page has a title, a text and a sharp picture for sharing, and the picture is in the repository', () => {
  const tag = (text, name) => text.match(new RegExp(`<meta property="${name}" content="([^"]+)">`))?.[1];
  const wrong = html.filter(([, text]) => !(tag(text, 'og:title') && tag(text, 'og:description') && tag(text, 'og:image') === 'https://cherkva.org/epistle/social/epistle-bg-v2.png'));
  assert.deepEqual(wrong.map(([f]) => f), []);
  const png = readFileSync(new URL('social/epistle-bg-v2.png', SITE_FOLDER)), home = files.get('index.html');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [+tag(home, 'og:image:width'), +tag(home, 'og:image:height')]);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2400, 1260]); // twice the least that Facebook asks for
  assert.ok(png.length < 600_000, 'too large for WhatsApp');
});

test('no page uses an id twice, and every page has one main heading', () => {
  assert.deepEqual([...ids].filter(([, list]) => new Set(list).size < list.length).map(([f]) => f), []);
  assert.deepEqual(html.filter(([, text]) => (text.match(/<h1/g) ?? []).length !== 1).map(([f]) => f), []);
});

test('no Markdown is left in the pages', () => {
  assert.deepEqual(html.filter(([, text]) => /\*\*|⟦|\[\^|\]\(|<!-- [/#]/.test(text)).map(([f]) => f), []);
});

test('published addresses still open the same text', () => {
  const now = current(), before = locked();
  assert.deepEqual(broken(before, now), [], 'see "Addresses" in README.md');
  assert.deepEqual([...now.keys()].filter(a => !before.has(a)), [], 'new addresses: run npm run lock');
});

test('a corrected word is the same text, another reading is not', () => {
  assert.ok(likeness('Из Деяния на Светите Апостоли — чтение (гл. 1, 1–8)', 'Из Деяния на Светите апостоли — чтение (гл. 1, 1–8)') > 0.9);
  assert.ok(likeness('Навечерие на Рождество Христово', 'Света Петка Търновска') < 0.4);
});
