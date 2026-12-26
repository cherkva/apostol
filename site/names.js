// The names a reader sees: the groups of pages, the Bible books, and how an address is cited.

export const SITE = 'https://cherkva.org/epistle/';

// The files in the order of the book. The last one is ours.
export const FILES = [
  '00-nachalo.md', '01-ot-pasha-do-petdesetnitsa.md', '02-ot-petdesetnitsa-do-velika-sabota.md', '03-obshti-apostoli.md',
  ...['09-septemvri', '10-oktomvri', '11-noemvri', '12-dekemvri', '01-yanuari', '02-fevruari', '03-mart', '04-april', '05-may', '06-yuni', '07-yuli', '08-avgust']
    .map(f => `04-mesetsoslov/${f}.md`),
  '05-razni-sluchai.md', '06-za-izdanieto.md'
];

// Each group has an index page of its own, such as /may/. 'of' is the name of a month inside a date.
const month = (slug, name) => ({ slug, name, of: name.toLowerCase() });
export const MONTHS = [
  month('september', 'Септември'), month('october', 'Октомври'), month('november', 'Ноември'), month('december', 'Декември'),
  month('january', 'Януари'), month('february', 'Февруари'), month('march', 'Март'), month('april', 'Април'),
  month('may', 'Май'), month('june', 'Юни'), month('july', 'Юли'), month('august', 'Август')
];
export const GROUPS = [
  { slug: 'pentecostarion', name: 'От Пасха до Петдесетница' },
  { slug: 'weeks', name: 'Седмици след Петдесетница' },
  { slug: 'triodion', name: 'От Неделя на митаря до Велика събота' },
  { slug: 'general', name: 'Общи апостоли' },
  ...MONTHS,
  { slug: 'occasions', name: 'Апостоли при разни случаи' }
];

// Everyday names that the book does not use for these days. Only the search reads them.
export const ALSO = {
  'september/8': 'Малка Богородица', 'september/14': 'Кръстовден', 'october/14': 'Петковден', 'october/26': 'Димитровден', 'november/8': 'Архангеловден Рангеловден',
  'december/4': 'Варвара', 'december/6': 'Никулден', 'december/20': 'Игнажден', 'december/25': 'Коледа', 'december/27': 'Стефановден',
  'january/1': 'Васильовден Сурваки', 'january/6': 'Йордановден', 'january/7': 'Ивановден', 'january/17': 'Антоновден', 'january/18': 'Атанасовден',
  'february/1': 'Трифон Зарезан', 'march/25': 'Благовец', 'april/23': 'Гергьовден', 'may/11': 'Кирил и Методий', 'may/21': 'Константин и Елена', 'june/24': 'Еньовден',
  'june/29': 'Петровден', 'july/20': 'Илинден', 'august/15': 'Голяма Богородица',
  'triodion/meatfare-sunday': 'Месни заговезни', 'triodion/cheesefare-sunday': 'Сирни заговезни', 'triodion/theodore-saturday': 'Тодоровден', 'triodion/palm-sunday': 'Цветница Връбница',
  'pentecostarion/pascha': 'Великден', 'pentecostarion/ascension': 'Спасовден', 'pentecostarion/pentecost': 'Света Троица', 'weeks/1/monday': 'Свети Дух', 'occasions/memorial-service': 'Задушница помен'
};

// The short names of the Bible books, found by a word in the heading of a reading.
const BOOKS = [['Деяния', 'Деян.'], ['Римляни', 'Рим.'], ['Коринтяни', 'Кор.'], ['Галатяни', 'Гал.'], ['Ефесяни', 'Ефес.'], ['Филипяни', 'Филип.'], ['Колосяни', 'Кол.'],
  ['Солуняни', 'Сол.'], ['Тимотея', 'Тим.'], ['Тита', 'Тит'], ['Филимона', 'Филим.'], ['Евреите', 'Евр.'], ['Иакова', 'Иак.'], ['Петра', 'Петр.'], ['Иоана Богослова', 'Иоан.'], ['Иуда', 'Иуда']];
const FIRST = [['първото', '1 '], ['второто', '2 '], ['третото', '3 ']];

// What a reader may type for each book. A shorter beginning, such as 'кор', is enough.
export const BOOK_NAMES = {
  'Деян.': 'деяния', 'Рим.': 'римляни', 'Кор.': 'коринтяни', 'Гал.': 'галатяни', 'Ефес.': 'ефесяни', 'Филип.': 'филипяни', 'Кол.': 'колосяни', 'Сол.': 'солуняни',
  'Тим.': 'тимотей тимотея', 'Тит': 'тит', 'Филим.': 'филимон', 'Евр.': 'евреи евреите', 'Иак.': 'яков иаков', 'Петр.': 'петрово петър', 'Иоан.': 'йоан иоан йоаново', 'Иуда': 'юда иуда'
};

// 'Из първото послание на Свети Апостол Павла до Тимотея — чтение (гл. 2, 1–7)' is '1 Тим. 2, 1–7'.
export function reference(heading) {
  const m = /^Из (.+) — чтение \(гл\. (.+)\)$/.exec(heading);
  if (!m) return '';
  const book = BOOKS.find(([word]) => m[1].includes(word)), n = FIRST.find(([word]) => m[1].includes(word));
  if (!book) throw new Error(`which book is this: ${heading}`);
  return `${n?.[1] ?? ''}${book[1]} ${m[2]}`;
}

// The verses of a reference as numbers, for the search: 'Рим. 13, 11 – 14, 4' is [['Рим.', 13011, 14004]].
export function spans(ref) {
  const out = [];
  let book = '';
  for (const part of ref.split('; ')) {
    const m = /^((?:\d )?\p{L}+\.? )?(\d+), (.+)$/u.exec(part);
    if (!m) throw new Error(`cannot read the reference ${ref}`);
    book = m[1]?.trim() ?? book;
    let chapter = +m[2];
    const rest = m[3].replace(/(\d+) – (\d+), (\d+)|(\d+)(?:–(\d+))?/g, (_, v, nextChapter, last, from, to) => {
      const start = chapter * 1000 + +(v ?? from);
      if (nextChapter) chapter = +nextChapter;
      out.push([book, start, chapter * 1000 + +(last ?? to ?? from)]);
      return '';
    });
    if (/[^, ]/.test(rest) || !book) throw new Error(`cannot read the reference ${ref}`);
  }
  return out;
}

// How a page is named in a list or a citation: '8 септември', or its title.
export function pageName(slug, title) {
  const [group, day] = slug.split('/'), of = MONTHS.find(m => m.slug === group)?.of;
  return of && /^\d+$/.test(day) ? `${day} ${of}` : title;
}
