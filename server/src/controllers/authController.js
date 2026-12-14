import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';

export async function login(req, res, next) {
  try {
    const loginIdentifier = String(
      req.body.identifier || req.body.username || req.body.email || ''
    ).trim();
    const { password } = req.body;

    const [rows] = await pool.query(
      'SELECT id, username, email, password_hash, full_name, role FROM admins WHERE username = ? OR email = ? LIMIT 1',
      [loginIdentifier, loginIdentifier]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password.',
      });
    }

    const admin = rows[0];
    const passwordMatches = await bcrypt.compare(password, admin.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password.',
      });
    }

    if (admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrator access is required.',
      });
    }

    const jti = crypto.randomUUID();
    const token = jwt.sign(
      {
        sub: admin.id,
        username: admin.username,
        role: admin.role,
      },
      env.jwt.secret,
      {
        algorithm: 'HS256',
        expiresIn: env.jwt.expiresIn,
        jwtid: jti,
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        full_name: admin.full_name,
        role: admin.role,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    if (req.auth?.jti) {
      const expiresAt = req.auth.exp
        ? new Date(req.auth.exp * 1000)
        : new Date(Date.now() + 8 * 60 * 60 * 1000);

      await pool.query(
        'INSERT IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)',
        [req.auth.jti, expiresAt]
      );
      await pool.query('DELETE FROM revoked_tokens WHERE expires_at < NOW()');
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    admin: req.admin,
  });
}
