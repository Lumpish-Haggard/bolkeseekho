// Zero-dependency PDF text extractor (works offline under strict CSP script-src 'self').
// Supports uncompressed and FlateDecode PDF content streams with Tj, TJ, and ' operators.

function decodePdfLiteral(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (/[0-7]/.test(next)) {
      let oct = next;
      while (oct.length < 3 && /[0-7]/.test(raw[i + 1] || '')) oct += raw[++i];
      out += String.fromCharCode(parseInt(oct, 8));
    } else if (next !== '\n' && next !== '\r') {
      out += next;
    }
  }
  return out;
}

function decodePdfHex(hex) {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2) return '';
  const bytes = [];
  for (let i = 0; i < clean.length; i += 2) {
    bytes.push(parseInt(clean.slice(i, i + 2).padEnd(2, '0'), 16));
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ' ')).join('');
}

function extractTextOperators(streamText) {
  const chunks = [];
  const btBlocks = streamText.match(/BT[\s\S]*?ET/g) || [streamText];
  for (const block of btBlocks) {
    const tokens = block.match(/\((?:\\.|[^\\()])*\)\s*(?:Tj|')|\[(?:\\.|[^\]])*\]\s*TJ|<[0-9A-Fa-f\s]+>\s*Tj/g) || [];
    const line = [];
    for (const tok of tokens) {
      if (tok.startsWith('(')) {
        const inner = tok.slice(1, tok.lastIndexOf(')'));
        line.push(decodePdfLiteral(inner));
      } else if (tok.startsWith('<')) {
        const inner = tok.slice(1, tok.lastIndexOf('>'));
        line.push(decodePdfHex(inner));
      } else if (tok.startsWith('[')) {
        const parts = tok.match(/\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]+>/g) || [];
        for (const p of parts) {
          line.push(p.startsWith('(') ? decodePdfLiteral(p.slice(1, -1)) : decodePdfHex(p.slice(1, -1)));
        }
      }
    }
    const joined = line.join('').replace(/\s+/g, ' ').trim();
    if (joined) chunks.push(joined);
  }
  return chunks.join('\n');
}

async function inflateBytes(bytes) {
  if (typeof DecompressionStream !== 'function') return null;
  for (const format of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new Uint8Array(buf);
    } catch {
      /* try next format */
    }
  }
  return null;
}

export async function extractPdfTextFromBytes(bytes) {
  const latin = new TextDecoder('latin1').decode(bytes);
  const parts = [];
  const streamRe = /<<([\s\S]*?)>>\s*stream\r?\n/g;
  let match;
  while ((match = streamRe.exec(latin)) !== null) {
    const dict = match[1];
    const start = streamRe.lastIndex;
    const end = latin.indexOf('endstream', start);
    if (end < 0) break;
    let slice = bytes.subarray(start, end);
    while (slice.length && (slice[slice.length - 1] === 0x0a || slice[slice.length - 1] === 0x0d)) {
      slice = slice.subarray(0, slice.length - 1);
    }
    let textStream = '';
    if (/\/FlateDecode\b/.test(dict)) {
      const inflated = await inflateBytes(slice);
      if (inflated) textStream = new TextDecoder('latin1').decode(inflated);
    } else if (!/\/DCTDecode|\/JPXDecode|\/JBIG2Decode/.test(dict)) {
      textStream = new TextDecoder('latin1').decode(slice);
    }
    if (textStream && (textStream.includes('Tj') || textStream.includes('TJ'))) {
      const extracted = extractTextOperators(textStream);
      if (extracted) parts.push(extracted);
    }
    streamRe.lastIndex = end + 9;
  }

  const combined = parts.join('\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (combined.length >= 40) return combined;

  // Fallback for uncompressed PDFs without standard BT/ET streams
  const literalRuns = (latin.match(/\((?:\\.|[^\\()]){8,}\)/g) || [])
    .map((s) => decodePdfLiteral(s.slice(1, -1)))
    .filter((s) => /[a-zA-Z]{3,}/.test(s));
  return literalRuns.join(' ').replace(/\s+/g, ' ').trim();
}
