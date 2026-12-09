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
