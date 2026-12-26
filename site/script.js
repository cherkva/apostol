// What the pages need a script for: the search on the front page, the reading for today, and the next date of a page.
// The days come from the calendar's own file, /calendar/bg-orthodox-calendar.js. Without it the search still finds the printed names.
(() => {
  const C = window.BgOrthodoxCalendar, $ = id => document.getElementById(id);
  const HERE = 'https://cherkva.org/apostol/', CALENDAR = 'https://cherkva.org/calendar/';
  const pad = n => String(n).padStart(2, '0');
  const now = new Date();
  // The day n days from today, by the reader's own clock.
  const day = n => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n); return C.day(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); };
  const dateOf = (d, year) => new Intl.DateTimeFormat('bg', { weekday: 'long', day: 'numeric', month: 'long', ...year && { year: 'numeric' }, timeZone: 'UTC' }).format(new Date(d.date));
  const link = (href, text) => { const a = document.createElement('a'); a.href = href; a.textContent = text; return a; };
  // Relative, so that a copy of the site opens its own pages.
  const root = document.querySelector('link[rel="stylesheet"]').getAttribute('href').replace('style.css', '');
  const place = url => root + url.slice(HERE.length);
  // '25 декември' and 'Рим. 8' stay on one line.
  const whole = text => text.replace(/(\d|\p{L}\.) (?=[\p{L}\d])/gu, '$1\u00a0');
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  // The page that the book has under the date itself.
  const slugOf = d => `${MONTHS[+d.date.slice(5, 7) - 1]}/${+d.date.slice(8)}`;
  // Each reading with the day it belongs to: 'Евр. 2, 11–18 (26 декември)'.
  const readings = d => d.apostle.flatMap((r, i) => [i ? '; ' : '', link(place(r.url), whole(r.bg.replace('Апостол, ', '')))]);

  const today = $('today');
  if (today && C?.day('2026-12-25').apostle) {
    const d = day(0), h = document.createElement('h2'), p = document.createElement('p');
    h.textContent = `Днес, ${dateOf(d)}`;
    p.append(`${d.title.bg}. `, ...d.apostle.length ? ['Апостол: ', ...readings(d), '.'] : ['За днес няма апостол.']);
    today.append(h, p);
  } else if (today) today.hidden = true;

  const when = document.querySelector('.when');
  if (when) {
    const page = document.querySelector('link[rel="canonical"]').href, slug = page.slice(HERE.length, -1);
    const dated = MONTHS.includes(slug.split('/')[0]) && /\d$/.test(slug), silent = $('text').classList.contains('silent');
    let d;
    // Eight years ahead reach 29 February from any day.
    for (let n = 0; C && !d && n < (dated ? 2930 : 800); n++) {
      const x = day(n);
      if (silent && dated ? slugOf(x) === slug : x.apostle?.some(r => r.url.split('#')[0] === page)) d = x;
    }
    if (d) {
      when.append(d.date === day(0).date ? 'Днес, ' : 'Следващият път: ', link(`${CALENDAR}#${d.date}`, dateOf(d, true)));
      if (silent && d.apostle?.length) when.append('. Тогава се чете: ', ...readings(d));
    } else when.hidden = true;
  }

  const q = $('q');
  if (!q) return;
  const MOST = 40;
  const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300\u0301]/g, '').normalize('NFC').match(/[\p{L}\d]+/gu) ?? [];
  const SMALL = new Set(['св', 'свети', 'света', 'свето', 'светите', 'на', 'в', 'във', 'и', 'г', 'ден', 'апостол', 'апостолът', 'до', 'към', 'послание', 'гл', 'глава', 'ст', 'стих']);
  const has = (list, wanted) => wanted.every(w => list.some(x => /^\d/.test(w) ? x === w : x.startsWith(w)));

  let index;
  // The file is asked for when the reader comes to the field.
  const load = () => index ??= fetch('search.json').then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(({ books, pages }) => {
    const items = pages.map(([slug, name, title, refs, also]) => ({ slug, name, title, refs, words: words(`${name} ${title} ${also} ${slug.replace(/\D+/g, ' ')}`) }));
    // The calendar has other names of the same days, such as Игнажден. The page of a date gets the feasts of that date,
    // and a page of the triodion the feasts that move with Pascha.
    const bySlug = new Map(items.map(i => [i.slug, i]));
    for (let n = 0; C && n < 366; n++) {
      const d = day(n), moving = d.apostle?.map(r => r.url.slice(HERE.length).split('/').slice(0, 2).join('/')).find(s => /^(triodion|pentecostarion)\//.test(s));
      for (const o of d.observances) bySlug.get(o.type === 'fixed' ? slugOf(d) : moving)?.words.push(...words(`${o.name.bg} ${o.folk?.bg ?? ''}`));
    }
    return { books: Object.entries(books).map(([short, names]) => [short, names.split(' ')]), items };
  });

  // '1 Кор. 13', 'римляни 8, 14' or 'до Тита 2': the books it can mean, with the verses as numbers.
  const verses = (books, all) => {
    const some = all.filter(w => !SMALL.has(w)), n = /^[123]$/.test(some[0]) ? some.shift() : '';
    const [book, chapter, verse, ...rest] = some;
    if (!book || !/^\p{L}{2,}$/u.test(book) || some.slice(1).some(w => !/^\d+$/.test(w)) || rest.length) return;
    const found = books.filter(([short, names]) => [words(short)[0], ...names].some(x => x.startsWith(book))).map(([short]) => short);
    if (!found.length || !chapter && !n && found.length > 3) return;
    const from = chapter ? chapter * 1000 + (+verse || 0) : 0;
    return { fits: ([b, x, y]) => found.some(s => n ? b === `${n} ${s}` : b.replace(/^\d /, '') === s) && (!chapter || (verse ? x <= from && from <= y : x < from + 1000 && from <= y)), start: from };
  };

  const show = (item, refs = item.refs.map(r => r[0])) => {
    const li = document.createElement('li'), a = link(`${item.slug}/`, item.title || item.name);
    if (item.title) { const b = document.createElement('b'); b.textContent = item.name; a.prepend(b, ' '); }
    li.append(a);
    if (refs.length) { const span = document.createElement('span'); span.className = 'ref'; span.textContent = whole(refs.slice(0, 3).join('; ')) + (refs.length > 3 ? ` и още ${refs.length - 3}` : ''); li.append(' ', span); }
    return li;
  };

  let turn = 0;
  const search = async () => {
    const mine = ++turn, all = words(q.value), found = $('found'), results = $('results');
    document.querySelector('.home').classList.toggle('searching', all.length > 0);
    if (!all.length) { found.textContent = ''; results.replaceChildren(); return []; }
    let data;
    try { data = await load(); } catch {
      index = null;
      if (mine === turn) found.textContent = 'Търсенето не можа да се зареди. Опитайте пак.';
      return [];
    }
    // A slower answer to older words must not replace a newer one.
    if (mine !== turn) return [];
    const some = all.filter(w => !SMALL.has(w)), wanted = some.length ? some : all, bible = verses(data.books, all);
    const named = data.items.filter(i => has(i.words, wanted)).map(i => [i]);
    const read = !bible ? [] : data.items.map(i => {
      const fit = i.refs.filter(([, spans]) => spans.some(bible.fits));
      return [i, fit.map(r => r[0]), Math.min(...fit.flatMap(([, spans]) => spans.filter(bible.fits).map(s => s[1])))];
    }).filter(x => x[1].length).sort((a, b) => a[2] - b[2]);
    const hits = [...read, ...named.filter(([i]) => !read.some(r => r[0] === i))];
    found.textContent = !hits.length ? 'Няма ден или четиво с тези думи.' : hits.length === 1 ? '1 място' : `${hits.length} места${hits.length > MOST ? `, показани са първите ${MOST}` : ''}`;
    results.replaceChildren(...hits.slice(0, MOST).map(([i, refs]) => show(i, refs)));
    return [...results.querySelectorAll('a')];
  };
  q.addEventListener('focus', () => load().catch(() => { index = null; }), { once: true });
  q.addEventListener('input', search);
  $('search').addEventListener('submit', async e => {
    e.preventDefault();
    const hits = await search();
    if (hits.length === 1) location.href = hits[0].href;
    else hits[0]?.focus();
  });
  // After Back the field can still hold the words.
  window.addEventListener('pageshow', () => { if (q.value) search(); });

  $('find').addEventListener('submit', e => {
    e.preventDefault();
    location.href = `page/${e.target.n.valueAsNumber}/`;
  });
})();
