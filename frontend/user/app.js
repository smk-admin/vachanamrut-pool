const GUJARATI_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];
const LANG_STORAGE_KEY = 'vachanamrut_lang';
const SMK_STORAGE_KEY = 'vachanamrut_smk';
const RING_CIRCUMFERENCE = 2 * Math.PI * 52;

const SECTION_EN_MAP = {
  'ગઢડા પ્રથમ': 'Gadhada Pratham',
  'સારંગપુર': 'Sarangpur',
  'કારિયાણી': 'Kariyani',
  'લોયા': 'Loya',
  'પંચાળા': 'Panchala',
  'ગઢડા મધ્ય': 'Gadhada Madhya',
  'વડતાલ': 'Vadtal',
  'અમદાવાદ': 'Ahmedabad',
  'ગઢડા અંત્ય': 'Gadhada Antya',
};
const SECTIONS_GU = Object.keys(SECTION_EN_MAP);

export const STRINGS_BY_LANG = {
  gu: {
    greeting: 'જય સ્વામિનારાયણ',
    pageTitle: 'સમૂહ પારાયણ',
    heroAlt: 'શાસ્ત્રોના ગ્રંથો પાસે હસતા ઘનશ્યામ મહારાજ',
    prerakLabel: 'પ્રેરક',
    prerakName: 'પ.પૂ. સદ્. શ્રી જ્ઞાનજીવનદાસજી સ્વામી',
    prerakPlace: '(કુંડળધામ)',
    pickButton: 'વચનામૃત નંબર મેળવો',
    steps: ['નંબર', 'SMK-ID', 'વાંચન'],
    drawingLead: 'આપનું વચનામૃત પસંદ થઈ રહ્યું છે…',
    resultLead: 'આપનું વચનામૃત',
    ackText: 'કૃપા કરીને આ વચનામૃત વાંચવા માટે સ્વીકારો.',
    smkLabel: 'આપનો SMK-ID દાખલ કરો',
    smkSaved: 'આ ફોન પર સાચવેલું છે',
    acceptButton: 'સ્વીકારો',
    readVachanamrutButton: 'વાંચો',
    shareButton: 'શેર કરો',
    shareText: 'જય સ્વામિનારાયણ! હું {pool}માં વચનામૃત {title} વાંચું છું. આપ પણ આ સમૂહ પારાયણમાં જોડાઓ અને આપનું વચનામૃત મેળવો:',
    pickAnotherButton: 'બીજું મેળવો',
    successGreeting: 'જય સ્વામિનારાયણ!',
    successNote: 'આપનું વચનામૃત નોંધાઈ ગયું છે. કૃપા કરીને વાંચો.',
    community: {
      titleActive: 'પારાયણની પ્રગતિ',
      titleEnded: 'પારાયણનું પરિણામ',
      ringTotal: '{total} માંથી',
      taken: '{n} વચનામૃત લેવાયાં',
      remaining: '{n} હજી બાકી',
      devotees: '{n} ભક્તો જોડાયા',
      devotee: '{n} ભક્ત જોડાયા',
      first: 'પ્રથમ ભક્ત બનો',
      round: 'રાઉન્ડ {n} ચાલુ છે',
      ringLabel: '{total} માંથી {n} વચનામૃત લેવાયાં',
    },
    errors: {
      invalidLink: 'આ લિંક માન્ય નથી. કૃપા કરીને સાચી લિંક ખોલો.',
      notStarted: 'આ સમૂહ પારાયણ હજી શરૂ થયું નથી. શરૂઆત: {start}',
      ended: 'આ સમૂહ પારાયણ પૂર્ણ થયું છે.',
      invalidSmk: 'કૃપા કરીને આપનો SMK-ID દાખલ કરો.',
      expired: 'સમય પૂર્ણ થયો, ફરી પ્રયત્ન કરો.',
      rateLimited: 'ઘણા બધા પ્રયત્નો થયા છે. થોડી વાર પછી ફરી પ્રયત્ન કરો.',
      generic: 'કંઈક ભૂલ થઈ. ફરી પ્રયત્ન કરો.',
      network: 'નેટવર્કની ભૂલ થઈ. કૃપા કરીને ફરી પ્રયત્ન કરો.',
    },
  },
  en: {
    greeting: 'Jay Swaminarayan',
    pageTitle: 'Samuh Parayan',
    heroAlt: 'Ghanshyam Maharaj smiling beside a stack of scriptures',
    prerakLabel: 'Prerak (Inspirer)',
    prerakName: 'Pa. Pu. Sad. Shree Gyanjivandasjiswami',
    prerakPlace: '(Kundaldham)',
    pickButton: 'Get Vachanamrut Number',
    steps: ['Number', 'SMK-ID', 'Read'],
    drawingLead: 'Choosing your Vachanamrut…',
    resultLead: 'Your Vachanamrut',
    ackText: 'Please accept to read this Vachanamrut.',
    smkLabel: 'Enter your SMK-ID',
    smkSaved: 'Saved on this phone',
    acceptButton: 'Accept',
    readVachanamrutButton: 'Read',
    shareButton: 'Share',
    shareText: 'Jay Swaminarayan! I am reading Vachanamrut {title} for {pool}. Join this Samuh Parayan and get yours:',
    pickAnotherButton: 'Get another',
    successGreeting: 'Jay Swaminarayan!',
    successNote: 'Your Vachanamrut has been recorded. Please read it.',
    community: {
      titleActive: 'Parayan progress',
      titleEnded: 'Parayan result',
      ringTotal: 'of {total}',
      taken: '{n} Vachanamruts taken',
      remaining: '{n} still to be taken',
      devotees: '{n} devotees joined',
      devotee: '{n} devotee joined',
      first: 'Be the first to join',
      round: 'Round {n} in progress',
      ringLabel: '{n} of {total} Vachanamruts taken',
    },
    errors: {
      invalidLink: 'This link is invalid. Please open a valid link.',
      notStarted: 'This parayan has not started yet. Starts: {start}',
      ended: 'This parayan has ended.',
      invalidSmk: 'Please enter your SMK-ID.',
      expired: 'Session expired, please try again.',
      rateLimited: 'Too many attempts. Please try again shortly.',
      generic: 'Something went wrong. Please try again.',
      network: 'Network error. Please try again.',
    },
  },
};

export const STRINGS = STRINGS_BY_LANG.gu;

export function toGujaratiNumber(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  try {
    const formatted = num.toLocaleString('gu-IN-u-nu-gujr', { useGrouping: false });
    if (/[૦-૯]/.test(formatted)) return formatted;
  } catch {
    // Fallback below
  }
  return String(num).replace(/\d/g, (d) => GUJARATI_DIGITS[Number(d)]);
}

function toEnglishDigits(str) {
  return String(str).replace(/[૦-૯]/g, (ch) => String(GUJARATI_DIGITS.indexOf(ch)));
}

export function formatVachanamrutTitle(title, number, lang = currentLang) {
  if (lang === 'en') {
    if (typeof title === 'string' && title.includes(' - ')) {
      const [section, numPart] = title.split(' - ');
      const enSection = SECTION_EN_MAP[section.trim()] || section.trim();
      return `${enSection} - ${toEnglishDigits(numPart.trim())}`;
    }
    return number !== undefined && number !== null ? String(number) : String(title || '');
  }
  return title || toGujaratiNumber(number);
}

/**
 * Split a formatted title such as "વડતાલ - ૧૪" / "Vadtal - 14" into its
 * section name and number so the number can be set large on its own line.
 */
export function splitVachanamrutTitle(title, number, lang = currentLang) {
  const formatted = formatVachanamrutTitle(title, number, lang);
  const idx = formatted.lastIndexOf(' - ');
  if (idx === -1) return { section: '', num: formatted };
  return { section: formatted.slice(0, idx).trim(), num: formatted.slice(idx + 3).trim() };
}

export function formatPoolDate(isoString, timeZone, lang = 'gu') {
  const locale = lang === 'en' ? 'en-US' : 'gu-IN';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return new Date(isoString).toLocaleString(locale);
  }
}

const slug = location.pathname.split('/')[2] || '';
const STORAGE_KEY = slug ? `vachanamrut_pick_${slug}` : '';
const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const $ = (id) => document.getElementById(id);
const els = {
  langGuBtn: $('lang-gu-btn'),
  langEnBtn: $('lang-en-btn'),
  heroImg: $('hero-img'),
  prerakPhoto: $('prerak-photo'),
  poolName: $('pool-name'),
  sheet: document.querySelector('.sheet'),
  stepsList: $('steps'),
  steps: Array.from(document.querySelectorAll('#steps .step')),
  statusBanner: $('status-banner'),
  pickStage: $('pick-stage'),
  pickBtn: $('pick-btn'),
  resultCard: $('result-card'),
  resultLead: $('result-lead'),
  resultPlate: $('result-plate'),
  pickedSection: $('picked-section'),
  pickedNumber: $('picked-number'),
  ackText: $('ack-text'),
  smkForm: $('smk-form'),
  smkLabel: $('smk-label'),
  smkInput: $('smk-input'),
  smkSaved: $('smk-saved'),
  formError: $('form-error'),
  acceptBtn: $('accept-btn'),
  successCard: $('success-card'),
  successHeading: $('success-heading'),
  successSection: $('success-section'),
  successNumber: $('success-number'),
  successMessage: $('success-message'),
  readVachanamrutBtn: $('read-vachanamrut-btn'),
  shareBtn: $('share-btn'),
  pickAnotherBtn: $('pick-another-btn'),
  community: $('community'),
  communityTitle: $('community-title'),
  ring: $('ring'),
  ringFill: $('ring-fill'),
  ringCount: $('ring-count'),
  ringTotal: $('ring-total'),
  statTaken: $('stat-taken'),
  statDevotees: $('stat-devotees'),
  statRound: $('stat-round'),
};

function readStorage(store, key) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(store, key, value) {
  if (!key) return;
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    // Ignore storage access errors (private mode, disabled storage)
  }
}

let currentLang = readStorage(localStorage, LANG_STORAGE_KEY) === 'en' ? 'en' : 'gu';

let poolMeta = null;
let currentPick = null;
let lastConfirmed = null;
let currentBanner = null;
let currentFormError = null;
let isDrawing = false;

function t() {
  return STRINGS_BY_LANG[currentLang] || STRINGS_BY_LANG.gu;
}

function fmtNum(n) {
  return currentLang === 'gu' ? toGujaratiNumber(n) : Number(n).toLocaleString('en-US');
}

function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in values ? String(values[k]) : ''));
}

/** Render a template into an element, with the {n} value in bold. */
function fillWithStrong(el, template, n) {
  el.textContent = '';
  const [before, after = ''] = template.split('{n}');
  const strong = document.createElement('strong');
  strong.textContent = fmtNum(n);
  el.append(before, strong, after);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Banners and errors
// ---------------------------------------------------------------------------

function resolveErrorMessage(key, data = null) {
  const strings = t();
  if (key === 'notStarted') {
    const startIso = data?.startsAt || poolMeta?.startsAt;
    const tz = poolMeta?.timezone;
    const startText = startIso ? formatPoolDate(startIso, tz, currentLang) : '';
    return strings.errors.notStarted.replace('{start}', startText);
  }
  return strings.errors[key] || strings.errors.generic;
}

function showBanner(key, type = 'info', data = null) {
  currentBanner = { key, type, data };
  els.statusBanner.textContent = resolveErrorMessage(key, data);
  els.statusBanner.className = `status-banner status-${type}`;
}

function hideBanner() {
  currentBanner = null;
  els.statusBanner.textContent = '';
  els.statusBanner.className = 'status-banner hidden';
}

function showFormError(key, data = null) {
  currentFormError = { key, data };
  els.formError.textContent = resolveErrorMessage(key, data);
  els.formError.classList.remove('hidden');
}

function hideFormError() {
  currentFormError = null;
  els.formError.textContent = '';
  els.formError.classList.add('hidden');
}

function setButtonLoading(btn, loading) {
  const spinner = btn.querySelector('.spinner');
  if (spinner) {
    spinner.classList.toggle('hidden', !loading);
  }
  btn.disabled = loading;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderPlate(sectionEl, numberEl, item) {
  const { section, num } = splitVachanamrutTitle(item.title, item.number, currentLang);
  sectionEl.textContent = section;
  numberEl.textContent = num;
}

function setStep(step) {
  els.steps.forEach((el, i) => {
    const n = i + 1;
    el.classList.toggle('is-done', n < step);
    el.classList.toggle('is-current', n === step);
    if (n === step) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
}

function renderCommunity() {
  const progress = poolMeta?.progress;
  // Hide for upcoming parayans, and for ended ones nobody joined (nothing to celebrate).
  const available = Boolean(progress)
    && poolMeta.status !== 'upcoming'
    && !(poolMeta.status === 'ended' && !progress.readings);
  els.community.classList.toggle('hidden', !available || Boolean(currentPick) || isDrawing);
  if (!available) return;

  const strings = t().community;
  const ended = poolMeta.status === 'ended';
  const total = progress.total || 262;
  const taken = Math.min(progress.roundTaken || 0, total);
  const devotees = progress.devotees || 0;

  els.communityTitle.textContent = ended ? strings.titleEnded : strings.titleActive;
  els.ringCount.textContent = fmtNum(taken);
  els.ring.classList.toggle('is-empty', taken === 0);
  els.ringTotal.textContent = fill(strings.ringTotal, { total: fmtNum(total) });
  els.ring.setAttribute('aria-label', fill(strings.ringLabel, { n: fmtNum(taken), total: fmtNum(total) }));

  if (ended) {
    fillWithStrong(els.statTaken, strings.taken, progress.readings || 0);
  } else {
    fillWithStrong(els.statTaken, strings.remaining, total - taken);
  }

  if (devotees === 0 && !ended) {
    els.statDevotees.textContent = strings.first;
  } else {
    fillWithStrong(els.statDevotees, devotees === 1 ? strings.devotee : strings.devotees, devotees);
  }

  const round = progress.round || 1;
  els.statRound.classList.toggle('hidden', round <= 1);
  if (round > 1) {
    els.statRound.textContent = fill(strings.round, { n: fmtNum(round) });
  }

  // Set the ring on the next frame so the fill animates from its previous value.
  const offset = RING_CIRCUMFERENCE * (1 - (total ? taken / total : 0));
  requestAnimationFrame(() => {
    els.ringFill.style.strokeDashoffset = String(offset);
  });
}

function renderSuccessMessage() {
  if (!lastConfirmed) return;
  const strings = t();
  els.successHeading.textContent = '';
  const smkSpan = document.createElement('span');
  smkSpan.className = 'success-smk';
  smkSpan.textContent = lastConfirmed.smkText;
  els.successHeading.append(`${strings.successGreeting} `, smkSpan);
  renderPlate(els.successSection, els.successNumber, lastConfirmed);
  els.successMessage.textContent = strings.successNote;
}

function renderSavedSmkHint() {
  const saved = readStorage(localStorage, SMK_STORAGE_KEY);
  const matches = Boolean(saved) && els.smkInput.value.trim().toUpperCase() === saved;
  els.smkSaved.textContent = t().smkSaved;
  els.smkSaved.classList.toggle('hidden', !matches);
}

function applyLanguage() {
  const strings = t();
  document.documentElement.lang = currentLang;

  els.langGuBtn.setAttribute('aria-pressed', String(currentLang === 'gu'));
  els.langEnBtn.setAttribute('aria-pressed', String(currentLang === 'en'));

  els.heroImg.alt = strings.heroAlt;
  // The name is no longer shown on the page; keep it for screen readers.
  els.prerakPhoto.alt = `${strings.prerakLabel}: ${strings.prerakName} ${strings.prerakPlace}`;
  document.title = poolMeta?.name
    ? `${poolMeta.name} — ${strings.pageTitle}`
    : strings.pageTitle;

  els.pickBtn.querySelector('.btn-label').textContent = strings.pickButton;
  els.steps.forEach((el, i) => {
    el.querySelector('.step-label').textContent = strings.steps[i];
  });
  els.resultLead.textContent = isDrawing ? strings.drawingLead : strings.resultLead;
  els.ackText.textContent = strings.ackText;
  els.smkLabel.textContent = strings.smkLabel;
  els.acceptBtn.querySelector('.btn-label').textContent = strings.acceptButton;
  els.readVachanamrutBtn.querySelector('.btn-label').textContent = strings.readVachanamrutButton;
  els.shareBtn.querySelector('.btn-label').textContent = strings.shareButton;
  els.pickAnotherBtn.querySelector('.btn-label').textContent = strings.pickAnotherButton;

  renderCommunity();
  renderSavedSmkHint();

  if (currentBanner) {
    els.statusBanner.textContent = resolveErrorMessage(currentBanner.key, currentBanner.data);
  }
  if (currentFormError) {
    els.formError.textContent = resolveErrorMessage(currentFormError.key, currentFormError.data);
  }
  if (currentPick && !isDrawing) {
    renderPlate(els.pickedSection, els.pickedNumber, currentPick);
  }
  if (lastConfirmed) {
    renderSuccessMessage();
  }
}

function setLanguage(lang) {
  if (lang !== 'gu' && lang !== 'en') return;
  if (currentLang === lang) return;
  currentLang = lang;
  writeStorage(localStorage, LANG_STORAGE_KEY, lang);
  applyLanguage();
}

els.langGuBtn.addEventListener('click', () => setLanguage('gu'));
els.langEnBtn.addEventListener('click', () => setLanguage('en'));

// ---------------------------------------------------------------------------
// Loading the pool
// ---------------------------------------------------------------------------

function fetchPool() {
  return fetch(`/api/p/${encodeURIComponent(slug)}`, { cache: 'no-store' });
}

async function refreshProgress() {
  try {
    const res = await fetchPool();
    if (!res.ok) return;
    poolMeta = await res.json();
    renderCommunity();
  } catch {
    // Progress is a nicety; ignore refresh failures.
  }
}

function showClosedState() {
  els.pickStage.classList.add('hidden');
  els.stepsList.classList.add('hidden');
  els.sheet.classList.add('is-closed');
}

async function init() {
  applyLanguage();
  setStep(1);

  if (!slug) {
    showClosedState();
    showBanner('invalidLink', 'error');
    return;
  }

  try {
    const res = await fetchPool();
    if (res.status === 404) {
      showClosedState();
      showBanner('invalidLink', 'error');
      return;
    }
    if (!res.ok) {
      showBanner('generic', 'error');
      return;
    }

    poolMeta = await res.json();
    els.poolName.textContent = poolMeta.name;
    document.title = `${poolMeta.name} — ${t().pageTitle}`;

    if (poolMeta.status === 'upcoming') {
      showBanner('notStarted', 'warn', { startsAt: poolMeta.startsAt });
      showClosedState();
      renderCommunity();
      return;
    }

    if (poolMeta.status === 'ended') {
      showBanner('ended', 'warn');
      showClosedState();
      renderCommunity();
      return;
    }

    hideBanner();
    els.pickBtn.disabled = false;

    const saved = STORAGE_KEY ? readStorage(sessionStorage, STORAGE_KEY) : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.token && parsed.number) {
          showPickedState(parsed, { animate: false });
        }
      } catch {
        writeStorage(sessionStorage, STORAGE_KEY, null);
      }
    }
    renderCommunity();
  } catch {
    showBanner('network', 'error');
  }
}

// ---------------------------------------------------------------------------
// Step 1 → 2: draw a number, with a short shuffle-and-settle reveal
// ---------------------------------------------------------------------------

function showRandomPlate() {
  const sectionGu = SECTIONS_GU[Math.floor(Math.random() * SECTIONS_GU.length)];
  const n = 1 + Math.floor(Math.random() * 78);
  els.pickedSection.textContent = currentLang === 'en' ? SECTION_EN_MAP[sectionGu] : sectionGu;
  els.pickedNumber.textContent = fmtNum(n);
}

function scatterPetals(container) {
  if (prefersReducedMotion) return;
  // Pearls and gold flecks from His jewellery, a few sky-blue petals from His turban.
  const kinds = [
    { cls: 'is-pearl' },
    { cls: '', color: '#CB995D' },
    { cls: 'is-pearl' },
    { cls: 'is-leaf', color: '#7FB0BC' },
    { cls: '', color: '#E2BC7E' },
  ];
  const count = 16;
  for (let i = 0; i < count; i += 1) {
    const kind = kinds[i % kinds.length];
    const petal = document.createElement('span');
    petal.className = `petal ${kind.cls}`.trim();
    petal.setAttribute('aria-hidden', 'true');
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 70 + Math.random() * 60;
    petal.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    petal.style.setProperty('--dy', `${Math.sin(angle) * dist * 0.7 + 20}px`);
    petal.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    if (kind.color) petal.style.setProperty('--petal-color', kind.color);
    petal.style.animationDelay = `${Math.round(Math.random() * 80)}ms`;
    container.append(petal);
    petal.addEventListener('animationend', () => petal.remove(), { once: true });
  }
}

function startDrawing() {
  isDrawing = true;
  els.pickStage.classList.add('hidden');
  els.community.classList.add('hidden');
  els.resultLead.textContent = t().drawingLead;
  els.resultCard.classList.add('is-drawing');
  els.resultCard.classList.remove('hidden');
  els.resultPlate.classList.remove('is-landed');
  els.resultPlate.classList.add('is-shuffling');
  els.smkForm.classList.add('hidden');
  showRandomPlate();
}

function stopDrawingWithError() {
  isDrawing = false;
  els.resultCard.classList.add('hidden');
  els.resultCard.classList.remove('is-drawing');
  els.resultPlate.classList.remove('is-shuffling');
  els.pickStage.classList.remove('hidden');
  renderCommunity();
}

async function settleOn(pick) {
  // Slow down over a few final ticks, then land on the real number.
  for (const delay of [110, 160, 230, 320]) {
    showRandomPlate();
    await wait(delay);
  }
  isDrawing = false;
  showPickedState(pick, { animate: true });
}

function prefillSmk() {
  const saved = readStorage(localStorage, SMK_STORAGE_KEY);
  if (saved && !els.smkInput.value) {
    els.smkInput.value = saved;
  }
  const trimmed = els.smkInput.value.trim();
  els.acceptBtn.disabled = trimmed.length < 1 || trimmed.length > 32;
  renderSavedSmkHint();
  return Boolean(saved);
}

function showPickedState(pick, { animate = false } = {}) {
  currentPick = pick;
  els.pickStage.classList.add('hidden');
  els.community.classList.add('hidden');
  els.resultLead.textContent = t().resultLead;
  renderPlate(els.pickedSection, els.pickedNumber, pick);
  setStep(2);

  els.resultPlate.classList.remove('is-shuffling', 'is-landed');
  els.resultCard.classList.remove('hidden', 'is-drawing');
  void els.resultPlate.offsetWidth; // restart the landing animation
  els.resultPlate.classList.add('is-landed');
  if (animate) scatterPetals(els.resultPlate);

  const hasSaved = prefillSmk();
  els.smkForm.classList.remove('hidden');
  const focusInput = () => {
    if (!hasSaved) els.smkInput.focus({ preventScroll: true });
  };
  if (animate && !prefersReducedMotion) {
    els.smkForm.classList.add('is-waiting');
    setTimeout(() => {
      els.smkForm.classList.remove('is-waiting');
      focusInput();
    }, 450);
  } else {
    focusInput();
  }
}

function mapApiError(data, status) {
  if (status === 429 || data?.code === 'RATE_LIMITED') {
    return { key: 'rateLimited', retryable: true };
  }
  if (data?.code === 'POOL_NOT_STARTED') {
    return { key: 'notStarted', data: { startsAt: data.startsAt }, retryable: false };
  }
  if (data?.code === 'POOL_ENDED') {
    return { key: 'ended', retryable: false };
  }
  if (data?.code === 'INVALID_SMK') {
    return { key: 'invalidSmk', retryable: true };
  }
  if (data?.code === 'RESERVATION_EXPIRED') {
    return { key: 'expired', retryable: true };
  }
  return { key: 'generic', retryable: true };
}

els.pickBtn.addEventListener('click', async () => {
  if (isDrawing) return;
  hideBanner();
  setButtonLoading(els.pickBtn, true);

  let shuffleTimer = null;
  if (!prefersReducedMotion) {
    startDrawing();
    shuffleTimer = setInterval(showRandomPlate, 70);
  }

  try {
    const [res] = await Promise.all([
      fetch(`/api/p/${encodeURIComponent(slug)}/pick`, { method: 'POST', cache: 'no-store' }),
      wait(prefersReducedMotion ? 0 : 900),
    ]);
    const data = await res.json().catch(() => ({}));
    clearInterval(shuffleTimer);

    if (!res.ok) {
      const mapped = mapApiError(data, res.status);
      stopDrawingWithError();
      showBanner(mapped.key, mapped.retryable ? 'error' : 'warn', mapped.data);
      setButtonLoading(els.pickBtn, false);
      if (!mapped.retryable) {
        els.pickBtn.disabled = true;
        showClosedState();
      }
      return;
    }

    writeStorage(sessionStorage, STORAGE_KEY, JSON.stringify(data));
    setButtonLoading(els.pickBtn, false);
    if (prefersReducedMotion) {
      showPickedState(data, { animate: false });
    } else {
      await settleOn(data);
    }
  } catch {
    clearInterval(shuffleTimer);
    stopDrawingWithError();
    showBanner('network', 'error');
    setButtonLoading(els.pickBtn, false);
  }
});

// ---------------------------------------------------------------------------
// Step 2 → 3: confirm with SMK-ID
// ---------------------------------------------------------------------------

els.smkInput.addEventListener('input', () => {
  const cleaned = els.smkInput.value.toUpperCase();
  if (els.smkInput.value !== cleaned) {
    els.smkInput.value = cleaned;
  }
  const trimmed = cleaned.trim();
  hideFormError();
  renderSavedSmkHint();
  els.acceptBtn.disabled = trimmed.length < 1 || trimmed.length > 32;
});

els.smkForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const smk = els.smkInput.value.trim().toUpperCase();
  if (smk.length < 1 || smk.length > 32) {
    showFormError('invalidSmk');
    return;
  }
  if (!currentPick?.token) {
    showBanner('expired', 'error');
    return;
  }

  hideFormError();
  setButtonLoading(els.acceptBtn, true);

  try {
    const res = await fetch(`/api/p/${encodeURIComponent(slug)}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ token: currentPick.token, smk }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (data?.code === 'RESERVATION_EXPIRED') {
        resetToPickStage();
        showBanner('expired', 'error');
        return;
      }
      const mapped = mapApiError(data, res.status);
      showFormError(mapped.key, mapped.data);
      setButtonLoading(els.acceptBtn, false);
      return;
    }

    writeStorage(sessionStorage, STORAGE_KEY, null);
    writeStorage(localStorage, SMK_STORAGE_KEY, data.smk || smk);

    currentPick = null;
    els.resultCard.classList.add('hidden');
    els.smkForm.classList.add('hidden');
    els.smkInput.value = '';
    setButtonLoading(els.acceptBtn, false);
    els.acceptBtn.disabled = true;
    hideBanner();

    lastConfirmed = {
      title: data.title,
      number: data.number,
      smkText: data.smk || smk,
    };
    renderSuccessMessage();
    setStep(3);
    els.successCard.classList.remove('hidden');
    renderCommunity();
    refreshProgress();
  } catch {
    showFormError('network');
    setButtonLoading(els.acceptBtn, false);
  }
});

// ---------------------------------------------------------------------------
// After confirming: share, or pick another
// ---------------------------------------------------------------------------

els.shareBtn.addEventListener('click', async () => {
  const url = `${location.origin}/p/${slug}`;
  const titleText = lastConfirmed
    ? formatVachanamrutTitle(lastConfirmed.title, lastConfirmed.number, currentLang)
    : '';
  const text = fill(t().shareText, { pool: poolMeta?.name || '', title: titleText });

  if (navigator.share) {
    try {
      await navigator.share({ title: poolMeta?.name || t().pageTitle, text, url });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
      // Otherwise fall through to WhatsApp
    }
  }
  const waUrl = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
});

function resetToPickStage() {
  writeStorage(sessionStorage, STORAGE_KEY, null);
  currentPick = null;
  lastConfirmed = null;
  isDrawing = false;
  els.resultCard.classList.add('hidden');
  els.resultPlate.classList.remove('is-landed', 'is-shuffling');
  els.smkForm.classList.add('hidden');
  els.smkInput.value = '';
  hideFormError();
  setButtonLoading(els.acceptBtn, false);
  els.acceptBtn.disabled = true;

  els.successCard.classList.add('hidden');
  els.successMessage.textContent = '';
  setStep(1);

  hideBanner();
  setButtonLoading(els.pickBtn, false);
  els.pickStage.classList.remove('hidden');
  renderCommunity();
  els.pickBtn.focus({ preventScroll: true });
}

els.pickAnotherBtn.addEventListener('click', () => {
  resetToPickStage();
});

init();
