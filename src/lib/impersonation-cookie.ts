"server-only";

import { environment } from "@/config";
import { createDate, TimeSpan } from "@/lib/date";
import { cookies } from "next/headers";
import { logger } from "./logger";

const IMPERSONATION_COOKIE_NAME = "imp_session";

export const impersonationCookie = {
  create: ({
    adminId,
    targetUserId,
    options,
  }: {
    adminId: string;
    targetUserId: string;
    options?: { expires?: Date };
  }) => {
    logger.info(
      `Creating impersonation cookie for ${adminId} impersonating ${targetUserId}`,
    );

    return cookies().set(
      IMPERSONATION_COOKIE_NAME,
      JSON.stringify({ adminId, targetUserId }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: environment !== "development",
        expires: options?.expires ?? createDate(new TimeSpan(1, "h")),
      },
    );
  },
  read: (): { adminId: string; targetUserId: string } | null => {
    const impCookie = cookies().get(IMPERSONATION_COOKIE_NAME)?.value || "";

    if (!impCookie) {
      return null;
    }

    return JSON.parse(impCookie);
  },
  clear: () => {
    return cookies().set(IMPERSONATION_COOKIE_NAME, "", {
      httpOnly: environment !== "development",
      sameSite: "lax",
      secure: environment !== "development",
      expires: new Date(0),
    });
  },
};
