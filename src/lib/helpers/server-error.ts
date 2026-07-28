/**
 * next-safe-action's `serverError` is typed as `unknown` on the client side.
 * Use it as the toast message only when it is a non-empty string, otherwise
 * fall back to a caller-supplied message.
 */
export function serverErrorMessage(
  serverError: unknown,
  fallback: string,
): string {
  return (typeof serverError === "string" && serverError) || fallback;
}
