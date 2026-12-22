export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const err = {
  unauthorized: () => new ApiError(401, "UNAUTHORIZED", "يرجى تسجيل الدخول"),
  forbidden: () => new ApiError(403, "FORBIDDEN", "صلاحيات غير كافية"),
  notFound: () => new ApiError(404, "NOT_FOUND", "غير موجود"),
  conflict: (code: string, msg: string) => new ApiError(409, code, msg),
  badRequest: (code: string, msg: string) => new ApiError(400, code, msg),
  invalidCredentials: () => new ApiError(401, "INVALID_CREDENTIALS", "بيانات الدخول غير صحيحة"),
};
