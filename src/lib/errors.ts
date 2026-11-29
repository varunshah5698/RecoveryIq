export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "ERROR", details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class PermissionError extends ApiError {
  constructor(message = "You do not have permission to perform this action.") {
    super(403, message, "FORBIDDEN");
  }
}

export class NotFoundError extends ApiError {
  constructor(message = "Record not found.") {
    super(404, message, "NOT_FOUND");
  }
}

export class ConflictError extends ApiError {
  constructor(message = "This action conflicts with the current state.", details?: unknown) {
    super(409, message, "CONFLICT", details);
  }
}
