const base = '/api/' + (location.pathname.split('/')[1] || '');

const toastContainer = document.getElementById('toast-container');

export function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4000);
}

async function requestJson(path, options = {}) {
  const res = await fetch(`${base}${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  listPools: () => requestJson('/pools'),
  createPool: (payload) =>
    requestJson('/pools', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePool: (id, payload) =>
    requestJson(`/pools/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  analytics: (id) => requestJson(`/pools/${encodeURIComponent(id)}/analytics`),
};

export function populateTimezones(selectEl) {
  const pinned = ['America/Toronto', 'Asia/Kolkata'];
  let allZones = [];
  try {
    allZones = Intl.supportedValuesOf('timeZone');
  } catch {
    allZones = [...pinned, 'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London'];
  }

  const remaining = allZones.filter((z) => !pinned.includes(z));
  const ordered = [...pinned, ...remaining];

  selectEl.innerHTML = '';
  for (const zone of ordered) {
    const opt = document.createElement('option');
    opt.value = zone;
    opt.textContent = zone;
    selectEl.appendChild(opt);
  }

  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (localZone && ordered.includes(localZone)) {
    selectEl.value = localZone;
  } else {
    selectEl.value = 'America/Toronto';
  }
}

const els = {
  formHeading: document.getElementById('form-heading'),
  cancelEditBtn: document.getElementById('cancel-edit-btn'),
  editNote: document.getElementById('edit-note'),
  poolForm: document.getElementById('pool-form'),
  poolName: document.getElementById('pool-name'),
  poolStart: document.getElementById('pool-start'),
  poolEnd: document.getElementById('pool-end'),
  poolTz: document.getElementById('pool-tz'),
  formErrors: document.getElementById('form-errors'),
  submitPoolBtn: document.getElementById('submit-pool-btn'),
  shareBox: document.getElementById('share-box'),
  shareUrlInput: document.getElementById('share-url-input'),
  copyShareBtn: document.getElementById('copy-share-btn'),
  openShareLink: document.getElementById('open-share-link'),
  refreshPoolsBtn: document.getElementById('refresh-pools-btn'),
  poolsEmpty: document.getElementById('pools-empty'),
  poolsTableWrap: document.getElementById('pools-table-wrap'),
  poolsTbody: document.getElementById('pools-tbody'),
  poolsCards: document.getElementById('pools-cards'),
  analyticsModal: document.getElementById('analytics-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalSubtitle: document.getElementById('modal-subtitle'),
  refreshAnalyticsBtn: document.getElementById('refresh-analytics-btn'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  analyticsStats: document.getElementById('analytics-stats'),
  progressPct: document.getElementById('progress-pct'),
  progressBar: document.getElementById('progress-bar'),
  pickedCount: document.getElementById('picked-count'),
  pickedGrid: document.getElementById('picked-grid'),
  remainingCount: document.getElementById('remaining-count'),
  remainingGrid: document.getElementById('remaining-grid'),
  recentTbody: document.getElementById('recent-tbody'),
};

let editingPoolId = null;
let poolsCache = [];
let activeAnalyticsPoolId = null;

async function copyText(text, fallbackInput = null) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Public link copied to clipboard', 'success');
    return true;
  } catch {
    if (fallbackInput) {
      fallbackInput.focus();
      fallbackInput.select();
      document.execCommand('copy');
      showToast('Public link copied to clipboard', 'success');
      return true;
    }
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    temp.remove();
    showToast('Public link copied to clipboard', 'success');
    return true;
  }
}

function showFormErrors(messages) {
  if (!messages || messages.length === 0) {
    els.formErrors.innerHTML = '';
    els.formErrors.classList.add('hidden');
    return;
  }
  els.formErrors.innerHTML = messages.map((m) => `<div>${escapeHtml(m)}</div>`).join('');
  els.formErrors.classList.remove('hidden');
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function validateFormClient(payload) {
  const errs = [];
  if (!payload.name) errs.push('Pool name is required.');
  if (payload.name.length > 100) errs.push('Pool name must be 100 characters or fewer.');
  if (!payload.startLocal) errs.push('Start date and time is required.');
  if (!payload.endLocal) errs.push('End date and time is required.');
  if (!payload.timezone) errs.push('Timezone is required.');
  if (payload.startLocal && payload.endLocal && payload.endLocal <= payload.startLocal) {
    errs.push('End date and time must be strictly after start date and time.');
  }
  return errs;
}

els.copyShareBtn.addEventListener('click', () => {
  if (els.shareUrlInput.value) {
    copyText(els.shareUrlInput.value, els.shareUrlInput);
  }
});

els.poolForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showFormErrors([]);

  const payload = {
    name: els.poolName.value.trim(),
    startLocal: els.poolStart.value,
    endLocal: els.poolEnd.value,
    timezone: els.poolTz.value,
  };

  const clientErrs = validateFormClient(payload);
  if (clientErrs.length > 0) {
    showFormErrors(clientErrs);
    return;
  }

  els.submitPoolBtn.disabled = true;
  try {
    if (editingPoolId) {
      await api.updatePool(editingPoolId, payload);
      showToast('Pool updated successfully', 'success');
      if (typeof exitEditMode === 'function') exitEditMode();
    } else {
      const created = await api.createPool(payload);
      els.shareUrlInput.value = created.publicUrl;
      els.openShareLink.href = created.publicUrl;
      els.shareBox.classList.remove('hidden');
      els.poolForm.reset();
      populateTimezones(els.poolTz);
      showToast('Pool created successfully', 'success');
    }
    if (typeof loadPools === 'function') {
      await loadPools();
    }
  } catch (err) {
    const serverErrs = err.data?.errors ? Object.values(err.data.errors) : [err.message];
    showFormErrors(serverErrs);
    showToast(err.message || 'Failed to save pool', 'error');
  } finally {
    els.submitPoolBtn.disabled = false;
  }
});

populateTimezones(els.poolTz);
