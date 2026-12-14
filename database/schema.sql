-- ============================================================================
-- CertVerify Database Schema
-- Target: MySQL 8.0+
-- Description: Relational schema for certificate issuance, admin management,
--              token revocation, and credential verification audit logging.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS certverify_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE certverify_db;

-- ----------------------------------------------------------------------------
-- Table: admins
-- Stores authorized administrator accounts with bcrypt-hashed passwords.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role ENUM('admin') NOT NULL DEFAULT 'admin',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_admins_username (username),
  UNIQUE KEY uk_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: revoked_tokens
-- Stores JWT IDs (jti) invalidated via logout until natural expiration.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (jti),
  KEY idx_revoked_tokens_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: certificates
-- Stores issued certificates and their unique credential identifiers.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS certificates (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  credential_id VARCHAR(32) NOT NULL,
  recipient_name VARCHAR(150) NOT NULL,
  certificate_name VARCHAR(200) NOT NULL,
  issuing_organization VARCHAR(180) NOT NULL,
  completion_date DATE NOT NULL,
  skills TEXT NOT NULL,
  description TEXT NOT NULL,
  verification_url VARCHAR(255) NOT NULL,
  is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_certificates_credential_id (credential_id),
  KEY idx_certificates_recipient_name (recipient_name),
  KEY idx_certificates_organization (issuing_organization),
  KEY idx_certificates_completion_date (completion_date),
  KEY idx_certificates_created_by (created_by),
  CONSTRAINT fk_certificates_created_by
    FOREIGN KEY (created_by) REFERENCES admins (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: verification_logs
-- Tracks public credential lookup attempts for verification analytics.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verification_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  certificate_id INT UNSIGNED NULL,
  queried_credential_id VARCHAR(64) NOT NULL,
  status ENUM('verified', 'not_found') NOT NULL,
  verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_verification_logs_certificate_id (certificate_id),
  KEY idx_verification_logs_queried_id (queried_credential_id),
  KEY idx_verification_logs_status_date (status, verified_at),
  CONSTRAINT fk_verification_logs_certificate
    FOREIGN KEY (certificate_id) REFERENCES certificates (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
