import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { extractCertificateData } from '../services/certificateExtractor.js';
import {
  extractCertificateFromDocument,
  isGeminiConfigured,
} from '../services/geminiService.js';
import {
  MAX_DOCUMENT_BYTES,
  SUPPORTED_DOCUMENT_MIME_TYPES,
  auditExtractedAgainstRegistry,
  detectDocumentMimeType,
  resolveCandidateCredentialId,
} from '../utils/documentAudit.js';
import { generateUniqueCredentialId } from '../utils/generateCredentialId.js';

function buildVerificationUrl(credentialId) {
  return `${env.primaryFrontendUrl}/verify/${encodeURIComponent(credentialId)}`;
}

function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function normalizeSkills(skills) {
  const list = Array.isArray(skills)
    ? skills.map((s) => String(s).trim()).filter(Boolean)
    : String(skills)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  return list.join(', ');
}

function formatCertificateRow(row) {
  return {
    ...row,
    is_demo_data: Boolean(row.is_demo_data),
    skillsList: row.skills
      ? row.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
  };
}

export async function verifyCertificateByCredentialId(req, res, next) {
  try {
    const rawCredentialId = req.params.credentialId.trim();
    const normalizedId = rawCredentialId.toUpperCase();

    const [rows] = await pool.query(
      `SELECT
        id,
        credential_id,
        recipient_name,
        certificate_name,
        issuing_organization,
        completion_date,
        skills,
        description,
        verification_url,
        is_demo_data,
        created_at,
        updated_at
       FROM certificates
       WHERE UPPER(credential_id) = ?
       LIMIT 1`,
      [normalizedId]
    );

    const checkedAt = new Date().toISOString();

    if (rows.length === 0) {
      await pool.query(
        'INSERT INTO verification_logs (certificate_id, queried_credential_id, status) VALUES (NULL, ?, ?)',
        [rawCredentialId, 'not_found']
      );

      return res.status(404).json({
        success: false,
        verified: false,
        message: `Certificate Not Found. Credential ID "${rawCredentialId}" could not be verified.`,
        queriedCredentialId: rawCredentialId,
        checkedAt,
      });
    }

    const certificate = formatCertificateRow(rows[0]);

    await pool.query(
      'INSERT INTO verification_logs (certificate_id, queried_credential_id, status) VALUES (?, ?, ?)',
      [certificate.id, certificate.credential_id, 'verified']
    );

    return res.status(200).json({
      success: true,
      verified: true,
      verifiedAt: checkedAt,
      certificate,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAiVerificationStatus(req, res) {
  return res.status(200).json({
    success: true,
    configured: isGeminiConfigured(),
    model: env.gemini.model,
    maxFileSizeBytes: MAX_DOCUMENT_BYTES,
    supportedMimeTypes: SUPPORTED_DOCUMENT_MIME_TYPES,
  });
}

export async function verifyCertificateDocument(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a certificate PDF or image file (PNG, JPEG, or WebP).',
      });
    }

    const detectedMimeType = detectDocumentMimeType(req.file.buffer);
    if (!detectedMimeType || !SUPPORTED_DOCUMENT_MIME_TYPES.includes(detectedMimeType)) {
      return res.status(400).json({
        success: false,
        message:
          'Unsupported or invalid file format. Please upload a valid PDF, PNG, JPEG, or WebP certificate.',
      });
    }

    if (!isGeminiConfigured()) {
      return res.status(503).json({
        success: false,
        code: 'GEMINI_NOT_CONFIGURED',
        message:
          'AI document verification requires GEMINI_API_KEY in server/.env. You can still verify certificates manually by Credential ID.',
      });
    }

    const extracted = await extractCertificateFromDocument({
      buffer: req.file.buffer,
      mimeType: detectedMimeType,
      fileName: req.file.originalname,
    });

    const checkedAt = new Date().toISOString();

    if (!extracted.is_certificate_document) {
      return res.status(200).json({
        success: true,
        verified: false,
        scanStatus: 'not_a_certificate',
        checkedAt,
        message:
          'The uploaded file does not appear to be a certificate or credential document.',
        documentScan: {
          model: env.gemini.model,
          isCertificateDocument: false,
          integrityStatus: 'not_a_certificate',
          summaryNotes: extracted.summary_notes,
          extracted,
          fieldAudit: [],
        },
      });
    }

    const candidateCredentialId = resolveCandidateCredentialId(extracted);
    if (!candidateCredentialId) {
      return res.status(200).json({
        success: true,
        verified: false,
        scanStatus: 'missing_credential_id',
        checkedAt,
        message:
          'Certificate fields were extracted, but no valid CertVerify Credential ID was found on the document.',
        documentScan: {
          model: env.gemini.model,
          isCertificateDocument: true,
          integrityStatus: 'unverified_no_id',
          summaryNotes: extracted.summary_notes,
          extracted,
          fieldAudit: [],
        },
      });
    }

    const [rows] = await pool.query(
      `SELECT
        id,
        credential_id,
        recipient_name,
        certificate_name,
        issuing_organization,
        completion_date,
        skills,
        description,
        verification_url,
        is_demo_data,
        created_at,
        updated_at
       FROM certificates
       WHERE UPPER(credential_id) = ?
       LIMIT 1`,
      [candidateCredentialId]
    );

    if (rows.length === 0) {
      await pool.query(
        'INSERT INTO verification_logs (certificate_id, queried_credential_id, status) VALUES (NULL, ?, ?)',
        [candidateCredentialId.slice(0, 64), 'not_found']
      );

      return res.status(200).json({
        success: true,
        verified: false,
        scanStatus: 'not_found',
        checkedAt,
        queriedCredentialId: candidateCredentialId,
        message: `Certificate Not Found. Credential ID "${candidateCredentialId}" extracted from the document does not match any record in the CertVerify registry.`,
        documentScan: {
          model: env.gemini.model,
          isCertificateDocument: true,
          integrityStatus: 'not_found_in_registry',
          summaryNotes: extracted.summary_notes,
          extracted,
          fieldAudit: [],
        },
      });
    }

    const certificate = formatCertificateRow(rows[0]);

    await pool.query(
      'INSERT INTO verification_logs (certificate_id, queried_credential_id, status) VALUES (?, ?, ?)',
      [certificate.id, certificate.credential_id, 'verified']
    );

    const audit = auditExtractedAgainstRegistry(extracted, certificate, candidateCredentialId);

    return res.status(200).json({
      success: true,
      verified: true,
      scanStatus: 'matched',
      verifiedAt: checkedAt,
      certificate,
      documentScan: {
        model: env.gemini.model,
        isCertificateDocument: true,
        summaryNotes: extracted.summary_notes,
        extracted,
        ...audit,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function extractCertificateDocument(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        code: 'NO_FILE',
        message: 'Please select or drop a certificate file (PDF, JPG, JPEG, or PNG) to scan.',
      });
    }

    const detectedMimeType = detectDocumentMimeType(req.file.buffer);
    if (!detectedMimeType || !SUPPORTED_DOCUMENT_MIME_TYPES.includes(detectedMimeType)) {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_FILE_TYPE',
        message:
          'Unsupported or invalid file format. Please upload a valid PDF, JPG, JPEG, or PNG certificate.',
      });
    }

    const { extracted, extractionMethod, ocrConfidence, warnings } =
      await extractCertificateData({
        buffer: req.file.buffer,
        mimeType: detectedMimeType,
        fileName: req.file.originalname,
      });

    const detectedFields = [];
    const missingFields = [];
    const autoGeneratedFields = [];
    const allWarnings = [...warnings];

    let finalCredentialId = extracted.credential_id || null;
    let credentialIdSource = 'extracted';
    let duplicateCredential = null;
    let suggestedCredentialId = null;

    if (finalCredentialId) {
      detectedFields.push('credential_id');
      const [existingRows] = await pool.query(
        `SELECT id, credential_id, recipient_name, certificate_name
         FROM certificates
         WHERE UPPER(credential_id) = ?
         LIMIT 1`,
        [finalCredentialId]
      );

      if (existingRows.length > 0) {
        suggestedCredentialId = await generateUniqueCredentialId();
        duplicateCredential = {
          exists: true,
          existing: existingRows[0],
        };
        allWarnings.push(
          `Credential ID "${finalCredentialId}" already exists in the registry (${existingRows[0].recipient_name}). Replace it or click "Use Unique ID" (${suggestedCredentialId}) before saving.`
        );
      }
    } else {
      finalCredentialId = await generateUniqueCredentialId();
      credentialIdSource = 'generated';
      suggestedCredentialId = finalCredentialId;
      autoGeneratedFields.push('credential_id');
      allWarnings.push(
        `No Credential ID was found on the document. A unique CertVerify ID (${finalCredentialId}) was generated automatically.`
      );
    }

    const trackedFields = [
      ['recipient_name', 'Recipient Name'],
      ['certificate_name', 'Certificate / Course Name'],
      ['issuing_organization', 'Issuing Organization'],
      ['completion_date', 'Completion Date'],
      ['skills', 'Verified Skills'],
      ['description', 'Description'],
    ];

    for (const [key] of trackedFields) {
      if (extracted[key]) {
        detectedFields.push(key);
      } else {
        missingFields.push(key);
      }
    }

    const detectedCount = detectedFields.length;
    if (detectedCount === 0 && autoGeneratedFields.length > 0) {
      allWarnings.push(
        'Text was read from the file, but standard certificate fields could not be reliably matched. Please complete the form manually below.'
      );
    }

    return res.status(200).json({
      success: true,
      message:
        detectedCount > 0
          ? 'Certificate scanned successfully. Please review the extracted information before saving.'
          : 'File scanned, but key certificate fields could not be automatically detected. Please review and complete the form below.',
      extractionMethod,
      ocrConfidence,
      credentialIdSource,
      extracted: {
        credential_id: finalCredentialId,
        recipient_name: extracted.recipient_name || '',
        certificate_name: extracted.certificate_name || '',
        issuing_organization: extracted.issuing_organization || '',
        completion_date: extracted.completion_date || '',
        completion_date_raw: extracted.completion_date_raw || null,
        skills: extracted.skills || '',
        description: extracted.description || '',
        verification_url: buildVerificationUrl(finalCredentialId),
        detected_verification_url: extracted.detected_verification_url || null,
      },
      detectedFields,
      missingFields,
      autoGeneratedFields,
      warnings: allWarnings,
      duplicateCredential,
      suggestedCredentialId,
    });
  } catch (error) {
    return next(error);
  }
}

export async function generateCredentialIdHandler(req, res, next) {
  try {
    const credentialId = await generateUniqueCredentialId();
    return res.status(200).json({
      success: true,
      credential_id: credentialId,
      verification_url: buildVerificationUrl(credentialId),
    });
  } catch (error) {
    return next(error);
  }
}

export async function listCertificates(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '50', 10)));
    const offset = (page - 1) * limit;

    let whereClause = '';
    const params = [];

    if (search) {
      const pattern = `%${escapeLikePattern(search)}%`;
      whereClause = `WHERE (
        credential_id LIKE ? ESCAPE '\\\\' OR
        recipient_name LIKE ? ESCAPE '\\\\' OR
        certificate_name LIKE ? ESCAPE '\\\\' OR
        issuing_organization LIKE ? ESCAPE '\\\\' OR
        skills LIKE ? ESCAPE '\\\\'
      )`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM certificates ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT
        id,
        credential_id,
        recipient_name,
        certificate_name,
        issuing_organization,
        completion_date,
        skills,
        description,
        verification_url,
        is_demo_data,
        created_by,
        created_at,
        updated_at
       FROM certificates
       ${whereClause}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.status(200).json({
      success: true,
      data: rows.map(formatCertificateRow),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createCertificate(req, res, next) {
  try {
    const rawCredId =
      typeof req.body.credential_id === 'string'
        ? req.body.credential_id.trim().toUpperCase()
        : '';
    const credentialId = rawCredId || (await generateUniqueCredentialId());
    const verificationUrl = buildVerificationUrl(credentialId);
    const normalizedSkills = normalizeSkills(req.body.skills);
    const isDemoData = Boolean(req.body.is_demo_data);

    const [result] = await pool.query(
      `INSERT INTO certificates (
        credential_id,
        recipient_name,
        certificate_name,
        issuing_organization,
        completion_date,
        skills,
        description,
        verification_url,
        is_demo_data,
        created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        credentialId,
        req.body.recipient_name.trim(),
        req.body.certificate_name.trim(),
        req.body.issuing_organization.trim(),
        req.body.completion_date.trim(),
        normalizedSkills,
        req.body.description.trim(),
        verificationUrl,
        isDemoData,
        req.admin.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM certificates WHERE id = ? LIMIT 1', [
      result.insertId,
    ]);

    return res.status(201).json({
      success: true,
      message: 'Certificate created successfully.',
      certificate: formatCertificateRow(rows[0]),
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCertificate(req, res, next) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const [existingRows] = await pool.query('SELECT id FROM certificates WHERE id = ? LIMIT 1', [
      id,
    ]);

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found.',
      });
    }

    const credentialId = req.body.credential_id.trim().toUpperCase();
    const verificationUrl = buildVerificationUrl(credentialId);
    const normalizedSkills = normalizeSkills(req.body.skills);

    await pool.query(
      `UPDATE certificates
       SET
         credential_id = ?,
         recipient_name = ?,
         certificate_name = ?,
         issuing_organization = ?,
         completion_date = ?,
         skills = ?,
         description = ?,
         verification_url = ?,
         is_demo_data = COALESCE(?, is_demo_data)
       WHERE id = ?`,
      [
        credentialId,
        req.body.recipient_name.trim(),
        req.body.certificate_name.trim(),
        req.body.issuing_organization.trim(),
        req.body.completion_date.trim(),
        normalizedSkills,
        req.body.description.trim(),
        verificationUrl,
        typeof req.body.is_demo_data === 'boolean' ? req.body.is_demo_data : null,
        id,
      ]
    );

    const [updatedRows] = await pool.query('SELECT * FROM certificates WHERE id = ? LIMIT 1', [id]);

    return res.status(200).json({
      success: true,
      message: 'Certificate updated successfully.',
      certificate: formatCertificateRow(updatedRows[0]),
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCertificate(req, res, next) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    const [result] = await pool.query('DELETE FROM certificates WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Certificate deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
}
