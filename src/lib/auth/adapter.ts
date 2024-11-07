import { PrismaClient } from "@prisma/client";
import { Lucia } from "./core";

interface Register {}

export type RegisteredLucia = Register extends {
  Lucia: infer _Lucia;
}
  ? _Lucia extends Lucia<any, any>
    ? _Lucia
    : Lucia
  : Lucia;

export type UserId = Register extends {
  UserId: infer _UserId;
}
  ? _UserId
  : string;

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

export interface Adapter {
  getSessionAndUser(
    sessionId: string,
  ): Promise<[session: DatabaseSession | null, user: DatabaseUser | null]>;
  getUserSessions(userId: UserId): Promise<DatabaseSession[]>;
  setSession(session: DatabaseSession): Promise<void>;
  updateSessionExpiration(sessionId: string, expiresAt: Date): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  deleteUserSessions(userId: UserId): Promise<void>;
  deleteExpiredSessions(): Promise<void>;
}
interface DatabaseUser {
  id: UserId;
  attributes: RegisteredDatabaseUserAttributes;
}
interface DatabaseSession {
  userId: UserId;
  expiresAt: Date;
  id: string;
  attributes: RegisteredDatabaseSessionAttributes;
}

export class PrismaAdapter implements Adapter {
  sessionModel: PrismaClient["session"];
  userModel: PrismaClient["user"];
  constructor(
    sessionModel: PrismaClient["session"],
    userModel: PrismaClient["user"],
  ) {
    this.sessionModel = sessionModel;
    this.userModel = userModel;
  }
  async deleteSession(sessionId: string): Promise<void> {
    try {
      await this.sessionModel.delete({
        where: {
          id: sessionId,
        },
      });
    } catch {
      // ignore if session id is invalid
    }
  }
  async deleteUserSessions(userId: UserId): Promise<void> {
    await this.sessionModel.deleteMany({
      where: {
        userId,
      },
    });
  }
  async getSessionAndUser(
    sessionId: string,
  ): Promise<[session: DatabaseSession | null, user: DatabaseUser | null]> {
    const result = await this.sessionModel.findUnique({
      where: {
        id: sessionId,
      },
      include: {
        user: true,
      },
    });
    if (!result) return [null, null];
    const userResult = result.user;

    const { user, ...session } = result;

    return [
      transformIntoDatabaseSession(session),
      transformIntoDatabaseUser(userResult),
    ];
  }
  async getUserSessions(userId: UserId): Promise<DatabaseSession[]> {
    const result = await this.sessionModel.findMany({
      where: {
        userId,
      },
    });
    return result.map(transformIntoDatabaseSession);
  }
  async setSession(value: DatabaseSession): Promise<void> {
    await this.sessionModel.create({
      data: {
        id: value.id,
        userId: value.userId,
        expiresAt: value.expiresAt,
        ...value.attributes,
      },
    });
  }
  async updateSessionExpiration(
    sessionId: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.sessionModel.update({
      where: {
        id: sessionId,
      },
      data: {
        expiresAt,
      },
    });
  }
  async deleteExpiredSessions() {
    await this.sessionModel.deleteMany({
      where: {
        expiresAt: {
          lte: new Date(),
        },
      },
    });
  }
}
function transformIntoDatabaseSession(raw: any) {
  const { id, userId, expiresAt, ...attributes } = raw;
  return {
    id,
    userId,
    expiresAt,
    attributes,
  };
}
function transformIntoDatabaseUser(raw: any) {
  const { id, ...attributes } = raw;
  return {
    id,
    attributes,
  };
}
