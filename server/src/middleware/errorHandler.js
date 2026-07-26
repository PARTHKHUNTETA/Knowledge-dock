// Multer / route error handler.
export function errorHandler(err, _req, res, _next) {
  console.error(err);
  return res.status(400).json({ error: err.message });
}
