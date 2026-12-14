export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'A record with that unique credential ID already exists.',
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body.',
    });
  }

  if (err?.name === 'MulterError') {
    const isTooLarge = err.code === 'LIMIT_FILE_SIZE';
    return res.status(isTooLarge ? 413 : 400).json({
      success: false,
      code: err.code,
      message: isTooLarge
        ? 'Uploaded document exceeds the maximum 5 MB file size limit.'
        : err.message || 'Invalid file upload.',
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[CertVerify API Error]', err?.message || err);
  }

  const statusCode = err?.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  const exposeMessage = statusCode < 500 || Boolean(err?.expose);
  return res.status(statusCode).json({
    success: false,
    ...(err?.code && exposeMessage ? { code: err.code } : {}),
    message: exposeMessage
      ? err.message
      : 'An internal server error occurred. Please try again later.',
  });
}
