import { environment } from "@/config";
import { sendMail } from "./scaleway";

const channels = {
  b2b: "46c99415.arjancodes.com@emea.teams.ms",
};

export async function sendTeamsMessage(
  subject: string,
  content: string,
  channel: string = channels.b2b,
) {
  if (environment !== "production") {
    return;
  }

  await sendMail({
    to: channel,
    subject,
    html: content,
  });
}
