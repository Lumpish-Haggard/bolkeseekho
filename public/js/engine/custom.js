// Turn pasted English text into a chapter. Offline, we can split it into sections,
// read it aloud and quiz the student on its key terms; with an AI key the server adds
// simple-language explanations and real grading.
import { tokenize } from './text.js';

const STOPWORDS = new Set(`a an the and or but if then so of to in on at by for with from as is are was were be been being it its this that these those
there their they them we our you your he she his her him i me my not no yes can could will would should may might must do does did done has have had
having than which who whom whose what when where why how all any each every some such only own same other into over under again further once also very just
more most less least about above below up down out off between through during before after while because until both either neither nor per via etc using
used use one two three four five first second third many much well like make makes made called often usually there here eg ie shall upon onto within without`
  .split(/\s+/));

const MAX_WORDS_PER_SECTION = 120;
const MAX_SECTIONS = 8;
const MAX_BOOK_CHAPTERS = 12;

const CHAPTER_HEADING_RE = /^(?:chapter|unit|module|part|lesson)\s+(?:\d+|[ivxlcdm]+)\b(?:[:.\-\s]+(.+))?$/i;
const NUMBERED_HEADING_RE = /^(\d{1,2})\.\s+([A-Z][A-Za-z0-9\s,'’:-]{3,65})$/;

export const DEMO_BOOK = {
  title: 'Electric Circuits Fundamentals',
  text: [
    'Chapter 1: Ohm’s Law and Resistance',
    'Electric current is the flow of electric charge through a conductor, measured in amperes. Voltage is the electrical potential difference between two points that pushes charge around a closed circuit. Resistance is the opposition a material offers to the flow of current, measured in ohms.',
    'Ohm’s law states that the current flowing through a metallic conductor is directly proportional to the voltage across it, provided temperature remains constant. Mathematically, voltage equals current multiplied by resistance. Doubling the voltage across a fixed resistor doubles the current, while doubling the resistance cuts the current in half.',
    'In a series circuit, components are connected end-to-end along a single path, so the same current flows through every resistor and the total resistance equals the sum of individual resistances. In a parallel circuit, components share the same two nodes, so each branch receives the full supply voltage and the total resistance is smaller than the smallest branch resistor.',
    '',
    'Chapter 2: Kirchhoff’s Circuit Laws',
    'Kirchhoff’s current law states that the total electric current entering any junction in a circuit equals the total current leaving that junction. This rule follows directly from conservation of electric charge, because charge cannot accumulate or disappear at a wire node.',
    'Kirchhoff’s voltage law states that the algebraic sum of all voltage rises and voltage drops around any closed loop in a circuit equals zero. This follows from conservation of energy, because a charge returning to its starting point around a loop must have zero net change in potential energy.',
    'Engineers combine Kirchhoff’s current law and voltage law to solve complex circuits that have multiple batteries and intersecting loops where simple series-parallel reduction is not enough. To apply the voltage law cleanly, pick a loop direction and sum every battery rise and resistor drop in order.',
    'In practical power supplies and circuit boards, these two conservation laws let engineers calculate branch currents, detect short circuits, and verify that every component operates within safe voltage and current ratings.',
  ].join('\n\n'),
};

export function parseBookChapters(fallbackTitle, text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const groups = [];
  let currentTitle = '';
  let buf = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const prevBlank = i === 0 || !lines[i - 1].trim();
    const isChapter = line.length <= 90 && CHAPTER_HEADING_RE.test(line);
    const isNumbered = prevBlank && line.length <= 75 && NUMBERED_HEADING_RE.test(line);
    if (isChapter || isNumbered) {
      if (buf.join(' ').trim()) {
        groups.push({ title: currentTitle || fallbackTitle, text: buf.join('\n').trim() });
      }
      currentTitle = line;
      buf = [];
    } else {
      buf.push(lines[i]);
    }
  }
  if (buf.join(' ').trim()) {
    groups.push({ title: currentTitle || fallbackTitle, text: buf.join('\n').trim() });
  }

  const valid = groups.filter((g) => tokenize(g.text).length >= 25).slice(0, MAX_BOOK_CHAPTERS);
  if (valid.length <= 1) {
    return [{ title: fallbackTitle, text: String(text || '').trim() }];
  }
  return valid;
}

export function splitSentences(text) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return clean.match(/[^.!?।]+(?:[.!?।]+["”’)]?|$)/g)?.map((s) => s.trim()).filter(Boolean) || [];
}

export function splitSections(text) {
  const sentences = splitSentences(text);
  const sections = [];
  let current = [];
  let words = 0;
  for (const s of sentences) {
    const w = s.split(' ').length;
    if (words + w > MAX_WORDS_PER_SECTION && current.length) {
      sections.push(current.join(' '));
      current = [];
      words = 0;
    }
    current.push(s);
    words += w;
  }
  if (current.length) sections.push(current.join(' '));
  return sections.slice(0, MAX_SECTIONS);
}

/** Frequent, longer, non-stopword words: a rough stand-in for "key terms". */
export function keyTerms(text, max = 4) {
  const words = tokenize(text).filter((w) => /^[a-z][a-z]{3,}$/.test(w) && !STOPWORDS.has(w));
  const freq = new Map();
  for (const w of words) {
    const base = w.endsWith('s') && words.includes(w.slice(0, -1)) ? w.slice(0, -1) : w;
    freq.set(base, (freq.get(base) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] * Math.log(b[0].length) - a[1] * Math.log(a[0].length) || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([w]) => w);
}

const hintFor = (term) => ({
  en: `Mention “${term}” and what it means here.`,
  hinglish: `“${term}” ka zikr karo aur batao yahan uska matlab kya hai.`,
  hi: `“${term}” का ज़िक्र कीजिए और बताइए यहाँ उसका मतलब क्या है।`,
  ta: `“${term}” பற்றிச் சொல்லுங்கள், இங்கே அதன் அர்த்தம் என்ன என்றும்.`,
  bn: `“${term}”-এর কথা বলো, আর এখানে তার মানে কী।`,
});

const sameInAll = (text) => ({ en: text, hinglish: text, hi: text, ta: text, bn: text });

function buildCustomExplain(title, terms, summary) {
  const list = terms.length ? terms.join(', ') : title;
  return {
    en: `${title}. Key ideas: ${list}. ${summary}`,
    hinglish: `${title} ka simple summary: ismein main points hain — ${list}. ${summary}`,
    hi: `${title} को आसान भाषा में समझें: इसके मुख्य शब्द हैं — ${list}। ${summary}`,
    ta: `${title} சுருக்கம்: முக்கிய சொற்கள் — ${list}. ${summary}`,
    bn: `${title}-এর সহজ সারাংশ: মূল শব্দগুলো হলো — ${list}। ${summary}`,
  };
}

export function buildCustomChapter(title, textOrSections, now = Date.now()) {
  const isStructured = Array.isArray(textOrSections);
  const sectionsInput = isStructured
    ? textOrSections
        .map((s) => {
          const subs = Array.isArray(s.subSections) ? s.subSections.filter((sub) => (sub.title || sub.text || '').trim()) : [];
          const combinedText = [s.text || '', ...subs.map((sub) => [sub.title, sub.text].filter(Boolean).join('. '))].filter(Boolean).join('\n\n').trim();
          return {
            title: String(s.title || '').trim(),
            text: combinedText,
            subSections: subs,
            images: Array.isArray(s.images) ? s.images : [],
            videos: Array.isArray(s.videos) ? s.videos : [],
          };
        })
        .filter((s) => tokenize(s.text).length >= 10)
    : splitSections(textOrSections).map((body, i, arr) => ({
        title: arr.length > 1 ? `${String(title || '').trim().slice(0, 80) || 'My text'}, part ${i + 1}` : (String(title || '').trim().slice(0, 80) || 'My text'),
        text: body,
        subSections: [],
        images: [],
        videos: [],
      }));

  const totalWords = sectionsInput.reduce((sum, s) => sum + tokenize(s.text).length, 0);
  if (!sectionsInput.length || totalWords < 25) {
    throw new Error('Paste at least a few sentences (about 25 words or more).');
  }
  const id = `custom-${now.toString(36)}`;
  const cleanTitle = String(title || '').trim().slice(0, 80) || 'My text';
  const glossary = new Map();
  const sections = sectionsInput.map((item, i) => {
    const body = item.text;
    const sentences = splitSentences(body);
    const terms = keyTerms(body);
    const used = new Set();
    // Each concept's revision note is a different sentence from the text, so notes never repeat.
    const noteFor = (term) => {
      const s = sentences.find((x) => !used.has(x) && x.toLowerCase().includes(term));
      if (!s) return `Key term: ${term}.`;
      used.add(s);
      return s;
    };
    for (const term of terms) if (!glossary.has(term)) glossary.set(term, sentences.find((s) => s.toLowerCase().includes(term)) || sentences[0]);
    const secTitle = item.title || (sectionsInput.length > 1 ? `${cleanTitle}, part ${i + 1}` : cleanTitle);
    const summary = sentences.slice(0, 2).join(' ');
    return {
      id: `${id}-${i + 1}`,
      title: secTitle,
      text: body,
      subSections: item.subSections,
      images: item.images,
      videos: item.videos,
      custom: true,
      askTerm: terms[0] || '',
      explain: buildCustomExplain(secTitle, terms, summary),
      concepts: terms.map((term) => ({
        label: term,
        groups: [[term]],
        note: noteFor(term),
        hint: hintFor(term),
      })),
      misconceptions: [],
      examTip: '',
    };
  });
  return {
    id,
    title: cleanTitle,
    subject: 'Your own text',
    custom: true,
    aliases: [cleanTitle],
    glossary: [...glossary.entries()].map(([term, sentence]) => ({ term, aliases: [term], def: sameInAll(sentence) })),
    sections,
  };
}
