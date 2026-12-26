// Turns pages into HTML. All links between pages are relative, so the site also works from another address or from a folder.
import MarkdownIt from 'markdown-it';
import { MARK, plain, startsPage } from './parse.js';
import { ALSO, BOOK_NAMES, GROUPS, MONTHS, SITE, pageName, reference, spans } from './names.js';

// Page 342 holds only an ornament.
export const EMPTY = new Set([342]);
export const LAST_PAGE = 576;

const md = new MarkdownIt();
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const t = tokens[i], href = t.attrGet('href');
  if (href.startsWith(SITE)) t.attrSet('href', env.root + href.slice(SITE.length));
  return self.renderToken(tokens, i, options);
};

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const rootOf = slug => '../'.repeat(slug ? slug.split('/').length : 0) || './';
const cut = (s, n) => s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n)).replace(/[\s,.:;—-]+$/, '')}…`;
const upper = s => s[0].toUpperCase() + s.slice(1);
// '1 Тим. 3, 13' breaks only after the chapter.
const whole = ref => ref.replace(/(\d|\p{L}\.?) (?=\p{L}|\d)/gu, '$1\u00a0');

// Asked for right after the styles, or the browser would find them only once it has read those.
const FONTS = ['sofia-sans-cyrillic', 'sofia-sans-latin', 'sofia-sans-extra-condensed-cyrillic', 'sofia-sans-extra-condensed-latin'];
const ITALICS = ['sofia-sans-cyrillic-italic', 'sofia-sans-latin-italic'];
const fontsFor = html => html.includes('<em>') ? [...FONTS, ...ITALICS] : FONTS;

// The dates come from the calendar's own file. It is at the same site, outside this repository. Where it is missing, the pages only lack the dates.
const scripts = root => `<noscript><style>.scripted{display:none!important}</style></noscript>
<script defer src="/calendar/bg-orthodox-calendar.js"></script>
<script defer src="${root}script.js"></script>
`;

function shell({ slug, title, description, main, canonical = slug && `${slug}/`, head = '', root = rootOf(slug) }) {
  return `<!DOCTYPE html>
<html lang="bg">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Черква">
<meta property="og:locale" content="bg_BG">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${canonical}">
<meta property="og:image" content="${SITE}social/apostol-bg.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Апостол: апостолските четива за всеки ден. Отворена книга в църковна врата">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}style.css">
${fontsFor(main).map(f => `<link rel="preload" href="${root}fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n')}
${head}</head>
<body>
<a class="skip" href="#text">Към текста</a>
<header><div class="in">
  <a class="name i i-book" href="${root}">Апостол</a>
  <nav aria-label="Сайт"><a class="i i-calendar" href="https://cherkva.org/calendar/">Календар</a> <a class="i i-book" href="https://cherkva.org/typikon/">Типик</a> <a class="i i-church" href="https://cherkva.org/">Черква</a></nav>
</div></header>
${main}
<footer><div class="in">
  <p>Текстът е от „Апостол“, издание на Св. Синод на Българската църква, София, 1926. Думите на книгата са запазени, а правописът е днешният. Бележките под текста са добавени тук.</p>
  <p id="made">Текстът е разчетен от сканирано копие с помощта на изкуствен интелект и не е прочетен изцяло от човек. <a href="${root}about/">Как е направен и какво е променено</a>. За грешка пишете <a href="https://github.com/cherkva/apostol/issues">на страницата на проекта</a>.</p>
  <p>Независим проект, а не официален сайт на Българската православна църква.</p>
</div></footer>
</body>
</html>
`;
}

const label = page => {
  const name = pageName(page.slug, page.title);
  return name === page.title ? name : `${name}. ${page.title}`;
};
const refs = page => page.readings.map(r => r.ref);
// Days that the book names without a reading of their own.
const silent = page => /^(\d+|[a-z-]+)$/.test(page.slug.split('/').at(-1)) && page.slug.includes('/') && !page.readings.length;
const DATED = new Set(['pentecostarion', 'weeks', 'triodion', ...MONTHS.map(m => m.slug)]);

// One page of the Apostle.
export function renderPage(page, { crumbs, prev, next }) {
  const root = rootOf(page.slug), env = { root };
  const name = pageName(page.slug, page.title), full = label(page).replace(`${name}. `, `${name}: `);
  const used = [];
  const inline = src => md.renderInline(src.replace(/^> /, ''), env)
    .replace(MARK, (_, n) => `<span class="pg" id="page-${n}"><span class="vh">[стр. </span>${n}<span class="vh">]</span></span>`)
    .replace(/\[\^ред-(\d+)\]/g, (all, n) => {
      if (!page.notes.has(`ред-${n}`)) throw new Error(`/${page.slug}/: note ${n} is missing`);
      used.push(n);
      return `<sup id="ref-${used.length}"><a href="#note-${used.length}"><span class="vh">Бележка </span>${used.length}</a></sup>`;
    });
  let verse = false, text = false;
  const html = page.blocks.map((b, i) => {
    const id = b.ids.map((x, k) => k ? '' : ` id="${x}"`).join('');
    if (b.type === 'heading') {
      const [, hashes, src] = /^(#+) ([\s\S]*)$/.exec(b.src), level = Math.max(1, hashes.length - 1);
      verse = plain(b.src).startsWith('Прокимен');
      text = Boolean(reference(plain(b.src)));
      if (level === 1) {
        return `<h1>${name === page.title ? esc(page.title) : `<span class="date">${esc(name)}</span><span class="vh">: </span>${esc(page.title)}`}</h1>`;
      }
      return `<h${level}${id}${text ? ' class="source"' : verse ? ' class="tone"' : ''}>${inline(src).replace(/ \((гл\. [^)]+)\)/, ' <span class="place">($1)</span>')}</h${level}>`;
    }
    if (b.type === 'rubric') return `<p class="rubric"${id}>${inline(b.src)}</p>`;
    if (b.type === 'list') return `<div class="table"${id}>${md.render(b.src, env)}</div>`;
    const was = text;
    text = false;
    if (verse) return `<p class="prokeimenon"${id}>${inline(b.src).replace('<em>Стих.</em>', '<span class="red">Стих.</span>')}</p>`;
    return `<p${was ? ' class="reading"' : ''}${id}>${inline(b.src)}</p>`;
  });
  const several = page.readings.length > 1;
  const toc = several ? `<nav class="toc" id="contents" aria-label="На тази страница"><h2>На тази страница</h2><ul>${page.readings.map(r =>
    `<li><a href="#${r.id}">${r.label ? `${esc(r.label)}: ` : ''}${esc(whole(r.ref))}</a></li>`).join('')}</ul></nav>` : '';
  const notes = used.map((n, i) => `<li id="note-${i + 1}"><a href="#ref-${i + 1}" title="Обратно към текста">${i + 1}</a> ${md.renderInline(page.notes.get(`ред-${n}`), env)}</li>`);
  const step = (p, rel, arrow) => p ? `<a rel="${rel}" href="${root}${p.slug}/"><span>${arrow}</span> ${esc(cut(label(p), 90))}</a>` : '<span></span>';
  const dated = DATED.has(page.slug.split('/')[0]), printed = page.readings.length > 0;
  // A printed page that begins with the title is marked here, not inside the title.
  const from = startsPage(page.blocks[0]) ? `<span id="page-${page.from}">${page.from}</span>` : page.from;
  const where = `В печатната книга: стр. ${from}${page.to > page.from ? `–${page.to}` : ''}`;
  const none = silent(page) && !page.blocks.some(b => b.type === 'rubric')
    ? `<p class="none">Книгата само назовава този ден. Отделен апостол за него няма. Вижте апостола за <a href="${root}weeks/">седмичния ден</a> или <a href="${root}general/">общите апостоли</a> за светии.</p>` : '';
  const first = page.blocks.find(b => b.type === 'text' && !b.src.startsWith('*Стих.*') && b.src.length > 200) ?? page.blocks.find(b => b.type === 'text');
  return shell({
    slug: page.slug, title: `${cut(full, 90)} | Апостол`, head: dated ? scripts(root) : '',
    description: cut([full, refs(page).join('; '), first && plain(first.src)].filter(Boolean).join('. '), 200),
    main: `<main class="in page">
<nav class="crumbs" aria-label="Къде сте"><a href="${root}">Апостол</a>${crumbs.map(p => ` <span aria-hidden="true">›</span> <a href="${root}${p.slug}/">${esc(p.name)}</a>`).join('')}</nav>
<article id="text"${toc ? ' class="with-toc"' : silent(page) ? ' class="silent"' : ''}>
<div class="head">
${html[0]}
${dated ? '<p class="when scripted"></p>\n' : ''}${page.from ? `<p class="made">${where}</p>\n` : ''}${printed ? '<p class="made">Текстът е разчетен с изкуствен интелект и не е прочетен изцяло от човек. <a href="#made">Повече</a></p>\n' : ''}</div>
${toc}
<div class="body">
${html.slice(1).join('\n')}
${none}${notes.length ? `<section class="notes"><h2>Бележки</h2>\n<ul>\n${notes.join('\n')}\n</ul></section>` : ''}
</div>
</article>
${prev || next ? `<nav class="step" aria-label="Съседни страници">${step(prev, 'prev', '←')}${step(next, 'next', '→')}</nav>` : ''}
</main>`
  });
}

const item = (root, page, name = pageName(page.slug, page.title)) => {
  const [first, ...more] = refs(page);
  return `<li${first ? '' : ' class="silent"'}><a href="${root}${page.slug}/">${name === page.title ? esc(name) : `<b>${esc(name)}</b> ${esc(page.title)}`}</a>${
    first ? ` <span class="ref">${esc(whole(first))}${more.length ? ` и още ${more.length}` : ''}</span>` : ''}</li>`;
};
const listOf = (root, pages) => `<ul class="list">${pages.map(p => item(root, p)).join('')}</ul>`;

const page = (slug, name, crumbs, description, body) => {
  const root = rootOf(slug);
  return shell({
    slug, title: `${name} | Апостол`, description,
    main: `<main class="in index" id="text">
<nav class="crumbs" aria-label="Къде сте"><a href="${root}">Апостол</a>${crumbs.map(c => ` <span aria-hidden="true">›</span> <a href="${root}${c.slug}/">${esc(c.name)}</a>`).join('')}</nav>
<h1>${esc(name)}</h1>
${body}
</main>`
  });
};

const ORDINAL = ['първа', 'втора', 'трета', 'четвърта', 'пета', 'шеста', 'седма', 'осма'];
const ABOUT = {
  general: 'Четат се на празник на светия, за когото книгата няма отделен апостол.',
  occasions: 'За тайнства, молебени, погребение, панихида и други нужди.'
};
export function renderGroup(group, pages) {
  const root = '../', about = ABOUT[group.slug];
  let body = listOf(root, pages);
  if (group.slug === 'weeks') body = `${chips(root, pages)}\n${weeksOf(pages).map(([n, days]) => `<section><h2 id="week-${n}"><a href="${root}weeks/${n}/">${n}. седмица</a></h2>${listOf(root, days)}</section>`).join('\n')}`;
  if (group.slug === 'pentecostarion') {
    // Each week from Pascha is a Sunday and the six days after it.
    const weeks = Array.from({ length: Math.ceil(pages.length / 7) }, (_, i) => pages.slice(i * 7, i * 7 + 7));
    body = weeks.map((days, i) => `<section><h2>${i ? i === 7 ? 'Петдесетница' : `${upper(ORDINAL[i])} седмица` : 'Светла седмица'}</h2>${listOf(root, days)}</section>`).join('\n');
  }
  const silentDays = group.of && pages.some(silent) ? '<p class="hint">За дните без посочено четиво книгата няма отделен апостол.</p>' : '';
  return page(group.slug, group.name, [], `${group.name}: всички четива от Апостола, с местата им в Библията.`, `${about ? `<p class="hint">${about}</p>` : silentDays}\n${body}`);
}

const weeksOf = pages => [...Map.groupBy(pages, p => +p.slug.split('/')[1])];
const chips = (root, pages) => `<nav class="chips" aria-label="Седмици след Петдесетница">${weeksOf(pages).map(([n]) => `<a href="${root}weeks/${n}/">${n}</a>`).join(' ')}</nav>`;

// /weeks/5/ lists the days of one week.
export function renderWeek(n, days, last) {
  const step = (x, rel, text) => x >= 1 && x <= last ? `<a rel="${rel}" href="../../weeks/${x}/">${text}</a>` : '<span></span>';
  return page(`weeks/${n}`, `${n}. седмица след Петдесетница`, [GROUPS.find(g => g.slug === 'weeks')], `Апостолът за всеки ден от ${n}. седмица след Петдесетница.`,
    `${n > 32 ? '<p class="hint">Неделята на тази седмица е в <a href="../../triodion/">постния триод</a>.</p>\n' : ''}${listOf('../../', days)}
<nav class="step" aria-label="Съседни седмици">${step(n - 1, 'prev', `<span>←</span> ${n - 1}. седмица`)}${step(n + 1, 'next', `<span>→</span> ${n + 1}. седмица`)}</nav>`);
}

// What the search on the front page reads: the names of the Bible books, and for each page
// [address, name, title, readings with their verses as numbers, everyday names].
export const searchIndex = pages => JSON.stringify({
  books: BOOK_NAMES,
  pages: [...pages.values()].filter(p => p.slug.includes('/')).map(p => {
    const name = pageName(p.slug, p.title);
    return [p.slug, name, name === p.title ? '' : p.title, refs(p).map(r => [r, spans(r)]), ALSO[p.slug] ?? ''];
  })
});

// The address, the printed page and the Bible place of each reading. cherkva/calendar keeps a copy for its tests.
// A page with several readings also has a line of its own.
export const readingsList = pages => [...pages.values()].filter(p => p.readings.length).flatMap(p => {
  let printed = p.from;
  const at = [];
  for (const b of p.blocks) {
    if (startsPage(b)) printed = +/⟦(\d+)⟧/.exec(b.src)[1];
    if (b.type === 'heading' && reference(plain(b.src))) at.push(printed);
    printed = [...b.src.matchAll(MARK)].reduce((_, m) => +m[1], printed);
  }
  const lines = p.readings.map((r, i) => `${p.slug}/${r.id ? `#${r.id}` : ''}\t${at[i]}\t${r.ref}`);
  return p.readings.some(r => r.id) ? [`${p.slug}/\t\t`, ...lines] : lines;
}).join('\n') + '\n';

export function renderHome(pages, childrenOf) {
  const group = slug => GROUPS.find(g => g.slug === slug);
  const head = slug => `<h2><a href="${slug}/">${esc(group(slug).name)}</a></h2>`;
  const sundays = childrenOf('pentecostarion').filter((_, i) => i % 7 === 0 || i === 39);
  return shell({
    slug: '', title: 'Апостол на съвременен български език',
    description: 'Апостолските четива за всеки ден от годината с прокимените, по изданието на Св. Синод (София, 1926) с днешен правопис.',
    head: scripts('./'),
    main: `<main class="in home" id="text">
<h1>Апостол</h1>
<p class="lead">Апостолските четива за всички дни на годината, с прокимените, на български език. По изданието на Св. Синод от 1926 г., с днешен правопис.</p>
<p class="made" lang="en">The Apostle (Epistle readings) is in Bulgarian only. The <a href="https://cherkva.org/calendar/?lang=en">calendar</a> is also in English.</p>
<section class="today scripted" id="today"></section>
<search class="scripted"><form class="search" id="search"><label for="q">Намерете ден, празник или място от Библията</label>
<input id="q" type="search" enterkeyhint="go" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="6 декември, Никулден, Рим. 8" aria-describedby="found"></form>
<p class="found" id="found" role="status"></p>
<ul class="list results" id="results"></ul></search>
<div class="groups">
<section class="wide"><h2>По месеци</h2><nav class="chips" aria-label="Месеци">${MONTHS.map(m => `<a href="${m.slug}/">${m.name}</a>`).join(' ')}</nav></section>
<section class="wide">${head('weeks')}${chips('./', childrenOf('weeks'))}</section>
<section>${head('triodion')}${listOf('./', childrenOf('triodion'))}</section>
<section>${head('pentecostarion')}${listOf('./', sundays)}<p class="all"><a href="pentecostarion/">Всички дни до Петдесетница</a></p></section>
<section>${head('general')}${listOf('./', childrenOf('general'))}</section>
<section>${head('occasions')}${listOf('./', childrenOf('occasions'))}</section>
</div>
<form id="find" action="page/"><label for="n">Страница от печатната книга</label> <input id="n" name="n" type="number" inputmode="numeric" min="1" max="${LAST_PAGE}" required> <button>Отвори</button></form>
<p class="all"><a href="title-page/">Заглавна страница на книгата</a> <a href="about/">За това издание</a></p>
</main>`
  });
}

// /page/151/ opens the place where printed page 151 begins. Where several sections begin on one page, it lists them.
export function renderPrinted(n, places, pages) {
  const slug = `page/${n}`, root = rootOf(slug);
  const href = p => `${root}${p.slug}/${p.id ? `#${p.id}` : ''}`;
  const link = (x, rel, text) => x >= 1 && x <= LAST_PAGE ? `<a rel="${rel}" href="${root}page/${x}/">${text}</a>` : '<span></span>';
  const what = !places ? '<p>На тази страница от печатната книга няма текст.</p>' : `<p>На тази страница от печатната книга са:</p>
<ul class="list">${places.map((p, i) => `<li><a href="${href(p)}">${esc(label(pages.get(p.slug)))}</a>${p.id && i === 0 && places.length > 1 ? ' (продължение)' : ''}</li>`).join('')}</ul>`;
  const go = places?.length === 1 ? `<meta http-equiv="refresh" content="0; url=${href(places[0])}">\n` : '';
  return shell({
    slug, title: `Стр. ${n} | Апостол`, description: `Страница ${n} от печатния Апостол (София, 1926).`,
    canonical: go ? `${places[0].slug}/` : `${slug}/`, head: go,
    main: `<main class="in printed" id="text"><h1>Страница ${n}</h1>\n${what}
<nav class="step" aria-label="Съседни страници">${link(n - 1, 'prev', `<span>←</span> Страница ${n - 1}`)}${link(n + 1, 'next', `<span>→</span> Страница ${n + 1}`)}</nav></main>`
  });
}

export const renderPrintedIndex = () => shell({
  slug: 'page', title: 'По страници | Апостол', description: 'Апостолът по страниците на печатната книга (София, 1926).',
  main: `<main class="in printed" id="text"><h1>По страниците на печатната книга</h1>\n<p class="numbers">${Array.from({ length: LAST_PAGE }, (_, i) => i + 1).filter(n => !EMPTY.has(n)).map(n => `<a href="${n}/">${n}</a>`).join(' ')}</p></main>`
});

export const renderMissing = () => shell({
  slug: '', title: 'Няма такава страница | Апостол', description: 'Няма такава страница.', root: SITE, canonical: '',
  main: `<main class="in printed" id="text"><h1>Няма такава страница</h1>
<p>Всички четива са <a href="${SITE}">на началната страница</a>.</p></main>`
});
