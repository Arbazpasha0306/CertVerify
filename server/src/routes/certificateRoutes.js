import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import {
  createCertificate,
  deleteCertificate,
  extractCertificateDocument,
  generateCredentialIdHandler,
  getAiVerificationStatus,
  listCertificates,
  updateCertificate,
  verifyCertificateByCredentialId,
  verifyCertificateDocument,
} from '../controllers/certificateController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { MAX_DOCUMENT_BYTES } from '../utils/documentAudit.js';
import {
  certificateIdParamValidator,
  createCertificateValidator,
  credentialIdParamValidator,
  listCertificatesQueryValidator,
  updateCertificateValidator,
} from '../validators/certificateValidator.js';

const router = Router();

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many verification requests. Please wait a moment and try again.',
  },
});

const aiVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI document scan requests. Please wait a few minutes and try again.',
  },
});

const extractLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many certificate scan requests. Please wait a few minutes and try again.',
  },
});

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_BYTES,
    files: 1,
  },
});

// Protected admin helpers & public AI verification endpoints: must precede /:credentialId
router.get('/generate-id', requireAdminAuth, generateCredentialIdHandler);
router.post(
  '/extract',
  requireAdminAuth,
  extractLimiter,
  uploadDocument.single('document'),
  extractCertificateDocument
);
router.get('/ai-status', getAiVerificationStatus);
router.post(
  '/verify-document',
  aiVerifyLimiter,
  uploadDocument.single('document'),
  verifyCertificateDocument
);

// Public verification lookup
router.get(
  '/:credentialId',
  verifyLimiter,
  credentialIdParamValidator,
  validateRequest,
  verifyCertificateByCredentialId
);

// Protected admin CRUD endpoints
router.get(
  '/',
  requireAdminAuth,
  listCertificatesQueryValidator,
  validateRequest,
  listCertificates
);
router.post('/', requireAdminAuth, createCertificateValidator, validateRequest, createCertificate);
router.put('/:id', requireAdminAuth, updateCertificateValidator, validateRequest, updateCertificate);
router.delete(
  '/:id',
  requireAdminAuth,
  certificateIdParamValidator,
  validateRequest,
  deleteCertificate
);

export default router;
