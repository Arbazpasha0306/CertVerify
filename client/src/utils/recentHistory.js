const HISTORY_KEY = 'certverify-recent-verifications';
const MAX_ITEMS = 4;

export function getRecentVerifications() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

export function recordRecentVerification(certificate) {
  if (!certificate?.credential_id) return [];
  try {
    const existing = getRecentVerifications().filter(
      (item) => item.credential_id !== certificate.credential_id
    );
    const updated = [
      {
        credential_id: certificate.credential_id,
        recipient_name: certificate.recipient_name || '',
        certificate_name: certificate.certificate_name || '',
        verifiedAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, MAX_ITEMS);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function clearRecentVerifications() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
}
