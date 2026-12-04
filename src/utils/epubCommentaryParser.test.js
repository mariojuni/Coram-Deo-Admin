import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import {
  parseNoteId,
  parseVerseHref,
  parseStudyNotesHtml,
  parseCommentaryEpub,
} from './epubCommentaryParser';

const SAMPLE_GENESIS_HTML = `<?xml version='1.0' encoding='utf-8'?>
<html xmlns="http://www.w3.org/1999/xhtml">
  <body class="calibre">
    <h1 id="genesis-studynotes" class="calibre13">Study Notes for Genesis</h1>
    <p id="n01001001-01002003" class="no-indent-line-space">
      <strong class="calibre4"><small class="calibre24">GENESIS—NOTE ON</small></strong>
      <strong class="calibre4">1:1–2:3</strong>
      This description of God creating heaven and earth is understood to be: 1) recent; 2) <i class="calibre3">ex nihilo</i>.
      <strong class="calibre4">In the beginning.</strong> While God exists eternally (<a href="part0155.html#v19090002" class="pcalibre1">Ps. 90:2</a>), this marked the beginning.
    </p>
    <p id="n01001002" class="no-indent-line-space">
      <strong class="calibre4"><small class="calibre24">GENESIS—NOTE ON</small></strong>
      <strong class="calibre4">1:2</strong>
      <strong class="calibre4">without form and void.</strong> This means not finished (cf. <a href="part0197_split_001.html#v23045018" class="pcalibre1">Isa. 45:18</a>).
    </p>
    <p id="n01002004" class="no-indent-line-space">
      <strong class="calibre4"><small class="calibre24">GENESIS—NOTE ON</small></strong>
      <strong class="calibre4">2:4</strong>
      <strong class="calibre4">generations.</strong> The first of ten divisions in Genesis.
    </p>
  </body>
</html>`;

describe('epubCommentaryParser', () => {
  it('parses single and range note IDs into book, chapter, and verse coordinates', () => {
    expect(parseNoteId('n01001001-01002003')).toEqual({
      bookNumber: 1,
      bookId: 'GEN',
      bookName: 'Genesis',
      startChapter: 1,
      startVerse: 1,
      endBookNumber: 1,
      endChapter: 2,
      endVerse: 3,
    });

    expect(parseNoteId('n66022021')).toEqual({
      bookNumber: 66,
      bookId: 'REV',
      bookName: 'Revelation',
      startChapter: 22,
      startVerse: 21,
      endBookNumber: 66,
      endChapter: 22,
      endVerse: 21,
    });

    expect(parseNoteId('invalid')).toBeNull();
  });

  it('converts EPUB internal verse hrefs to USFM passage references', () => {
    expect(parseVerseHref('part0155.html#v19090002')).toBe('PSA.90.2');
    expect(parseVerseHref('part0021_split_000.html#v01001002')).toBe('GEN.1.2');
    expect(parseVerseHref('part0002.html')).toBeNull();
  });

  it('normalizes study notes HTML into per-chapter objects and strips Calibre prefixes', () => {
    const chapters = parseStudyNotesHtml(SAMPLE_GENESIS_HTML, {}, 'macarthur-esv');

    expect(Object.keys(chapters)).toEqual(['GEN.1', 'GEN.2']);
    expect(chapters['GEN.1'].notes).toHaveLength(2);
    expect(chapters['GEN.2'].notes).toHaveLength(1);

    const firstNote = chapters['GEN.1'].notes[0];
    expect(firstNote.id).toBe('n01001001-01002003');
    expect(firstNote.ref).toBe('1:1–2:3');
    expect(firstNote.bodyText).not.toContain('GENESIS—NOTE ON');
    expect(firstNote.bodyHtml).toContain('<em>ex nihilo</em>');
    expect(firstNote.bodyHtml).toContain('<span class="xref" data-ref="PSA.90.2">Ps. 90:2</span>');
  });

  it('parses an EPUB zip archive end-to-end', async () => {
    const zip = new JSZip();
    zip.file(
      'content.opf',
      `<?xml version="1.0" encoding="utf-8"?>
      <package xmlns="http://www.idpf.org/2007/opf">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>The ESV MacArthur Study Bible</dc:title>
          <dc:creator>John MacArthur</dc:creator>
        </metadata>
        <manifest>
          <item id="notes1" href="text/part0026_split_000.html" media-type="application/xhtml+xml"/>
        </manifest>
        <spine>
          <itemref idref="notes1"/>
        </spine>
      </package>`
    );
    zip.file('text/part0026_split_000.html', SAMPLE_GENESIS_HTML);

    const buffer = await zip.generateAsync({ type: 'uint8array' });
    const result = await parseCommentaryEpub(buffer, { commentaryId: 'macarthur-esv' });

    expect(result.metadata.title).toBe('The ESV MacArthur Study Bible');
    expect(result.metadata.author).toBe('John MacArthur');
    expect(result.metadata.bookCount).toBe(1);
    expect(result.metadata.chapterCount).toBe(2);
    expect(result.metadata.noteCount).toBe(3);
    expect(result.chapters['GEN.1'].notes[1].ref).toBe('1:2');
  });
});
