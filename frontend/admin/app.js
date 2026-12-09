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
  remainingCount: document.getElementById('remaining-count'),
  chapterGrid: document.getElementById('chapter-grid'),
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
  els.formHeading.textContent = `Edit Pool: ${pool.name}`;
  els.submitPoolBtn.textContent = 'Save Changes';
  els.cancelEditBtn.classList.remove('hidden');
  els.editNote.classList.remove('hidden');
  els.shareBox.classList.add('hidden');

  els.poolName.value = pool.name;
  els.poolStart.value = pool.startLocal;
  els.poolEnd.value = pool.endLocal;
  els.poolTz.value = pool.timezone;

  showFormErrors([]);
  els.poolName.focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function exitEditMode() {
  editingPoolId = null;
  els.formHeading.textContent = 'Create Pool';
  els.submitPoolBtn.textContent = 'Create Pool';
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
          <button type="button" class="btn-outline btn-xs" data-action="copy" data-id="${idAttr}">Copy link</button>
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
          <button type="button" class="btn-outline" data-action="copy" data-id="${idAttr}">Copy link</button>
        </div>
      </article>
    `);
  }

  els.poolsTbody.innerHTML = rowsHtml.join('');
  els.poolsCards.innerHTML = cardsHtml.join('');
}

async function loadPools() {
  try {
    const data = await api.listPools();
    renderPools(data.pools || []);
  } catch (err) {
    showToast(err.message || 'Failed to load pools', 'error');
  }
}

function handlePoolActionClick(e) {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const pool = poolsCache.find((p) => p.id === id);
  if (!pool) return;

  if (action === 'edit') {
    enterEditMode(pool);
  } else if (action === 'copy') {
    copyText(pool.publicUrl);
  } else if (action === 'analytics' && typeof openAnalytics === 'function') {
    openAnalytics(pool);
  }
}

els.poolsTbody.addEventListener('click', handlePoolActionClick);
els.poolsCards.addEventListener('click', handlePoolActionClick);
els.refreshPoolsBtn.addEventListener('click', loadPools);

loadPools();

async function openAnalytics(pool) {
  activeAnalyticsPoolId = pool.id;
  els.modalTitle.textContent = `Analytics: ${pool.name}`;
  els.modalSubtitle.textContent = `Status: ${pool.status.toUpperCase()} • ${pool.timezone}`;
  els.analyticsModal.classList.remove('hidden');
  await refreshAnalytics();
}

function closeAnalytics() {
  els.analyticsModal.classList.add('hidden');
  activeAnalyticsPoolId = null;
}

async function refreshAnalytics() {
  if (!activeAnalyticsPoolId) return;
  try {
    const data = await api.analytics(activeAnalyticsPoolId);
    renderAnalytics(data);
  } catch (err) {
    showToast(err.message || 'Failed to load analytics', 'error');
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
          <td>${r.number}</td>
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
