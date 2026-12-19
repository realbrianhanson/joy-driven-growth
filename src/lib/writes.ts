/** The database refused a change because this person may not make it. */
export class NotAllowedError extends Error {
  constructor() {
    super("not_allowed");
    this.name = "NotAllowedError";
  }
}

/**
 * The database answers a refused change with "0 rows changed" and no error.
 * Call this with the row count so a refused change never looks like a success.
 */
export function requireChanged(count: number | null | undefined): number | null {
  if (count === 0) throw new NotAllowedError();
  return count ?? null;
}

export const NOT_ALLOWED_MESSAGE = "You do not have permission to change this. Ask the account owner.";

export function saveErrorMessage(error: unknown, fallback: string): string {
  return error instanceof NotAllowedError ? NOT_ALLOWED_MESSAGE : fallback;
}
