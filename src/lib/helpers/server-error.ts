export function serverErrorMessage(
  serverError: unknown,
  fallback: string,
): string {
  return (typeof serverError === "string" && serverError) || fallback;
}
