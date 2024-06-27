import sgMail, { type MailDataRequired } from "@sendgrid/mail";
import { logger } from "./logger";

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

type Data = Omit<MailDataRequired, "from">;

export const sendMail = async (data: Data) => {
  try {
    await sgMail.send({
      ...data,
      from: process.env.SENDGRID_FROM_EMAIL,
      text: data.text || "",
    });
  } catch (error: unknown) {
    logger.error("Error sending email", { error });
  }
};
