export { TimeSpan } from "@/lib/helpers/date";
export type { Adapter, DatabaseSession, DatabaseUser } from "./adapter";
export { DatabaseAdapter } from "./adapter";
export { Cookie, type CookieAttributes } from "./cookie";
export type {
  Session,
  SessionCookieAttributesOptions,
  SessionCookieOptions,
  User,
} from "./core";
export { Authenticator } from "./core";
export type { PasswordHashingAlgorithm } from "./crypto";
export { generateId, generateIdFromEntropySize } from "./crypto";

import type { Authenticator } from "./core";

// Intentionally an interface (not a type alias): it is augmented via
// declaration merging in authenticator.ts (`declare module "@/lib/auth"`),
// which only works on interfaces. Converting to a type collapses the
// User/Session attribute inference and drops fields like organizationId.
// biome-ignore lint/suspicious/noEmptyInterface: augmentable empty interface — do not convert to a type alias
export interface Register {}

export type UserId = Register extends {
  UserId: infer _UserId;
}
  ? _UserId
  : string;

export type RegisteredAuthenticator = Register extends {
  Authenticator: infer _Authenticator;
}
  ? _Authenticator extends Authenticator<{}, {}>
    ? _Authenticator
    : Authenticator
  : Authenticator;

export type RegisteredDatabaseUserAttributes = Register extends {
  DatabaseUserAttributes: infer _DatabaseUserAttributes;
}
  ? _DatabaseUserAttributes
  : {};

export type RegisteredDatabaseSessionAttributes = Register extends {
  DatabaseSessionAttributes: infer _DatabaseSessionAttributes;
}
  ? _DatabaseSessionAttributes
  : {};
