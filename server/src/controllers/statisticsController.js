import { pool } from '../config/db.js';

export async function getStatistics(req, res, next) {
  try {
    const [[certStats]] = await pool.query(
      `SELECT
        COUNT(*) AS totalCertificates,
        COUNT(DISTINCT issuing_organization) AS totalOrganizations,
        SUM(CASE WHEN is_demo_data = TRUE THEN 1 ELSE 0 END) AS demoCertificates,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS issuedLast30Days
       FROM certificates`
    );

    const [[logStats]] = await pool.query(
      `SELECT
        COUNT(*) AS totalVerifications,
        SUM(CASE WHEN status = 'verified' THEN 1 ELSE 0 END) AS successfulVerifications,
        SUM(CASE WHEN status = 'not_found' THEN 1 ELSE 0 END) AS failedVerifications
       FROM verification_logs`
    );

    const [recentLogs] = await pool.query(
      `SELECT
        vl.id,
        vl.queried_credential_id,
        vl.status,
        vl.verified_at,
        c.recipient_name,
        c.certificate_name
       FROM verification_logs vl
       LEFT JOIN certificates c ON vl.certificate_id = c.id
       ORDER BY vl.verified_at DESC, vl.id DESC
       LIMIT 8`
    );

    return res.status(200).json({
      success: true,
      statistics: {
        totalCertificates: Number(certStats.totalCertificates || 0),
        totalOrganizations: Number(certStats.totalOrganizations || 0),
        demoCertificates: Number(certStats.demoCertificates || 0),
        issuedLast30Days: Number(certStats.issuedLast30Days || 0),
        totalVerifications: Number(logStats.totalVerifications || 0),
        successfulVerifications: Number(logStats.successfulVerifications || 0),
        failedVerifications: Number(logStats.failedVerifications || 0),
        recentVerifications: recentLogs,
      },
    });
  } catch (error) {
    return next(error);
  }
}
