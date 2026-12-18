export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  const code = status === 400 ? "BAD_REQUEST" : "INTERNAL_ERROR";
  if (status >= 500) console.error("Request failed:", error);

  return res.status(status).json({
    error: {
      code,
      message: status >= 500 ? "An unexpected server error occurred." : error.message,
    },
  });
}
