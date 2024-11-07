export { TimeSpan } from "../date";
export { DatabaseAdapter } from "./adapter";
export type { Adapter, DatabaseSession, DatabaseUser } from "./adapter";
export { Cookie, type CookieAttributes } from "./cookie";
export { Authenticator } from "./core";
export type {
  Session,
  SessionCookieAttributesOptions,
  SessionCookieOptions,
  User,
} from "./core";
export { generateId, generateIdFromEntropySize } from "./crypto";
export type { PasswordHashingAlgorithm } from "./crypto";
export { verifyRequestOrigin } from "./request";
import type { Authenticator } from "./core";

export interface Register {}

export type UserId = Register extends {
  UserId: infer _UserId;
}
  ? _UserId
  : string;

export type RegisteredAuthenticator = Register extends {
  Authenticator: infer _Authenticator;
}
  ? _Authenticator extends Authenticator<any, any>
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
