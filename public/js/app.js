// BolkeSeekho: voice-first study companion. App controller: state, voice loop, screens.
import { CHAPTERS, findChapter, allGlossary, totalSections } from './engine/content.js';
import { parseIntent, parseListenCommand } from './engine/intents.js';
import { analyze, grade, readbackParts, PASS_SCORE } from './engine/grader.js';
import { t, chipsFor, LANG_META, LANG_ORDER } from './engine/i18n.js';
import { formatBulletsForNarration } from './engine/note-localization.js';
import { buildCustomChapter, parseBookChapters, splitSentences, DEMO_BOOK } from './engine/custom.js';
import { extractPdfTextFromBytes } from './engine/pdf-extract.js';
import { escapeRegExp, wordCount } from './engine/text.js';
import { Speaker, MicInput, DictationInput } from './voice.js';
import * as store from './store.js';
import * as api from './api.js';

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const plain = (title) => String(title).replace(/[?.!]+$/, ''); // titles sit inside sentences in every language
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const HTML_LANG = { hinglish: 'hi-Latn', hi: 'hi', ta: 'ta', bn: 'bn', en: 'en' };
const RATES = [0.7, 0.85, 1, 1.15, 1.3];
const TEXT_SCALES = { compact: 0.9, standard: 1, large: 1.12, xlarge: 1.25 };
const NAV_FROM_AI = { next: 'next', back: 'back', repeat: 'repeat', test: 'test', notes: 'notes', read: 'read', explain: 'explain', help: 'help' };
const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches;

// ---------- state ----------
const saved = store.load();
const state = {
  lang: LANG_META[saved.lang] ? saved.lang : null,
  uiLang: LANG_META[saved.uiLang] ? saved.uiLang : (LANG_META[saved.lang] ? saved.lang : null),
  pendingLang: null,
  pendingDeleteId: null,
  screen: 'onboarding',
  chapterId: saved.chapterId || null,
  sectionIdx: Number.isInteger(saved.sectionIdx) ? saved.sectionIdx : 0,
  explainText: null,
  explainVariant: 0,
  highlight: null,
  feynman: null,
  notes: Array.isArray(saved.notes) ? saved.notes : [],
  mastery: saved.mastery && typeof saved.mastery === 'object' ? saved.mastery : {},
  streak: saved.streak || { count: 0, last: null },
  settings: { rate: 1, sendDelay: 2, confirmTerms: true, voiceOn: true, textScale: 'standard', subtitleScale: 'standard', subsHidden: false, ...(saved.settings || {}) },
  custom: Array.isArray(saved.custom) ? saved.custom : [],
  hiddenChapters: Array.isArray(saved.hiddenChapters) ? saved.hiddenChapters : [],
  totals: { voice: 0, typed: 0, chips: 0, understood: 0, missed: 0, sessions: 0, handsFreeSessions: 0, ...(saved.totals || {}) },
  session: { voice: 0, typed: 0, chips: 0, understood: 0, missed: 0, taps: 0 },
  ai: { enabled: false },
  reply: null,
  you: null,
  lastSpoken: null,
  pending: null,
  missStreak: 0,
  busy: false,
  interim: '',
  listening: false,
  speaking: false,
  paused: false,
  handsFree: false,
  commandSilence: false,
  coachPlayingText: '',
  notePlayingId: '',
  notesSectionId: null,
  noSpeech: 0,
  uploadedFileName: '',
  draftChapterTitle: '',
  draftSections: [{ title: '', text: '', subSections: [], images: [], videos: [] }],
  warnedVoices: new Set(),
};
if (state.lang) state.screen = 'library';
if (state.chapterId && !findChapter(state.chapterId, state.custom)) state.chapterId = null;

const L = () => state.lang || 'en';
const UI = () => state.uiLang || state.lang || 'en';
const chapters = () => [...CHAPTERS.filter((c) => !state.hiddenChapters.includes(c.id)), ...state.custom];
const currentChapter = () => (state.chapterId ? chapters().find((c) => c.id === state.chapterId) || null : null);
const currentSection = () => currentChapter()?.sections[clamp(state.sectionIdx, 0, currentChapter().sections.length - 1)] || null;

function mode() {
  if (state.screen === 'onboarding') return 'onboarding';
  if (state.screen === 'feynman') return state.feynman?.phase || 'listen';
  return state.screen;
}

function persist() {
  store.save({
    lang: state.lang, uiLang: state.uiLang, chapterId: state.chapterId, sectionIdx: state.sectionIdx,
    notes: state.notes, mastery: state.mastery, streak: state.streak, settings: state.settings,
    custom: state.custom, hiddenChapters: state.hiddenChapters, totals: state.totals,
  });
}

function glossaryContext() {
  const ch = currentChapter();
  const all = allGlossary(state.custom);
  return ch ? [...ch.glossary, ...all.filter((g) => g.chapterId !== ch.id)] : all;
}

function findTerm(term) {
  return glossaryContext().find((g) => g.term === term) || null;
}

function progress() {
  const sections = chapters().flatMap((c) => c.sections);
  const mastered = sections.filter((s) => (state.mastery[s.id]?.best ?? 0) >= PASS_SCORE).length;
  return { mastered, total: sections.length };
}

// ---------- elements & services ----------
const els = {
  screen: $('#screen'), replyText: $('#replyText'), you: $('#you'), chips: $('#chips'),
  input: $('#voiceInput'), mic: $('#micBtn'), headerMic: $('#headerMicBtn'), sendFill: $('#sendFill'), interim: $('#interim'),
  langBtn: $('#langBtn'), langMenu: $('#langMenu'),
  aiPill: $('#aiPill'), streakPill: $('#streakPill'), settingsBtn: $('#settingsBtn'),
  pauseSpeakBtn: $('#pauseSpeakBtn'), muteSpeakBtn: $('#muteSpeakBtn'), toggleSubsBtn: $('#toggleSubsBtn'),
  progressFill: $('#progressFill'), progressLabel: $('#progressLabel'), globalMilestone: $('#globalMilestone'),
  settings: $('#settings'), settingsTitle: $('#settingsTitle'), settingsBody: $('#settingsBody'),
  confirmDialog: $('#confirmDialog'), confirmTitle: $('#confirmTitle'), confirmBody: $('#confirmBody'),
  confirmCancelBtn: $('#confirmCancelBtn'), confirmDeleteBtn: $('#confirmDeleteBtn'),
  resetBtn: $('#resetBtn'), doneBtn: $('#doneBtn'), toast: $('#toast'),
};

const speaker = new Speaker({
  onState: (on, paused = false) => {
    state.speaking = on;
    state.paused = paused;
    if (!on) {
      state.coachPlayingText = '';
      state.notePlayingId = '';
    }
    document.body.classList.toggle('is-speaking', on && !paused);
    document.body.classList.toggle('is-paused', Boolean(paused));
    renderAudioControls();
    if (state.screen === 'feynman') {
      document.querySelectorAll('.coach-play-btn').forEach((btn) => {
        const active = on && !paused && btn.dataset.narrate === state.coachPlayingText;
        btn.innerHTML = active ? ICON_PAUSE : ICON_PLAY;
      });
    }
    if (state.screen === 'notes') {
      document.querySelectorAll('.note-play-btn').forEach((btn) => {
        const active = on && !paused && btn.dataset.id === state.notePlayingId;
        btn.innerHTML = active ? ICON_PAUSE : ICON_PLAY;
      });
    }
  },
});

const mic = new MicInput({
  onResult: ({ text, confidence }) => {
    state.interim = '';
    state.noSpeech = 0;
    renderInterim();
    handleInput(text, { source: 'mic', confidence });
  },
  onInterim: (text) => { state.interim = text; renderInterim(); },
  onState: (s, info) => {
    state.listening = s === 'listening';
    document.body.classList.toggle('is-listening', state.listening);
    renderMic();
    renderInterim();
    if (mode() === 'listen') renderScreen();
    if (s === 'idle') onMicIdle(info);
  },
  onError: onMicError,
});

const dictation = new DictationInput(els.input, {
  onSubmit: (text, meta) => handleInput(text, meta),
  delay: () => Math.round((state.settings.sendDelay + (mode() === 'listen' ? 1.5 : 0)) * 1000),
  onPending: showSendTimer,
});

// ---------- speaking ----------
async function say(text, opts = {}) {
  const lang = opts.lang || L();
  const voiceLang = opts.voiceLang || lang;
  state.reply = { text: opts.displayText ?? text, lang: opts.displayText ? UI() : lang, kind: opts.kind || 'reply' };
  document.body.classList.remove('is-busy');
  if (opts.kind !== 'status') state.lastSpoken = { text, opts: { ...opts, lang, voiceLang } };
  renderReply();
  if (state.settings.voiceOn === false || (opts.silent && !opts.forceSpeak) || (state.commandSilence && !opts.forceSpeak)) {
    maybeListen();
    return { spoken: false, reason: 'muted' };
  }
  mic.abort(); // also stops a session that is still opening, so the mic never hears the reply
  const res = await speaker.speak(opts.sentences || text, voiceLang, { rate: state.settings.rate, onChunk: opts.onChunk });
  opts.onDone?.(res);
  if (res.reason === 'no-voice') warnNoVoice(voiceLang);
  if (res.reason !== 'cancelled') maybeListen();
  return res;
}

function showThinking() {
  state.reply = { text: t('thinking', L()), lang: L(), kind: 'status' };
  document.body.classList.add('is-busy');
  renderReply();
}

function warnNoVoice(lang) {
  if (state.warnedVoices.has(lang)) return;
  state.warnedVoices.add(lang);
  toast(t('noVoice', 'en', { lang: LANG_META[lang]?.label || lang }));
}

function stopTalking() {
  speaker.stop();
  highlightSentence(-1);
  renderAudioControls();
}

function togglePauseSpeak() {
  if (!state.speaking) return;
  speaker.togglePause();
  renderAudioControls();
}

function toggleMuteSpeak() {
  state.settings.voiceOn = !state.settings.voiceOn;
  if (!state.settings.voiceOn) speaker.stop();
  persist();
  renderAudioControls();
}

const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z" fill="currentColor"/></svg>';
const ICON_VOLUME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const ICON_MUTED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_SUBS_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 13h4M13 13h4M7 16h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const ICON_SUBS_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 4l16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function toggleSubs() {
  state.settings.subsHidden = !state.settings.subsHidden;
  persist();
  renderAudioControls();
}

function renderAudioControls() {
  const uiLang = UI();
  const muted = state.settings.voiceOn === false;
  const subsHidden = Boolean(state.settings.subsHidden);
  document.body.classList.toggle('subs-hidden', subsHidden);
  if (els.toggleSubsBtn) {
    const label = subsHidden ? t('uiShowSubs', uiLang) : t('uiHideSubs', uiLang);
    els.toggleSubsBtn.innerHTML = subsHidden ? ICON_SUBS_OFF : ICON_SUBS_ON;
    els.toggleSubsBtn.setAttribute('aria-label', label);
    els.toggleSubsBtn.title = label;
    els.toggleSubsBtn.setAttribute('aria-pressed', String(subsHidden));
  }
  if (els.pauseSpeakBtn) {
    const label = state.paused ? t('uiResume', uiLang) : t('uiPause', uiLang);
    els.pauseSpeakBtn.hidden = !state.speaking;
    els.pauseSpeakBtn.innerHTML = state.paused ? ICON_PLAY : ICON_PAUSE;
    els.pauseSpeakBtn.setAttribute('aria-label', label);
    els.pauseSpeakBtn.title = label;
    els.pauseSpeakBtn.setAttribute('aria-pressed', String(state.paused));
  }
  if (els.muteSpeakBtn) {
    const label = muted ? t('uiMuted', uiLang) : t('uiMute', uiLang);
    els.muteSpeakBtn.innerHTML = muted ? ICON_MUTED : ICON_VOLUME;
    els.muteSpeakBtn.setAttribute('aria-label', label);
    els.muteSpeakBtn.title = label;
    els.muteSpeakBtn.setAttribute('aria-pressed', String(muted));
    els.muteSpeakBtn.classList.toggle('muted-on', muted);
  }
}

function bumpRate(dir) {
  let i = RATES.findIndex((r) => Math.abs(r - state.settings.rate) < 0.01);
  if (i < 0) i = 2;
  state.settings.rate = RATES[clamp(i + dir, 0, RATES.length - 1)];
  persist();
}

function changeRate(dir) {
  bumpRate(dir);
  toast(t(dir < 0 ? 'slower' : 'faster', L()));
  return repeatLast();
}

function repeatLast() {
  const last = state.lastSpoken;
  if (!last) return say(t('help', L()));
  return say(last.text, last.opts);
}

// ---------- listening ----------
function maybeListen() {
  if (!state.handsFree || mic.listening || speaker.speaking || state.busy || document.visibilityState !== 'visible') return;
  mic.start(LANG_META[L()].speech);
}

// Every session end re-arms hands-free listening. maybeListen() waits while a reply is
// spoken or graded, and say() listens again when the reply ends. (Waiting only for say()
// left the mic off for good when a reply was not spoken: no voice installed, or voice off.)
function onMicIdle() {
  if (!state.handsFree) return;
  if (state.noSpeech >= 6) {
    state.handsFree = false;
    renderMic();
    toast('Listening paused. Tap the mic, or use Wispr Flow, to continue.');
    return;
  }
  setTimeout(maybeListen, 300);
}

function onMicError(err) {
  if (err === 'no-speech') { state.noSpeech += 1; return; }
  if (err === 'aborted') return;
  state.handsFree = false;
  if (err === 'not-allowed' || err === 'service-not-allowed') toast(t('micDenied'));
  else if (err === 'network') toast(t('micNetwork'));
  else if (err === 'audio-capture') toast('No microphone was found. Wispr Flow or typing still work.');
  else toast(`Speech recognition stopped (${err}).`);
  renderMic();
}

function toggleMic() {
  if (!mic.supported) { toast(t('micUnsupported')); return; }
  if (state.handsFree || mic.listening) {
    state.handsFree = false;
    mic.abort();
    renderMic();
    return;
  }
  state.handsFree = true;
  state.noSpeech = 0;
  speaker.stop();
  renderMic();
  maybeListen();
}

// ---------- metrics ----------
function countInput(source) {
  const key = source === 'mic' || source === 'dictation' ? 'voice' : source === 'chip' ? 'chips' : 'typed';
  state.session[key] += 1;
  state.totals[key] += 1;
}
function understood() {
  state.missStreak = 0;
  state.session.understood += 1;
  state.totals.understood += 1;
}
function countMiss() {
  state.session.missed += 1;
  state.totals.missed += 1;
}

// ---------- input routing ----------
async function handleInput(text, meta = {}) {
  const clean = String(text ?? '').trim();
  if (!clean) return;
  speaker.stop();
  highlightSentence(-1);
  countInput(meta.source || 'keyboard');
  state.you = { text: clean, source: meta.source || 'keyboard' };
  renderYou();
  if (state.busy) return;
  const m = mode();

  if (state.pending?.kind === 'asr') {
    const pending = state.pending;
    state.pending = null;
    const yn = parseIntent(clean, { mode: 'confirm' }).intent;
    if (yn === 'yes') { understood(); return route(pending.text, { ...pending.meta, confidence: 1 }); }
    if (yn === 'no') { understood(); return say(t('noise', L())); }
  }
  // Low-confidence recognition from the browser mic: confirm before acting on it.
  if (meta.source === 'mic' && meta.confidence > 0 && meta.confidence < 0.45 && !['listen', 'onboarding', 'confirm', 'fix'].includes(m)) {
    toast(t('uiMicNotUnderstood', UI(), { heard: clean }));
    return undefined;
  }
  const listenerOnly = meta.source === 'mic' && m !== 'listen' && m !== 'onboarding';
  state.commandSilence = listenerOnly;
  try {
    return await route(clean, meta);
  } finally {
    state.commandSilence = false;
  }
}

async function route(text, meta = {}) {
  const m = mode();
  if (m === 'onboarding') return onboarding(text);
  if (m === 'listen') return feynmanListen(text, meta);
  if (m === 'confirm') return feynmanConfirm(text);
  if (m === 'fix') return feynmanFix(text);
  if (m === 'grading') return undefined;
  const intent = parseIntent(text, {
    mode: m === 'feynman' ? 'result' : m,
    chapters: chapters(),
    glossary: glossaryContext(),
    currentChapterId: state.chapterId,
  });
  return dispatch(intent, text);
}

function onboarding(text) {
  const intent = parseIntent(text, { mode: 'onboarding' });
  if (intent.intent === 'setLanguage') { understood(); return setLanguage(intent.lang); }
  countMiss();
  return say(t('askLanguage', 'en'), { lang: 'en' });
}

const NEEDS_CHAPTER = new Set(['explain', 'explainDifferent', 'read', 'next', 'back', 'goto', 'test', 'tryAgain', 'sample']);

async function dispatch(intent, text) {
  const kind = intent.intent;
  if (kind !== 'unknown' && kind !== 'noise') understood();
  if (NEEDS_CHAPTER.has(kind) && !currentChapter()) {
    if (kind === 'back' && state.screen !== 'library') return goLibrary();
    return say(t('noChapter', L()));
  }
  switch (kind) {
    case 'noise': countMiss(); return say(t('noise', L()));
    case 'unknown': return unknown(text);
    case 'help': return say(t('help', L()));
    case 'setLanguage': return setLanguage(intent.lang);
    case 'library': return goLibrary();
    case 'open': return openChapter(intent.chapterId);
    case 'notes': return goNotes();
    case 'readNotes': return readNotes();
    case 'addText': return goPaste();
    case 'progress': return sayProgress();
    case 'stop': return stopTalking();
    case 'cancel': return backToStudy(true);
    case 'slower': return changeRate(-1);
    case 'faster': return changeRate(1);
    case 'repeat': return repeatLast();
    case 'explain': return explain(intent);
    case 'explainDifferent': return explain({ ...intent, different: true });
    case 'define': return define(intent);
    case 'question': return question(intent.text || text, intent.term);
    case 'read': return readSection();
    case 'next': return state.screen === 'notes' ? backToStudy() : gotoSection(state.sectionIdx + 1);
    case 'back': return state.screen === 'notes' || state.screen === 'feynman' ? backToStudy() : gotoSection(state.sectionIdx - 1);
    case 'goto': return gotoSection(intent.index);
    case 'test':
    case 'tryAgain': return startFeynman();
    case 'sample': return useSample(intent.weak);
    default: return nudge();
  }
}

function nudge() {
  if (state.screen === 'library') return say(t('library', L()));
  if (state.screen === 'notes') return goNotes();
  const ch = currentChapter();
  const sec = currentSection();
  if (!ch) return say(t('library', L()));
  return say(t('opened', L(), { chapter: ch.title, n: state.sectionIdx + 1, total: ch.sections.length, title: plain(sec.title) }));
}

function unknown(text) {
  if (state.ai.enabled && currentSection() && state.screen !== 'library') return question(text);
  countMiss();
  state.missStreak += 1;
  if (state.commandSilence) {
    toast(t('uiMicNotUnderstood', UI(), { heard: text }));
    return undefined;
  }
  return say(t(state.missStreak >= 2 ? 'notUnderstoodAgain' : 'notUnderstood', L()));
}

// ---------- navigation ----------
function setLanguage(lang, { syncUi = false } = {}) {
  const first = !state.lang || state.screen === 'onboarding';
  state.lang = lang;
  if (first || syncUi || !state.uiLang) state.uiLang = lang;
  state.pendingLang = null;
  if (state.explainText && currentSection()?.explain?.[lang]) {
    state.explainText = { text: currentSection().explain[lang], lang, by: 'built-in' };
  }
  persist();
  if (first) {
    state.screen = 'library';
    state.totals.sessions += 1;
    persist();
    render();
    return say(t('welcome', lang));
  }
  render();
  return say(t('languageSwitched', lang, { lang: LANG_META[lang].native }));
}

function setUiLanguage(lang) {
  state.uiLang = lang;
  persist();
  render();
}

function goLibrary() {
  speaker.stop();
  state.screen = 'library';
  state.feynman = null;
  render();
}

function openChapter(id) {
  const ch = findChapter(id, state.custom);
  if (!ch) return unknown(id);
  const firstOpen = ch.sections.findIndex((s) => (state.mastery[s.id]?.best ?? 0) < PASS_SCORE);
  state.chapterId = id;
  state.sectionIdx = firstOpen < 0 ? 0 : firstOpen;
  state.screen = 'study';
  state.feynman = null;
  state.explainText = null;
  persist();
  render();
  const sec = currentSection();
  return say(t('opened', L(), { chapter: ch.title, n: state.sectionIdx + 1, total: ch.sections.length, title: plain(sec.title) }));
}

function gotoSection(i) {
  const ch = currentChapter();
  if (i >= ch.sections.length) { backToStudy(false, true); return say(t('lastSection', L())); }
  if (i < 0) { backToStudy(false, true); return say(t('firstSection', L())); }
  state.sectionIdx = i;
  state.screen = 'study';
  state.feynman = null;
  state.explainText = null;
  persist();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  return say(t('section', L(), { n: i + 1, total: ch.sections.length, title: plain(currentSection().title) }));
}

function backToStudy(announce = false, quiet = false) {
  if (!currentChapter()) return goLibrary();
  state.screen = 'study';
  state.feynman = null;
  render();
  if (quiet) return undefined;
  if (announce) return say(t('cancelled', L()));
  const ch = currentChapter();
  return say(t('section', L(), { n: state.sectionIdx + 1, total: ch.sections.length, title: plain(currentSection().title) }));
}

function goNotes() {
  speaker.stop();
  state.screen = 'notes';
  state.feynman = null;
  state.notesSectionId = null;
  render();
  return say(state.notes.length ? t('notes', L(), { count: state.notes.length }) : t('noNotes', L()));
}

function readNotes() {
  if (state.screen !== 'notes') { state.screen = 'notes'; state.feynman = null; render(); }
  if (!state.notes.length) return say(t('noNotes', L()));
  const lang = L();
  const text = state.notes.slice(0, 3)
    .map((n) => `${n.sectionTitle}. ${formatBulletsForNarration(n.bullets, lang)}`)
    .join(' ');
  return say(text, { lang });
}

function goPaste() {
  speaker.stop();
  state.screen = 'paste';
  state.feynman = null;
  render();
  setTimeout(() => $('#customTitle')?.focus(), 50);
  return say('Paste English text from your book or notes, give it a title, then press “Add chapter”.', { lang: 'en', silent: true });
}

function sayProgress() {
  const { mastered, total } = progress();
  return say(t('progress', L(), { mastered, total, streak: state.streak.count || 0 }));
}

function buildOfflineExplainAngle(sec, lang, variant) {
  const stock = sec.explain?.[lang] || sec.explain?.en || '';
  const ch = currentChapter();
  const lower = (sec.text || '').toLowerCase();
  const glossaryDefs = (ch?.glossary || [])
    .filter((g) => lower.includes(g.term.toLowerCase()) && g.def?.[lang])
    .map((g) => `${g.term}: ${g.def[lang]}`);
  const hints = (sec.concepts || [])
    .map((c) => c.hint?.[lang])
    .filter(Boolean);
  const prefix = {
    en: 'Key points: ',
    hinglish: 'Main points: ',
    hi: 'मुख्य बातें: ',
    ta: 'முக்கிய கருத்துக்கள்: ',
    bn: 'মূল কথা: ',
  }[lang] || '';
  const angles = [];
  if (stock) angles.push(stock);
  if (glossaryDefs.length) angles.push(`${prefix}${glossaryDefs.join(' ')}`);
  if (hints.length) angles.push(`${prefix}${hints.join(' ')}`);
  if (!angles.length) return '';
  return angles[variant % angles.length];
}

// ---------- studying ----------
async function explain(intent = {}) {
  const sec = currentSection();
  if (intent.lang && intent.lang !== state.lang) { state.lang = intent.lang; persist(); }
  if (intent.slower) bumpRate(-1);
  const lang = L();
  const uiLang = UI();
  state.screen = 'study';
  state.feynman = null;
  if (state.explainText || intent.different) {
    state.explainVariant = (state.explainVariant + 1) % 3;
  } else {
    state.explainVariant = 0;
  }
  const show = (text, by) => {
    state.explainText = { text, lang, by };
    render();
    scrollToExplain();
  };
  const speakExplain = (text) => say(text, { displayText: t('uiExplainShownAbove', uiLang) });

  if (state.ai.enabled && (intent.different || state.explainVariant > 0 || !sec.explain?.[lang])) {
    render();
    showThinking();
    const r = await api.ai('explain', { lang, chapterTitle: currentChapter().title, sectionTitle: sec.title, sectionText: sec.text, fresh: Boolean(intent.different || state.explainVariant > 0) });
    if (r.ok && r.data?.reply) { show(r.data.reply, 'ai'); return speakExplain(r.data.reply); }
  }

  const offlineText = buildOfflineExplainAngle(sec, lang, state.explainVariant);
  if (offlineText) {
    show(offlineText, 'built-in');
    return speakExplain(offlineText);
  }
  render();
  return say(t('needsKeyExplain', lang));
}

function define(intent) {
  const entry = findTerm(intent.term);
  if (!entry) return unknown(intent.term);
  if (intent.lang && intent.lang !== state.lang) { state.lang = intent.lang; persist(); }
  const lang = L();
  const def = entry.def[lang] || entry.def.en;
  const heard = intent.heard ? ` ${t('heardAs', lang, { heard: intent.heard })}` : '';
  state.highlight = entry.term;
  if (state.screen === 'study') render();
  return say(`${cap(entry.term)}: ${def}${heard}`);
}

async function question(text, term = null) {
  const lang = L();
  const sec = currentSection();
  if (!state.ai.enabled) {
    return say(t('keyNotSet', lang, { example: term || sec?.askTerm || 'entropy' }));
  }
  showThinking();
  const r = await api.ai('answer', {
    lang, chapterTitle: currentChapter()?.title || '', sectionTitle: sec?.title || '', sectionText: sec?.text || '', question: text,
  });
  if (r.ok && r.data) {
    const nav = NAV_FROM_AI[r.data.intent];
    if (nav) { understood(); return dispatch({ intent: nav }, text); }
    if (r.data.reply) { understood(); return say(r.data.reply); }
  }
  countMiss();
  return say(t('aiQuestionFailed', lang));
}

function readSection() {
  const sec = currentSection();
  const lang = L();
  state.screen = 'study';
  state.feynman = null;
  render();
  if (lang !== 'en' && sec.explain?.[lang]) {
    return say(sec.explain[lang], { lang, voiceLang: lang });
  }
  return say(t('reading', lang, { n: state.sectionIdx + 1 }), {
    voiceLang: 'en',
    sentences: splitSentences(sec.text),
    onChunk: highlightSentence,
    onDone: () => highlightSentence(-1),
  });
}

function highlightSentence(i) {
  document.querySelectorAll('#passage .s.reading').forEach((el) => el.classList.remove('reading'));
  if (i < 0) return;
  const el = document.querySelector(`#passage .s[data-s="${i}"]`);
  if (el) { el.classList.add('reading'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}

function scrollToExplain() {
  requestAnimationFrame(() => $('#explainCard')?.scrollIntoView({ block: 'end', behavior: 'smooth' }));
}

// ---------- Spoken Feynman Check ----------
function startFeynman({ silent = false } = {}) {
  const sec = currentSection();
  const prev = state.feynman;
  state.feynman = {
    phase: 'listen', sectionId: sec.id, transcript: '', analysis: null, result: null, extra: [],
    attempt: prev?.sectionId === sec.id ? prev.attempt + 1 : (state.mastery[sec.id]?.attempts || 0) + 1,
  };
  const promptText = t('feynmanPrompt', L(), { title: plain(sec.title) });
  state.coachPlayingText = silent ? '' : promptText;
  state.screen = 'feynman';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (!silent) return say(promptText);
  return undefined;
}

function useSample(weak = false) {
  const sec = currentSection();
  const pool = weak ? sec.weakSamples : sec.samples;
  if (state.screen !== 'feynman' || state.feynman?.phase !== 'listen') startFeynman({ silent: true });
  if (!pool) return say(t('noSample', L()));
  const text = pool[L()] || pool.hinglish || pool.en;
  state.feynman.transcript = '';
  state.you = { text, source: 'sample' };
  renderYou();
  return feynmanListen(text, { source: 'sample' });
}

function feynmanListen(text, meta = {}) {
  const f = state.feynman;
  const cmd = meta.source === 'sample' ? null : parseListenCommand(text);
  if (cmd) {
    if (cmd.intent === 'noise') { countMiss(); return say(t('noise', L())); }
    understood();
    switch (cmd.intent) {
      case 'sample': return useSample(cmd.weak);
      case 'stop': return stopTalking();
      case 'cancel': return backToStudy(true);
      case 'help':
      case 'repeat': return say(t('feynmanPrompt', L(), { title: plain(currentSection().title) }));
      case 'explain': return explain({});
      case 'next': return gotoSection(state.sectionIdx + 1);
      case 'notes': return goNotes();
      case 'library': return goLibrary();
      default: break;
    }
  }
  if (meta.source !== 'sample') understood();
  f.transcript = f.transcript ? `${f.transcript} ${text}` : text;
  if (wordCount(f.transcript) < 6) { render(); return say(t('tooShort', L())); }
  f.analysis = analyze(f.transcript, currentChapter().glossary);
  if (!state.settings.confirmTerms) return gradeNow({ acceptLow: true });
  f.phase = 'confirm';
  render();
  return say(readbackText(f.analysis));
}

function readbackText(analysis) {
  const lang = L();
  const { sure, unsure } = readbackParts(analysis);
  if (!sure.length && !unsure.length) return t('readbackNone', lang);
  const parts = [];
  if (sure.length) parts.push(t('readbackHeard', lang, { terms: sure.join(', ') }));
  if (unsure.length) parts.push(t('unsure', lang, { unsure: unsure.map((u) => t('unsureItem', lang, { heard: u.heard, term: u.term })).join(' ') }));
  parts.push(t('readbackAsk', lang));
  return parts.join(' ');
}

function feynmanConfirm(text) {
  const f = state.feynman;
  const intent = parseIntent(text, { mode: 'confirm' });
  if (intent.intent === 'yes' || intent.intent === 'grade') { understood(); return gradeNow({ acceptLow: true }); }
  if (intent.intent === 'no') { understood(); f.phase = 'fix'; render(); return say(t('fixPrompt', L())); }
  const cmd = parseListenCommand(text);
  if (cmd && ['cancel', 'stop', 'sample', 'help', 'repeat'].includes(cmd.intent)) {
    understood();
    if (cmd.intent === 'stop') return stopTalking();
    if (cmd.intent === 'cancel') return backToStudy(true);
    if (cmd.intent === 'sample') return useSample(cmd.weak);
    return say(readbackText(f.analysis));
  }
  if (wordCount(text) >= 6) {
    understood();
    f.transcript = `${f.transcript} ${text}`;
    f.analysis = analyze(f.transcript, currentChapter().glossary);
    render();
    return say(readbackText(f.analysis));
  }
  countMiss();
  return say(t('readbackAsk', L()));
}

function feynmanFix(text) {
  const f = state.feynman;
  understood();
  const intent = parseIntent(text, { mode: 'fix' });
  if (intent.intent === 'grade' || intent.intent === 'yes') return gradeNow({ acceptLow: false });
  const found = [...new Set(analyze(text, currentChapter().glossary).terms.map((x) => x.term))];
  if (found.length) {
    f.extra.push(...found);
    return gradeNow({ acceptLow: false, extra: f.extra, prefix: t('fixed', L(), { terms: found.join(', ') }) });
  }
  return gradeNow({ acceptLow: false, prefix: t('fixNone', L()) });
}

function fromRubric(rubric, lang) {
  const gap = rubric.misconception ? null : rubric.missing[0] || null;
  return {
    score: rubric.score,
    passed: rubric.passed,
    right: rubric.covered.map((c) => c.label),
    gap: gap?.label || null,
    hint: gap ? gap.hint?.[lang] || gap.hint?.en || null : null,
    fix: rubric.misconception ? rubric.misconception.fix[lang] || rubric.misconception.fix.en : null,
    notes: rubric.notes,
    copied: rubric.copied,
    tooShort: rubric.tooShort,
    gradedBy: 'rubric',
  };
}

function fromAi(data, rubric) {
  let score = clamp(Math.round(Number(data.score) || 0), 0, 10);
  if (rubric.copied) score = Math.min(score, 4);
  if (rubric.tooShort) score = Math.min(score, 3);
  const notes = (data.notes || []).map((n) => String(n).replace(/^[-•*\s]+/, '').trim()).filter(Boolean).slice(0, 5);
  return {
    score,
    passed: score >= PASS_SCORE,
    right: (data.right || []).filter(Boolean).slice(0, 3),
    gap: data.misconception ? null : data.gap || null,
    hint: data.misconception ? null : data.hint || null,
    fix: data.misconception ? [data.gap, data.hint].filter(Boolean).join(' ') : null,
    notes: notes.length ? notes : rubric.notes,
    copied: rubric.copied,
    tooShort: rubric.tooShort,
    gradedBy: 'ai',
  };
}

function feedbackText(result, lang) {
  const right = result.right.length ? result.right.join(', ') : t('nothingYet', lang);
  const gap = result.fix
    ? t('checkThis', lang, { fix: result.fix })
    : result.gap ? t('gapLine', lang, { gap: result.gap, hint: result.hint || '' }) : t('allCovered', lang);
  const lead = result.copied ? `${t('copied', lang)} ` : result.tooShort ? `${t('tooShort', lang)} ` : '';
  return lead + t(result.passed ? 'pass' : 'fail', lang, { score: result.score, right, gap });
}

async function gradeNow({ acceptLow, extra = [], prefix = '' }) {
  const f = state.feynman;
  const ch = currentChapter();
  const sec = currentSection();
  const lang = L();
  f.phase = 'grading';
  state.busy = true;
  render();
  state.reply = { text: t('grading', lang), lang, kind: 'status' };
  document.body.classList.add('is-busy');
  renderReply();

  const rubric = grade(f.analysis, sec, { acceptLow, extraTerms: extra });
  let result = fromRubric(rubric, lang);
  let note = '';
  if (state.ai.enabled) {
    const { sure, unsure } = readbackParts(f.analysis);
    const r = await api.ai('grade', {
      lang,
      chapterTitle: ch.title,
      sectionTitle: sec.title,
      sectionText: sec.text,
      concepts: sec.concepts.map((c) => `${c.label}: ${c.note}`.slice(0, 400)), // server limit; pasted texts can have long sentences
      transcript: f.transcript,
      confirmedTerms: [...sure, ...(acceptLow ? unsure.map((u) => u.term) : []), ...extra],
      unsureTerms: acceptLow ? [] : unsure.map((u) => u.heard),
    });
    if (r.ok && r.data) result = fromAi(r.data, rubric);
    else note = t('aiFailed', lang);
  }
  state.busy = false;
  f.result = result;
  f.phase = 'result';
  recordAttempt(ch, sec, result, f.transcript);
  render();
  return say([prefix, note, feedbackText(result, lang)].filter(Boolean).join(' '));
}

function recordAttempt(ch, sec, result, transcript) {
  const m = state.mastery[sec.id] || { best: 0, attempts: 0 };
  m.attempts += 1;
  m.last = result.score;
  m.best = Math.max(m.best, result.score);
  if (result.passed) {
    m.passedAt = m.passedAt || new Date().toISOString();
    const now = Date.now();
    const note = {
      id: `${sec.id}-${now.toString(36)}`,
      chapterId: ch.id,
      sectionId: sec.id,
      chapterTitle: ch.title,
      sectionTitle: sec.title,
      score: result.score,
      bullets: result.notes,
      original: transcript,
      lang: L(),
      gradedBy: result.gradedBy,
      createdAt: new Date(now).toISOString(),
      recheckAt: new Date(now + 7 * 864e5).toISOString(),
    };
    state.notes = [note, ...state.notes.filter((n) => n.sectionId !== sec.id)];
    bumpStreak();
  }
  state.mastery[sec.id] = m;
  persist();
}

function bumpStreak() {
  const today = localDay();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = localDay(y);
  if (state.streak.last === today) return;
  state.streak = { count: state.streak.last === yesterday ? (state.streak.count || 0) + 1 : 1, last: today };
}

// ---------- custom text ----------
function saveCustom() {
  const title = (state.draftChapterTitle || '').trim() || 'My chapter';
  try {
    const hasStructured = state.draftSections.length > 1
      || state.draftSections.some((s) => s.title.trim() || s.subSections.length || s.images.length || s.videos.length);
    const now = Date.now();
    if (!hasStructured) {
      const rawText = state.draftSections[0]?.text || '';
      const parsed = parseBookChapters(title, rawText);
      const created = parsed.map((item, idx) => buildCustomChapter(item.title, item.text, now + idx));
      state.custom.push(...created);
      resetDraftChapter();
      persist();
      if (created.length === 1) {
        openChapter(created[0].id);
        say(t('customSaved', L(), { title: plain(created[0].title), n: created[0].sections.length }));
      } else {
        state.screen = 'library';
        render();
        toast(t('uiBookDetected', UI(), {
          chapters: created.length,
          parts: created.reduce((sum, c) => sum + c.sections.length, 0),
        }));
      }
      return;
    }

    const ch = buildCustomChapter(title, state.draftSections, now);
    state.custom.push(ch);
    resetDraftChapter();
    persist();
    openChapter(ch.id);
    say(t('customSaved', L(), { title: plain(ch.title), n: ch.sections.length }));
  } catch (err) {
    toast(err.message);
  }
}

function resetDraftChapter() {
  state.uploadedFileName = '';
  state.draftChapterTitle = '';
  state.draftSections = [{ title: '', text: '', subSections: [], images: [], videos: [] }];
}

function askDeleteChapter(id) {
  const ch = chapters().find((c) => c.id === id);
  if (!ch) return;
  const uiLang = UI();
  state.pendingDeleteId = id;
  els.confirmTitle.textContent = t('uiDeleteChapterTitle', uiLang);
  els.confirmBody.textContent = t('uiDeleteChapterBody', uiLang, { title: ch.title });
  els.confirmCancelBtn.textContent = t('uiCancel', uiLang);
  els.confirmDeleteBtn.textContent = t('uiDeleteConfirm', uiLang);
  if (typeof els.confirmDialog.showModal === 'function') els.confirmDialog.showModal();
  else els.confirmDialog.setAttribute('open', '');
}

function cancelDeleteChapter() {
  state.pendingDeleteId = null;
  els.confirmDialog.close?.();
}

function confirmDeleteChapter() {
  const id = state.pendingDeleteId;
  state.pendingDeleteId = null;
  els.confirmDialog.close?.();
  if (!id) return;
  const isBuiltin = CHAPTERS.some((c) => c.id === id);
  if (isBuiltin) {
    if (!state.hiddenChapters.includes(id)) state.hiddenChapters.push(id);
  } else {
    state.custom = state.custom.filter((c) => c.id !== id);
  }
  if (state.chapterId === id) {
    state.chapterId = null;
    state.screen = 'library';
  }
  persist();
  render();
}

const ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function formatNoteText(n) {
  return [
    `${n.chapterTitle}: ${n.sectionTitle} (${n.score}/10, ${fmtDate(n.createdAt)})`,
    '',
    'What you said:',
    `  ${n.original}`,
    '',
    'Notes to revise:',
    ...n.bullets.map((b) => `  • ${b}`),
  ].join('\n');
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function exportNote(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;
  const slug = String(note.sectionTitle || 'note').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'note';
  downloadTextFile(`bolkeseekho-${slug}.txt`, `${formatNoteText(note)}\n`);
}

function exportNotes() {
  if (!state.notes.length) { toast('No notes yet.'); return; }
  const body = state.notes.map(formatNoteText).join('\n\n----\n\n');
  downloadTextFile('bolkeseekho-notes.txt', `BolkeSeekho revision notes\n\n${body}\n`);
}

// ---------- rendering ----------
function render() {
  document.body.dataset.screen = state.screen;
  renderTop();
  renderScreen();
  renderChips();
  renderMic();
  renderAudioControls();
  document.documentElement.lang = HTML_LANG[UI()] || 'en';
}

function renderLangMenu() {
  const uiLang = UI();
  els.langMenu.innerHTML = `
    <div class="lang-popover-head">${esc(t('uiInterfaceLang', uiLang))}</div>
    <div class="lang-popover-list">
      ${LANG_ORDER.map((k) => `
        <button type="button" class="lang-option${k === uiLang ? ' active' : ''}" data-set-ui-lang="${k}" ${k === uiLang ? 'aria-current="true"' : ''}>
          <span class="lang-native">${esc(LANG_META[k].native)}</span>
          <span class="lang-en">${esc(LANG_META[k].label)}</span>
        </button>`).join('')}
    </div>`;
}

const ICON_CLOUD_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 19H7a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18.2 9.5 3.5 3.5 0 0 1 17.5 19z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 3l18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const ICON_CLOUD_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 19H7a4.5 4.5 0 0 1-.4-8.98A6 6 0 0 1 18.2 9.5 3.5 3.5 0 0 1 17.5 19z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 14l2 2 3.5-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function renderTop() {
  const uiLang = UI();
  const isOnboarding = state.screen === 'onboarding';
  els.langBtn.hidden = isOnboarding;
  if (isOnboarding && els.langMenu.matches?.(':popover-open')) els.langMenu.hidePopover?.();
  const langTitle = t('uiLangSummary', uiLang, { ui: LANG_META[uiLang].native, narration: LANG_META[L()].native });
  els.langBtn.title = langTitle;
  els.langBtn.setAttribute('aria-label', langTitle);
  const aiLabel = state.ai.enabled ? t('uiAiActive', uiLang) : `${t('uiOffline', uiLang)} · ${t('uiKeyNotSet', uiLang)}`;
  els.aiPill.innerHTML = state.ai.enabled ? ICON_CLOUD_ON : ICON_CLOUD_OFF;
  els.aiPill.classList.toggle('on', Boolean(state.ai.enabled));
  els.aiPill.setAttribute('aria-label', aiLabel);
  els.aiPill.title = state.ai.enabled
    ? `Open questions, fresh explanations and grading use ${state.ai.model || 'Claude'}.`
    : 'Offline mode (ANTHROPIC_API_KEY is not set). Built-in explanations, glossary answers and rubric grading all work offline.';
  els.settingsBtn.setAttribute('aria-label', t('uiSettings', uiLang));
  els.settingsBtn.title = t('uiSettings', uiLang);
  const { mastered, total } = progress();
  const pct = total ? Math.round((100 * mastered) / total) : 0;
  els.streakPill.textContent = `🔥 ${mastered}`;
  els.streakPill.title = t('uiFinishedTooltip', uiLang);
  els.progressFill.style.width = `${pct}%`;
  els.progressLabel.textContent = t('uiProgress', uiLang, { done: mastered, total });
  if (els.globalMilestone) els.globalMilestone.textContent = t('uiGlobalMilestone', uiLang, { pct });
  renderLangMenu();
}

function renderScreen() {
  const views = { onboarding: viewOnboarding, library: viewLibrary, study: viewStudy, feynman: viewFeynman, notes: viewNotes, paste: viewPaste };
  els.screen.innerHTML = (views[state.screen] || viewLibrary)();
  els.screen.dataset.screen = state.screen;
  if (state.screen === 'feynman' && ['confirm', 'fix', 'result'].includes(state.feynman?.phase)) {
    requestAnimationFrame(() => els.screen.querySelector('[data-focus]')?.scrollIntoView({ block: 'end', behavior: 'smooth' }));
  }
}

function viewOnboarding() {
  const pick = state.pendingLang;
  if (pick) {
    return `
    <section class="onboard">
      <div class="card onboard-confirm">
        <p class="eyebrow">${esc(t('uiOnboardEyebrow', pick))}</p>
        <h1>${esc(t('uiConfirmLangTitle', pick))}</h1>
        <p class="muted onboard-sub">${esc(t('uiConfirmLangBody', pick, { lang: LANG_META[pick].native }))}</p>
        <div class="actions">
          <button class="primary" type="button" data-action="confirmOnboardLang">${esc(t('uiContinue', pick))} (${esc(LANG_META[pick].native)})</button>
          <button class="ghost" type="button" data-action="cancelOnboardLang">${esc(t('uiChange', pick))}</button>
        </div>
      </div>
    </section>`;
  }
  const langs = [
    ['hinglish', 'Hinglish', 'Hindi + English, Roman script'],
    ['hi', 'हिंदी', 'Hindi'],
    ['ta', 'தமிழ்', 'Tamil'],
    ['bn', 'বাংলা', 'Bengali'],
    ['en', 'English', 'Simple English'],
  ];
  return `
  <section class="onboard">
    <div class="onboard-hero">
      <p class="eyebrow">${esc(t('uiOnboardEyebrow', 'en'))}</p>
      <h1>${esc(t('uiOnboardTitle', 'en'))}</h1>
      <p class="muted onboard-sub">${esc(t('uiOnboardSubtitle', 'en'))}</p>
    </div>
    <div class="lang-grid">
      ${langs.map(([code, big, small]) => `<button class="lang-card" type="button" data-pick-lang="${code}"><b>${esc(big)}</b><span>${esc(small)}</span></button>`).join('')}
    </div>
  </section>`;
}

function viewLibrary() {
  const uiLang = UI();
  const narrationLang = L();
  const cards = chapters().map((c) => {
    const done = c.sections.filter((s) => (state.mastery[s.id]?.best ?? 0) >= PASS_SCORE).length;
    const pct = Math.round((100 * done) / c.sections.length);
    const milestoneKey = done === c.sections.length ? 'uiMilestoneDone' : done > 0 ? 'uiMilestoneProgress' : 'uiMilestoneNew';
    const milestoneCls = done === c.sections.length ? 'done' : done > 0 ? 'active' : 'new';
    return `
      <div class="chapter-card${c.custom ? ' custom' : ''}">
        <button class="chapter-open" data-say="open ${esc(c.title)}">
          <div class="chapter-top-row">
            <span class="subject">${esc(c.subject)}</span>
            <span class="chapter-milestone ${milestoneCls}">${esc(t(milestoneKey, uiLang))} · ${pct}%</span>
          </div>
          <b>${esc(c.title)}</b>
          <span class="meter" aria-hidden="true"><span style="width:${pct}%"></span></span>
          <span class="meta">${esc(t('uiProgress', uiLang, { done, total: c.sections.length }))}</span>
        </button>
        <button class="icon-btn small chapter-del" type="button" data-action="askDeleteChapter" data-id="${esc(c.id)}" aria-label="${esc(t('uiDeleteConfirm', uiLang))}: ${esc(c.title)}" title="${esc(t('uiDeleteConfirm', uiLang))}">✕</button>
      </div>`;
  }).join('');
  return `
  <section class="library">
    <div class="library-head">
      <div>
        <h1>${esc(t('uiChaptersTitle', uiLang))}</h1>
        <p class="muted">${esc(t('uiChaptersSub', uiLang, { lang: LANG_META[narrationLang].native }))}</p>
        <span class="lang-mode-pill">${esc(t('uiLangSummary', uiLang, { ui: LANG_META[uiLang].native, narration: LANG_META[narrationLang].native }))}</span>
      </div>
      <button class="primary add-inline-btn" type="button" data-action="paste">＋ ${esc(t('uiAddChapterBtn', uiLang))}</button>
    </div>
    <div class="chapter-list">
      ${cards}
      <button class="chapter-card add" type="button" data-action="paste"><b>＋ ${esc(t('uiAddChapterTitle', uiLang))}</b><span class="meta">${esc(t('uiAddChapterSub', uiLang))}</span></button>
    </div>
  </section>`;
}

function passageHtml(sec, glossary) {
  const terms = glossary.map((g) => g.term).filter(Boolean).sort((a, b) => b.length - a.length);
  const re = terms.length ? new RegExp(`\\b(${terms.map(escapeRegExp).join('|')})(s|es)?\\b`, 'gi') : null;
  return splitSentences(sec.text).map((s, i) => {
    let h = esc(s);
    if (re) h = h.replace(re, (m) => `<mark class="term${state.highlight && m.toLowerCase().startsWith(state.highlight) ? ' hot' : ''}">${m}</mark>`);
    return `<span class="s" data-s="${i}">${h}</span>`;
  }).join(' ');
}

function renderSectionMedia(sec, uiLang) {
  const subs = Array.isArray(sec.subSections) && sec.subSections.length
    ? `<div class="sec-subs">${sec.subSections.map((sub) => `
        <div class="sec-sub">
          ${sub.title ? `<h3>${esc(sub.title)}</h3>` : ''}
          ${sub.text ? `<p>${esc(sub.text)}</p>` : ''}
        </div>`).join('')}</div>`
    : '';
  const imgs = Array.isArray(sec.images) && sec.images.length
    ? `<div class="sec-media-grid">${sec.images.map((img) => `
        <figure class="sec-media-card">
          <img src="${esc(img.src)}" alt="${esc(img.name || 'Section image')}" loading="lazy">
          ${img.name ? `<figcaption class="meta">${esc(img.name)}</figcaption>` : ''}
        </figure>`).join('')}</div>`
    : '';
  const vids = Array.isArray(sec.videos) && sec.videos.length
    ? `<div class="sec-videos">${sec.videos.map((v) => {
        const isFile = /\.(mp4|webm|ogg)(\?|$)/i.test(v.url) || v.url.startsWith('data:video/');
        return isFile
          ? `<video class="sec-video-player" controls src="${esc(v.url)}"></video>`
          : `<a class="sec-video-link" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(t('uiVideosLabel', uiLang))}: ${esc(v.url)}</a>`;
      }).join('')}</div>`
    : '';
  return `${subs}${imgs}${vids}`;
}

function viewStudy() {
  const ch = currentChapter();
  if (!ch) return viewLibrary();
  const lang = L();
  const uiLang = UI();
  const sec = currentSection();
  const lower = sec.text.toLowerCase();
  const terms = ch.glossary.filter((g) => lower.includes(g.term.toLowerCase()));
  const tabs = ch.sections.map((s, i) => {
    const best = state.mastery[s.id]?.best;
    const cls = [i === state.sectionIdx ? 'current' : '', best >= PASS_SCORE ? 'mastered' : ''].join(' ');
    return `<button class="tab ${cls}" data-say="section ${i + 1}" aria-current="${i === state.sectionIdx}">${i + 1}${best >= PASS_SCORE ? ' ✓' : ''}</button>`;
  }).join('');
  const ex = state.explainText;
  const hasNotes = state.notes.some((n) => n.sectionId === sec.id);
  return `
  <section class="study">
    <nav class="crumbs"><button class="link" data-say="chapters">${esc(t('uiChaptersTitle', uiLang))}</button><span>/</span><span>${esc(ch.title)}</span></nav>
    <div class="tabs" role="tablist" aria-label="Sections">${tabs}</div>
    <h1 class="sec-title">${esc(sec.title)}</h1>
    <article class="passage" id="passage" lang="en">${passageHtml(sec, ch.glossary)}</article>
    ${renderSectionMedia(sec, uiLang)}
    ${terms.length ? `<div class="terms"><span class="label">${esc(t('uiKeyTerms', uiLang))}</span>${terms.map((g) => `<button class="term-chip" data-say="What is ${esc(g.term)}?">${esc(g.term)}</button>`).join('')}</div>` : ''}
    ${ex ? `<div class="card explain" id="explainCard" data-focus><div class="badge">${esc(LANG_META[ex.lang]?.native || ex.lang)} · ${ex.by === 'ai' ? 'Claude' : esc(t('uiBuiltInExplain', uiLang))}</div><p lang="${HTML_LANG[ex.lang] || 'en'}">${esc(ex.text)}</p></div>` : ''}
    <div class="actions">
      <button class="primary" data-say="test me">${esc(t('uiFeynmanBtn', uiLang))}</button>
      <button class="ghost" data-say="explain">${esc(t('uiExplainBtn', uiLang, { lang: LANG_META[lang].native }))}</button>
      ${hasNotes ? `<button class="ghost" type="button" data-action="openSectionNotes" data-sec-id="${esc(sec.id)}">✓ ${esc(t('uiViewSectionNotes', uiLang))}</button>` : ''}
    </div>
  </section>`;
}

function ring(score) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const off = c * (1 - score / 10);
  return `<svg viewBox="0 0 100 100" class="ring" role="img" aria-label="Score ${score} out of 10">
    <circle cx="50" cy="50" r="${r}" class="ring-bg"/>
    <circle cx="50" cy="50" r="${r}" class="ring-fg ${score >= PASS_SCORE ? 'pass' : 'fail'}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 50 50)"/>
    <text x="50" y="57" text-anchor="middle" class="ring-num">${score}</text><text x="50" y="74" text-anchor="middle" class="ring-of">/ 10</text>
  </svg>`;
}

function narrateCoach(text) {
  if (!text) return;
  if (state.speaking && state.coachPlayingText === text) {
    speaker.togglePause();
    renderScreen();
    return;
  }
  state.coachPlayingText = text;
  say(text, { forceSpeak: true, silent: false }).finally(() => {
    if (state.coachPlayingText === text && !state.speaking) {
      state.coachPlayingText = '';
      if (state.screen === 'feynman') renderScreen();
    }
  });
}

function coachNarrateBtn(text, uiLang) {
  const isThisPlaying = state.speaking && !state.paused && state.coachPlayingText === text;
  return `<button class="icon-btn small coach-play-btn" type="button" data-action="narrateCoach" data-narrate="${esc(text)}" aria-label="${esc(t('uiNarrateMessage', uiLang))}" title="${esc(t('uiNarrateMessage', uiLang))}">${isThisPlaying ? ICON_PAUSE : ICON_PLAY}</button>`;
}

function viewFeynman() {
  const ch = currentChapter();
  const sec = currentSection();
  const f = state.feynman;
  const lang = L();
  const uiLang = UI();
  const concepts = (sec.concepts || []).map((c) => c.label).filter(Boolean);
  const promptText = t('feynmanPrompt', lang, { title: plain(sec.title) });
  let thread = `
    <div class="rp-turn coach">
      <div class="rp-avatar">SC</div>
      <div class="rp-bubble">
        <div class="rp-bubble-head">
          <span class="rp-who">${esc(t('uiStudyCoachLabel', uiLang))}</span>
          ${coachNarrateBtn(promptText, uiLang)}
        </div>
        <p>${esc(promptText)}</p>
      </div>
    </div>`;

  if (f.phase === 'listen') {
    thread += `
    <div class="rp-turn user">
      <div class="rp-bubble live">
        <div class="rp-live-head">
          <span class="rp-dot${state.listening ? ' on' : ''}"></span>
          <span>${state.listening ? esc(t('uiListeningStatus', uiLang)) : esc(t('uiFeynmanSpeakPrompt', uiLang))}</span>
        </div>
        <p class="muted small">${esc(t('uiSendPause', uiLang))}: ${state.settings.sendDelay + 1.5} ${esc(t('uiSeconds', uiLang))}</p>
        ${f.transcript ? `<blockquote class="transcript">${esc(f.transcript)}</blockquote>` : ''}
      </div>
      <div class="rp-avatar user">${esc(t('uiYou', uiLang).slice(0, 2).toUpperCase())}</div>
    </div>`;
  } else if (f.phase === 'confirm' || f.phase === 'fix') {
    const { sure, unsure } = readbackParts(f.analysis);
    thread += `
    <div class="rp-turn user">
      <div class="rp-bubble">
        <span class="rp-who">${esc(t('uiYouSaid', uiLang))}</span>
        <p>${esc(f.transcript)}</p>
      </div>
      <div class="rp-avatar user">${esc(t('uiYou', uiLang).slice(0, 2).toUpperCase())}</div>
    </div>
    <div class="rp-turn coach" data-focus>
      <div class="rp-avatar">SC</div>
      <div class="rp-bubble">
        <div class="rp-bubble-head">
          <span class="rp-who">${esc(t('uiKeyTermsHeard', uiLang))}</span>
          ${coachNarrateBtn(f.phase === 'fix' ? t('fixAsk', lang) : t('readbackAsk', lang), uiLang)}
        </div>
        <div class="heard">
          ${sure.map((s) => `<span class="heard-term ok">✓ ${esc(s)}</span>`).join('')}
          ${unsure.map((u) => `<span class="heard-term unsure">? “${esc(u.heard)}” → ${esc(u.term)}</span>`).join('')}
          ${!sure.length && !unsure.length ? `<span class="muted">${esc(t('uiNoneYet', uiLang))}</span>` : ''}
        </div>
        <p class="rp-ask">${esc(f.phase === 'fix' ? t('fixAsk', lang) : t('readbackAsk', lang))}</p>
      </div>
    </div>`;
  } else if (f.phase === 'grading') {
    thread += '<div class="grading"><span class="spinner" aria-hidden="true"></span><p class="big">' + esc(t('uiChecking', uiLang)) + '</p></div>';
  } else if (f.phase === 'result') {
    const r = f.result;
    thread += `
    <div class="rp-turn user">
      <div class="rp-bubble">
        <span class="rp-who">${esc(t('uiYouSaid', uiLang))}</span>
        <p>${esc(f.transcript)}</p>
      </div>
      <div class="rp-avatar user">${esc(t('uiYou', uiLang).slice(0, 2).toUpperCase())}</div>
    </div>
    <div class="rp-turn coach" data-focus>
      <div class="rp-avatar">SC</div>
      <div class="rp-bubble result-card">
        <div class="card result">
          ${ring(r.score)}
          <div class="result-body">
            <h3>${esc(t('uiGotRight', uiLang))}</h3>
            ${r.right.length ? `<ul>${r.right.map((x) => `<li lang="${HTML_LANG[lang]}">${esc(x)}</li>`).join('')}</ul>` : `<p class="muted">${esc(t('nothingYet', lang))}</p>`}
            ${r.fix ? `<h3>${esc(t('uiCheckThis', uiLang))}</h3><p lang="${HTML_LANG[lang]}">${esc(r.fix)}</p>` : ''}
            ${r.gap ? `<h3>${esc(t('uiOneGap', uiLang))}</h3><p>${esc(r.gap)}</p>` : ''}
            ${r.hint ? `<h3>${esc(t('uiHint', uiLang))}</h3><p lang="${HTML_LANG[lang]}">${esc(r.hint)}</p>` : ''}
            ${r.copied ? `<p class="flag">${esc(t('copied', lang))}</p>` : ''}
          </div>
        </div>
        ${r.passed ? `<div class="card notes-preview"><h3>${esc(t('uiSavedNotes', uiLang))}</h3><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
        <p class="graded-by">${r.gradedBy === 'ai' ? `Claude (${esc(state.ai.model || 'AI')})` : 'Offline rubric'}</p>
      </div>
    </div>`;
  }

  return `
  <section class="feynman roleplay">
    <nav class="crumbs"><button class="link" data-say="chapters">${esc(t('uiChaptersTitle', uiLang))}</button><span>/</span><button class="link" data-say="go back">${esc(ch.title)}</button></nav>
    <div class="card rp-brief">
      <div class="rp-meta-row">
        <span class="badge">${esc(t('uiRolePlayBadge', uiLang, { n: f.attempt }))}</span>
        <span class="rp-pill">${esc(t('uiRolePlayYourRole', uiLang))}</span>
        <span class="rp-pill">${esc(t('uiRolePlayCoach', uiLang))}</span>
      </div>
      <h1>${esc(t('uiRolePlayScenario', uiLang, { title: sec.title }))}</h1>
      <p class="muted small">${esc(t('uiRolePlayGoal', uiLang, { n: Math.max(1, concepts.length) }))}</p>
      ${concepts.length ? `<div class="rp-concepts"><span class="label">${esc(t('uiConceptsLabel', uiLang))}:</span>${concepts.map((c) => `<span class="rp-concept">${esc(c)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="rp-thread">${thread}</div>
  </section>`;
}

function metricsCard() {
  const s = state.session;
  const T = state.totals;
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
  const inputs = s.voice + s.typed + s.chips;
  const totalInputs = T.voice + T.typed + T.chips;
  return `
  <section class="card metrics">
    <h2>Voice-first check</h2>
    <p class="muted">The pilot targets: 80% of sessions with no screen taps, and 90% of commands understood first time.</p>
    <div class="stats">
      <div class="stat"><b>${pct(s.voice, inputs)}</b><span>of this session's inputs were spoken (${s.voice} of ${inputs})</span></div>
      <div class="stat"><b>${pct(s.understood, s.understood + s.missed)}</b><span>understood the first time (${s.understood} of ${s.understood + s.missed})</span></div>
      <div class="stat"><b>${s.taps}</b><span>screen taps since onboarding (the mic switch excluded)</span></div>
    </div>
    <p class="muted small">All sessions on this device: ${pct(T.voice, totalInputs)} spoken, ${pct(T.understood, T.understood + T.missed)} understood first time, ${T.handsFreeSessions} of ${T.sessions} sessions completely hands-free.</p>
  </section>`;
}

function narrateNote(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note || !note.bullets?.length) return;
  if (state.speaking && state.notePlayingId === id) {
    speaker.togglePause();
    return;
  }
  state.notePlayingId = id;
  const lang = L();
  const text = formatBulletsForNarration(note.bullets, lang);
  say(text, { lang, voiceLang: lang, forceSpeak: true, silent: false }).finally(() => {
    if (state.notePlayingId === id && !state.speaking) {
      state.notePlayingId = '';
      if (state.screen === 'notes') renderScreen();
    }
  });
}

function viewNotes() {
  const uiLang = UI();
  const list = state.notesSectionId ? state.notes.filter((n) => n.sectionId === state.notesSectionId) : state.notes;
  const notes = list.map((n) => {
    const isPlaying = state.speaking && !state.paused && state.notePlayingId === n.id;
    return `
    <article class="card note" id="note-${esc(n.sectionId)}">
      <header>
        <b>${esc(n.sectionTitle)}</b>
        <div class="note-head-actions">
          <span class="score ${n.score >= PASS_SCORE ? 'pass' : ''}">${n.score}/10</span>
          <button class="icon-btn small note-play-btn" type="button" data-action="narrateNote" data-id="${esc(n.id)}" aria-label="${esc(t('uiNarrateNotes', uiLang))}" title="${esc(t('uiNarrateNotes', uiLang))}">${isPlaying ? ICON_PAUSE : ICON_PLAY}</button>
        </div>
      </header>
      <p class="meta">${esc(n.chapterTitle)} · ${fmtDate(n.createdAt)} · re-check on ${fmtDate(n.recheckAt)}</p>
      <div class="note-section">
        <span class="note-label">${esc(t('uiStudentSaid', uiLang))} (${esc(LANG_META[n.lang]?.native || n.lang)})</span>
        <blockquote lang="${HTML_LANG[n.lang] || 'en'}">${esc(n.original)}</blockquote>
      </div>
      <div class="note-section">
        <span class="note-label">${esc(t('uiRevisionBullets', uiLang))}</span>
        <ul>${n.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>
    </article>`;
  }).join('');
  return `
  <section class="notes">
    <nav class="crumbs"><button class="link" data-say="chapters">${esc(t('uiChaptersTitle', uiLang))}</button><span>/</span><span>${esc(t('uiNotesCrumb', uiLang))}</span></nav>
    <div class="notes-head">
      <h1>${esc(t('uiNotesTitle', uiLang))}</h1>
      ${state.notes.length ? `<button class="icon-btn" type="button" data-action="exportNotes" aria-label="${esc(t('uiDownloadNotes', uiLang))}" title="${esc(t('uiDownloadNotes', uiLang))}">${ICON_DOWNLOAD}</button>` : ''}
    </div>
    ${notes || `<div class="card empty"><p>${esc(t('noNotes', uiLang))}</p></div>`}
    ${metricsCard()}
  </section>`;
}

async function extractPdfText(file) {
  const buf = await file.arrayBuffer();
  try {
    const res = await fetch('/api/extract-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: buf,
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.ok && data.text) return data.text;
    }
  } catch {
    /* fall back to client-side extractor */
  }
  return extractPdfTextFromBytes(new Uint8Array(buf));
}

function loadDemoBook() {
  state.draftChapterTitle = DEMO_BOOK.title;
  state.draftSections = [{ title: '', text: DEMO_BOOK.text, subSections: [], images: [], videos: [] }];
  state.uploadedFileName = 'electric-circuits-demo.txt';
  renderScreen();
  updateBookPreview();
}

function updateBookPreview() {
  const uiLang = UI();
  const title = (state.draftChapterTitle || '').trim() || 'My book';
  const text = state.draftSections.map((s) => s.text).join('\n\n');
  const previewEl = $('#bookPreview');
  if (!previewEl) return;
  if (wordCount(text) < 25) { previewEl.textContent = ''; return; }
  const parsed = parseBookChapters(title, text);
  const parts = state.draftSections.length > 1
    ? state.draftSections.length
    : parsed.reduce((sum, ch) => sum + Math.max(1, Math.min(8, Math.ceil(wordCount(ch.text) / 120))), 0);
  previewEl.textContent = t('uiBookDetected', uiLang, { chapters: state.draftSections.length > 1 ? 1 : parsed.length, parts });
}

async function loadChapterFile(file) {
  const uiLang = UI();
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    toast(t('uiUploadError', uiLang));
    return;
  }
  const statusEl = $('#uploadStatus');
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  try {
    if (isPdf && statusEl) statusEl.textContent = t('uiPdfReading', uiLang);
    const raw = isPdf ? await extractPdfText(file) : await file.text();
    const cleaned = raw.replace(/\u0000/g, '').trim();
    if (!cleaned) {
      if (statusEl) statusEl.textContent = '';
      toast(t('uiUploadError', uiLang));
      return;
    }
    if (!state.draftChapterTitle.trim()) {
      state.draftChapterTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80);
    }
    const targetIdx = Math.max(0, state.draftSections.length - 1);
    state.draftSections[targetIdx].text = cleaned.slice(0, 60000);
    state.uploadedFileName = file.name;
    renderScreen();
    updateBookPreview();
  } catch {
    if (statusEl) statusEl.textContent = '';
    toast(t('uiUploadError', uiLang));
  }
}

function loadDraftImage(sectionIdx, file) {
  if (!file || !file.type.startsWith('image/')) return;
  if (file.size > 2 * 1024 * 1024) { toast('Image must be under 2 MB.'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const sec = state.draftSections[sectionIdx];
    if (!sec) return;
    sec.images.push({ name: file.name, src: String(reader.result || '') });
    renderScreen();
  };
  reader.readAsDataURL(file);
}

function viewPaste() {
  const uiLang = UI();
  const mine = state.custom.map((c) => `<li>${esc(c.title)} · ${c.sections.length} sections <button class="link" data-action="askDeleteChapter" data-id="${esc(c.id)}">${esc(t('uiDelete', uiLang))}</button></li>`).join('');
  const sectionsHtml = state.draftSections.map((sec, sIdx) => `
    <div class="card draft-sec" data-sidx="${sIdx}">
      <div class="draft-sec-head">
        <span class="badge">Section ${sIdx + 1}</span>
        ${state.draftSections.length > 1 ? `<button class="icon-btn small" type="button" data-action="removeDraftSection" data-sidx="${sIdx}" aria-label="${esc(t('uiDelete', uiLang))}">✕</button>` : ''}
      </div>
      <input class="draft-sec-title" data-sidx="${sIdx}" maxlength="80" value="${esc(sec.title)}" placeholder="${esc(t('uiSectionTitlePlaceholder', uiLang))}">
      <textarea class="draft-sec-text" data-sidx="${sIdx}" rows="5" maxlength="60000" placeholder="${esc(t('uiTextPlaceholder', uiLang))}">${esc(sec.text)}</textarea>
      ${sec.subSections.length ? `<div class="draft-subs">${sec.subSections.map((sub, subIdx) => `
        <div class="draft-sub">
          <div class="draft-sub-row">
            <input class="draft-sub-title" data-sidx="${sIdx}" data-subidx="${subIdx}" maxlength="80" value="${esc(sub.title)}" placeholder="${esc(t('uiSubSectionPlaceholder', uiLang))}">
            <button class="icon-btn small" type="button" data-action="removeDraftSubSection" data-sidx="${sIdx}" data-subidx="${subIdx}" aria-label="${esc(t('uiDelete', uiLang))}">✕</button>
          </div>
          <textarea class="draft-sub-text" data-sidx="${sIdx}" data-subidx="${subIdx}" rows="2" maxlength="8000" placeholder="${esc(t('uiTextPlaceholder', uiLang))}">${esc(sub.text)}</textarea>
        </div>`).join('')}</div>` : ''}
      ${sec.images.length ? `<div class="draft-media-list">${sec.images.map((img, iIdx) => `
        <div class="draft-media-chip">
          <img src="${esc(img.src)}" alt="${esc(img.name)}">
          <span>${esc(img.name)}</span>
          <button class="icon-btn small" type="button" data-action="removeDraftImage" data-sidx="${sIdx}" data-midx="${iIdx}">✕</button>
        </div>`).join('')}</div>` : ''}
      ${sec.videos.length ? `<div class="draft-media-list">${sec.videos.map((v, vIdx) => `
        <div class="draft-media-chip">
          <span>🎬 ${esc(v.url)}</span>
          <button class="icon-btn small" type="button" data-action="removeDraftVideo" data-sidx="${sIdx}" data-midx="${vIdx}">✕</button>
        </div>`).join('')}</div>` : ''}
      <div class="draft-toolbar">
        <button class="icon-btn small" type="button" data-action="addDraftSubSection" data-sidx="${sIdx}" aria-label="${esc(t('uiAddSubSection', uiLang))}" title="${esc(t('uiAddSubSection', uiLang))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h10M18 14v6M15 17h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
        <label class="icon-btn small" for="draftImg-${sIdx}" aria-label="${esc(t('uiAddImage', uiLang))}" title="${esc(t('uiAddImage', uiLang))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="10" r="1.5" fill="currentColor"/><path d="M21 15l-5-5-6 6-3-3-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </label>
        <input id="draftImg-${sIdx}" class="sr-only draft-img-input" data-sidx="${sIdx}" type="file" accept="image/*">
        <button class="icon-btn small" type="button" data-action="addDraftVideo" data-sidx="${sIdx}" aria-label="${esc(t('uiAddVideo', uiLang))}" title="${esc(t('uiAddVideo', uiLang))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 10l5-3v10l-5-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
        </button>
      </div>
    </div>`).join('');

  return `
  <section class="paste">
    <nav class="crumbs"><button class="link" data-say="chapters">${esc(t('uiChaptersTitle', uiLang))}</button><span>/</span><span>${esc(t('uiAddTextCrumb', uiLang))}</span></nav>
    <h1>${esc(t('uiAddChapterTitle', uiLang))}</h1>
    <p class="muted">${esc(t('uiAddTextSub', uiLang, { lang: LANG_META[L()].native }))}</p>
    <div class="upload-zone" id="uploadZone">
      <div class="upload-copy">
        <strong>${esc(t('uiUploadLabel', uiLang))}</strong>
        <span class="meta">${esc(t('uiUploadHintAll', uiLang))}</span>
        <span class="upload-status" id="uploadStatus">${state.uploadedFileName ? esc(t('uiUploadLoaded', uiLang, { name: state.uploadedFileName })) : ''}</span>
      </div>
      <div class="upload-actions">
        <label class="icon-btn upload-icon-btn" for="customFile" aria-label="${esc(t('uiUploadBtnAll', uiLang))}" title="${esc(t('uiUploadBtnAll', uiLang))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0l-4 4m4-4l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </label>
        <button class="icon-btn upload-icon-btn" type="button" data-action="loadDemoBook" aria-label="${esc(t('uiLoadDemoBook', uiLang))}" title="${esc(t('uiLoadDemoBook', uiLang))}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 7h8M8 11h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
      <input id="customFile" class="sr-only" type="file" accept=".pdf,.txt,.md,.csv,.text,application/pdf,text/plain,text/markdown">
    </div>
    <label class="field-label" for="customTitle">${esc(t('uiTitleLabel', uiLang))}</label>
    <input id="customTitle" maxlength="80" value="${esc(state.draftChapterTitle)}" placeholder="${esc(t('uiTitlePlaceholder', uiLang))}" autocomplete="off">
    ${sectionsHtml}
    <p class="upload-status" id="bookPreview"></p>
    <div class="actions">
      <button class="ghost" type="button" data-action="addDraftSection">＋ ${esc(t('uiAddSection', uiLang))}</button>
      <button class="primary" type="button" data-action="saveCustom">${esc(t('uiAddChapterBtn', uiLang))}</button>
    </div>
    ${mine ? `<h2>${esc(t('uiYourTexts', uiLang))}</h2><ul class="mine">${mine}</ul>` : ''}
  </section>`;
}

function renderChips() {
  const m = mode();
  const sec = currentSection();
  let list = m === 'grading' ? [] : chipsFor(m === 'feynman' ? 'result' : m, L(), { term: sec?.askTerm || 'entropy' });
  if (m === 'listen') list = list.filter((_, i) => (i === 0 ? Boolean(sec?.samples) : i === 1 ? Boolean(sec?.weakSamples) : true));
  if (m === 'study' && !sec?.askTerm) list = list.filter((c) => !c.includes('?'));
  els.chips.innerHTML = list.map((c) => `<button class="chip" data-say="${esc(c)}">${esc(c)}</button>`).join('');
}

function renderReply() {
  const r = state.reply;
  els.replyText.textContent = r?.text || '';
  els.replyText.lang = HTML_LANG[r?.lang] || 'en';
  els.replyText.classList.toggle('status', r?.kind === 'status');
  els.replyText.classList.toggle('long', (r?.text || '').length > 200);
  els.replyText.parentElement.scrollTop = 0;
}

function renderYou() {
  const y = state.you;
  if (!y) { els.you.innerHTML = ''; return; }
  const via = { dictation: 'dictated', mic: 'mic', keyboard: 'typed', chip: 'tapped', sample: 'sample answer' }[y.source] || '';
  els.you.innerHTML = `<span class="who">${esc(t('uiYou', UI()))}${via ? ` · ${via}` : ''}</span> ${esc(y.text.length > 240 ? `${y.text.slice(0, 240)}…` : y.text)}`;
}

function renderInterim() {
  els.interim.textContent = state.listening ? state.interim || t('uiListeningStatus', UI()) : '';
  els.interim.classList.toggle('show', state.listening);
}

function renderMic() {
  const uiLang = UI();
  const title = mic.supported
    ? state.handsFree ? 'Hands-free is on: tap to stop listening' : 'Tap once for hands-free listening'
    : 'This browser has no speech recognition: use Wispr Flow or type';
  for (const btn of [els.mic, els.headerMic]) {
    if (!btn) continue;
    btn.classList.toggle('on', state.handsFree);
    btn.setAttribute('aria-pressed', String(state.handsFree));
    btn.title = title;
  }
  els.input.placeholder = state.listening ? t('uiListeningPlaceholder', uiLang) : t('uiInputPlaceholder', uiLang);
}

let sendTimer = null;
function showSendTimer(ms) {
  const bar = els.sendFill;
  bar.style.transition = 'none';
  bar.style.width = '0%';
  clearTimeout(sendTimer);
  if (!ms) return;
  void bar.offsetWidth;
  bar.style.transition = `width ${ms}ms linear`;
  bar.style.width = '100%';
  sendTimer = setTimeout(() => { bar.style.transition = 'none'; bar.style.width = '0%'; }, ms + 50);
}

let toastTimer = null;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 5000);
}

function renderDropdown(id, options, selectedValue) {
  const current = options.find((o) => String(o.value) === String(selectedValue)) || options[0];
  return `
    <div class="custom-dd" data-dd="${esc(id)}">
      <button type="button" class="dd-trigger" id="${esc(id)}Btn" aria-expanded="false">
        <span>${esc(current.label)}</span>
        <svg class="dd-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <div class="dd-menu" id="${esc(id)}Menu" hidden>
        ${options.map((o) => `
          <button type="button" class="dd-option${String(o.value) === String(selectedValue) ? ' active' : ''}" data-dd-target="${esc(id)}" data-dd-value="${esc(o.value)}">
            <span>${esc(o.label)}</span>
            ${String(o.value) === String(selectedValue) ? '<span class="dd-check">✓</span>' : ''}
          </button>`).join('')}
      </div>
    </div>`;
}

function applyTextScale() {
  const uiScale = TEXT_SCALES[state.settings.textScale] || 1;
  const subScale = TEXT_SCALES[state.settings.subtitleScale] || 1;
  document.documentElement.style.setProperty('--ui-scale', String(uiScale));
  document.documentElement.style.setProperty('--subtitle-scale', String(subScale));
}

// ---------- settings ----------
function openSettings() {
  const uiLang = UI();
  const narrationLang = L();
  const voices = speaker.voiceReport();
  const status = [
    `<li><b>AI:</b> ${state.ai.enabled ? `on (${esc(state.ai.model || 'Claude')})` : 'off. ANTHROPIC_API_KEY is not set, so the offline engine runs everything except open questions.'}</li>`,
    `<li><b>Speech recognition (mic button):</b> ${mic.supported ? 'available' : 'not available in this browser. Use Wispr Flow or Chrome/Edge.'}</li>`,
    `<li><b>Voices:</b> ${voices.map((v) => `${esc(LANG_META[v.lang].label)} ${v.voice ? '✓' : '✗'}`).join(' · ')}</li>`,
  ].join('');
  const langOptions = LANG_ORDER.map((k) => ({ value: k, label: `${LANG_META[k].native} (${LANG_META[k].label})` }));
  const delayOptions = [1.5, 2, 3, 4].map((s) => ({ value: s, label: `${s} ${t('uiSeconds', uiLang)}` }));
  const scaleOptions = [
    { value: 'compact', label: t('uiScaleCompact', uiLang) },
    { value: 'standard', label: t('uiScaleStandard', uiLang) },
    { value: 'large', label: t('uiScaleLarge', uiLang) },
    { value: 'xlarge', label: t('uiScaleXLarge', uiLang) },
  ];
  els.settingsTitle.textContent = t('uiSettings', uiLang);
  els.resetBtn.textContent = t('uiResetProgress', uiLang);
  els.doneBtn.textContent = t('uiDone', uiLang);
  els.settingsBody.innerHTML = `
    <label class="field-label">${esc(t('uiInterfaceLang', uiLang))}</label>
    ${renderDropdown('setUiLang', langOptions, uiLang)}
    <label class="field-label">${esc(t('uiNarrationLang', uiLang))}</label>
    ${renderDropdown('setLang', langOptions, narrationLang)}
    <label class="field-label">${esc(t('uiTextScale', uiLang))}</label>
    ${renderDropdown('setTextScale', scaleOptions, state.settings.textScale || 'standard')}
    <label class="field-label">${esc(t('uiSubtitleScale', uiLang))}</label>
    ${renderDropdown('setSubtitleScale', scaleOptions, state.settings.subtitleScale || 'standard')}
    <label class="field-label" for="setRate">${esc(t('uiSpeakingSpeed', uiLang))}: <span id="rateVal">${state.settings.rate}×</span></label>
    <input id="setRate" type="range" min="0.7" max="1.3" step="0.15" value="${state.settings.rate}">
    <label class="field-label">${esc(t('uiSendPause', uiLang))}</label>
    ${renderDropdown('setDelay', delayOptions, state.settings.sendDelay)}
    <label class="check"><input type="checkbox" id="setConfirm" ${state.settings.confirmTerms ? 'checked' : ''}> ${esc(t('uiConfirmTerms', uiLang))}</label>
    <label class="check"><input type="checkbox" id="setVoice" ${state.settings.voiceOn ? 'checked' : ''}> ${esc(t('uiSpeakAloud', uiLang))}</label>
    <ul class="status-list">${status}</ul>`;
  els.settingsBody.querySelector('#setRate').addEventListener('input', (e) => {
    state.settings.rate = Number(e.target.value);
    $('#rateVal').textContent = `${state.settings.rate}×`;
    persist();
  });
  els.settingsBody.querySelector('#setConfirm').addEventListener('change', (e) => { state.settings.confirmTerms = e.target.checked; persist(); });
  els.settingsBody.querySelector('#setVoice').addEventListener('change', (e) => { state.settings.voiceOn = e.target.checked; if (!e.target.checked) speaker.stop(); persist(); renderAudioControls(); });
  if (!els.settings.open) {
    if (typeof els.settings.showModal === 'function') els.settings.showModal();
    else els.settings.setAttribute('open', '');
  }
}

let resetting = false;
function resetProgress() {
  if (!window.confirm('Delete all notes, scores, streaks and pasted texts on this device?')) return;
  resetting = true; // stop the pagehide handler from saving the old state straight back
  store.clear();
  window.location.reload();
}

// ---------- focus: keep the dictation field ready for Wispr Flow ----------
function focusInput() {
  if (coarsePointer || state.screen !== 'feynman' || els.settings.open || els.confirmDialog?.open || els.langMenu?.matches?.(':popover-open')) return;
  const ae = document.activeElement;
  if (ae && ae !== els.input && ae.matches?.('input, textarea, select, [contenteditable="true"]')) return;
  els.input.focus({ preventScroll: true });
}

function positionLangMenuFallback() {
  if (CSS.supports('position-area', 'block-end')) return;
  const btn = els.langBtn.getBoundingClientRect();
  const menu = els.langMenu.getBoundingClientRect();
  const top = Math.min(btn.bottom + 8, window.innerHeight - menu.height - 12);
  const left = Math.max(12, Math.min(btn.right - menu.width, window.innerWidth - menu.width - 12));
  els.langMenu.style.top = `${Math.max(12, top)}px`;
  els.langMenu.style.left = `${left}px`;
}

// ---------- events ----------
function bindEvents() {
  document.addEventListener('click', (e) => {
    const ddOpt = e.target.closest('[data-dd-target]');
    if (ddOpt) {
      e.preventDefault();
      const target = ddOpt.dataset.ddTarget;
      const val = ddOpt.dataset.ddValue;
      if (target === 'setUiLang') { setUiLanguage(val); openSettings(); }
      else if (target === 'setLang') { setLanguage(val); openSettings(); }
      else if (target === 'setTextScale') { state.settings.textScale = val; applyTextScale(); persist(); openSettings(); }
      else if (target === 'setSubtitleScale') { state.settings.subtitleScale = val; applyTextScale(); persist(); openSettings(); }
      else if (target === 'setDelay') { state.settings.sendDelay = Number(val); persist(); openSettings(); }
      return;
    }
    const ddTrigger = e.target.closest('.dd-trigger');
    if (ddTrigger) {
      e.preventDefault();
      const wrap = ddTrigger.closest('.custom-dd');
      const menu = wrap?.querySelector('.dd-menu');
      const wasHidden = menu?.hidden;
      document.querySelectorAll('.dd-menu').forEach((m) => { m.hidden = true; });
      document.querySelectorAll('.dd-trigger').forEach((b) => b.setAttribute('aria-expanded', 'false'));
      if (menu && wasHidden) {
        menu.hidden = false;
        ddTrigger.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    if (!e.target.closest('.custom-dd')) {
      document.querySelectorAll('.dd-menu').forEach((m) => { m.hidden = true; });
      document.querySelectorAll('.dd-trigger').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    }
    const pickLang = e.target.closest('[data-pick-lang]');
    if (pickLang) {
      e.preventDefault();
      state.pendingLang = pickLang.dataset.pickLang;
      renderScreen();
      return;
    }
    const uiLangOpt = e.target.closest('[data-set-ui-lang]');
    if (uiLangOpt) {
      e.preventDefault();
      els.langMenu.hidePopover?.();
      setUiLanguage(uiLangOpt.dataset.setUiLang);
      return;
    }
    const langOpt = e.target.closest('[data-set-lang]');
    if (langOpt) {
      e.preventDefault();
      els.langMenu.hidePopover?.();
      setLanguage(langOpt.dataset.setLang);
      return;
    }
    const sayEl = e.target.closest('[data-say]');
    if (sayEl) { e.preventDefault(); handleInput(sayEl.dataset.say, { source: 'chip' }); return; }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const actions = {
      settings: openSettings,
      paste: goPaste,
      saveCustom,
      loadDemoBook,
      addDraftSection: () => {
        state.draftSections.push({ title: '', text: '', subSections: [], images: [], videos: [] });
        renderScreen();
      },
      removeDraftSection: () => {
        const idx = Number(act.dataset.sidx);
        if (state.draftSections.length > 1) { state.draftSections.splice(idx, 1); renderScreen(); }
      },
      addDraftSubSection: () => {
        const idx = Number(act.dataset.sidx);
        state.draftSections[idx]?.subSections.push({ title: '', text: '' });
        renderScreen();
      },
      removeDraftSubSection: () => {
        const sIdx = Number(act.dataset.sidx);
        const subIdx = Number(act.dataset.subidx);
        state.draftSections[sIdx]?.subSections.splice(subIdx, 1);
        renderScreen();
      },
      addDraftVideo: () => {
        const sIdx = Number(act.dataset.sidx);
        const url = window.prompt(t('uiVideoUrlPlaceholder', UI()))?.trim();
        if (url && /^https?:\/\//i.test(url)) {
          state.draftSections[sIdx]?.videos.push({ url });
          renderScreen();
        }
      },
      removeDraftImage: () => {
        state.draftSections[Number(act.dataset.sidx)]?.images.splice(Number(act.dataset.midx), 1);
        renderScreen();
      },
      removeDraftVideo: () => {
        state.draftSections[Number(act.dataset.sidx)]?.videos.splice(Number(act.dataset.midx), 1);
        renderScreen();
      },
      narrateCoach: () => narrateCoach(act.dataset.narrate),
      narrateNote: () => narrateNote(act.dataset.id),
      openSectionNotes: () => {
        speaker.stop();
        state.notesSectionId = act.dataset.secId || null;
        state.screen = 'notes';
        state.feynman = null;
        render();
      },
      filterNotes: () => {
        state.notesSectionId = act.dataset.secId || null;
        renderScreen();
      },
      toggleSubs,
      exportNote: () => exportNote(act.dataset.id),
      askDeleteChapter: () => askDeleteChapter(act.dataset.id),
      confirmDelete: confirmDeleteChapter,
      cancelDelete: cancelDeleteChapter,
      confirmOnboardLang: () => state.pendingLang && setLanguage(state.pendingLang, { syncUi: true }),
      cancelOnboardLang: () => { state.pendingLang = null; renderScreen(); },
      exportNotes,
      mic: toggleMic,
      togglePauseSpeak,
      toggleMuteSpeak,
      reset: resetProgress,
      closeSettings: () => els.settings.close?.(),
    };
    actions[act.dataset.action]?.();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'customTitle') {
      state.draftChapterTitle = e.target.value;
      updateBookPreview();
    } else if (e.target.classList.contains('draft-sec-title')) {
      const idx = Number(e.target.dataset.sidx);
      if (state.draftSections[idx]) state.draftSections[idx].title = e.target.value;
    } else if (e.target.classList.contains('draft-sec-text')) {
      const idx = Number(e.target.dataset.sidx);
      if (state.draftSections[idx]) state.draftSections[idx].text = e.target.value;
      updateBookPreview();
    } else if (e.target.classList.contains('draft-sub-title')) {
      const sub = state.draftSections[Number(e.target.dataset.sidx)]?.subSections[Number(e.target.dataset.subidx)];
      if (sub) sub.title = e.target.value;
    } else if (e.target.classList.contains('draft-sub-text')) {
      const sub = state.draftSections[Number(e.target.dataset.sidx)]?.subSections[Number(e.target.dataset.subidx)];
      if (sub) sub.text = e.target.value;
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'customFile') {
      loadChapterFile(e.target.files?.[0]);
      e.target.value = '';
    } else if (e.target.classList.contains('draft-img-input')) {
      loadDraftImage(Number(e.target.dataset.sidx), e.target.files?.[0]);
      e.target.value = '';
    }
  });
  document.addEventListener('dragover', (e) => {
    const zone = e.target.closest?.('#uploadZone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.add('dragover');
  });
  document.addEventListener('dragleave', (e) => {
    const zone = e.target.closest?.('#uploadZone');
    if (zone) zone.classList.remove('dragover');
  });
  document.addEventListener('drop', (e) => {
    const zone = e.target.closest?.('#uploadZone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove('dragover');
    loadChapterFile(e.dataTransfer?.files?.[0]);
  });
  document.addEventListener('pointerdown', (e) => {
    if (state.screen === 'onboarding' || !e.isPrimary) return;
    if (e.target.closest?.('#micBtn')) return; // the mic switch is the push-to-talk, not a screen tap
    state.session.taps += 1;
  }, { capture: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.settings.open) stopTalking();
  });
  els.input.addEventListener('blur', () => setTimeout(focusInput, 0));
  window.addEventListener('focus', focusInput);
  document.addEventListener('click', () => setTimeout(focusInput, 0));
  els.settings.addEventListener('close', () => { render(); focusInput(); });
  els.langMenu.addEventListener('toggle', (e) => {
    if (e.newState === 'open') positionLangMenuFallback();
    else focusInput();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') mic.abort();
    else maybeListen();
  });
  window.addEventListener('pagehide', () => {
    if (resetting) return;
    if (state.lang && state.session.voice >= 3 && state.session.taps === 0) state.totals.handsFreeSessions += 1;
    persist();
  });
}

async function boot() {
  applyTextScale();
  bindEvents();
  const dock = document.querySelector('.dock');
  if (dock && 'ResizeObserver' in window) {
    new ResizeObserver(() => document.documentElement.style.setProperty('--dock-h', `${dock.offsetHeight + 12}px`)).observe(dock);
  }
  render();
  state.reply = state.lang
    ? { text: t('welcomeBack', state.lang), lang: state.lang }
    : { text: t('askLanguage', 'en'), lang: 'en' };
  if (state.lang) { state.totals.sessions += 1; persist(); }
  renderReply();
  focusInput();
  const cfg = await api.getConfig();
  state.ai = cfg.ai || { enabled: false };
  render();
}

boot();
