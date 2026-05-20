class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFound(message = 'Resource not found') {
  return new AppError(404, message);
}

function forbidden(message = 'You do not have access to this resource') {
  return new AppError(403, message);
}

module.exports = {
  AppError,
  forbidden,
  notFound
};
