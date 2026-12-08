function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  console.error(error);

  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ message: 'The requested resource ID is invalid.' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: 'An account with that email already exists.' });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body contains invalid JSON.' });
  }
  res.status(error.status || 500).json({
    message: error.status ? error.message : 'Something went wrong. Please try again.'
  });
}

module.exports = { notFound, errorHandler };
