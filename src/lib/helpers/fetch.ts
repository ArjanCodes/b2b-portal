"use server";

import { config } from "@/config";
import { cookies } from "next/headers";

export const serverSideFetch = async (url: string, options: RequestInit) => {
  const authCookie = cookies().get("auth_session");

  const { headers, ...rest } = options;

  return fetch(config.url + url, {
    ...rest,
    headers: {
      ...headers,
      "Content-Type": "application/json",
      // Cookies are required for authentication
      // The server will return a 401 if the user is not authenticated
      Cookie: `auth_session=${authCookie?.value}`,
    },
    credentials: "include",
  });
};
