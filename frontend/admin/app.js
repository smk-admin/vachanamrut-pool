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
