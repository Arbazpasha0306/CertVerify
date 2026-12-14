import { body, param, query } from 'express-validator';

const CREDENTIAL_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{3,31}$/;
const STRICT_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const RESERVED_CREDENTIAL_IDS = new Set([
  'GENERATE-ID',
  'AI-STATUS',
  'VERIFY-DOCUMENT',
  'EXTRACT',
]);

function validateCredentialFormat(value) {
  if (typeof value !== 'string' || !CREDENTIAL_ID_REGEX.test(value)) {
    throw new Error(
      'Credential ID must be 4-32 characters using letters, numbers, hyphens, or underscores.'
    );
  }
  if (RESERVED_CREDENTIAL_IDS.has(value.toUpperCase())) {
    throw new Error('That credential ID is reserved. Please choose a different ID.');
  }
  return true;
}

export const credentialIdParamValidator = [
  param('credentialId')
    .trim()
    .custom(validateCredentialFormat),
];

export const certificateIdParamValidator = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Certificate ID must be a valid positive integer.'),
];

export const listCertificatesQueryValidator = [
  query('search')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Search query must be a string.')
    .bail()
    .trim()
    .isLength({ max: 150 })
    .withMessage('Search query cannot exceed 150 characters.'),
  query('page')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 1000 })
    .withMessage('Page must be a positive integer.'),
  query('limit')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100.'),
];

const baseCertificateFields = [
  body('recipient_name')
    .isString()
    .withMessage('Recipient name must be text.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Recipient name is required.')
    .isLength({ min: 2, max: 150 })
    .withMessage('Recipient name must be between 2 and 150 characters.'),
  body('certificate_name')
    .isString()
    .withMessage('Certificate name must be text.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Certificate or course name is required.')
    .isLength({ min: 2, max: 200 })
    .withMessage('Certificate name must be between 2 and 200 characters.'),
  body('issuing_organization')
    .isString()
    .withMessage('Issuing organization must be text.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Issuing organization is required.')
    .isLength({ min: 2, max: 180 })
    .withMessage('Issuing organization must be between 2 and 180 characters.'),
  body('completion_date')
    .isString()
    .withMessage('Completion date must be text.')
    .bail()
    .trim()
    .matches(STRICT_DATE_REGEX)
    .withMessage('Completion date must be a valid date in YYYY-MM-DD format.')
    .bail()
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Completion date must be a valid calendar date.')
    .bail()
    .custom((value) => {
      const year = Number.parseInt(value.slice(0, 4), 10);
      if (year < 1900 || year > 2100) {
        throw new Error('Completion date year must be between 1900 and 2100.');
      }
      return true;
    }),
  body('skills').custom((value) => {
    const list = Array.isArray(value)
      ? value.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
      : typeof value === 'string'
        ? value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : null;

    if (!list || list.length === 0) {
      throw new Error('At least one valid skill is required.');
    }
    const joined = list.join(', ');
    if (joined.length < 2 || joined.length > 1000) {
      throw new Error('Skills list must be between 2 and 1000 characters.');
    }
    return true;
  }),
  body('description')
    .isString()
    .withMessage('Description must be text.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Description is required.')
    .isLength({ min: 5, max: 3000 })
    .withMessage('Description must be between 5 and 3000 characters.'),
  body('is_demo_data')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('is_demo_data must be a boolean.'),
];

export const createCertificateValidator = [
  body('credential_id')
    .optional({ values: 'null' })
    .isString()
    .withMessage('Credential ID must be text.')
    .bail()
    .trim()
    .custom((value) => {
      if (!value) {
        return true;
      }
      return validateCredentialFormat(value);
    }),
  ...baseCertificateFields,
];

export const updateCertificateValidator = [
  ...certificateIdParamValidator,
  body('credential_id')
    .isString()
    .withMessage('Credential ID must be text.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Credential ID is required.')
    .bail()
    .custom(validateCredentialFormat),
  ...baseCertificateFields,
];
