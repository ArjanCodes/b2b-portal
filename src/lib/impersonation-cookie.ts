"server-only";

import { environment } from "@/config";
import { createDate, TimeSpan } from "@/lib/date";
import { decodeBase64, encodeBase64 } from "@oslojs/encoding";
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

    const cookieValue = encodeBase64(
      new TextEncoder().encode(JSON.stringify({ adminId, targetUserId })),
    );

    return cookies().set(IMPERSONATION_COOKIE_NAME, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: environment !== "development",
      expires: options?.expires ?? createDate(new TimeSpan(1, "h")),
    });
  },
  read: (): { adminId: string; targetUserId: string } | null => {
    const impCookie = cookies().get(IMPERSONATION_COOKIE_NAME)?.value || "";

    if (!impCookie) {
      return null;
    }

    const decoded = decodeBase64(impCookie);

    return JSON.parse(new TextDecoder().decode(decoded));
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
