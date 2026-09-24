import { Tem } from "@scaleway/sdk";
import { createClient } from "@scaleway/sdk-client";
import { config } from "@/config";
import { logger } from "@/lib/helpers/logger";

let transactionalEmailClient: InstanceType<typeof Tem.v1alpha1.API> | null =
  null;

/**
 * Optional redirect of the SDK to another origin, used by tests to point it at
 * a fake Scaleway server. When `SCALEWAY_API_BASE_URL` is unset (production and
 * development) no override is applied and the SDK keeps its own default of
 * `https://api.scaleway.com`.
 *
 * Resolved on first use, when the client below is built, so nothing here
 * depends on module import order. The credentials are read the same way.
 */
const apiUrlOverride = (): { apiURL?: string } => {
  const baseUrl = process.env.SCALEWAY_API_BASE_URL;
  return baseUrl ? { apiURL: baseUrl.replace(/\/+$/, "") } : {};
};

const getClient = () => {
  if (!transactionalEmailClient) {
    const client = createClient({
      accessKey: process.env.SCALEWAY_ACCESS_KEY,
      secretKey: process.env.SCALEWAY_SECRET_KEY,
      defaultOrganizationId: process.env.SCALEWAY_ORGANIZATION_ID,
      defaultProjectId: process.env.SCALEWAY_PROJECT_ID,
      defaultRegion: "fr-par",
      defaultZone: "fr-par-1",
      ...apiUrlOverride(),
    });
    transactionalEmailClient = new Tem.v1alpha1.API(client);
  }
  return transactionalEmailClient;
};

type Data = {
  to: string;
  subject: string;
  html: string;
  cc?: string[];
  replyTo?: string;
};

export const sendMail = async (data: Data) => {
  try {
    const client = getClient();
    await client.createEmail({
      from: {
        email: config.email.main,
        name: "ArjanCodes Business",
      },
      to: [{ email: data.to }],
      subject: data.subject,
      text: data.html,
      html: data.html,
      cc: data.cc?.map((email) => ({ email })),
      ...(data.replyTo
        ? { additionalHeaders: [{ key: "Reply-To", value: data.replyTo }] }
        : {}),
    });
  } catch (error: unknown) {
    logger.error("Error sending email", { error });
  }
};
