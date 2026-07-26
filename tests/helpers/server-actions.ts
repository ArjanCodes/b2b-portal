/**
 * Driving Next server actions over HTTP.
 *
 * A server action has no entry point other than the page that references it, so
 * a spec that wants to exercise one without a browser has to do what the client
 * runtime does: resolve the action's build-time id and POST it back to the page
 * with a `Next-Action` header.
 *
 * ```ts
 * const actionId = await findServerActionId(
 *   request,
 *   pagePath,
 *   organization.cookieHeader,
 *   "adminAssignSeatAction",
 * );
 * const response = await callServerAction(request, {
 *   pagePath,
 *   actionId,
 *   cookieHeader: organization.cookieHeader,
 *   input: { seatId, courseId, name, email },
 * });
 * ```
 *
 * `expect` is imported from `@playwright/test` rather than from `./fixtures`,
 * which would make the fixtures module import itself back through the barrel.
 */

import { type APIRequestContext, expect } from "@playwright/test";

/**
 * Resolves the runtime id of a server action by export name.
 *
 * Next.js compiles `useAction(adminAssignSeatAction)` down to
 * `createServerReference("<hash>", …, "adminAssignSeatAction")` in the client
 * chunk of the page that uses it. The hash changes with every build, so the page
 * is fetched and its chunks are scanned for the export name instead.
 */
export async function findServerActionId(
  request: APIRequestContext,
  pagePath: string,
  cookieHeader: string,
  exportName: string,
): Promise<string> {
  const page = await request.get(pagePath, {
    headers: { cookie: cookieHeader },
  });

  expect(page.status()).toBe(200);

  const html = await page.text();
  const chunks = new Set(
    [...html.matchAll(/\/_next\/static\/chunks\/[\w./-]+\.js/g)].map(
      (match) => match[0],
    ),
  );

  const reference = new RegExp(
    `createServerReference\\)?\\("([0-9a-f]+)"[^)]*"${exportName}"`,
  );

  for (const chunk of chunks) {
    const source = await (await request.get(chunk)).text();
    const match = source.match(reference);

    if (match) {
      return match[1];
    }
  }

  throw new Error(
    `Server action "${exportName}" not found in the ${chunks.size} chunks of ${pagePath}`,
  );
}

export type CallServerActionOptions = {
  pagePath: string;
  actionId: string;
  cookieHeader: string;
  input: unknown;
};

/** Invokes a server action over HTTP, the way the browser runtime does. */
export function callServerAction(
  request: APIRequestContext,
  { pagePath, actionId, cookieHeader, input }: CallServerActionOptions,
) {
  return request.post(pagePath, {
    headers: {
      cookie: cookieHeader,
      "Next-Action": actionId,
      "Content-Type": "text/plain;charset=UTF-8",
    },
    data: JSON.stringify([input]),
  });
}
