// Error con status HTTP explícito. Solo estos errores exponen su mensaje al
// cliente; cualquier otro se convierte en un 500 genérico en el error handler.
export default class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}
