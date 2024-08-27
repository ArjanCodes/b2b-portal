import sgMail from "@sendgrid/mail";
import { logger } from "./logger";

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

type Data =
  | {
      from?: string;
      to: string;
      subject: string;
      templateId: string;
      dynamicTemplateData: Record<string, unknown>;
    }
  | {
      from?: string;
      to: string;
      subject: string;
      text: string;
    };

export const sendMail = async (data: Data) => {
  try {
    await sgMail.send({
      ...data,
      from: process.env.SENDGRID_FROM_EMAIL,
    });
  } catch (error: unknown) {
    logger.error("Error sending email", { error });
  }
};
