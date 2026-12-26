// Reads the Markdown files into pages. A page is one address, such as may/21, and holds the blocks of text that belong to it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILES, reference } from './names.js';

const SECTION = /^<!-- \/(\S+)\/ (.+?) -->$/;
const ANCHORS = /^<!-- ((?:#\S+ ?)+)-->$/;
const NOTE = /^\[\^([^\]]+)\]: (.+)$/;
export const MARK = /⟦(\d+)⟧/g;

const kind = src => /^#{1,4} /.test(src) ? 'heading' : /^> /.test(src) ? 'rubric' : /^[-|] ?/.test(src) ? 'list' : 'text';

// Blank lines divide blocks. A heading, a marker or a note is always one line.
function blocks(source) {
  const out = [];
  let open = null;
  source.split('\n').forEach((text, i) => {
    const alone = /^(#{1,4} |<!--|\[\^[^\]]+\]: )/.test(text);
    if (!text.trim()) open = null;
    else if (open && !alone) open.src += `\n${text}`;
    else {
      out.push({ src: text, line: i + 1 });
      open = alone ? null : out.at(-1);
    }
  });
  return out;
}

export function readFile(source, file) {
  const pages = [], notes = new Map();
  let page = null, ids = [];
  const fail = (b, why) => { throw new Error(`${file}:${b.line}: ${why}`); };
  for (const b of blocks(source)) {
    if (b.src.startsWith('<!--')) {
      const section = SECTION.exec(b.src), anchors = ANCHORS.exec(b.src);
      if (section) pages.push(page = { slug: section[1], title: section[2], file, notes, blocks: [] });
      else if (anchors) ids.push(...anchors[1].trim().split(' ').map(a => a.slice(1)));
      else fail(b, `unknown marker ${b.src}`);
      continue;
    }
    const note = NOTE.exec(b.src);
    if (note) notes.set(note[1], note[2]);
    // Before the first section stands only the name of the file.
    else if (page) {
      page.blocks.push({ type: kind(b.src), src: b.src, ids });
      ids = [];
    } else if (!/^# /.test(b.src)) fail(b, 'text before the first section');
  }
  if (ids.length) throw new Error(`${file}: marker #${ids[0]} has no text after it`);
  return pages;
}

export function load(root) {
  const pages = new Map();
  for (const file of FILES) {
    for (const page of readFile(readFileSync(join(root, file), 'utf8'), file)) {
      if (pages.has(page.slug)) throw new Error(`${file}: /${page.slug}/ is already used`);
      pages.set(page.slug, page);
    }
  }
  let now = 0;
  for (const page of pages.values()) {
    page.readings = readings(page);
    // The printed pages that the text stands on: 'from' and 'to'.
    const marks = page.blocks.flatMap(b => [...b.src.matchAll(MARK)].map(m => +m[1]));
    if (!marks.length && (!now || page.slug === 'about')) continue;
    page.from = startsPage(page.blocks[0]) ? marks[0] : now;
    page.to = now = marks.at(-1) ?? now;
  }
  return pages;
}

// Does a printed page begin right where this text does?
export const startsPage = block => /^(#+ )?⟦/.test(block.src);

// The readings of a page: where each begins, the heading over it ('На вечернята', 'Или'), and its place in the Bible.
export function readings(page) {
  const out = [];
  let id = '', label = '';
  for (const b of page.blocks) {
    if (b.ids.length) [id, label] = [b.ids[0], ''];
    if (b.type !== 'heading') continue;
    const text = plain(b.src), ref = reference(text);
    if (ref) out.push({ id, label, ref });
    else if (/^### /.test(b.src) && !text.startsWith('Прокимен')) label = text;
  }
  return out;
}

// Every place that has an address, with its opening words: may/21/, january/5/#vespers.
export function addresses(pages) {
  const out = new Map();
  for (const page of pages.values()) {
    const add = (id, src) => {
      const key = `${page.slug}/${id ? `#${id}` : ''}`;
      if (out.has(key)) throw new Error(`${key} is used twice`);
      out.set(key, src);
    };
    add('', page.title);
    page.blocks.forEach((b, i) => {
      // An anchor stands over a heading, so the words that tell one place from another are those of the reading.
      const text = page.blocks.slice(i).find(x => x.type === 'heading' && reference(plain(x.src)));
      for (const id of b.ids) add(id, plain((text ?? b).src));
    });
  }
  return out;
}

export const plain = src => src
  .replace(MARK, '').replace(/\[\^[^\]]+\]/g, '').replace(/\]\([^)]*\)/g, '').replace(/<[^>]+>/g, ' ')
  .replace(/^(#+|>) /, '').replace(/[*\\[\]]/g, '').replace(/\s+/g, ' ').trim();

// Where each printed page can be read: the text that runs on from the page before, then each section that starts on it.
export function printedPages(pages) {
  const out = new Map();
  let now = 0;
  for (const page of pages.values()) {
    let begun = false;
    for (const b of page.blocks) {
      const marks = [...b.src.matchAll(MARK)].map(m => +m[1]);
      const atStart = startsPage(b);
      if (!begun && !atStart && now && page.slug !== 'about') out.get(now).push({ slug: page.slug, id: '' });
      for (const [i, n] of marks.entries()) {
        if (n <= now) throw new Error(`/${page.slug}/: page ${n} after page ${now}`);
        now = n;
        out.set(n, [{ slug: page.slug, id: !begun && !i && atStart ? '' : `page-${n}` }]);
      }
      begun = true;
    }
  }
  return out;
}
