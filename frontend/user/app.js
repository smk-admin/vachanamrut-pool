const GUJARATI_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];

export const STRINGS = {
  greeting: 'જય સ્વામિનારાયણ',
  pageTitle: 'શ્રી વચનામૃત',
  pickButton: 'વચનામૃત નંબર મેળવો',
  resultLead: 'આપનું વચનામૃત',
  ackText: 'કૃપા કરીને આ વચનામૃત વાંચવા માટે સ્વીકારો.',
  smkLabel: 'આપનો SMK-ID દાખલ કરો',
  smkHint: 'આપનો SMK-ID લખો',
  acceptButton: 'સ્વીકારો',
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
};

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

export function formatPoolDate(isoString, timeZone) {
  try {
    return new Intl.DateTimeFormat('gu-IN', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return new Date(isoString).toLocaleString('gu-IN');
  }
}

const slug = location.pathname.split('/')[2] || '';
const STORAGE_KEY = slug ? `vachanamrut_pick_${slug}` : '';

const els = {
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
  smkHint: document.getElementById('smk-hint'),
  smkInput: document.getElementById('smk-input'),
  formError: document.getElementById('form-error'),
  acceptBtn: document.getElementById('accept-btn'),
  successCard: document.getElementById('success-card'),
  successMessage: document.getElementById('success-message'),
  pickAnotherBtn: document.getElementById('pick-another-btn'),
};

let poolMeta = null;
let currentPick = null;

function showBanner(message, type = 'info') {
  els.statusBanner.textContent = message;
  els.statusBanner.className = `status-banner status-${type}`;
}

function hideBanner() {
  els.statusBanner.textContent = '';
  els.statusBanner.className = 'status-banner hidden';
}

function setButtonLoading(btn, loading) {
  const spinner = btn.querySelector('.spinner');
  if (spinner) {
    spinner.classList.toggle('hidden', !loading);
  }
  btn.disabled = loading;
}

function populateStaticText() {
  els.pickBtn.querySelector('.btn-label').textContent = STRINGS.pickButton;
  els.resultLead.textContent = STRINGS.resultLead;
  els.ackText.textContent = STRINGS.ackText;
  els.smkLabel.textContent = STRINGS.smkLabel;
  els.smkHint.textContent = STRINGS.smkHint;
  els.acceptBtn.querySelector('.btn-label').textContent = STRINGS.acceptButton;
  els.pickAnotherBtn.textContent = STRINGS.pickAnotherButton;
}

async function init() {
  populateStaticText();

  if (!slug) {
    els.pickStage.classList.add('hidden');
    showBanner(STRINGS.errors.invalidLink, 'error');
    return;
  }

  try {
    const res = await fetch(`/api/p/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) {
      els.pickStage.classList.add('hidden');
      showBanner(STRINGS.errors.invalidLink, 'error');
      return;
    }
    if (!res.ok) {
      showBanner(STRINGS.errors.generic, 'error');
      return;
    }

    poolMeta = await res.json();
    els.poolName.textContent = poolMeta.name;
    document.title = `${poolMeta.name} — ${STRINGS.pageTitle}`;

    if (poolMeta.status === 'upcoming') {
      const startText = formatPoolDate(poolMeta.startsAt, poolMeta.timezone);
      showBanner(STRINGS.errors.notStarted.replace('{start}', startText), 'warn');
      els.pickBtn.disabled = true;
      return;
    }

    if (poolMeta.status === 'ended') {
      showBanner(STRINGS.errors.ended, 'warn');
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
    showBanner(STRINGS.errors.network, 'error');
  }
}

function resetToPickStage() {
  if (STORAGE_KEY) {
    sessionStorage.removeItem(STORAGE_KEY);
  }
  currentPick = null;
  els.resultCard.classList.add('hidden');
  els.smkForm.classList.add('hidden');
  els.smkInput.value = '';
  els.formError.textContent = '';
  els.formError.classList.add('hidden');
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
  els.pickedNumber.textContent = pick.title || toGujaratiNumber(pick.number);
  els.resultCard.classList.remove('hidden');
  els.smkForm.classList.remove('hidden');
  els.smkInput.focus();
}

function mapApiError(data, status) {
  if (status === 429 || data?.code === 'RATE_LIMITED') {
    return { message: STRINGS.errors.rateLimited, retryable: true };
  }
  if (data?.code === 'POOL_NOT_STARTED') {
    const startText = data.startsAt
      ? formatPoolDate(data.startsAt, poolMeta?.timezone)
      : '';
    return {
      message: STRINGS.errors.notStarted.replace('{start}', startText),
      retryable: false,
    };
  }
  if (data?.code === 'POOL_ENDED') {
    return { message: STRINGS.errors.ended, retryable: false };
  }
  if (data?.code === 'INVALID_SMK') {
    return { message: STRINGS.errors.invalidSmk, retryable: true };
  }
  if (data?.code === 'RESERVATION_EXPIRED') {
    return { message: STRINGS.errors.expired, retryable: true };
  }
  return { message: STRINGS.errors.generic, retryable: true };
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
      showBanner(mapped.message, mapped.retryable ? 'error' : 'warn');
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
    showBanner(STRINGS.errors.network, 'error');
    setButtonLoading(els.pickBtn, false);
  }
});

els.smkInput.addEventListener('input', () => {
  const cleaned = els.smkInput.value.toUpperCase();
  if (els.smkInput.value !== cleaned) {
    els.smkInput.value = cleaned;
  }
  const trimmed = cleaned.trim();
  els.formError.classList.add('hidden');
  els.formError.textContent = '';
  els.acceptBtn.disabled = trimmed.length < 1 || trimmed.length > 32;
});

els.smkForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const smk = els.smkInput.value.trim().toUpperCase();
  if (smk.length < 1 || smk.length > 32) {
    els.formError.textContent = STRINGS.errors.invalidSmk;
    els.formError.classList.remove('hidden');
    return;
  }
  if (!currentPick?.token) {
    showBanner(STRINGS.errors.expired, 'error');
    return;
  }

  els.formError.classList.add('hidden');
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
        showBanner(STRINGS.errors.expired, 'error');
        return;
      }
      const mapped = mapApiError(data, res.status);
      els.formError.textContent = mapped.message;
      els.formError.classList.remove('hidden');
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

    const titleText = data.title || toGujaratiNumber(data.number);
    const smkText = data.smk || smk;
    els.successMessage.innerHTML = '';

    const line1 = document.createElement('span');
    line1.className = 'success-line';
    line1.textContent = `${STRINGS.successGreeting} ${smkText}`;

    const line2 = document.createElement('span');
    line2.className = 'success-line';
    line2.append(`${STRINGS.successLine2Prefix} `);
    const titleSpan = document.createElement('span');
    titleSpan.className = 'success-title';
    titleSpan.textContent = `"${titleText}"`;
    line2.append(titleSpan);

    const line3 = document.createElement('span');
    line3.className = 'success-line';
    line3.textContent = STRINGS.successLine3;

    els.successMessage.append(line1, line2, line3);
    els.successCard.classList.remove('hidden');
  } catch {
    els.formError.textContent = STRINGS.errors.network;
    els.formError.classList.remove('hidden');
    setButtonLoading(els.acceptBtn, false);
  }
});

els.pickAnotherBtn.addEventListener('click', () => {
  resetToPickStage();
});

init();
