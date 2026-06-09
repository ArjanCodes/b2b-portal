import { ObjectId } from "bson";
import { searchUsers, updateUserById } from "@/features/auth/db";

export const addCreatedAtToUsers = async () => {
  const users = await searchUsers({});

  for (const user of users) {
    const createdAt = new ObjectId(user.id).getTimestamp();

    await updateUserById(user.id, {
      createdAt,
    });
  }
};
