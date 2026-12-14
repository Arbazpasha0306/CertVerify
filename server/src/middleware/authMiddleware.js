import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';

export async function requireAdminAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is missing.',
      });
    }

    const decoded = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });

    if (decoded.jti) {
      const [revokedRows] = await pool.query(
        'SELECT jti FROM revoked_tokens WHERE jti = ? LIMIT 1',
        [decoded.jti]
      );
      if (revokedRows.length > 0) {
        return res.status(401).json({
          success: false,
          message: 'Session has been logged out. Please sign in again.',
        });
      }
    }

    const [rows] = await pool.query(
      'SELECT id, username, email, full_name, role FROM admins WHERE id = ? LIMIT 1',
      [decoded.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Session is no longer valid. Please log in again.',
      });
    }

    if (rows[0].role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrator privileges are required.',
      });
    }

    req.admin = rows[0];
    req.auth = {
      jti: decoded.jti || null,
      exp: decoded.exp || null,
    };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
}
