const GUJARATI_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];

export const STRINGS = {
  pageTitle: 'શ્રી વચનામૃત',
  pickButton: 'વચનામૃત નંબર મેળવો',
  resultLead: 'આપનો વચનામૃત નંબર',
  ackText: 'કૃપા કરીને આ વચનામૃત વાંચવા માટે સ્વીકારો.',
  smkLabel: 'આપનો SMK-ID દાખલ કરો',
  smkHint: '૬ અક્ષર (અંગ્રેજી અક્ષર અથવા અંક)',
  acceptButton: 'સ્વીકારો',
  successTemplate: 'જય સ્વામિનારાયણ! આપનું વચનામૃત નંબર {number} નોંધાઈ ગયું છે. કૃપા કરીને વાંચો.',
  errors: {
    invalidLink: 'આ લિંક માન્ય નથી. કૃપા કરીને સાચી લિંક ખોલો.',
    notStarted: 'આ સમૂહ હજી શરૂ થયો નથી. શરૂઆત: {start}',
    ended: 'આ સમૂહ પૂર્ણ થયો છે.',
    invalidSmk: 'કૃપા કરીને ૬ અક્ષરનો સાચો SMK-ID દાખલ કરો.',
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
  } catch {
    showBanner(STRINGS.errors.network, 'error');
  }
}

init();
