import sgMail, { type MailDataRequired } from "@sendgrid/mail";

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

export const sendMail = async (mailData: MailDataRequired) => {
  try {
    await sgMail.send({
      ...mailData,
      from: process.env.SENDGRID_FROM_EMAIL,
    });
  } catch (error: unknown) {
    console.error(error);
  }
};
