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
  archivePool: (id) =>
    requestJson(`/pools/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
    }),
  togglePoolStatus: (id, action) =>
    requestJson(`/pools/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  analytics: (id) => requestJson(`/pools/${encodeURIComponent(id)}/analytics`),
};

const PINNED_ZONES = ['America/Toronto', 'Asia/Kolkata'];

function getOrderedTimezones() {
  let allZones = [];
  try {
    allZones = Intl.supportedValuesOf('timeZone');
  } catch {
    allZones = [...PINNED_ZONES, 'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London'];
  }
  const remaining = allZones.filter((z) => !PINNED_ZONES.includes(z));
  return [...PINNED_ZONES, ...remaining];
}

function getDefaultTimezone(ordered) {
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (localZone && ordered.includes(localZone)) {
    return localZone;
  }
  return 'America/Toronto';
}

export function populateTimezones(hiddenInputEl) {
  const ordered = getOrderedTimezones();
  const def = getDefaultTimezone(ordered);
  hiddenInputEl.value = def;
  const searchEl = document.getElementById('pool-tz-search');
  if (searchEl) {
    searchEl.value = def;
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
  tzCombobox: document.getElementById('tz-combobox'),
  tzSearch: document.getElementById('pool-tz-search'),
  tzListbox: document.getElementById('tz-listbox'),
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
  remainingCount: document.getElementById('remaining-count'),
  chapterGrid: document.getElementById('chapter-grid'),
  recentTbody: document.getElementById('recent-tbody'),
};

let editingPoolId = null;
let endManuallyEdited = false;
let poolsCache = [];
let activeAnalyticsPoolId = null;
let analyticsPollTimer = null;
let poolsPollTimer = null;
let isLoadingPools = false;
let isRefreshingAnalytics = false;

function addHoursToLocalDateTime(localStr, hours) {
  const m = localStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return '';
  const [, y, mo, d, hh, mm] = m.map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, hh + hours, mm));
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`;
}

function checkDateOrderLive() {
  const s = els.poolStart.value;
  const e = els.poolEnd.value;
  if (s && e && s >= e) {
    showFormErrors(['Start date and time cannot be later than or equal to end date and time.']);
  } else {
    showFormErrors([]);
  }
}

function handleStartDateUpdate() {
  if (els.poolStart.value && (!endManuallyEdited || !els.poolEnd.value)) {
    const autoEnd = addHoursToLocalDateTime(els.poolStart.value, 4);
    if (autoEnd) {
      els.poolEnd.value = autoEnd;
    }
  }
  checkDateOrderLive();
}

function handleEndDateUpdate() {
  endManuallyEdited = Boolean(els.poolEnd.value);
  checkDateOrderLive();
}

els.poolStart.addEventListener('input', handleStartDateUpdate);
els.poolStart.addEventListener('change', handleStartDateUpdate);
els.poolEnd.addEventListener('input', handleEndDateUpdate);
els.poolEnd.addEventListener('change', handleEndDateUpdate);

// Searchable timezone combobox
const allTimezones = getOrderedTimezones();

function renderTimezoneOptions(filterText = '') {
  const q = filterText.trim().toLowerCase();
  const matches = q
    ? allTimezones.filter((z) => z.toLowerCase().includes(q))
    : allTimezones;

  if (matches.length === 0) {
    els.tzListbox.innerHTML = '<div class="tz-empty">No matching timezones</div>';
    return;
  }

  const current = els.poolTz.value;
  els.tzListbox.innerHTML = matches
    .map(
      (z) =>
        `<button type="button" class="tz-option${z === current ? ' tz-selected' : ''}" role="option" data-tz="${escapeHtml(z)}" aria-selected="${z === current}">${escapeHtml(z)}</button>`
    )
    .join('');
}

function openTzPopup() {
  renderTimezoneOptions('');
  els.tzListbox.classList.remove('hidden');
  els.tzSearch.setAttribute('aria-expanded', 'true');
}

function closeTzPopup(restoreValue = true) {
  els.tzListbox.classList.add('hidden');
  els.tzSearch.setAttribute('aria-expanded', 'false');
  if (restoreValue && els.poolTz.value) {
    els.tzSearch.value = els.poolTz.value;
  }
}

els.tzSearch.addEventListener('focus', () => {
  els.tzSearch.select();
  openTzPopup();
});

els.tzSearch.addEventListener('input', () => {
  if (els.tzListbox.classList.contains('hidden')) {
    els.tzListbox.classList.remove('hidden');
    els.tzSearch.setAttribute('aria-expanded', 'true');
  }
  renderTimezoneOptions(els.tzSearch.value);
});

els.tzSearch.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeTzPopup(true);
    els.tzSearch.blur();
  } else if (e.key === 'Enter' && !els.tzListbox.classList.contains('hidden')) {
    const firstOpt = els.tzListbox.querySelector('.tz-option');
    if (firstOpt) {
      e.preventDefault();
      els.poolTz.value = firstOpt.dataset.tz;
      els.tzSearch.value = firstOpt.dataset.tz;
      closeTzPopup(false);
    }
  }
});

els.tzListbox.addEventListener('click', (e) => {
  const opt = e.target.closest('.tz-option');
  if (!opt) return;
  els.poolTz.value = opt.dataset.tz;
  els.tzSearch.value = opt.dataset.tz;
  closeTzPopup(false);
});

document.addEventListener('click', (e) => {
  if (!els.tzCombobox.contains(e.target) && !els.tzListbox.classList.contains('hidden')) {
    closeTzPopup(true);
  }
});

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
  if (!payload.name) errs.push('Parayan name is required.');
  if (payload.name.length > 100) errs.push('Parayan name must be 100 characters or fewer.');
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
      showToast('Parayan updated successfully', 'success');
      if (typeof exitEditMode === 'function') exitEditMode();
    } else {
      const created = await api.createPool(payload);
      els.shareUrlInput.value = created.publicUrl;
      els.openShareLink.href = created.publicUrl;
      els.shareBox.classList.remove('hidden');
      els.poolForm.reset();
      endManuallyEdited = false;
      populateTimezones(els.poolTz);
      showToast('Parayan created successfully', 'success');
    }
    if (typeof loadPools === 'function') {
      await loadPools();
    }
  } catch (err) {
    const serverErrs = err.data?.errors ? Object.values(err.data.errors) : [err.message];
    showFormErrors(serverErrs);
    showToast(err.message || 'Failed to save parayan', 'error');
  } finally {
    els.submitPoolBtn.disabled = false;
  }
});

populateTimezones(els.poolTz);

function formatInZone(isoString, timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

function statusBadgeHtml(status) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return `<span class="badge badge-${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

function enterEditMode(pool) {
  editingPoolId = pool.id;
  endManuallyEdited = true;
  els.formHeading.textContent = `Edit Parayan: ${pool.name}`;
  els.submitPoolBtn.textContent = 'Save Changes';
  els.cancelEditBtn.classList.remove('hidden');
  els.editNote.classList.remove('hidden');
  els.shareBox.classList.add('hidden');

  els.poolName.value = pool.name;
  els.poolStart.value = pool.startLocal;
  els.poolEnd.value = pool.endLocal;
  els.poolTz.value = pool.timezone;
  els.tzSearch.value = pool.timezone;

  showFormErrors([]);
  els.poolName.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function exitEditMode() {
  editingPoolId = null;
  endManuallyEdited = false;
  els.formHeading.textContent = 'Create Parayan';
  els.submitPoolBtn.textContent = 'Create Parayan';
  els.cancelEditBtn.classList.add('hidden');
  els.editNote.classList.add('hidden');
  els.poolForm.reset();
  populateTimezones(els.poolTz);
  showFormErrors([]);
}

els.cancelEditBtn.addEventListener('click', exitEditMode);

function renderPools(pools) {
  poolsCache = pools;

  if (!pools || pools.length === 0) {
    els.poolsEmpty.classList.remove('hidden');
    els.poolsTableWrap.classList.add('hidden');
    els.poolsCards.innerHTML = '';
    return;
  }

  els.poolsEmpty.classList.add('hidden');
  els.poolsTableWrap.classList.remove('hidden');

  const rowsHtml = [];
  const cardsHtml = [];

  for (const p of pools) {
    const startsText = formatInZone(p.startsAt, p.timezone);
    const endsText = formatInZone(p.endsAt, p.timezone);
    const badge = statusBadgeHtml(p.status);
    const idAttr = escapeHtml(p.id);

    const archiveAttrs =
      p.status === 'ended'
        ? ''
        : ' disabled title="Only closed (ended) parayans can be archived"';
    const toggleAction = p.status === 'active' ? 'end-early' : 'make-active';
    const toggleLabel = p.status === 'active' ? 'End early' : 'Make active';

    rowsHtml.push(`
      <tr>
        <td class="cell-name">${escapeHtml(p.name)}</td>
        <td>${badge}</td>
        <td>${escapeHtml(startsText)}</td>
        <td>${escapeHtml(endsText)}</td>
        <td>${escapeHtml(p.timezone)}</td>
        <td>${p.totalPicked}</td>
        <td>${p.completedCycles} (c${p.currentCycle})</td>
        <td class="cell-actions">
          <button type="button" class="btn-outline btn-xs" data-action="analytics" data-id="${idAttr}">View analytics</button>
          <button type="button" class="btn-outline btn-xs" data-action="edit" data-id="${idAttr}">Edit</button>
          <button type="button" class="btn-outline btn-xs" data-action="${toggleAction}" data-id="${idAttr}">${toggleLabel}</button>
          <button type="button" class="btn-outline btn-xs" data-action="copy" data-id="${idAttr}">Copy link</button>
          <button type="button" class="btn-outline btn-xs" data-action="archive" data-id="${idAttr}"${archiveAttrs}>Archive</button>
        </td>
      </tr>
    `);

    cardsHtml.push(`
      <article class="pool-mobile-card">
        <div class="pool-mobile-top">
          <h3>${escapeHtml(p.name)}</h3>
          ${badge}
        </div>
        <dl class="pool-mobile-meta">
          <div><dt>Starts</dt><dd>${escapeHtml(startsText)}</dd></div>
          <div><dt>Ends</dt><dd>${escapeHtml(endsText)}</dd></div>
          <div><dt>Timezone</dt><dd>${escapeHtml(p.timezone)}</dd></div>
          <div><dt>Picks</dt><dd>${p.totalPicked}</dd></div>
          <div><dt>Cycles</dt><dd>${p.completedCycles} completed (current: ${p.currentCycle})</dd></div>
        </dl>
        <div class="pool-mobile-actions">
          <button type="button" class="btn-saffron btn-sm" data-action="analytics" data-id="${idAttr}">View analytics</button>
          <button type="button" class="btn-outline" data-action="edit" data-id="${idAttr}">Edit</button>
          <button type="button" class="btn-outline" data-action="${toggleAction}" data-id="${idAttr}">${toggleLabel}</button>
          <button type="button" class="btn-outline" data-action="copy" data-id="${idAttr}">Copy link</button>
          <button type="button" class="btn-outline" data-action="archive" data-id="${idAttr}"${archiveAttrs}>Archive</button>
        </div>
      </article>
    `);
  }

  els.poolsTbody.innerHTML = rowsHtml.join('');
  els.poolsCards.innerHTML = cardsHtml.join('');
}

async function loadPools({ silent = false } = {}) {
  if (isLoadingPools) return;
  isLoadingPools = true;
  try {
    const data = await api.listPools();
    renderPools(data.pools || []);
  } catch (err) {
    if (!silent) {
      showToast(err.message || 'Failed to load parayans', 'error');
    }
  } finally {
    isLoadingPools = false;
  }
}

function startPoolsPolling() {
  if (poolsPollTimer) clearInterval(poolsPollTimer);
  poolsPollTimer = setInterval(() => {
    if (!activeAnalyticsPoolId && !document.hidden) {
      loadPools({ silent: true });
    }
  }, 3000);
}

async function handlePoolActionClick(e) {
  const btn = e.target.closest('button[data-action]');
  if (!btn || btn.disabled) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const pool = poolsCache.find((p) => p.id === id);
  if (!pool) return;

  if (action === 'edit') {
    enterEditMode(pool);
  } else if (action === 'end-early' || action === 'make-active') {
    const apiAction = action === 'end-early' ? 'end' : 'activate';
    btn.disabled = true;
    try {
      await api.togglePoolStatus(pool.id, apiAction);
      showToast(
        apiAction === 'end' ? `Ended "${pool.name}" early` : `Activated "${pool.name}"`,
        'success'
      );
      await loadPools();
    } catch (err) {
      showToast(err.message || 'Failed to update parayan status', 'error');
      btn.disabled = false;
    }
  } else if (action === 'copy') {
    copyText(pool.publicUrl);
  } else if (action === 'archive') {
    if (pool.status !== 'ended') {
      showToast('Only closed (ended) parayans can be archived', 'error');
      return;
    }
    btn.disabled = true;
    try {
      await api.archivePool(pool.id);
      showToast(`Archived "${pool.name}"`, 'success');
      await loadPools();
    } catch (err) {
      showToast(err.message || 'Failed to archive parayan', 'error');
      btn.disabled = false;
    }
  } else if (action === 'analytics' && typeof openAnalytics === 'function') {
    openAnalytics(pool);
  }
}

els.poolsTbody.addEventListener('click', handlePoolActionClick);
els.poolsCards.addEventListener('click', handlePoolActionClick);
els.refreshPoolsBtn.addEventListener('click', loadPools);

loadPools();
startPoolsPolling();

async function openAnalytics(pool) {
  activeAnalyticsPoolId = pool.id;
  els.modalTitle.textContent = `Analytics: ${pool.name}`;
  els.modalSubtitle.textContent = `Status: ${pool.status.toUpperCase()} • ${pool.timezone}`;
  els.analyticsModal.classList.remove('hidden');
  if (analyticsPollTimer) {
    clearInterval(analyticsPollTimer);
  }
  analyticsPollTimer = setInterval(() => {
    if (activeAnalyticsPoolId && !document.hidden) {
      refreshAnalytics({ silent: true });
    }
  }, 1500);
  await refreshAnalytics();
}

function closeAnalytics() {
  if (analyticsPollTimer) {
    clearInterval(analyticsPollTimer);
    analyticsPollTimer = null;
  }
  els.analyticsModal.classList.add('hidden');
  activeAnalyticsPoolId = null;
  loadPools({ silent: true });
}

async function refreshAnalytics({ silent = false } = {}) {
  if (!activeAnalyticsPoolId || isRefreshingAnalytics) return;
  isRefreshingAnalytics = true;
  try {
    const data = await api.analytics(activeAnalyticsPoolId);
    renderAnalytics(data);
  } catch (err) {
    if (!silent) {
      showToast(err.message || 'Failed to load analytics', 'error');
    }
  } finally {
    isRefreshingAnalytics = false;
  }
}

function renderAnalytics(data) {
  const stats = [
    { label: 'Total Picks', value: data.totalPicked },
    { label: 'Current Cycle', value: data.currentCycle },
    { label: 'Completed Cycles', value: data.completedCycles },
    { label: 'Cycle Progress', value: `${data.percentComplete}% (${data.currentCycleCount}/${data.totalInCycle})` },
    { label: 'Pending Reservations', value: data.reservedPending },
  ];

  els.analyticsStats.innerHTML = stats
    .map(
      (s) => `
      <div class="stat-tile">
        <div class="stat-label">${escapeHtml(s.label)}</div>
        <div class="stat-value">${escapeHtml(s.value)}</div>
      </div>`
    )
    .join('');

  els.progressPct.textContent = `${data.percentComplete}%`;
  els.progressBar.style.width = `${Math.min(100, Math.max(0, data.percentComplete))}%`;

  els.pickedCount.textContent = data.pickedNumbers.length;
  els.remainingCount.textContent = data.remainingNumbers.length;

  const pickedSet = new Set(data.pickedNumbers.map((item) => item.number));
  const allItems = [...data.pickedNumbers, ...data.remainingNumbers].sort(
    (a, b) => a.number - b.number
  );

  const chapters = new Map();
  for (const item of allItems) {
    const parts = item.title.split(' - ');
    const chapterName = parts[0] ? parts[0].trim() : 'Other';
    const localNum = parts[1] ? parts[1].trim() : String(item.number);
    if (!chapters.has(chapterName)) {
      chapters.set(chapterName, { total: 0, picked: 0, items: [] });
    }
    const group = chapters.get(chapterName);
    const isPicked = pickedSet.has(item.number);
    group.total += 1;
    if (isPicked) group.picked += 1;
    group.items.push({ ...item, localNum, isPicked });
  }

  const chaptersHtml = [];
  for (const [chapterName, group] of chapters.entries()) {
    const chipsHtml = group.items
      .map((item) => {
        const cls = item.isPicked ? 'chip-picked' : 'chip-remaining';
        return `<span class="num-chip ${cls}" title="${escapeHtml(item.title)} (#${item.number})">${escapeHtml(item.localNum)}</span>`;
      })
      .join('');

    chaptersHtml.push(`
      <div class="chapter-group">
        <div class="chapter-group-head">
          <span class="chapter-name">${escapeHtml(chapterName)}</span>
          <span class="chapter-count">${group.picked} / ${group.total} picked</span>
        </div>
        <div class="chip-grid">${chipsHtml}</div>
      </div>
    `);
  }
  els.chapterGrid.innerHTML = chaptersHtml.join('');

  if (!data.recent || data.recent.length === 0) {
    els.recentTbody.innerHTML =
      '<tr><td colspan="4" class="recent-empty">No confirmed assignments yet.</td></tr>';
  } else {
    els.recentTbody.innerHTML = data.recent
      .map(
        (r) => `
        <tr>
          <td><strong>${escapeHtml(r.smk)}</strong></td>
          <td>${escapeHtml(r.title || String(r.number))}</td>
          <td>${r.cycle}</td>
          <td>${escapeHtml(new Date(r.confirmedAt).toLocaleString())}</td>
        </tr>`
      )
      .join('');
  }
}

els.closeModalBtn.addEventListener('click', closeAnalytics);
els.refreshAnalyticsBtn.addEventListener('click', refreshAnalytics);
els.analyticsModal.addEventListener('click', (e) => {
  if (e.target === els.analyticsModal) closeAnalytics();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.analyticsModal.classList.contains('hidden')) {
    closeAnalytics();
  }
});
