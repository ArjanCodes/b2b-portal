import { logger } from "./logger";

export const subscribeToTag = async (
  tagId: string,
  email: string,
  first_name?: string,
) => {
  const url = `https://api.convertkit.com/v3/tags/${tagId}/subscribe`;

  const payload = {
    api_key: process.env.KIT_V3_API_SECRET,
    email,
  };

  if (first_name) {
    payload["first_name"] = first_name;
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  console.log(JSON.stringify(await response.json(), null, 2));

  if (!response.ok) {
    logger.error(`Failed to subscribe ${email} to tag ${tagId}`);
  }

  return response;
};

export const unsubscribeFromTag = async (tagId: string, email: string) => {
  const url = `https://api.convertkit.com/v3/tags/${tagId}/unsubscribe`;

  const payload = {
    api_key: process.env.KIT_V3_API_SECRET,
    email,
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    logger.error(`Failed to unsubscribe ${email} from tag ${tagId}`);
  }

  return response;
};
