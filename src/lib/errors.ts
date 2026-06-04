/**
 * Base class for *expected* business errors whose `message` is safe to surface
 * directly to the end user (unlike an unexpected internal error, which should
 * collapse to a generic message).
 *
 * It is surface-agnostic on purpose: feature `core` modules throw subclasses of
 * this without depending on any one delivery surface. Each surface then decides
 * how to present it — the server-action layer surfaces `.message` to the user
 * (see `handleServerError`), while an HTTP handler can map a subclass's
 * discriminant (`reason`) to a status code. Living in `lib/` keeps `core` from
 * importing the action layer just to raise a user-facing error.
 */
export class DomainError extends Error {}
