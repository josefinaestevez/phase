/** Postgres SQLSTATE codes the app answers differently. */
export const FOREIGN_KEY_VIOLATION = "23503";
export const UNIQUE_VIOLATION = "23505";
/** Raised when an account is at its cap of saved readings or people (phase_enforce_row_limit). */
export const ROW_LIMIT_ERROR = "PH001";
