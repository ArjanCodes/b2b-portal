import { ObjectId } from "bson";
import { getUsers, updateUserById } from "@/features/auth/db";

export const addCreatedAtToUsers = async () => {
  const users = await getUsers();

  for (const user of users) {
    const createdAt = new ObjectId(user.id).getTimestamp();

    await updateUserById(user.id, {
      createdAt,
    });
  }
};
