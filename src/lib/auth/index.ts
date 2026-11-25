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

// biome-ignore lint/suspicious/noEmptyInterface: augmented via declaration merging in authenticator.ts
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
