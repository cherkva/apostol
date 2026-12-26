// Writes the site to _site/.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GROUPS } from './names.js';
import { addresses, load, printedPages } from './parse.js';
import { EMPTY, LAST_PAGE, renderGroup, renderHome, renderMissing, renderPage, renderPrinted, renderPrintedIndex, renderWeek, readingsList, searchIndex } from './render.js';

const here = fileURLToPath(new URL('.', import.meta.url));

export function site(root = resolve(here, '..')) {
  const pages = load(root), files = new Map(), all = [...pages.values()];
  const childrenOf = group => all.filter(p => p.slug.startsWith(`${group}/`));
  all.forEach((page, i) => {
    const [first, week] = page.slug.split('/'), group = GROUPS.find(g => g.slug === first);
    const crumbs = !group ? [] : first === 'weeks' ? [group, { slug: `weeks/${week}`, name: `${week}. седмица` }] : [group];
    files.set(`${page.slug}/index.html`, renderPage(page, { crumbs, prev: all[i - 1], next: all[i + 1] }));
  });
  for (const group of GROUPS) files.set(`${group.slug}/index.html`, renderGroup(group, childrenOf(group.slug)));
  const weeks = Map.groupBy(childrenOf('weeks'), p => +p.slug.split('/')[1]);
  for (const [n, days] of weeks) files.set(`weeks/${n}/index.html`, renderWeek(n, days, weeks.size));
  const printed = printedPages(pages);
  for (let n = 1; n <= LAST_PAGE; n++) {
    if (printed.has(n) === EMPTY.has(n)) throw new Error(`printed page ${n} is ${printed.has(n) ? 'not empty' : 'missing'}`);
    files.set(`page/${n}/index.html`, renderPrinted(n, printed.get(n), pages));
  }
  files.set('page/index.html', renderPrintedIndex());
  files.set('index.html', renderHome(pages, childrenOf));
  files.set('404.html', renderMissing());
  files.set('search.json', searchIndex(pages));
  files.set('addresses.txt', [...addresses(pages).keys()].join('\n') + '\n');
  files.set('readings.txt', readingsList(pages));
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = resolve(here, '../_site');
  rmSync(out, { recursive: true, force: true });
  const files = site();
  for (const [name, text] of files) {
    mkdirSync(join(out, name, '..'), { recursive: true });
    writeFileSync(join(out, name), text);
  }
  for (const f of ['style.css', 'script.js', 'favicon.svg', 'fonts', 'social']) cpSync(join(here, f), join(out, f), { recursive: true });
  console.log(`${files.size} files in ${out}`);
}
