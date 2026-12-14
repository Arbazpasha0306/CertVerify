export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const SUPPORTED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];

const CREDENTIAL_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{3,31}$/;
const RESERVED_CREDENTIAL_IDS = new Set([
  'GENERATE-ID',
  'AI-STATUS',
  'VERIFY-DOCUMENT',
  'EXTRACT',
]);
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Verifies file magic bytes so spoofed MIME headers are rejected before processing.
 */
export function detectDocumentMimeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function normalizeCandidateId(rawId) {
  if (typeof rawId !== 'string') return null;
  const trimmed = rawId.trim().toUpperCase();
  if (!trimmed) return null;

  const compactHyphens = trimmed.replace(/\s*-\s*/g, '-').replace(/\s+/g, '');
  const candidate = CREDENTIAL_ID_REGEX.test(trimmed) ? trimmed : compactHyphens;

  if (!CREDENTIAL_ID_REGEX.test(candidate) || RESERVED_CREDENTIAL_IDS.has(candidate)) {
    return null;
  }

  return candidate;
}

export function resolveCandidateCredentialId(extracted) {
  if (!extracted || typeof extracted !== 'object') return null;

  const direct = normalizeCandidateId(extracted.credential_id);
  if (direct) return direct;

  if (typeof extracted.verification_url === 'string') {
    const match = extracted.verification_url.match(/\/verify\/([A-Za-z0-9][A-Za-z0-9_-]{3,31})/i);
    if (match?.[1]) {
      return normalizeCandidateId(match[1]);
    }
  }

  return null;
}

function normalizeComparableText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokenizeComparable(value) {
  const norm = normalizeComparableText(value);
  return norm ? norm.split(/\s+/).filter(Boolean) : [];
}

function compareStrictName(docValue, regValue) {
  const docNorm = normalizeComparableText(docValue);
  const regNorm = normalizeComparableText(regValue);

  if (!docNorm) return 'missing';
  if (docNorm === regNorm) return 'match';

  const docTokens = tokenizeComparable(docValue);
  const regTokens = tokenizeComparable(regValue);
  const docSet = new Set(docTokens);
  const regSet = new Set(regTokens);

  const isDocSubsetOfReg = docTokens.length > 0 && docTokens.every((token) => regSet.has(token));
  const isRegSubsetOfDoc = regTokens.length > 0 && regTokens.every((token) => docSet.has(token));

  if (isDocSubsetOfReg || isRegSubsetOfDoc) {
    return 'partial';
  }

  return 'mismatch';
}

function compareDescriptiveText(docValue, regValue) {
  const docNorm = normalizeComparableText(docValue);
  const regNorm = normalizeComparableText(regValue);

  if (!docNorm) return 'missing';
  if (docNorm === regNorm) return 'match';

  const docTokens = tokenizeComparable(docValue);
  const regTokens = tokenizeComparable(regValue);
  const regSet = new Set(regTokens);

  let overlapCount = 0;
  for (const token of new Set(docTokens)) {
    if (regSet.has(token)) overlapCount += 1;
  }

  const maxUniqueTokens = Math.max(new Set(docTokens).size, regSet.size, 1);
  if (
    overlapCount / maxUniqueTokens >= 0.6 ||
    ((docNorm.includes(regNorm) || regNorm.includes(docNorm)) && overlapCount >= 2)
  ) {
    return 'partial';
  }

  return 'mismatch';
}

function normalizeDateToIso(isoCandidate, rawCandidate) {
  if (typeof isoCandidate === 'string' && ISO_DATE_REGEX.test(isoCandidate.trim())) {
    return isoCandidate.trim();
  }

  if (typeof rawCandidate === 'string' && rawCandidate.trim()) {
    const rawTrimmed = rawCandidate.trim();
    if (ISO_DATE_REGEX.test(rawTrimmed)) {
      return rawTrimmed;
    }

    const parsedMs = Date.parse(`${rawTrimmed} UTC`);
    if (!Number.isNaN(parsedMs)) {
      const parsedDate = new Date(parsedMs);
      if (parsedDate.getUTCFullYear() >= 1900 && parsedDate.getUTCFullYear() <= 2100) {
        return parsedDate.toISOString().slice(0, 10);
      }
    }
  }

  return null;
}

function compareCompletionDate(extracted, registryDate) {
  const regIso = String(registryDate || '').slice(0, 10);
  const docIso = normalizeDateToIso(extracted.completion_date, extracted.completion_date_raw);

  if (!docIso) {
    if (extracted.completion_date_raw && String(extracted.completion_date_raw).trim()) {
      return {
        status: 'partial',
        displayValue: String(extracted.completion_date_raw).trim(),
      };
    }
    return { status: 'missing', displayValue: null };
  }

  if (docIso === regIso) {
    return {
      status: 'match',
      displayValue: extracted.completion_date_raw
        ? `${docIso} (${String(extracted.completion_date_raw).trim()})`
        : docIso,
    };
  }

  return {
    status: 'mismatch',
    displayValue: extracted.completion_date_raw
      ? `${docIso} (${String(extracted.completion_date_raw).trim()})`
      : docIso,
  };
}

function compareSkillsList(docSkills, regSkillsList) {
  const cleanedDocSkills = Array.isArray(docSkills)
    ? docSkills.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const cleanedRegSkills = Array.isArray(regSkillsList)
    ? regSkillsList.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  if (cleanedDocSkills.length === 0) {
    return { status: 'not_listed', displayValue: null };
  }

  const regNormSet = new Set(cleanedRegSkills.map(normalizeComparableText).filter(Boolean));
  const docNormList = cleanedDocSkills.map(normalizeComparableText).filter(Boolean);

  let matchedCount = 0;
  for (const docSkill of docNormList) {
    if (
      regNormSet.has(docSkill) ||
      [...regNormSet].some((regSkill) => regSkill.includes(docSkill) || docSkill.includes(regSkill))
    ) {
      matchedCount += 1;
    }
  }

  const displayValue = cleanedDocSkills.join(', ');

  if (matchedCount === 0) {
    return { status: 'mismatch', displayValue };
  }

  if (matchedCount === docNormList.length && matchedCount === regNormSet.size) {
    return { status: 'match', displayValue };
  }

  return { status: 'partial', displayValue };
}

export function auditExtractedAgainstRegistry(extracted, registryCert, resolvedCredentialId) {
  const regCredId = String(registryCert.credential_id || '').trim().toUpperCase();
  const docCredIdDisplay = extracted.credential_id || resolvedCredentialId || null;
  const docCredIdNorm = resolvedCredentialId || normalizeCandidateId(extracted.credential_id);

  const credentialStatus = !docCredIdNorm
    ? 'missing'
    : docCredIdNorm === regCredId
      ? 'match'
      : 'mismatch';

  const recipientStatus = compareStrictName(extracted.recipient_name, registryCert.recipient_name);
  const certificateStatus = compareDescriptiveText(
    extracted.certificate_name,
    registryCert.certificate_name
  );
  const orgStatus = compareDescriptiveText(
    extracted.issuing_organization,
    registryCert.issuing_organization
  );
  const dateComparison = compareCompletionDate(extracted, registryCert.completion_date);
  const skillsComparison = compareSkillsList(extracted.skills, registryCert.skillsList);

  const fieldAudit = [
    {
      field: 'credential_id',
      label: 'Credential ID',
      documentValue: docCredIdDisplay,
      registryValue: registryCert.credential_id,
      status: credentialStatus,
    },
    {
      field: 'recipient_name',
      label: 'Recipient Name',
      documentValue: extracted.recipient_name || null,
      registryValue: registryCert.recipient_name,
      status: recipientStatus,
    },
    {
      field: 'certificate_name',
      label: 'Certificate Title',
      documentValue: extracted.certificate_name || null,
      registryValue: registryCert.certificate_name,
      status: certificateStatus,
    },
    {
      field: 'issuing_organization',
      label: 'Issuing Organization',
      documentValue: extracted.issuing_organization || null,
      registryValue: registryCert.issuing_organization,
      status: orgStatus,
    },
    {
      field: 'completion_date',
      label: 'Completion Date',
      documentValue: dateComparison.displayValue,
      registryValue: String(registryCert.completion_date || '').slice(0, 10),
      status: dateComparison.status,
    },
    {
      field: 'skills',
      label: 'Verified Skills',
      documentValue: skillsComparison.displayValue,
      registryValue: Array.isArray(registryCert.skillsList)
        ? registryCert.skillsList.join(', ')
        : registryCert.skills,
      status: skillsComparison.status,
    },
  ];

  const coreFields = fieldAudit.slice(0, 5);
  const mismatchCount = fieldAudit.filter((item) => item.status === 'mismatch').length;
  const matchCount = fieldAudit.filter((item) => item.status === 'match').length;
  const partialCount = fieldAudit.filter((item) => item.status === 'partial').length;
  const missingCount = fieldAudit.filter(
    (item) => item.status === 'missing' || item.status === 'not_listed'
  ).length;

  let integrityStatus = 'partial_match';
  if (mismatchCount > 0) {
    integrityStatus = 'tampering_suspected';
  } else if (coreFields.every((item) => item.status === 'match')) {
    integrityStatus = 'authentic_match';
  }

  return {
    integrityStatus,
    matchCount,
    mismatchCount,
    partialCount,
    missingCount,
    fieldAudit,
  };
}
