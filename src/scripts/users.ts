import { searchUsers, updateUserById } from "@/lib/crud/users";
import { ObjectId } from "bson";

export const addCreatedAtToUsers = async () => {
  const users = await searchUsers({});

  for (const user of users) {
    const createdAt = new ObjectId(user.id).getTimestamp();

    await updateUserById(user.id, {
      createdAt,
    });
  }
};
