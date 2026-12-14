import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createWorker } from 'tesseract.js';
import { extractCertificateFromDocument, isGeminiConfigured } from './geminiService.js';

const require = createRequire(import.meta.url);

const MAX_PDF_PAGES = 5;
const CREDENTIAL_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{3,31}$/;
const RESERVED_IDS = new Set(['GENERATE-ID', 'AI-STATUS', 'VERIFY-DOCUMENT', 'EXTRACT']);
const STOPWORD_IDS = new Set([
  'CERTIFICATE',
  'CERTIFIED',
  'VERIFIED',
  'VERIFICATION',
  'COMPLETION',
  'SPECIALIZATION',
  'PROFESSIONAL',
  'COURSERA',
  'ONLINE',
  'COURSE',
  'PROGRAM',
  'CREDENTIAL',
  'EDUCATION',
  'UNIVERSITY',
  'ACADEMY',
  'INSTITUTE',
  'HTTP',
  'HTTPS',
  'NONE',
  'NULL',
]);

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function createExtractionError(message, code, statusCode = 422) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  error.expose = true;
  return error;
}

function resolveLocalTesseractLangPath() {
  try {
    const pkgPath = require.resolve('@tesseract.js-data/eng/package.json');
    const pkgDir = path.dirname(pkgPath);
    for (const candidate of ['4.0.0_best_int', '4.0.0', '4.0.0_fast', '']) {
      const dir = candidate ? path.join(pkgDir, candidate) : pkgDir;
      if (
        fs.existsSync(path.join(dir, 'eng.traineddata.gz')) ||
        fs.existsSync(path.join(dir, 'eng.traineddata'))
      ) {
        return dir;
      }
    }
  } catch {
    // Fallback to default tesseract.js language resolution if optional data pkg missing
  }
  return undefined;
}

function buildIsoDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseDateFromText(text) {
  if (!text) return null;

  // 1. YYYY-MM-DD
  const isoMatch = text.match(/\b((?:19|20)\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    const iso = buildIsoDate(
      Number.parseInt(isoMatch[1], 10),
      Number.parseInt(isoMatch[2], 10),
      Number.parseInt(isoMatch[3], 10)
    );
    if (iso) return { iso, raw: isoMatch[0] };
  }

  // 2. Month DD, YYYY or Mon. DD, YYYY (e.g., Mar 15, 2026 / March 15, 2026)
  const monthFirstRegex =
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+((?:19|20)\d{2})\b/i;
  const monthFirstMatch = text.match(monthFirstRegex);
  if (monthFirstMatch) {
    const month = MONTHS[monthFirstMatch[1].toLowerCase()];
    const day = Number.parseInt(monthFirstMatch[2], 10);
    const year = Number.parseInt(monthFirstMatch[3], 10);
    const iso = buildIsoDate(year, month, day);
    if (iso) return { iso, raw: monthFirstMatch[0] };
  }

  // 3. DD Month YYYY (e.g., 15 March 2026)
  const dayFirstRegex =
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?\s+((?:19|20)\d{2})\b/i;
  const dayFirstMatch = text.match(dayFirstRegex);
  if (dayFirstMatch) {
    const day = Number.parseInt(dayFirstMatch[1], 10);
    const month = MONTHS[dayFirstMatch[2].toLowerCase()];
    const year = Number.parseInt(dayFirstMatch[3], 10);
    const iso = buildIsoDate(year, month, day);
    if (iso) return { iso, raw: dayFirstMatch[0] };
  }

  // 4. MM/DD/YYYY or DD/MM/YYYY
  const numericMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-]((?:19|20)\d{2})\b/);
  if (numericMatch) {
    const first = Number.parseInt(numericMatch[1], 10);
    const second = Number.parseInt(numericMatch[2], 10);
    const year = Number.parseInt(numericMatch[3], 10);
    let month = first;
    let day = second;
    if (first > 12 && second <= 12) {
      day = first;
      month = second;
    }
    const iso = buildIsoDate(year, month, day);
    if (iso) return { iso, raw: numericMatch[0] };
  }

  return null;
}

function cleanLine(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeCredentialCandidate(raw) {
  if (typeof raw !== 'string') return null;
  let candidate = raw
    .trim()
    .replace(/^[#:\s]+/, '')
    .replace(/[.,;)\]]+$/, '')
    .toUpperCase();

  // Compact spaces around hyphens (e.g., "CV - 2026 - 00101")
  if (!CREDENTIAL_ID_REGEX.test(candidate)) {
    candidate = candidate.replace(/\s*-\s*/g, '-');
  }

  if (!CREDENTIAL_ID_REGEX.test(candidate)) return null;
  if (RESERVED_IDS.has(candidate) || STOPWORD_IDS.has(candidate)) return null;
  // Require at least one digit or hyphen/underscore to avoid catching ordinary English words
  if (!/[\d_-]/.test(candidate)) return null;

  return candidate;
}

function extractUrls(rawText, annotationUrls = []) {
  const found = new Set();

  for (const url of annotationUrls) {
    const cleaned = cleanLine(url).replace(/[.,;)]+$/, '');
    if (/^https?:\/\//i.test(cleaned)) {
      found.add(cleaned);
    }
  }

  const httpMatches = rawText.match(/https?:\/\/[^\s<>)"']+/gi) || [];
  for (const match of httpMatches) {
    found.add(match.replace(/[.,;)]+$/, ''));
  }

  const bareVerifyMatches =
    rawText.match(
      /\b(?:www\.)?(?:coursera\.org|udemy\.com|edx\.org|credly\.com|ude\.my|verify\.[a-z0-9.-]+)\/[^\s<>)"']+/gi
    ) || [];
  for (const match of bareVerifyMatches) {
    const cleaned = match.replace(/[.,;)]+$/, '');
    found.add(/^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`);
  }

  const allUrls = [...found];
  const preferred =
    allUrls.find((u) => /\/(verify|certificate|credential|accomplishments|badge)/i.test(u)) ||
    allUrls[0] ||
    null;

  return { allUrls, preferred };
}

function extractCredentialId(rawText, lines, urls) {
  // 1. Explicit labeled credential/certificate ID
  const labelPatterns = [
    /(?:credential|certificate|verification|license|licence|badge|serial|reference)\s*(?:id|no\.?|number|code|#)\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9_\s-]{3,34})/i,
    /\bcert(?:ificate)?\s*#\s*([A-Za-z0-9][A-Za-z0-9_-]{3,31})/i,
  ];

  for (const line of lines) {
    for (const pattern of labelPatterns) {
      const m = line.match(pattern);
      if (m?.[1]) {
        const token = m[1].trim().split(/\s+/)[0];
        const candidate = sanitizeCredentialCandidate(token) || sanitizeCredentialCandidate(m[1]);
        if (candidate) return candidate;
      }
    }
  }

  // 2. CertVerify standard format CV-YYYY-XXXXX
  const cvMatch = rawText.match(/\bCV-\d{4}-[A-Za-z0-9]{4,16}\b/i);
  if (cvMatch?.[0]) {
    const candidate = sanitizeCredentialCandidate(cvMatch[0]);
    if (candidate) return candidate;
  }

  // 3. Udemy UC-... pattern
  const ucMatch = rawText.match(/\bUC-[A-Za-z0-9-]{6,28}\b/i);
  if (ucMatch?.[0]) {
    const candidate = sanitizeCredentialCandidate(ucMatch[0]);
    if (candidate) return candidate;
  }

  // 4. Extract trailing credential code from verification URLs (e.g., coursera.org/verify/9X8K7M6P5Q4R)
  for (const url of urls) {
    const urlPatterns = [
      /\/verify\/(?:specialization\/|professional-cert\/)?([A-Za-z0-9][A-Za-z0-9_-]{3,31})(?:[/?#]|$)/i,
      /\/accomplishments\/(?:verify|certificate|specialization|professional-cert)\/([A-Za-z0-9][A-Za-z0-9_-]{3,31})(?:[/?#]|$)/i,
      /\/certificates?\/([A-Za-z0-9][A-Za-z0-9_-]{3,31})(?:[/?#]|$)/i,
      /\/credentials?\/([A-Za-z0-9][A-Za-z0-9_-]{3,31})(?:[/?#]|$)/i,
    ];
    for (const pattern of urlPatterns) {
      const m = url.match(pattern);
      if (m?.[1]) {
        const candidate = sanitizeCredentialCandidate(m[1]);
        if (candidate) return candidate;
      }
    }
  }

  return null;
}

function isBoilerplateHeader(line) {
  const lower = line.toLowerCase();
  return (
    /^(?:course\s+certificate|certificate\s+of\s+(?:completion|achievement|participation|excellence)|professional\s+certificate|specialization\s+certificate|verified\s+certificate|certificate\s+verified|certverify|independent\s+credential|status:|this\s+is\s+to\s+certify|this\s+certifies\s+that|proudly\s+presented\s+to|presented\s+to|awarded\s+to|coursera|edx|udemy|linkedin\s+learning)$/i.test(
      lower
    ) ||
    lower.startsWith('verify at') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('verified on') ||
    lower.startsWith('generated by') ||
    lower.includes('has confirmed the identity') ||
    lower.includes('demonstration record')
  );
}

function looksLikePersonName(line) {
  const cleaned = cleanLine(line);
  if (!cleaned || cleaned.length < 3 || cleaned.length > 70) return false;
  if (isBoilerplateHeader(cleaned)) return false;
  if (/\d/.test(cleaned)) return false;
  if (/[/:@#]|https?:/i.test(cleaned)) return false;
  if (parseDateFromText(cleaned)) return false;
  if (
    /\b(?:certificate|course|specialization|diploma|university|institute|academy|college|organization|completion|verified|authorized|offered|credit|skills|description|instructor|professor|director|president|dean|ceo|founder)\b/i.test(
      cleaned
    )
  ) {
    return false;
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 5) return false;

  return words.every((word) => /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'’.-]*$/.test(word));
}

function extractCompletionDate(lines, rawText) {
  // Priority 1: Explicitly labeled completion/issue/award date (ignore "Verified On" / "Verification Date")
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/verified\s+on|verification\s+date/i.test(line)) continue;

    const labelMatch = line.match(
      /(?:completion\s+date|date\s+of\s+completion|completed\s+on|issued\s+on|issue\s+date|awarded\s+on|earned\s+on|date\s+issued|date)\s*[:\-]?\s*(.*)$/i
    );
    if (labelMatch) {
      const inlineDate = parseDateFromText(labelMatch[1]);
      if (inlineDate) return inlineDate;
      if (lines[i + 1]) {
        const nextLineDate = parseDateFromText(lines[i + 1]);
        if (nextLineDate) return nextLineDate;
      }
    }
  }

  // Priority 2: Standalone date lines (typical Coursera layout has "Mar 15, 2026" on its own line)
  for (const line of lines) {
    if (/verified\s+on|verification\s+date|generated\s+by/i.test(line)) continue;
    if (line.length <= 35) {
      const parsed = parseDateFromText(line);
      if (parsed) return parsed;
    }
  }

  // Priority 3: Any date in text excluding verification timestamp lines
  const filteredText = lines
    .filter((l) => !/verified\s+on|verification\s+date/i.test(l))
    .join('\n');
  return parseDateFromText(filteredText) || parseDateFromText(rawText);
}

function extractRecipientName(lines, linesWithMeta, rawText) {
  // 1. Explicit label on same or next line
  const explicitPatterns = [
    /^(?:recipient(?:\s+name)?|student(?:\s+name)?|learner(?:\s+name)?|awarded\s+to|presented\s+to|earned\s+by|issued\s+to)\s*[:\-]?\s*(.*)$/i,
  ];
  for (let i = 0; i < lines.length; i += 1) {
    for (const pattern of explicitPatterns) {
      const m = lines[i].match(pattern);
      if (m) {
        const inline = cleanLine(m[1]);
        if (inline && inline.length >= 2 && inline.length <= 120 && !isBoilerplateHeader(inline)) {
          return inline;
        }
        const next = lines[i + 1];
        if (next && looksLikePersonName(next)) {
          return next;
        }
      }
    }
  }

  // 2. Inline certification statement: "This certifies that Jane Doe has successfully completed..."
  const inlineStmt = rawText.match(
    /(?:this\s+(?:is\s+to\s+)?certif(?:y|ies)\s+that|hereby\s+certif(?:y|ies)\s+that)\s+([A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'’.\-\s]{2,70}?)\s+(?:has\s+|successfully\s+|completed\b|earned\b)/i
  );
  if (inlineStmt?.[1]) {
    const candidate = cleanLine(inlineStmt[1]);
    if (looksLikePersonName(candidate)) return candidate;
  }

  // 3. Structural Coursera/MOOC pattern: Name sits right above "has successfully completed"
  const completionTriggerIdx = lines.findIndex((l) =>
    /\b(?:has\s+successfully\s+completed|successfully\s+completed|has\s+completed|for\s+successfully\s+completing|has\s+earned|is\s+hereby\s+awarded)\b/i.test(
      l
    )
  );
  if (completionTriggerIdx > 0) {
    // Check if name is on the same line right before "has successfully completed"
    const sameLineMatch = lines[completionTriggerIdx].match(
      /^(.+?)\s+(?:has\s+successfully\s+completed|successfully\s+completed|has\s+completed)\b/i
    );
    if (sameLineMatch?.[1] && looksLikePersonName(sameLineMatch[1])) {
      return cleanLine(sameLineMatch[1]);
    }

    for (let back = 1; back <= 3 && completionTriggerIdx - back >= 0; back += 1) {
      const candidate = lines[completionTriggerIdx - back];
      if (looksLikePersonName(candidate)) {
        return candidate;
      }
    }
  }

  // 4. PDF font-size heuristic fallback (prominent person name)
  if (Array.isArray(linesWithMeta) && linesWithMeta.length > 0) {
    const sortedBySize = [...linesWithMeta]
      .filter((item) => item.fontSize && looksLikePersonName(item.text))
      .sort((a, b) => b.fontSize - a.fontSize);
    if (sortedBySize[0]) {
      return cleanLine(sortedBySize[0].text);
    }
  }

  return null;
}

function isCourseBoundaryLine(line) {
  const lower = line.toLowerCase();
  return (
    /^(?:an?\s+online\b|online\s+non-credit|non-credit\s+course|authorized\s+by|offered\s+(?:by|through)|issued\s+by|provided\s+by|presented\s+by|verify\s+at|recipient\s+name|issuing\s+organization|credential\s+id|completion\s+date|verified\s+skills|skills\b|description\b)/i.test(
      lower
    ) ||
    /\b(?:professor|instructor|lecturer|director|president|chancellor|dean|chief\s+executive|founder|co-founder|head\s+of)\b/i.test(
      lower
    ) ||
    Boolean(parseDateFromText(line) && line.length <= 30) ||
    /https?:\/\//i.test(line)
  );
}

function extractCertificateName(lines, linesWithMeta, recipientName) {
  // 1. Explicit label
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(
      /^(?:certificate\s*(?:title|name)|course\s*(?:title|name)|program\s*(?:title|name)|specialization\s*(?:title|name)|issued\s+certificate)\s*[:\-]?\s*(.*)$/i
    );
    if (m) {
      const inline = cleanLine(m[1]);
      if (inline && inline.length >= 3 && !isBoilerplateHeader(inline)) return inline;
      if (lines[i + 1] && !isBoilerplateHeader(lines[i + 1]) && !isCourseBoundaryLine(lines[i + 1])) {
        return lines[i + 1];
      }
    }
  }

  // 2. Structural pattern: right after "has successfully completed" (Coursera, edX, generic)
  const triggerIdx = lines.findIndex((l) =>
    /\b(?:has\s+successfully\s+completed|successfully\s+completed|has\s+completed|for\s+successfully\s+completing|in\s+recognition\s+of\s+completing|completed\s+the\s+(?:course|program|specialization))\b/i.test(
      l
    )
  );
  if (triggerIdx !== -1) {
    const afterInline = lines[triggerIdx].match(
      /(?:has\s+successfully\s+completed|successfully\s+completed|has\s+completed|for\s+successfully\s+completing)\s+(?:the\s+(?:course|program|specialization)\s+)?(.+)$/i
    );
    if (afterInline?.[1]) {
      const cleanedInline = cleanLine(afterInline[1])
        .replace(/\b(?:an\s+online\s+non-credit.*|authorized\s+by.*|offered\s+(?:by|through).*)$/i, '')
        .replace(/[.,;:\s]+$/, '');
      if (cleanedInline.length >= 3 && !isBoilerplateHeader(cleanedInline)) {
        return cleanedInline;
      }
    }

    const titleParts = [];
    const firstTitleMeta = linesWithMeta?.find((m) => m.lineIndex === triggerIdx + 1);
    for (let j = triggerIdx + 1; j < Math.min(lines.length, triggerIdx + 4); j += 1) {
      const candidate = lines[j];
      if (!candidate || isCourseBoundaryLine(candidate) || isBoilerplateHeader(candidate)) {
        break;
      }
      if (recipientName && candidate.toLowerCase() === recipientName.toLowerCase()) {
        break;
      }
      // Stop if PDF font size drops noticeably after first title line
      if (titleParts.length > 0 && firstTitleMeta?.fontSize) {
        const curMeta = linesWithMeta?.find((m) => m.lineIndex === j);
        if (curMeta?.fontSize && curMeta.fontSize < firstTitleMeta.fontSize * 0.8) {
          break;
        }
      }
      titleParts.push(candidate);
      if (titleParts.length === 2) break;
    }

    if (titleParts.length > 0) {
      return cleanLine(titleParts.join(' '));
    }
  }

  // 3. CertVerify verification report layout: prominent title between Verified On and RECIPIENT NAME
  const recipientLabelIdx = lines.findIndex((l) => /^recipient\s+name\b/i.test(l));
  if (recipientLabelIdx > 0) {
    for (let back = 1; back <= 3 && recipientLabelIdx - back >= 0; back += 1) {
      const candidate = lines[recipientLabelIdx - back];
      if (
        candidate &&
        candidate.length >= 5 &&
        !isBoilerplateHeader(candidate) &&
        !/^status:/i.test(candidate) &&
        !/^verified\s+on/i.test(candidate)
      ) {
        return candidate;
      }
    }
  }

  // 4. Fallback: Largest non-name, non-boilerplate PDF line
  if (Array.isArray(linesWithMeta) && linesWithMeta.length > 0) {
    const candidate = [...linesWithMeta]
      .filter((item) => {
        const text = cleanLine(item.text);
        if (!text || text.length < 5 || text.length > 180) return false;
        if (isBoilerplateHeader(text) || isCourseBoundaryLine(text)) return false;
        if (recipientName && text.toLowerCase() === recipientName.toLowerCase()) return false;
        return true;
      })
      .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];

    if (candidate) return cleanLine(candidate.text);
  }

  return null;
}

function cleanOrgName(raw) {
  return cleanLine(raw)
    .replace(/\s+and\s+offered\s+through\s+.*$/i, '')
    .replace(/\s+in\s+partnership\s+with\s+.*$/i, '')
    .replace(/[.,;:\s]+$/, '')
    .trim();
}

function extractIssuingOrganization(lines, rawText, certificateName, recipientName) {
  // 1. Explicit label
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(
      /^(?:issuing\s+organization|issued\s+by|issuing\s+institution|organization|institution|provider|accredited\s+by)\s*[:\-]?\s*(.*)$/i
    );
    if (m) {
      const inline = cleanOrgName(m[1]);
      if (inline.length >= 2 && inline.length <= 160) return inline;
      if (lines[i + 1] && !isBoilerplateHeader(lines[i + 1])) {
        const nextOrg = cleanOrgName(lines[i + 1]);
        if (nextOrg.length >= 2 && nextOrg.length <= 160) return nextOrg;
      }
    }
  }

  // 2. Contextual MOOC / certificate phrasing (e.g., "authorized by University of Michigan and offered through Coursera")
  const contextualPatterns = [
    /\bauthorized\s+by\s+([A-Za-z0-9\u00C0-\u024F&'’.,\-\s]{2,120}?)(?:\s+and\s+offered\s+through|\s+through\s+|\s+on\s+coursera|\.\s|[;\n]|$)/i,
    /\boffered\s+by\s+([A-Za-z0-9\u00C0-\u024F&'’.,\-\s]{2,120}?)(?:\s+through\s+|\s+on\s+|\.\s|[;\n]|$)/i,
    /\bissued\s+by\s+([A-Za-z0-9\u00C0-\u024F&'’.,\-\s]{2,120}?)(?:\.\s|[;\n]|$)/i,
    /\bpresented\s+by\s+([A-Za-z0-9\u00C0-\u024F&'’.,\-\s]{2,120}?)(?:\.\s|[;\n]|$)/i,
    /\boffered\s+through\s+([A-Za-z0-9\u00C0-\u024F&'’.,\-\s]{2,80}?)(?:\.\s|[;\n]|$)/i,
  ];
  for (const pattern of contextualPatterns) {
    const m = rawText.match(pattern);
    if (m?.[1]) {
      const cleaned = cleanOrgName(m[1]);
      if (cleaned.length >= 2 && cleaned.length <= 150) {
        return cleaned;
      }
    }
  }

  // 3. Institutional keyword line scan
  const orgKeywordRegex =
    /\b(?:University|Institute|Academy|College|School\s+of|Foundation|Guild|Collective|Polytechnic|Laboratory|Labs|Corporation|Council|Association|DeepLearning\.AI|Coursera|edX|Udemy|Google|IBM|Microsoft|Meta|Amazon\s+Web\s+Services)\b/i;

  for (const line of lines) {
    if (line.length < 3 || line.length > 100) continue;
    if (certificateName && line.toLowerCase() === certificateName.toLowerCase()) continue;
    if (recipientName && line.toLowerCase() === recipientName.toLowerCase()) continue;
    if (
      /has\s+confirmed\s+the\s+identity|verify\s+at|https?:\/\/|independent\s+educational|generated\s+by|demonstration\s+data/i.test(
        line
      )
    ) {
      continue;
    }
    if (orgKeywordRegex.test(line)) {
      const cleaned = cleanOrgName(line);
      if (cleaned.length >= 2) return cleaned;
    }
  }

  return null;
}

function extractSkills(lines) {
  const headingRegex =
    /^(?:verified\s+skills(?:\s*&\s*competencies)?|skills(?:\s+gained|\s+covered|\s+learned|\s+acquired)?|key\s+skills|competencies|topics\s+covered)\s*[:\-]?\s*(.*)$/i;
  const stopRegex =
    /^(?:credential\s+description|course\s+description|description|summary|about|verify\s+at|verification\s+url|demonstration\s+record|generated\s+by|credential\s+id|completion\s+date)/i;

  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(headingRegex);
    if (!m) continue;

    const collected = [];
    if (cleanLine(m[1])) collected.push(cleanLine(m[1]));

    for (let j = i + 1; j < Math.min(lines.length, i + 6); j += 1) {
      const next = lines[j];
      if (!next || stopRegex.test(next)) break;
      collected.push(next);
    }

    const rawSkills = collected.join(', ');
    const list = rawSkills
      .split(/[,|•·;]+/)
      .map((s) => s.replace(/^[-*]\s*/, '').trim())
      .filter((s) => s.length >= 2 && s.length <= 60);

    const unique = [...new Set(list)];
    if (unique.length > 0) {
      return unique.join(', ').slice(0, 1000);
    }
  }

  return null;
}

function extractDescription(lines, rawText) {
  const headingRegex =
    /^(?:credential\s+description|course\s+description|description(?:\s*&\s*scope)?|program\s+description|summary|about\s+this\s+certificate)\s*[:\-]?\s*(.*)$/i;
  const stopRegex =
    /^(?:verified\s+skills|skills\b|verification\s+url|verify\s+at|demonstration\s+record|generated\s+by|credential\s+id)/i;

  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(headingRegex);
    if (!m) continue;

    const parts = [];
    if (cleanLine(m[1])) parts.push(cleanLine(m[1]));

    for (let j = i + 1; j < Math.min(lines.length, i + 10); j += 1) {
      const next = lines[j];
      if (!next || stopRegex.test(next)) break;
      parts.push(next);
    }

    const joined = cleanLine(parts.join(' '));
    if (joined.length >= 10) {
      return joined.slice(0, 3000);
    }
  }

  // Fallback: factual non-credit / authorization statement printed on certificate (e.g., Coursera)
  const clauseMatch = rawText.match(
    /(an?\s+online\s+(?:non-credit\s+)?(?:course|specialization|professional\s+certificate|program)[^\n]{10,260}?)(?:\.\s|\.$|\n|$)/i
  );
  if (clauseMatch?.[1]) {
    const sentence = cleanLine(clauseMatch[1]);
    return (sentence.charAt(0).toUpperCase() + sentence.slice(1)).slice(0, 3000);
  }

  return null;
}

export function parseCertificateText({ rawText, linesWithMeta = [], annotationUrls = [] }) {
  const normalizedLines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  const indexedMeta =
    linesWithMeta.length > 0
      ? linesWithMeta
      : normalizedLines.map((text, lineIndex) => ({ text, lineIndex, fontSize: null }));

  const { allUrls, preferred: detectedVerificationUrl } = extractUrls(rawText, annotationUrls);
  const credentialId = extractCredentialId(rawText, normalizedLines, allUrls);
  const dateResult = extractCompletionDate(normalizedLines, rawText);
  const recipientName = extractRecipientName(normalizedLines, indexedMeta, rawText);
  const certificateName = extractCertificateName(normalizedLines, indexedMeta, recipientName);
  const issuingOrganization = extractIssuingOrganization(
    normalizedLines,
    rawText,
    certificateName,
    recipientName
  );
  const skills = extractSkills(normalizedLines);
  const description = extractDescription(normalizedLines, rawText);

  return {
    credential_id: credentialId,
    recipient_name: recipientName,
    certificate_name: certificateName,
    issuing_organization: issuingOrganization,
    completion_date: dateResult?.iso || null,
    completion_date_raw: dateResult?.raw || null,
    skills,
    description,
    detected_verification_url: detectedVerificationUrl,
  };
}

async function extractFromPdfBuffer(buffer) {
  let loadingTask;
  let pdfDoc;
  try {
    loadingTask = getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
      verbosity: 0,
    });
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    if (loadingTask && typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy().catch(() => {});
    }
    console.error('[CertVerify PDF Parse Error]', err?.message || err);
    throw createExtractionError(
      'Unable to read the uploaded PDF. The file may be corrupted, encrypted, or invalid. You can try another file or enter details manually below.',
      'CORRUPTED_PDF',
      422
    );
  }

  try {
    const pageLimit = Math.min(pdfDoc.numPages, MAX_PDF_PAGES);
    const allLinesWithMeta = [];
    const annotationUrls = [];

    for (let pageNum = 1; pageNum <= pageLimit; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      const rowBuckets = new Map();
      for (const item of textContent.items) {
        if (typeof item?.str !== 'string' || !item.str.trim()) continue;
        const x = item.transform?.[4] ?? 0;
        const y = item.transform?.[5] ?? 0;
        const fontSize = Math.hypot(item.transform?.[0] ?? 0, item.transform?.[1] ?? 0) || Math.abs(item.transform?.[3] ?? 0);
        const yKey = Math.round(y / 3);

        if (!rowBuckets.has(yKey)) {
          rowBuckets.set(yKey, []);
        }
        rowBuckets.get(yKey).push({ x, text: item.str, fontSize });
      }

      const sortedKeys = [...rowBuckets.keys()].sort((a, b) => b - a);
      for (const key of sortedKeys) {
        const items = rowBuckets.get(key).sort((a, b) => a.x - b.x);
        const lineText = cleanLine(items.map((i) => i.text).join(' '));
        if (!lineText) continue;
        const maxFontSize = Math.max(...items.map((i) => i.fontSize || 0));
        allLinesWithMeta.push({
          text: lineText,
          lineIndex: allLinesWithMeta.length,
          fontSize: maxFontSize,
        });
      }

      try {
        const annotations = await page.getAnnotations();
        for (const ann of annotations) {
          if (typeof ann?.url === 'string' && ann.url.trim()) {
            annotationUrls.push(ann.url.trim());
          } else if (typeof ann?.unsafeUrl === 'string' && ann.unsafeUrl.trim()) {
            annotationUrls.push(ann.unsafeUrl.trim());
          }
        }
      } catch {
        // Ignore annotation read errors on unconventional PDFs
      }
    }

    const rawText = allLinesWithMeta.map((l) => l.text).join('\n');
    return {
      rawText,
      linesWithMeta: allLinesWithMeta,
      annotationUrls,
      pageCount: pdfDoc.numPages,
    };
  } finally {
    if (pdfDoc && typeof pdfDoc.destroy === 'function') {
      await pdfDoc.destroy().catch(() => {});
    } else if (loadingTask && typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy().catch(() => {});
    }
  }
}

async function extractFromImageBuffer(buffer) {
  const langPath = resolveLocalTesseractLangPath();
  let worker;

  try {
    const workerOptions = {
      logger: () => {},
      cacheMethod: 'none',
    };
    if (langPath) {
      workerOptions.langPath = langPath;
    }

    worker = await createWorker('eng', 1, workerOptions);
    const result = await worker.recognize(buffer);
    const rawText = result?.data?.text || '';
    const confidence =
      typeof result?.data?.confidence === 'number' ? Math.round(result.data.confidence) : null;

    return { rawText, confidence };
  } catch (err) {
    console.error('[CertVerify OCR Error]', err?.message || err);
    throw createExtractionError(
      'Unable to process the uploaded image with OCR. The image may be corrupted or unsupported. Please try a clearer PNG/JPG image or enter details manually.',
      'CORRUPTED_IMAGE',
      422
    );
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

export async function extractCertificateData({ buffer, mimeType, fileName }) {
  const isPdf = mimeType === 'application/pdf';
  const warnings = [];
  let extractionMethod = isPdf ? 'pdf-text' : 'image-ocr';
  let ocrConfidence = null;
  let parsed = null;
  let rawTextLength = 0;

  if (isPdf) {
    const pdfResult = await extractFromPdfBuffer(buffer);
    rawTextLength = pdfResult.rawText.replace(/\s+/g, '').length;

    if (rawTextLength >= 15) {
      parsed = parseCertificateText(pdfResult);
    } else if (isGeminiConfigured()) {
      // Fallback to Gemini multimodal for scanned image-only PDFs when a valid API key is set
      try {
        const ai = await extractCertificateFromDocument({ buffer, mimeType, fileName });
        extractionMethod = 'gemini-ai';
        parsed = {
          credential_id: sanitizeCredentialCandidate(ai.credential_id || ''),
          recipient_name: ai.recipient_name,
          certificate_name: ai.certificate_name,
          issuing_organization: ai.issuing_organization,
          completion_date: ai.completion_date,
          completion_date_raw: ai.completion_date_raw,
          skills: Array.isArray(ai.skills) && ai.skills.length > 0 ? ai.skills.join(', ') : null,
          description: ai.summary_notes || null,
          detected_verification_url: ai.verification_url || null,
        };
      } catch {
        throw createExtractionError(
          'No selectable text was found in this PDF (it may be a scanned image). Please upload a PNG or JPG screenshot of the certificate for OCR, or enter details manually below.',
          'NO_READABLE_TEXT',
          422
        );
      }
    } else {
      throw createExtractionError(
        'No selectable text was found in this PDF (it may be a scanned image). Please upload a PNG or JPG screenshot of the certificate for OCR, or enter details manually below.',
        'NO_READABLE_TEXT',
        422
      );
    }
  } else {
    const ocrResult = await extractFromImageBuffer(buffer);
    ocrConfidence = ocrResult.confidence;
    rawTextLength = ocrResult.rawText.replace(/\s+/g, '').length;

    if (rawTextLength < 12) {
      throw createExtractionError(
        'No readable text could be detected in the uploaded image. Please try a higher-resolution certificate image or enter details manually below.',
        'NO_READABLE_TEXT',
        422
      );
    }

    if (typeof ocrConfidence === 'number' && ocrConfidence < 55) {
      warnings.push(
        `Low OCR text quality detected (${ocrConfidence}% confidence). Please review and correct the extracted fields carefully before saving.`
      );
    }

    parsed = parseCertificateText({ rawText: ocrResult.rawText });
  }

  return {
    extracted: parsed,
    extractionMethod,
    ocrConfidence,
    warnings,
  };
}
