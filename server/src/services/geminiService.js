import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let cachedClient = null;
let cachedApiKey = null;

function getGeminiClient() {
  if (!env.gemini.apiKey) {
    const error = new Error(
      'AI document verification is not configured on this server. Set GEMINI_API_KEY in server/.env to enable Gemini scanning.'
    );
    error.statusCode = 503;
    error.code = 'GEMINI_NOT_CONFIGURED';
    error.expose = true;
    throw error;
  }

  if (!cachedClient || cachedApiKey !== env.gemini.apiKey) {
    cachedClient = new GoogleGenAI({ apiKey: env.gemini.apiKey });
    cachedApiKey = env.gemini.apiKey;
  }

  return cachedClient;
}

export function isGeminiConfigured() {
  return Boolean(env.gemini.apiKey);
}

const CERTIFICATE_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    is_certificate_document: {
      type: 'boolean',
      description:
        'True if the uploaded image or PDF depicts a certificate, diploma, credential badge, transcript, or certificate verification report; false otherwise.',
    },
    credential_id: {
      type: ['string', 'null'],
      description:
        'The unique credential or certificate ID printed on the document (for example CV-2026-00101), or null if not shown.',
    },
    recipient_name: {
      type: ['string', 'null'],
      description: 'Full name of the certificate recipient printed on the document, or null.',
    },
    certificate_name: {
      type: ['string', 'null'],
      description: 'Title of the certificate, course, or program printed on the document, or null.',
    },
    issuing_organization: {
      type: ['string', 'null'],
      description: 'Name of the organization, academy, or institution issuing the certificate, or null.',
    },
    completion_date: {
      type: ['string', 'null'],
      description:
        'Completion or issue date normalized to YYYY-MM-DD when day, month, and year are clearly shown; otherwise null.',
    },
    completion_date_raw: {
      type: ['string', 'null'],
      description: 'Exact literal date string as printed on the document, or null.',
    },
    verification_url: {
      type: ['string', 'null'],
      description: 'Verification URL printed on the document if visible, or null.',
    },
    skills: {
      type: 'array',
      items: { type: 'string' },
      description: 'List of verified skills or competencies explicitly listed on the document.',
    },
    summary_notes: {
      type: 'string',
      description:
        'Concise 1-2 sentence factual observation of the document content, legibility, and visible credential metadata.',
    },
  },
  required: [
    'is_certificate_document',
    'credential_id',
    'recipient_name',
    'certificate_name',
    'issuing_organization',
    'completion_date',
    'completion_date_raw',
    'verification_url',
    'skills',
    'summary_notes',
  ],
  additionalProperties: false,
};

function extractTextFromInteraction(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }

  if (Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
      const step = interaction.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const text = step.content
          .filter((part) => part?.type === 'text' && typeof part.text === 'string')
          .map((part) => part.text)
          .join('');
        if (text.trim()) return text.trim();
      }
    }
  }

  return '';
}

function parseJsonResponse(rawText) {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  return JSON.parse(cleaned);
}

function normalizeNullableString(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export async function extractCertificateFromDocument({ buffer, mimeType, fileName }) {
  const client = getGeminiClient();
  const base64Data = buffer.toString('base64');
  const isPdf = mimeType === 'application/pdf';

  const mediaBlock = isPdf
    ? {
        type: 'document',
        data: base64Data,
        mime_type: 'application/pdf',
      }
    : {
        type: 'image',
        data: base64Data,
        mime_type: mimeType,
      };

  let interaction;
  try {
    interaction = await client.interactions.create({
      model: env.gemini.model,
      store: false,
      system_instruction: [
        'You are an impartial, high-precision credential parser for CertVerify.',
        'Read only text and fields visibly present inside the uploaded certificate image or PDF.',
        'Never invent, extrapolate, or autocorrect names, IDs, organizations, or dates that are not visibly printed.',
        'Preserve exact spelling of names and IDs as shown in the document so tampering or mismatches can be detected accurately.',
        'For completion_date, convert to YYYY-MM-DD only when the full calendar date is printed; keep the exact printed date string in completion_date_raw.',
      ].join(' '),
      input: [
        {
          type: 'text',
          text: `Inspect the attached file (${fileName || 'uploaded-certificate'}) and extract the credential fields using the required JSON schema.`,
        },
        mediaBlock,
      ],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CERTIFICATE_EXTRACTION_SCHEMA,
      },
    });
  } catch (apiError) {
    console.error('[CertVerify Gemini API Error]', apiError?.message || apiError);
    const error = new Error(
      'Unable to analyze the uploaded document with Gemini AI right now. Verify GEMINI_API_KEY and network connectivity, then try again.'
    );
    error.statusCode = 502;
    error.code = 'GEMINI_UPSTREAM_ERROR';
    error.expose = true;
    throw error;
  }

  const rawOutput = extractTextFromInteraction(interaction);
  if (!rawOutput) {
    const error = new Error('Gemini AI returned an empty response for the uploaded document.');
    error.statusCode = 502;
    error.code = 'GEMINI_EMPTY_RESPONSE';
    error.expose = true;
    throw error;
  }

  let parsed;
  try {
    parsed = parseJsonResponse(rawOutput);
  } catch {
    console.error('[CertVerify Gemini Parse Error] Could not parse structured JSON output.');
    const error = new Error('Gemini AI returned an unreadable structured response. Please retry.');
    error.statusCode = 502;
    error.code = 'GEMINI_INVALID_JSON';
    error.expose = true;
    throw error;
  }

  return {
    is_certificate_document: Boolean(parsed?.is_certificate_document),
    credential_id: normalizeNullableString(parsed?.credential_id),
    recipient_name: normalizeNullableString(parsed?.recipient_name),
    certificate_name: normalizeNullableString(parsed?.certificate_name),
    issuing_organization: normalizeNullableString(parsed?.issuing_organization),
    completion_date: normalizeNullableString(parsed?.completion_date),
    completion_date_raw: normalizeNullableString(parsed?.completion_date_raw),
    verification_url: normalizeNullableString(parsed?.verification_url),
    skills: Array.isArray(parsed?.skills)
      ? parsed.skills.map((s) => String(s || '').trim()).filter(Boolean)
      : [],
    summary_notes:
      normalizeNullableString(parsed?.summary_notes) ||
      'Document analyzed via Gemini multimodal extraction.',
  };
}
