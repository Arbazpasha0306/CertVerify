import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getMe, login, logout } from '../controllers/authController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { loginValidator } from '../validators/authValidator.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many failed login attempts. Please wait a few minutes and try again.',
  },
});

router.post('/login', loginLimiter, loginValidator, validateRequest, login);
router.post('/logout', requireAdminAuth, logout);
router.get('/me', requireAdminAuth, getMe);

export default router;
