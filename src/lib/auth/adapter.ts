import type {
  PrismaClient,
  Session as PrismaSession,
  User as PrismaUser,
} from "@prisma/client";
import { logger } from "@/lib/helpers/logger";
import type {
  RegisteredDatabaseSessionAttributes,
  RegisteredDatabaseUserAttributes,
  UserId,
} from "./index";

export interface Adapter {
  getSessionAndUser(
    sessionId: string,
  ): Promise<[session: DatabaseSession | null, user: DatabaseUser | null]>;
  getUserSessions(userId: UserId): Promise<DatabaseSession[]>;
  updateLastActive(userId: string): Promise<void>;
  setSession(session: DatabaseSession): Promise<void>;
  updateSessionExpiration(sessionId: string, expiresAt: Date): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  deleteUserSessions(userId: UserId): Promise<void>;
  deleteExpiredSessions(): Promise<void>;
}
export interface DatabaseUser {
  id: UserId;
  attributes: RegisteredDatabaseUserAttributes;
}
export interface DatabaseSession {
  userId: UserId;
  expiresAt: Date;
  id: string;
  attributes: RegisteredDatabaseSessionAttributes;
}

export class DatabaseAdapter implements Adapter {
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
      logger.warning("Could not delete session");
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
    try {
      const result = await this.sessionModel.findUnique({
        where: {
          id: sessionId,
        },
        include: {
          user: true,
        },
      });
      if (!result) {
        return [null, null];
      }
      const userResult = result.user;

      const { user, ...session } = result;

      return [
        transformIntoDatabaseSession(session),
        transformIntoDatabaseUser(userResult),
      ];
    } catch (_error) {
      return [null, null];
    }
  }
  async getUserSessions(userId: UserId): Promise<DatabaseSession[]> {
    const result = await this.sessionModel.findMany({
      where: {
        userId,
      },
    });
    return result.map(transformIntoDatabaseSession);
  }
  async updateLastActive(userId: string): Promise<void> {
    await this.userModel.update({
      where: {
        id: userId,
      },
      data: {
        lastActive: new Date(),
      },
    });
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
function transformIntoDatabaseSession({
  id,
  userId,
  expiresAt,
  ...attributes
}: PrismaSession): DatabaseSession {
  return {
    id,
    userId,
    expiresAt,
    // The Prisma row is the source; bridge its column shape (e.g. `null`) onto
    // the registered attribute type (`undefined`) the auth layer expects.
    attributes: attributes as RegisteredDatabaseSessionAttributes,
  };
}
function transformIntoDatabaseUser({
  id,
  ...attributes
}: PrismaUser): DatabaseUser {
  return {
    id,
    // The registered attribute type carries fields not present as columns on
    // the User row (e.g. `appId`), so bridge through `unknown`.
    attributes: attributes as unknown as RegisteredDatabaseUserAttributes,
  };
}
