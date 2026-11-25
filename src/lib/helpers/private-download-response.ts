export const privateDownloadResponse = (
  body: BodyInit | null,
  init: ResponseInit = {},
) => {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "private, no-store");

  return new Response(body, { ...init, headers });
};
