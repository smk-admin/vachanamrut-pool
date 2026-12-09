import { isValidZone, zonedToUtcISO } from './time.js';

export const ALLOW_MULTIPLE_PER_SMK = true;

export function normalizeSmk(input) {
  if (typeof input !== 'string') return null;
  const normalized = input.trim().toUpperCase();
  if (normalized.length < 1 || normalized.length > 32) return null;
  return normalized;
}

export function validatePoolInput(body) {
  const errors = {};
  if (!body || typeof body !== 'object') {
    return { ok: false, errors: { body: 'Request body must be a JSON object' }, value: null };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 100) {
    errors.name = 'Pool name must be between 1 and 100 characters';
  }

  const timezone = typeof body.timezone === 'string' ? body.timezone.trim() : '';
  if (!isValidZone(timezone)) {
    errors.timezone = 'Valid IANA timezone is required';
  }

  let startsAt = null;
  let endsAt = null;

  if (!errors.timezone) {
    try {
      startsAt = zonedToUtcISO(body.startLocal, timezone);
    } catch (err) {
      errors.startLocal = err.message;
    }

    try {
      endsAt = zonedToUtcISO(body.endLocal, timezone);
    } catch (err) {
      errors.endLocal = err.message;
    }

    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
      errors.endLocal = 'End date/time must be strictly after start date/time';
    }
  } else {
    if (!body.startLocal) errors.startLocal = 'Start date/time is required';
    if (!body.endLocal) errors.endLocal = 'End date/time is required';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, value: null };
  }

  return {
    ok: true,
    errors: {},
    value: {
      name,
      timezone,
      startsAt,
      endsAt,
    },
  };
}
