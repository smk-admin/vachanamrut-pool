const GUJARATI_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];
const LANG_STORAGE_KEY = 'vachanamrut_lang';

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

export const STRINGS_BY_LANG = {
  gu: {
    greeting: 'જય સ્વામિનારાયણ',
    pageTitle: 'શ્રી વચનામૃત',
    pickButton: 'વચનામૃત નંબર મેળવો',
    resultLead: 'આપનું વચનામૃત',
    ackText: 'કૃપા કરીને આ વચનામૃત વાંચવા માટે સ્વીકારો.',
    smkLabel: 'આપનો SMK-ID દાખલ કરો',
    acceptButton: 'સ્વીકારો',
    readVachanamrutButton: 'વચનામૃત વાંચો',
    pickAnotherButton: 'બીજું વચનામૃત મેળવો',
    successGreeting: 'જય સ્વામિનારાયણ!',
    successLine2Prefix: 'આપનું વચનામૃત',
    successLine3: 'નોંધાઈ ગયું છે. કૃપા કરીને વાંચો.',
    errors: {
      invalidLink: 'આ લિંક માન્ય નથી. કૃપા કરીને સાચી લિંક ખોલો.',
      notStarted: 'આ સમૂહ હજી શરૂ થયો નથી. શરૂઆત: {start}',
      ended: 'આ સમૂહ પૂર્ણ થયો છે.',
      invalidSmk: 'કૃપા કરીને આપનો SMK-ID દાખલ કરો.',
      expired: 'સમય પૂર્ણ થયો, ફરી પ્રયત્ન કરો.',
      rateLimited: 'ઘણા બધા પ્રયત્નો થયા છે. થોડી વાર પછી ફરી પ્રયત્ન કરો.',
      generic: 'કંઈક ભૂલ થઈ. ફરી પ્રયત્ન કરો.',
      network: 'નેટવર્કની ભૂલ થઈ. કૃપા કરીને ફરી પ્રયત્ન કરો.',
    },
  },
  en: {
    greeting: 'Jay Swaminarayan',
    pageTitle: 'Shri Vachanamrut',
    pickButton: 'Get Vachanamrut Number',
    resultLead: 'Your Vachanamrut',
    ackText: 'Please accept to read this Vachanamrut.',
    smkLabel: 'Enter your SMK-ID',
    acceptButton: 'Accept',
    readVachanamrutButton: 'Read Vachanamrut',
    pickAnotherButton: 'Get Another Vachanamrut',
    successGreeting: 'Jay Swaminarayan!',
    successLine2Prefix: 'Your Vachanamrut',
    successLine3: 'has been recorded. Please read it.',
    errors: {
      invalidLink: 'This link is invalid. Please open a valid link.',
      notStarted: 'This pool has not started yet. Starts: {start}',
      ended: 'This pool has ended.',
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

const els = {
  langGuBtn: document.getElementById('lang-gu-btn'),
  langEnBtn: document.getElementById('lang-en-btn'),
  greetingText: document.getElementById('greeting-text'),
  pageTitle: document.getElementById('page-title'),
  poolName: document.getElementById('pool-name'),
  statusBanner: document.getElementById('status-banner'),
  pickStage: document.getElementById('pick-stage'),
  pickBtn: document.getElementById('pick-btn'),
  resultCard: document.getElementById('result-card'),
  resultLead: document.getElementById('result-lead'),
  pickedNumber: document.getElementById('picked-number'),
  ackText: document.getElementById('ack-text'),
  smkForm: document.getElementById('smk-form'),
  smkLabel: document.getElementById('smk-label'),
  smkInput: document.getElementById('smk-input'),
  formError: document.getElementById('form-error'),
  acceptBtn: document.getElementById('accept-btn'),
  successCard: document.getElementById('success-card'),
  successMessage: document.getElementById('success-message'),
  readVachanamrutBtn: document.getElementById('read-vachanamrut-btn'),
  pickAnotherBtn: document.getElementById('pick-another-btn'),
};

let currentLang = 'gu';
try {
  const savedLang = localStorage.getItem(LANG_STORAGE_KEY);
  if (savedLang === 'en' || savedLang === 'gu') {
    currentLang = savedLang;
  }
} catch {
  // Ignore storage access errors
}

let poolMeta = null;
let currentPick = null;
let lastConfirmed = null;
let currentBanner = null;
let currentFormError = null;

function t() {
  return STRINGS_BY_LANG[currentLang] || STRINGS_BY_LANG.gu;
}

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

function renderSuccessMessage() {
  if (!lastConfirmed) return;
  const strings = t();
  const titleText = formatVachanamrutTitle(lastConfirmed.title, lastConfirmed.number, currentLang);
  els.successMessage.innerHTML = '';

  const line1 = document.createElement('span');
  line1.className = 'success-line';
  line1.textContent = `${strings.successGreeting} ${lastConfirmed.smkText}`;

  const line2 = document.createElement('span');
  line2.className = 'success-line';
  line2.append(`${strings.successLine2Prefix} `);
  const titleSpan = document.createElement('span');
  titleSpan.className = 'success-title';
  titleSpan.textContent = `"${titleText}"`;
  line2.append(titleSpan);

  const line3 = document.createElement('span');
  line3.className = 'success-line';
  line3.textContent = strings.successLine3;

  els.successMessage.append(line1, line2, line3);
}

function applyLanguage() {
  const strings = t();
  document.documentElement.lang = currentLang;

  els.langGuBtn.setAttribute('aria-pressed', String(currentLang === 'gu'));
  els.langEnBtn.setAttribute('aria-pressed', String(currentLang === 'en'));

  els.greetingText.textContent = strings.greeting;
  els.pageTitle.textContent = strings.pageTitle;
  document.title = poolMeta?.name
    ? `${poolMeta.name} — ${strings.pageTitle}`
    : `${strings.greeting} — ${strings.pageTitle}`;

  els.pickBtn.querySelector('.btn-label').textContent = strings.pickButton;
  els.resultLead.textContent = strings.resultLead;
  els.ackText.textContent = strings.ackText;
  els.smkLabel.textContent = strings.smkLabel;
  els.acceptBtn.querySelector('.btn-label').textContent = strings.acceptButton;
  els.readVachanamrutBtn.textContent = strings.readVachanamrutButton;
  els.pickAnotherBtn.textContent = strings.pickAnotherButton;

  if (currentBanner) {
    els.statusBanner.textContent = resolveErrorMessage(currentBanner.key, currentBanner.data);
  }
  if (currentFormError) {
    els.formError.textContent = resolveErrorMessage(currentFormError.key, currentFormError.data);
  }
  if (currentPick) {
    els.pickedNumber.textContent = formatVachanamrutTitle(currentPick.title, currentPick.number, currentLang);
  }
  if (lastConfirmed) {
    renderSuccessMessage();
  }
}

function setLanguage(lang) {
  if (lang !== 'gu' && lang !== 'en') return;
  if (currentLang === lang) return;
  currentLang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
  applyLanguage();
}

els.langGuBtn.addEventListener('click', () => setLanguage('gu'));
els.langEnBtn.addEventListener('click', () => setLanguage('en'));

async function init() {
  applyLanguage();

  if (!slug) {
    els.pickStage.classList.add('hidden');
    showBanner('invalidLink', 'error');
    return;
  }

  try {
    const res = await fetch(`/api/p/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) {
      els.pickStage.classList.add('hidden');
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
      els.pickBtn.disabled = true;
      return;
    }

    if (poolMeta.status === 'ended') {
      showBanner('ended', 'warn');
      els.pickBtn.disabled = true;
      return;
    }

    hideBanner();
    els.pickBtn.disabled = false;

    const saved = STORAGE_KEY ? sessionStorage.getItem(STORAGE_KEY) : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.token && parsed.number) {
          showPickedState(parsed);
        }
      } catch {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }
  } catch {
    showBanner('network', 'error');
  }
}

function resetToPickStage() {
  if (STORAGE_KEY) {
    sessionStorage.removeItem(STORAGE_KEY);
  }
  currentPick = null;
  lastConfirmed = null;
  els.resultCard.classList.add('hidden');
  els.smkForm.classList.add('hidden');
  els.smkInput.value = '';
  hideFormError();
  setButtonLoading(els.acceptBtn, false);
  els.acceptBtn.disabled = true;

  els.successCard.classList.add('hidden');
  els.successMessage.innerHTML = '';

  hideBanner();
  setButtonLoading(els.pickBtn, false);
  els.pickStage.classList.remove('hidden');
  els.pickBtn.focus();
}

function showPickedState(pick) {
  currentPick = pick;
  els.pickStage.classList.add('hidden');
  els.pickedNumber.textContent = formatVachanamrutTitle(pick.title, pick.number, currentLang);
  els.resultCard.classList.remove('hidden');
  els.smkForm.classList.remove('hidden');
  els.smkInput.focus();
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
  hideBanner();
  setButtonLoading(els.pickBtn, true);

  try {
    const res = await fetch(`/api/p/${encodeURIComponent(slug)}/pick`, {
      method: 'POST',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const mapped = mapApiError(data, res.status);
      showBanner(mapped.key, mapped.retryable ? 'error' : 'warn', mapped.data);
      setButtonLoading(els.pickBtn, false);
      if (!mapped.retryable) {
        els.pickBtn.disabled = true;
      }
      return;
    }

    if (STORAGE_KEY) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    showPickedState(data);
  } catch {
    showBanner('network', 'error');
    setButtonLoading(els.pickBtn, false);
  }
});

els.smkInput.addEventListener('input', () => {
  const cleaned = els.smkInput.value.toUpperCase();
  if (els.smkInput.value !== cleaned) {
    els.smkInput.value = cleaned;
  }
  const trimmed = cleaned.trim();
  hideFormError();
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

    if (STORAGE_KEY) {
      sessionStorage.removeItem(STORAGE_KEY);
    }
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
    els.successCard.classList.remove('hidden');
  } catch {
    showFormError('network');
    setButtonLoading(els.acceptBtn, false);
  }
});

els.pickAnotherBtn.addEventListener('click', () => {
  resetToPickStage();
});

init();
