import { config } from "@/config";
import { Tem } from "@scaleway/sdk";
import { createClient } from "@scaleway/sdk-client";
import { logger } from "@/lib/helpers/logger";

let transactionalEmailClient: InstanceType<typeof Tem.v1alpha1.API> | null =
  null;

const getClient = () => {
  if (!transactionalEmailClient) {
    const client = createClient({
      accessKey: process.env.SCALEWAY_ACCESS_KEY,
      secretKey: process.env.SCALEWAY_SECRET_KEY,
      defaultOrganizationId: process.env.SCALEWAY_ORGANIZATION_ID,
      defaultProjectId: process.env.SCALEWAY_PROJECT_ID,
      defaultRegion: "fr-par",
      defaultZone: "fr-par-1",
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
    });
  } catch (error: unknown) {
    logger.error("Error sending email", { error });
  }
};
