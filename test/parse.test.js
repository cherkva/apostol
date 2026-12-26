import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addresses, load, plain, printedPages, readFile, readings } from '../site/parse.js';
import { pageName, reference, spans } from '../site/names.js';

const read = lines => readFile(lines.join('\n\n'), 'x.md');
const map = pages => new Map(pages.map(p => [p.slug, p]));

test('a section and the places inside it each get an address', () => {
  const pages = read(['# ЯНУАРИ', '<!-- /january/5/ Навечерие -->', '## Навечерие', '<!-- #first-hour -->', '### На първия час', '### Из Деяния на Светите Апостоли — чтение (гл. 13, 25–32)', 'Братя…']);
  assert.deepEqual([...addresses(map(pages))], [['january/5/', 'Навечерие'], ['january/5/#first-hour', 'Из Деяния на Светите Апостоли — чтение (гл. 13, 25–32)']]);
});

test('each reading has the heading over it and its place in the Bible', () => {
  const [page] = read(['<!-- /january/5/ Навечерие -->', '## Навечерие', '<!-- #first-hour -->', '### На първия час', '### Прокимен, глас 4', 'Стих', '### Из Деяния на Светите Апостоли — чтение (гл. 13, 25–32)', 'Братя…',
    '<!-- #vespers -->', '### На вечернята', '### Из първото послание на Свети Апостол Павла до Коринтяни — чтение (гл. 9, 19–27)', 'Братя…']);
  assert.deepEqual(readings(page), [{ id: 'first-hour', label: 'На първия час', ref: 'Деян. 13, 25–32' }, { id: 'vespers', label: 'На вечернята', ref: '1 Кор. 9, 19–27' }]);
});

test('a page number alone before the title belongs to that section', () => {
  const pages = read(['<!-- /may/1/ А -->', '## ⟦7⟧ А', 'едно', 'две ⟦8⟧ три', '<!-- /may/2/ Б -->', '## Б', 'четири ⟦9⟧ пет']);
  assert.deepEqual([...printedPages(map(pages))], [
    [7, [{ slug: 'may/1', id: '' }]],
    [8, [{ slug: 'may/1', id: 'page-8' }, { slug: 'may/2', id: '' }]],
    [9, [{ slug: 'may/2', id: 'page-9' }]]
  ]);
  assert.throws(() => printedPages(map(read(['<!-- /may/1/ А -->', '## ⟦7⟧ А', 'б ⟦6⟧ в']))), /page 6 after page 7/);
});

test('mistakes in markers stop the build', () => {
  assert.throws(() => read(['<!-- may/21 -->', 'а']), /unknown marker/);
  assert.throws(() => read(['<!-- /may/1/ А -->', 'а', '<!-- #vespers -->']), /no text after it/);
  assert.throws(() => addresses(map(read(['<!-- /may/1/ А -->', '<!-- #vespers -->', 'а', '<!-- #vespers -->', 'б']))), /used twice/);
});

test('the heading of a reading gives a short reference', () => {
  assert.equal(reference('Из първото послание на Свети Апостол Павла до Тимотея — чтение (гл. 2, 1–7)'), '1 Тим. 2, 1–7');
  assert.equal(reference('Из Деяния на Светите Апостоли — чтение (гл. 1, 12–17, 21–26)'), 'Деян. 1, 12–17, 21–26');
  assert.equal(reference('Прокимен, глас 8'), '');
  assert.throws(() => reference('Из Битие — чтение (гл. 1, 1–5)'), /which book/);
});

test('a reference becomes verses as numbers, across chapters and books', () => {
  assert.deepEqual(spans('Рим. 13, 11 – 14, 4'), [['Рим.', 13011, 14004]]);
  assert.deepEqual(spans('Деян. 1, 12–17, 21–26'), [['Деян.', 1012, 1017], ['Деян.', 1021, 1026]]);
  assert.deepEqual(spans('1 Кор. 5, 6–8; Гал. 3, 13–14'), [['1 Кор.', 5006, 5008], ['Гал.', 3013, 3014]]);
  assert.throws(() => spans('Рим. осем'), /cannot read/);
});

test('names and plain text', () => {
  assert.equal(pageName('may/21', 'Св. Константин и Елена'), '21 май');
  assert.equal(pageName('pentecostarion/blind-man', 'Неделя на слепия'), 'Неделя на слепия');
  assert.equal(plain('## ⟦5⟧ **Из** [т. 5](https://x.y/)[^ред-1] *е*'), 'Из т. 5 е');
});

test('the text has all pages of the book, all its readings and no old or Latin letters', () => {
  const pages = load(new URL('..', import.meta.url).pathname), all = [...pages.values()];
  assert.equal(all.length, 745);
  assert.equal(all.flatMap(p => p.readings).length, 542);
  const text = all.filter(p => p.slug !== 'about').flatMap(p => p.blocks.map(b => b.src)).join('\n');
  assert.deepEqual(text.match(/[ѣѫѭ]|ъ(?=[\s.,;:!?])|[A-HJ-Za-z]/g) ?? [], []);
  // The I is in the name of Boris III on the title page.
  // Each reading is followed by its text, which begins with a capital letter.
  const wrong = all.flatMap(p => p.blocks.flatMap((b, i) => b.type === 'heading' && reference(plain(b.src)) && !/^(⟦\d+⟧ ?)?[„"]?\p{Lu}/u.test(p.blocks[i + 1]?.src ?? '') ? [p.slug] : []));
  assert.deepEqual(wrong, []);
  for (const p of all) for (const r of p.readings) assert.ok(spans(r.ref).every(([, from, to]) => from <= to), `${p.slug} ${r.ref}`);
});
