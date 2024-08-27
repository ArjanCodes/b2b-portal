"use server";

import { config, environment } from "@/config";
import { generateInvitation } from "@/lib/auth";
import {
  deleteInvitationById,
  searchInvitations,
} from "@/lib/crud/invitations";
import {
  getOrganizationById,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { getProductById } from "@/lib/crud/products";
import {
  createSeats,
  deleteSeats,
  getSeatById,
  searchSeats,
  updateSeatById,
} from "@/lib/crud/seats";
import { deleteUserById, searchUsers } from "@/lib/crud/users";
import { grantProduct, KajabiProduct, revokeProduct } from "@/lib/kajabi";
import { logger } from "@/lib/logger";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { sendMail } from "@/lib/sendgrid";
import {
  assignSeatSchema,
  createEmptySeatsSchema,
  createUserSchema,
  deleteSeatsSchema,
  deleteUserSchema,
  updateOrganizationSchema,
} from "@/validations/admin/seats";
import { revalidatePath } from "next/cache";

export const updateOrganizationAction = sysAdminActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, name, stripeCustomerId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
    });

    logger.info(`Organization updated ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: updatedOrganization,
    };
  });

export const createUserAction = sysAdminActionClient
  .schema(createUserSchema)
  .action(async ({ parsedInput }) => {
    const { email, name, role, organizationId } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const existingUsers = await searchUsers({
      email,
    });

    if (existingUsers.length > 0) {
      logger.error(`User already exists for ${email}`);
      throw new ActionError("User already exists");
    }

    const existingInvitations = await searchInvitations({
      organizationId,
      email,
    });

    if (existingInvitations.length > 0) {
      logger.error(
        `Invitation already exists for ${email} in organization ${organizationId}`,
      );
      throw new ActionError("Invitation already exists");
    }

    const invitation = await generateInvitation({
      organizationId,
      email,
      name,
      role: role || "ADMIN",
    });

    logger.info(
      `Invitation generated for ${email} in organization ${organizationId}`,
    );

    await sendMail({
      to: invitation.email,
      subject: "Invitation to join organization",
      text: `You have been invited to join ${organization.name} on ArjanCodes Business. Your invitation code is ${invitation.code}. Click here to accept the invitation: ${config.url}/auth/accept-invitation`,
    });

    logger.info(`Invitation sent to ${invitation.email}`);

    revalidatePath("/dashboard/organization/members");

    return { invitation };
  });

export const deleteUserAction = sysAdminActionClient
  .schema(deleteUserSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, email } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    // Check invitations in organization
    const existingInvitations = await searchInvitations(
      {
        organizationId,
        email,
      },
      {
        take: 1,
      },
    );

    const existingUsers = await searchUsers(
      {
        email,
        organizationId,
      },
      { take: 1 },
    );

    if (existingUsers.length === 0 && existingInvitations.length === 0) {
      logger.error(`User not found for ${email}`);
      throw new ActionError("User not found");
    }

    let deletedUser;

    if (existingUsers.length > 0) {
      logger.info(`Deleting user ${existingUsers[0].id}`);
      const userId = existingUsers[0].id;

      // Delete user
      deletedUser = await deleteUserById(userId);

      logger.info(`User deleted ${userId}`);
    }

    if (existingInvitations.length > 0) {
      logger.info(`Deleting invitation ${existingInvitations[0].id}`);
      const invitationId = existingInvitations[0].id;

      // Delete invitation
      deletedUser = await deleteInvitationById(invitationId);

      logger.info(`Invitation deleted ${invitationId}`);
    }

    revalidatePath("/");

    return { user: deletedUser };
  });

export const createEmptySeatsAction = sysAdminActionClient
  .schema(createEmptySeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, productId, seats } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const product = await getProductById(productId);

    if (!product) {
      logger.error(`Product not found for ${productId}`);
      throw new ActionError("Product not found");
    }

    // Create empty seats
    const emptySeats = await createSeats(
      Array.from({ length: seats }).map(() => ({
        organizationId,
        productId,
        name: "",
        email: "",
        assignedAt: null,
      })),
    );

    logger.info(
      `Created ${emptySeats.count} empty seats for ${organizationId}`,
    );

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { seats: emptySeats };
  });

export const deleteSeatsAction = sysAdminActionClient
  .schema(deleteSeatsSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId, seats } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const dbSeats = await searchSeats({
      id: {
        in: seats.map((seat) => seat.id),
      },
    });

    if (dbSeats.length === 0) {
      logger.error(`Seats not found for ${seats.map((seat) => seat.id)}`);
      throw new ActionError("Seats not found");
    }

    // If there are assigned seats, revoke the product in Kajabi
    if (environment === "production") {
      const assignedSeats = dbSeats.filter((seat) => seat.assignedAt);

      if (assignedSeats.length === 0) {
        logger.error(
          `No assigned seats found for ${seats.map((seat) => seat.id)}`,
        );
        throw new ActionError("No assigned seats found");
      }

      await Promise.all(
        assignedSeats.map(async (seat) => {
          const product = await getProductById(seat.productId);

          if (!product) {
            logger.error(`Product not found for ${seat.productId}`);
            throw new ActionError("Product not found");
          }

          if (!seat.email || !seat.name) {
            logger.error(`Seat not assigned for ${seat.id}`);
            throw new ActionError("Seat not assigned");
          }

          await revokeProduct(
            product?.name as KajabiProduct,
            seat.name?.split(" ")[0],
            seat.name?.split(" ")[1],
            seat.email,
          );

          logger.info(`Seat for ${seat.email} revoked in Kajabi`);
        }),
      );
    }

    const deletedSeats = await deleteSeats({
      id: {
        in: seats.map((seat) => seat.id),
      },
    });

    if (deletedSeats.count === 0) {
      logger.error(`Seats not found for ${seats.map((seat) => seat.id)}`);
      throw new ActionError("Seats not found");
    }

    logger.info(`Seats deleted: ${dbSeats.map((seat) => seat.id).join(", ")}`);

    revalidatePath(`/admin/organizations/${organizationId}`);

    return { seats: deletedSeats };
  });

export const assignSeatAction = sysAdminActionClient
  .schema(assignSeatSchema)
  .action(async ({ parsedInput }) => {
    const { seatId, name, email, productId } = parsedInput;

    const product = await getProductById(productId);

    if (!product) {
      logger.error(`Product not found for ${productId}`);
      throw new ActionError("Product not found");
    }

    const seat = await getSeatById(seatId);

    if (!seat) {
      logger.error(`Seat not found for ${seatId}`);
      throw new ActionError("Seat not found");
    }

    if (seat.assignedAt) {
      logger.error(`Seat already assigned for ${seatId}`);
      throw new ActionError("Seat already assigned");
    }

    // First assign the seat in Kajabi
    if (environment === "production") {
      if (!seat.email || !seat.name) {
        logger.error(`Seat not assigned for ${seatId}`);
        throw new ActionError("Seat not assigned");
      }

      const firstName = seat.name?.split(" ")[0];
      const lastName = seat.name?.split(" ")[1];

      await grantProduct(
        product.name as KajabiProduct,
        firstName,
        lastName,
        seat.email,
      );

      logger.info(`Seat for ${seat.email} assigned in Kajabi`);
    }

    // Assign seat
    const assignedSeat = await updateSeatById(seatId, {
      name,
      email,
      assignedAt: new Date(),
    });

    logger.info(`Seat ${seatId} assigned to ${email}`);

    return {
      assignedSeat,
    };
  });
