import { DateTime } from 'luxon';

const LOCAL_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

export function isValidZone(zone) {
  if (typeof zone !== 'string' || !zone.trim()) return false;
  return DateTime.local().setZone(zone).isValid;
}

export function zonedToUtcISO(localDateTimeString, zone) {
  if (typeof localDateTimeString !== 'string' || !LOCAL_DT_RE.test(localDateTimeString)) {
    throw new Error('Invalid local date/time format; expected YYYY-MM-DDTHH:mm');
  }
  if (!isValidZone(zone)) {
    throw new Error(`Invalid timezone: ${zone}`);
  }

  const normalized = localDateTimeString.slice(0, 16);
  const dt = DateTime.fromISO(normalized, { zone });
  if (!dt.isValid) {
    throw new Error(`Invalid date/time "${localDateTimeString}" in zone "${zone}": ${dt.invalidReason}`);
  }

  // Luxon shifts nonexistent spring-forward DST gap times forward; reject them explicitly.
  if (dt.toFormat("yyyy-MM-dd'T'HH:mm") !== normalized) {
    throw new Error(
      `Local time "${normalized}" does not exist in timezone "${zone}" (DST gap)`
    );
  }

  return dt.toUTC().toISO();
}

export function utcToZonedLocal(isoUtc, zone) {
  const dt =
    isoUtc instanceof Date
      ? DateTime.fromJSDate(isoUtc, { zone: 'utc' })
      : DateTime.fromISO(String(isoUtc), { zone: 'utc' });

  if (!dt.isValid) {
    throw new Error(`Invalid UTC timestamp: ${isoUtc}`);
  }
  if (!isValidZone(zone)) {
    throw new Error(`Invalid timezone: ${zone}`);
  }

  return dt.setZone(zone).toFormat("yyyy-MM-dd'T'HH:mm");
}
