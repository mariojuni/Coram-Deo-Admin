import JSZip from 'jszip';

/**
 * Canonical 66-book table mapping 1-based book number (01..66) to USFM code and name.
 */
export const CANONICAL_BOOKS = [
  null, // 1-indexed
  { number: 1, usfm: 'GEN', name: 'Genesis' },
  { number: 2, usfm: 'EXO', name: 'Exodus' },
  { number: 3, usfm: 'LEV', name: 'Leviticus' },
  { number: 4, usfm: 'NUM', name: 'Numbers' },
  { number: 5, usfm: 'DEU', name: 'Deuteronomy' },
  { number: 6, usfm: 'JOS', name: 'Joshua' },
  { number: 7, usfm: 'JDG', name: 'Judges' },
  { number: 8, usfm: 'RUT', name: 'Ruth' },
  { number: 9, usfm: '1SA', name: '1 Samuel' },
  { number: 10, usfm: '2SA', name: '2 Samuel' },
  { number: 11, usfm: '1KI', name: '1 Kings' },
  { number: 12, usfm: '2KI', name: '2 Kings' },
  { number: 13, usfm: '1CH', name: '1 Chronicles' },
  { number: 14, usfm: '2CH', name: '2 Chronicles' },
  { number: 15, usfm: 'EZR', name: 'Ezra' },
  { number: 16, usfm: 'NEH', name: 'Nehemiah' },
  { number: 17, usfm: 'EST', name: 'Esther' },
  { number: 18, usfm: 'JOB', name: 'Job' },
  { number: 19, usfm: 'PSA', name: 'Psalms' },
  { number: 20, usfm: 'PRO', name: 'Proverbs' },
  { number: 21, usfm: 'ECC', name: 'Ecclesiastes' },
  { number: 22, usfm: 'SNG', name: 'Song of Solomon' },
  { number: 23, usfm: 'ISA', name: 'Isaiah' },
  { number: 24, usfm: 'JER', name: 'Jeremiah' },
  { number: 25, usfm: 'LAM', name: 'Lamentations' },
  { number: 26, usfm: 'EZK', name: 'Ezekiel' },
  { number: 27, usfm: 'DAN', name: 'Daniel' },
  { number: 28, usfm: 'HOS', name: 'Hosea' },
  { number: 29, usfm: 'JOL', name: 'Joel' },
  { number: 30, usfm: 'AMO', name: 'Amos' },
  { number: 31, usfm: 'OBA', name: 'Obadiah' },
  { number: 32, usfm: 'JON', name: 'Jonah' },
  { number: 33, usfm: 'MIC', name: 'Micah' },
  { number: 34, usfm: 'NAM', name: 'Nahum' },
  { number: 35, usfm: 'HAB', name: 'Habakkuk' },
  { number: 36, usfm: 'ZEP', name: 'Zephaniah' },
  { number: 37, usfm: 'HAG', name: 'Haggai' },
  { number: 38, usfm: 'ZEC', name: 'Zechariah' },
  { number: 39, usfm: 'MAL', name: 'Malachi' },
  { number: 40, usfm: 'MAT', name: 'Matthew' },
  { number: 41, usfm: 'MRK', name: 'Mark' },
  { number: 42, usfm: 'LUK', name: 'Luke' },
  { number: 43, usfm: 'JHN', name: 'John' },
  { number: 44, usfm: 'ACT', name: 'Acts' },
  { number: 45, usfm: 'ROM', name: 'Romans' },
  { number: 46, usfm: '1CO', name: '1 Corinthians' },
  { number: 47, usfm: '2CO', name: '2 Corinthians' },
  { number: 48, usfm: 'GAL', name: 'Galatians' },
  { number: 49, usfm: 'EPH', name: 'Ephesians' },
  { number: 50, usfm: 'PHP', name: 'Philippians' },
  { number: 51, usfm: 'COL', name: 'Colossians' },
  { number: 52, usfm: '1TH', name: '1 Thessalonians' },
  { number: 53, usfm: '2TH', name: '2 Thessalonians' },
  { number: 54, usfm: '1TI', name: '1 Timothy' },
  { number: 55, usfm: '2TI', name: '2 Timothy' },
  { number: 56, usfm: 'TIT', name: 'Titus' },
  { number: 57, usfm: 'PHM', name: 'Philemon' },
  { number: 58, usfm: 'HEB', name: 'Hebrews' },
  { number: 59, usfm: 'JAS', name: 'James' },
  { number: 60, usfm: '1PE', name: '1 Peter' },
  { number: 61, usfm: '2PE', name: '2 Peter' },
  { number: 62, usfm: '1JN', name: '1 John' },
  { number: 63, usfm: '2JN', name: '2 John' },
  { number: 64, usfm: '3JN', name: '3 John' },
  { number: 65, usfm: 'JUD', name: 'Jude' },
  { number: 66, usfm: 'REV', name: 'Revelation' },
];

const NOTE_ID_REGEX = /^n(\d{2})(\d{3})(\d{3})(?:-(\d{2})(\d{3})(\d{3}))?$/;
const VERSE_HREF_REGEX = /#v(\d{2})(\d{3})(\d{3})$/;
const NOTE_ON_PREFIX_REGEX = /^[A-Z0-9\s]+—NOTE ON$/i;

/**
 * Parses an EPUB study-note paragraph id (e.g. `n01001001-01002003`) into coordinates.
 */
export function parseNoteId(id) {
  if (!id) return null;
  const match = NOTE_ID_REGEX.exec(id.trim());
  if (!match) return null;

  const bookNumber = parseInt(match[1], 10);
  const startChapter = parseInt(match[2], 10);
  const startVerse = parseInt(match[3], 10);
  const endBookNumber = match[4] ? parseInt(match[4], 10) : bookNumber;
  const endChapter = match[5] ? parseInt(match[5], 10) : startChapter;
  const endVerse = match[6] ? parseInt(match[6], 10) : startVerse;

  const book = CANONICAL_BOOKS[bookNumber];
  if (!book) return null;

  return {
    bookNumber,
    bookId: book.usfm,
    bookName: book.name,
    startChapter,
    startVerse,
    endBookNumber,
    endChapter,
    endVerse,
  };
}

/**
 * Converts an EPUB internal verse href (`part0155.html#v19090002`) into `PSA.90.2`.
 */
export function parseVerseHref(href) {
  if (!href) return null;
  const match = VERSE_HREF_REGEX.exec(href.trim());
  if (!match) return null;
  const book = CANONICAL_BOOKS[parseInt(match[1], 10)];
  if (!book) return null;
  const chapter = parseInt(match[2], 10);
  const verse = parseInt(match[3], 10);
  return `${book.usfm}.${chapter}.${verse}`;
}

/**
 * Sanitizes and normalizes an HTML node tree into clean inline HTML.
 * Strips Calibre classes, removes `BOOK—NOTE ON` + ref prefix, and rewrites cross-ref links.
 */
function sanitizeInlineNodes(nodes, doc) {
  const container = doc.createElement('div');

  const transformNode = (node) => {
    if (node.nodeType === 3) {
      return doc.createTextNode(node.textContent);
    }
    if (node.nodeType !== 1) return null;

    const tag = node.tagName.toLowerCase();

    if (tag === 'a') {
      const passageRef = parseVerseHref(node.getAttribute('href'));
      if (passageRef) {
        const span = doc.createElement('span');
        span.className = 'xref';
        span.setAttribute('data-ref', passageRef);
        span.textContent = node.textContent;
        return span;
      }
      return doc.createTextNode(node.textContent);
    }

    if (tag === 'br') {
      return doc.createElement('br');
    }

    const allowedTag =
      tag === 'strong' || tag === 'b'
        ? 'strong'
        : tag === 'i' || tag === 'em'
          ? 'em'
          : tag === 'sup' || tag === 'sub' || tag === 'small'
            ? tag
            : null;

    if (allowedTag) {
      const el = doc.createElement(allowedTag);
      for (const child of Array.from(node.childNodes)) {
        const transformed = transformNode(child);
        if (transformed) el.appendChild(transformed);
      }
      return el;
    }

    // Unwrap unknown inline tags (like <span>) while keeping children
    const frag = doc.createDocumentFragment();
    for (const child of Array.from(node.childNodes)) {
      const transformed = transformNode(child);
      if (transformed) frag.appendChild(transformed);
    }
    return frag;
  };

  for (const node of nodes) {
    const transformed = transformNode(node);
    if (transformed) container.appendChild(transformed);
  }

  return {
    html: container.innerHTML.trim(),
    text: container.textContent.replace(/\s+/g, ' ').trim(),
  };
}

/**
 * Normalizes a single `<p id="n...">` DOM element into a structured note object.
 */
export function normalizeNoteElement(pEl, doc) {
  const coords = parseNoteId(pEl.getAttribute('id'));
  if (!coords) return null;

  const children = Array.from(pEl.childNodes);
  let startIndex = 0;
  let ref = `${coords.startChapter}:${coords.startVerse}`;
  if (coords.endChapter !== coords.startChapter) {
    ref = `${coords.startChapter}:${coords.startVerse}–${coords.endChapter}:${coords.endVerse}`;
  } else if (coords.endVerse !== coords.startVerse) {
    ref = `${coords.startChapter}:${coords.startVerse}–${coords.endVerse}`;
  }

  // Strip leading `<strong><small>BOOK—NOTE ON</small></strong>` and `<strong>1:1–2:3</strong>`
  while (startIndex < children.length) {
    const node = children[startIndex];
    if (node.nodeType === 3 && !node.textContent.trim()) {
      startIndex++;
      continue;
    }
    if (node.nodeType === 1 && node.tagName.toLowerCase() === 'strong') {
      const txt = node.textContent.trim();
      if (NOTE_ON_PREFIX_REGEX.test(txt)) {
        startIndex++;
        continue;
      }
      if (/^\d+:\d+(?:[–-]\d+(?::\d+)?)?$/.test(txt)) {
        ref = txt;
        startIndex++;
        continue;
      }
    }
    break;
  }

  const { html, text } = sanitizeInlineNodes(children.slice(startIndex), doc);

  return {
    id: pEl.getAttribute('id'),
    ref,
    bookId: coords.bookId,
    bookNumber: coords.bookNumber,
    bookName: coords.bookName,
    startChapter: coords.startChapter,
    startVerse: coords.startVerse,
    endChapter: coords.endChapter,
    endVerse: coords.endVerse,
    bodyHtml: html,
    bodyText: text,
  };
}

/**
 * Parses a single XHTML string from the EPUB and merges its study notes into `chaptersMap`.
 */
export function parseStudyNotesHtml(htmlString, chaptersMap = {}, commentaryId = 'macarthur-esv') {
  if (!htmlString || !htmlString.includes('id="n')) return chaptersMap;

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  const paragraphs = Array.from(doc.querySelectorAll('p'));

  let lastNote = null;

  for (const p of paragraphs) {
    const id = p.getAttribute('id');
    if (id && NOTE_ID_REGEX.test(id)) {
      const note = normalizeNoteElement(p, doc);
      if (!note) continue;

      const passageId = `${note.bookId}.${note.startChapter}`;
      if (!chaptersMap[passageId]) {
        chaptersMap[passageId] = {
          commentaryId,
          passageId,
          bookId: note.bookId,
          bookNumber: note.bookNumber,
          bookName: note.bookName,
          chapter: note.startChapter,
          notes: [],
        };
      }

      const storedNote = {
        id: note.id,
        ref: note.ref,
        startChapter: note.startChapter,
        startVerse: note.startVerse,
        endChapter: note.endChapter,
        endVerse: note.endVerse,
        bodyHtml: note.bodyHtml,
        bodyText: note.bodyText,
      };
      chaptersMap[passageId].notes.push(storedNote);
      lastNote = storedNote;
    } else if (lastNote && !p.className.includes('return') && !p.querySelector('a[href*="part0002"]')) {
      // Continuation paragraph without an `n...` id
      const { html, text } = sanitizeInlineNodes(Array.from(p.childNodes), doc);
      if (text && !/^return to/i.test(text)) {
        lastNote.bodyHtml = `${lastNote.bodyHtml}<br/><br/>${html}`;
        lastNote.bodyText = `${lastNote.bodyText}\n\n${text}`;
      }
    }
  }

  return chaptersMap;
}

/**
 * Extracts spine-ordered HTML file paths from `content.opf` if present.
 */
function getSpinePathsFromOpf(opfXml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(opfXml, 'application/xml');

  const title = doc.querySelector('title')?.textContent?.trim() || 'Study Bible Commentary';
  const creator = doc.querySelector('creator')?.textContent?.trim() || '';

  const manifest = {};
  for (const item of Array.from(doc.querySelectorAll('manifest > item'))) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) manifest[id] = href;
  }

  const spinePaths = [];
  for (const itemref of Array.from(doc.querySelectorAll('spine > itemref'))) {
    const idref = itemref.getAttribute('idref');
    if (idref && manifest[idref]) {
      spinePaths.push(manifest[idref]);
    }
  }

  return { title, creator, spinePaths };
}

/**
 * Parses an EPUB file (ArrayBuffer, Uint8Array, Blob, or File) and extracts normalized per-chapter study notes.
 */
export async function parseCommentaryEpub(input, options = {}) {
  const { commentaryId = 'macarthur-esv', onProgress } = options;
  const zip = await JSZip.loadAsync(input);

  let title = 'Study Bible Commentary';
  let creator = '';
  let candidatePaths = [];

  const opfFile = zip.file('content.opf') || zip.file(/content\.opf$/i)[0];
  if (opfFile) {
    const opfXml = await opfFile.async('string');
    const opfMeta = getSpinePathsFromOpf(opfXml);
    title = opfMeta.title;
    creator = opfMeta.creator;
    const opfDir = opfFile.name.includes('/') ? opfFile.name.replace(/[^/]+$/, '') : '';
    candidatePaths = opfMeta.spinePaths
      .map((p) => `${opfDir}${p}`)
      .filter((p) => /\.(x?html)$/i.test(p) && zip.file(p));
  }

  if (candidatePaths.length === 0) {
    candidatePaths = Object.keys(zip.files)
      .filter((name) => !zip.files[name].dir && /\.(x?html)$/i.test(name))
      .sort();
  }

  const chapters = {};
  const total = candidatePaths.length;

  for (let i = 0; i < total; i++) {
    const path = candidatePaths[i];
    const html = await zip.file(path).async('string');
    parseStudyNotesHtml(html, chapters, commentaryId);
    if (onProgress && (i % 20 === 0 || i === total - 1)) {
      onProgress(Math.round(((i + 1) / total) * 100));
    }
  }

  const chapterList = Object.values(chapters);
  const bookIds = new Set(chapterList.map((c) => c.bookId));
  const noteCount = chapterList.reduce((acc, c) => acc + c.notes.length, 0);

  return {
    metadata: {
      commentaryId,
      title,
      author: creator || 'John MacArthur',
      bookCount: bookIds.size,
      chapterCount: chapterList.length,
      noteCount,
    },
    chapters,
  };
}
