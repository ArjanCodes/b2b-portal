import {
  createDate,
  isWithinExpirationDate,
  TimeSpan,
} from "@/lib/helpers/date";
import type { Adapter } from "./adapter";
import type { Cookie, CookieAttributes } from "./cookie";
import { CookieController } from "./cookie";
import { generateIdFromEntropySize, sha256Hex } from "./crypto";
import type {
  RegisteredAuthenticator,
  RegisteredDatabaseSessionAttributes,
  RegisteredDatabaseUserAttributes,
  UserId,
} from "./index";

type SessionAttributes =
  RegisteredAuthenticator extends Authenticator<infer _SessionAttributes, {}>
    ? _SessionAttributes
    : {};

type UserAttributes =
  RegisteredAuthenticator extends Authenticator<{}, infer _UserAttributes>
    ? _UserAttributes
    : {};

export interface Session extends SessionAttributes {
  id: string;
  expiresAt: Date;
  fresh: boolean;
  userId: UserId;
}

export interface User extends UserAttributes {
  id: UserId;
}

export class Authenticator<
  _SessionAttributes extends {} = Record<never, never>,
  _UserAttributes extends {} = Record<never, never>,
> {
  private adapter: Adapter;
  private sessionExpiresIn: TimeSpan;
  private sessionCookieController: CookieController;

  private getSessionAttributes: (
    databaseSessionAttributes: RegisteredDatabaseSessionAttributes,
  ) => _SessionAttributes;

  private getUserAttributes: (
    databaseUserAttributes: RegisteredDatabaseUserAttributes,
  ) => _UserAttributes;

  public readonly sessionCookieName: string;

  constructor(
    adapter: Adapter,
    options?: {
      sessionExpiresIn?: TimeSpan;
      sessionCookie?: SessionCookieOptions;
      getSessionAttributes?: (
        databaseSessionAttributes: RegisteredDatabaseSessionAttributes,
      ) => _SessionAttributes;
      getUserAttributes?: (
        databaseUserAttributes: RegisteredDatabaseUserAttributes,
      ) => _UserAttributes;
    },
  ) {
    this.adapter = adapter;

    this.getUserAttributes = (databaseUserAttributes) => {
      if (options?.getUserAttributes) {
        return options.getUserAttributes(databaseUserAttributes);
      }
      return {} as _UserAttributes;
    };
    this.getSessionAttributes = (databaseSessionAttributes) => {
      if (options?.getSessionAttributes) {
        return options.getSessionAttributes(databaseSessionAttributes);
      }
      return {} as _SessionAttributes;
    };
    this.sessionExpiresIn = options?.sessionExpiresIn ?? new TimeSpan(30, "d");
    this.sessionCookieName = options?.sessionCookie?.name ?? "auth_session";
    let sessionCookieExpiresIn = this.sessionExpiresIn;
    if (options?.sessionCookie?.expires === false) {
      sessionCookieExpiresIn = new TimeSpan(400, "d");
    }
    const baseSessionCookieAttributes: CookieAttributes = {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      ...options?.sessionCookie?.attributes,
    };
    this.sessionCookieController = new CookieController(
      this.sessionCookieName,
      baseSessionCookieAttributes,
      {
        expiresIn: sessionCookieExpiresIn,
      },
    );
  }

  // The cookie carries the token; only its hash, the session id, is stored.
  public async validateSession(
    token: string,
  ): Promise<{ user: User; session: Session } | { user: null; session: null }> {
    const [databaseSession, databaseUser] =
      await this.adapter.getSessionAndUser(sessionIdFromToken(token));
    if (!databaseSession) {
      return { session: null, user: null };
    }
    if (!databaseUser) {
      await this.adapter.deleteSession(databaseSession.id);
      return { session: null, user: null };
    }
    if (!isWithinExpirationDate(databaseSession.expiresAt)) {
      await this.adapter.deleteSession(databaseSession.id);
      return { session: null, user: null };
    }
    const activePeriodExpirationDate = new Date(
      databaseSession.expiresAt.getTime() -
        this.sessionExpiresIn.milliseconds() / 2,
    );
    // @ts-expect-error _SessionAttributes is generic inside the class; Session uses the augmented Register type.
    const session: Session = {
      ...this.getSessionAttributes(databaseSession.attributes),
      id: databaseSession.id,
      userId: databaseSession.userId,
      fresh: false,
      expiresAt: databaseSession.expiresAt,
    };
    if (!isWithinExpirationDate(activePeriodExpirationDate)) {
      session.fresh = true;
      session.expiresAt = createDate(this.sessionExpiresIn);
      await this.adapter.updateSessionExpiration(
        databaseSession.id,
        session.expiresAt,
      );
    }
    // @ts-expect-error _UserAttributes is generic inside the class; User uses the augmented Register type.
    const user: User = {
      ...this.getUserAttributes(databaseUser.attributes),
      id: databaseUser.id,
    };
    return { user, session };
  }

  public async createSession(
    userId: UserId,
    attributes: RegisteredDatabaseSessionAttributes,
  ): Promise<{ session: Session; token: string }> {
    const token = generateIdFromEntropySize(25);
    const sessionId = sessionIdFromToken(token);
    const sessionExpiresAt = createDate(this.sessionExpiresIn);
    await this.adapter.setSession({
      id: sessionId,
      userId,
      expiresAt: sessionExpiresAt,
      attributes,
    });
    // @ts-expect-error _SessionAttributes is generic inside the class; Session uses the augmented Register type.
    const session: Session = {
      id: sessionId,
      userId,
      fresh: true,
      expiresAt: sessionExpiresAt,
      ...this.getSessionAttributes(attributes),
    };
    return { session, token };
  }

  public async updateLastActive(userId: UserId): Promise<void> {
    await this.adapter.updateLastActive(userId);
  }

  public async invalidateSession(sessionId: string): Promise<void> {
    await this.adapter.deleteSession(sessionId);
  }

  public async invalidateUserSessions(userId: UserId): Promise<void> {
    await this.adapter.deleteUserSessions(userId);
  }

  public createSessionCookie(sessionId: string): Cookie {
    return this.sessionCookieController.createCookie(sessionId);
  }

  public createBlankSessionCookie(): Cookie {
    return this.sessionCookieController.createBlankCookie();
  }
}

function sessionIdFromToken(token: string): string {
  return sha256Hex(token);
}

export interface SessionCookieOptions {
  name?: string;
  expires?: boolean;
  attributes?: SessionCookieAttributesOptions;
}

export interface SessionCookieAttributesOptions {
  sameSite?: "lax" | "strict" | "none";
  domain?: string;
  path?: string;
  secure?: boolean;
}
