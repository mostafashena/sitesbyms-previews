// Reads and writes the simplest kind of Excel file (.xlsx), without a library. An .xlsx file is a zip of XML files.
const text = new TextDecoder(), bytes = s => new TextEncoder().encode(s);
const plainXml = s => s.replace(/<(\/?)[\w-]+:/g, '<$1'); // some programs write <x:row> for <row>
const unesc = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, h, d, n) => n ? { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[n.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : Number(d)));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/** Names and contents of the files in a zip: { name: () => Promise<string> }. */
function unzip(buffer) {
  const v = new DataView(buffer), files = {};
  let end = buffer.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip');
  for (let at = v.getUint32(end + 16, true), n = v.getUint16(end + 10, true); n > 0; n--) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), len = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true);
    files[text.decode(new Uint8Array(buffer, at + 46, len))] = async () => {
      const body = new Uint8Array(buffer, from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), size);
      return how ? new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : text.decode(body);
    };
    at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return files;
}

const words = xml => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unesc(m[1])).join('');
const column = ref => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** The first sheet as rows of strings. Throws when the file is not an .xlsx. */
export async function readXlsx(buffer) {
  const files = unzip(buffer), read = async name => files[name] ? plainXml(await files[name]()) : '';
  const id = attr((await read('xl/workbook.xml')).match(/<sheet\s[^>]*>/)?.[0].replace(/\s\w+:id=/, ' rid=') ?? '', '(?:rid|id)');
  const rel = (await read('xl/_rels/workbook.xml.rels')).match(/<Relationship\s[^>]*>/g)?.find(r => attr(r, 'Id') === id), path = rel ? attr(rel, 'Target') : 'worksheets/sheet1.xml';
  const sheet = await read(path.startsWith('/') ? path.slice(1) : `xl/${path}`);
  if (!sheet) throw new Error('no sheet');
  const shared = [...(await read('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m => words(m[1])), rows = [];
  for (const [, tag, body = ''] of sheet.matchAll(/<row(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row = rows[(attr(tag ?? '', 'r') ?? rows.length + 1) - 1] = []; let next = 0;
    for (const [, head, inner = ''] of body.matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(head ?? '', 'r'), type = attr(head ?? '', 't'), value = inner.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1] ?? '', at = ref ? column(ref) : next;
      // Excel stores 19000.1 as 19000.099999999999; fifteen digits is all it shows.
      row[at] = type === 's' ? shared[value] ?? '' : type === 'inlineStr' ? words(inner) : type === 'str' || type === 'e' || type === 'b' || value === '' ? unesc(value) : String(Number(Number(value).toPrecision(15)));
      next = at + 1;
    }
  }
  return Array.from(rows, r => Array.from(r ?? [], c => c ?? ''));
}

/** Rows of a CSV file. Excel in some countries separates with a semicolon. */
export function readCsv(s) {
  const src = s.replace(/^\ufeff/, ''), first = src.split('\n')[0], mark = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [[]]; let cell = '', quoted = false;
  const put = () => { rows.at(-1).push(cell); cell = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c !== '"') cell += c; else if (src[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true; else if (c === mark) put(); else if (c === '\n') { put(); rows.push([]); } else if (c !== '\r') cell += c;
  }
  put();
  return rows;
}

const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const parts = [], list = []; let at = 0;
  const block = (sign, fields) => { const v = new DataView(new ArrayBuffer(4 + fields.reduce((s, [n]) => s + n, 0))); let o = 4; v.setUint32(0, sign, true); for (const [n, x] of fields) { if (n === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); o += n; } return new Uint8Array(v.buffer); };
  for (const [name, body] of Object.entries(files)) {
    // 0x21 is 1 January 1980, the first date a zip can hold.
    const n = bytes(name), b = bytes(body), same = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(b)], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
    const head = block(0x04034b50, same);
    list.push(block(0x02014b50, [[2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
    parts.push(head, n, b); at += head.length + n.length + b.length;
  }
  const size = list.reduce((s, x) => s + x.length, 0), count = Object.keys(files).length;
  return new Blob([...parts, ...list, block(0x06054b50, [[2, 0], [2, 0], [2, count], [2, count], [4, size], [4, at], [2, 0]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const letter = n => (n > 25 ? letter(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
/** An .xlsx file with one right-to-left sheet. Numbers stay numbers; the first row is bold and stays in view. */
export function writeXlsx(rows, name) {
  const ns = 'http://schemas.openxmlformats.org', xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const cell = (v, r, c) => v === '' || v === null || v === undefined ? '' : typeof v === 'number' ? `<c r="${letter(c)}${r + 1}" s="2"><v>${v}</v></c>` : `<c r="${letter(c)}${r + 1}" t="inlineStr"${r ? '' : ' s="1"'}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  return zip({
    '[Content_Types].xml': `${xml}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`,
    '_rels/.rels': `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${xml}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="${esc(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${xml}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><name val="Tahoma"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="3" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${xml}<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((h, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(12, Math.min(34, (i ? 4 : 18) + String(h).length))}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`,
  });
}
