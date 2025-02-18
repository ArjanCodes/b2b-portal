"use server";

import { config } from "@/config";
import VerifyMail from "@/emails/verify-email";
import { random } from "@/lib/auth/crypto";
import { generateEmailVerificationCode } from "@/lib/auth/email-verification";
import { hashPassword } from "@/lib/auth/password";
import { searchLearners } from "@/lib/crud/learners";
import {
  createOrganization,
  deleteOrganization,
  getOrganizationById,
  searchOrganizations,
  updateOrganizationById,
} from "@/lib/crud/organizations";
import { createUser, searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { alphabet } from "@/lib/random";
import { ActionError, sysAdminActionClient } from "@/lib/safe-action";
import { sendReactEmail } from "@/lib/sendgrid";
import stripe from "@/lib/stripe";
import { countryTaxIdMap } from "@/lib/taxid-lookup";
import {
  addOrganizationSchema,
  deleteOrganizationSchema,
  updateOrganizationSchema,
} from "@/validations/admin/organizations";
import { generateRandomString } from "@oslojs/crypto/random";
import { render } from "@react-email/components";
import { revalidatePath } from "next/cache";

/**
 * This action allows a sys admin to create a new organization.
 */

export const createOrganizationAction = sysAdminActionClient
  .schema(addOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { name, contactPerson } = parsedInput;

    if (parsedInput.stripeCustomerId) {
      const existingOrganizations = await searchOrganizations({
        where: {
          stripeCustomerId: parsedInput.stripeCustomerId,
        },
      });

      if (existingOrganizations.length > 0) {
        throw new ActionError(
          "There is already an organization for this Stripe customer ID",
        );
      }
    }

    logger.info(`Creating stripe customer for ${contactPerson.email}`);

    let stripeCustomerId = parsedInput.stripeCustomerId || "";

    if (!stripeCustomerId) {
      const stripeCustomer = await stripe.customers.create({
        email: contactPerson.email,
        name,
      });

      if (!stripeCustomer) {
        logger.error("Failed to create stripe customer", {
          email: contactPerson.email,
        });
        throw new ActionError("Failed to sign up. Please try again later.");
      }

      stripeCustomerId = stripeCustomer.id;
    }

    logger.info(`Stripe customer created ${stripeCustomerId}`);

    logger.info(`Creating organization ${name}`);

    const organization = await createOrganization({
      name,
      appId: generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
      stripeCustomerId,
      billingAddress: {
        line1: "",
        line2: "",
        city: "",
        state: "",
        postalCode: "",
        country: "",
      },
      taxId: "",
    });

    logger.info(`Organization ${name} created ${organization.id}`);

    const hashedPassword = await hashPassword(
      generateRandomString(random, alphabet("a-z", "A-Z", "0-9"), 32),
    );

    // Create an admin user for the organization
    const adminUser = await createUser({
      organizationId: organization.id,
      email: contactPerson.email,
      role: "ADMIN",
      name: contactPerson.name,
      passwordHash: hashedPassword,
      emailVerified: true,
    });

    logger.info(`Admin user created for organization ${organization.id}`);

    revalidatePath("/admin");

    return {
      organization,
    };
  });

export const updateOrganizationAction = sysAdminActionClient
  .schema(updateOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const {
      organizationId,
      name,
      stripeCustomerId,
      seatAccessPolicy,
      paymentTermDays,
      billingAddress,
      taxId,
      active,
    } = parsedInput;

    const organization = await getOrganizationById(organizationId);

    if (!organization) {
      logger.error(`Organization not found for ${organizationId}`);
      throw new ActionError("Organization not found");
    }

    const users = await searchUsers({
      organizationId,
    });

    const adminUser = users.find((user) => user.role === "ADMIN");

    if (!adminUser) {
      throw new ActionError("Organization must have an admin user");
    }

    if (!organization.active && active) {
      const verificationCode = await generateEmailVerificationCode(
        adminUser.id,
        adminUser.email,
      );

      logger.info(`Sending email verification email to user: ${adminUser.id}`);
      const emailHtml = await render(
        VerifyMail({
          verificationCode,
          verificationUrl: `${config.url}/auth/email-verification?code=${verificationCode}`,
          name: adminUser.name,
        }),
      );

      await sendReactEmail({
        to: adminUser.email,
        subject: "Your account has been approved",
        html: emailHtml,
      });
    }

    logger.info(`Updating organization ${organizationId}`);

    const updatedOrganization = await updateOrganizationById(organizationId, {
      name,
      stripeCustomerId,
      seatAccessPolicy,
      paymentTermDays,
      taxId,
      billingAddress,
      active,
    });

    logger.info(`Updated organization ${organizationId}`);

    try {
      const stripeCustomer = await stripe.customers.update(
        organization.stripeCustomerId || "",
        {
          name,
          address: {
            line1: billingAddress.line1,
            line2: billingAddress.line2,
            city: billingAddress.city,
            state: billingAddress.state,
            postal_code: billingAddress.postalCode,
            country: billingAddress.country,
          },
        },
      );

      if (taxId) {
        const taxIdTypes = countryTaxIdMap.get(
          stripeCustomer.address!.country!,
        );

        if (!taxIdTypes || !taxIdTypes.length) {
          logger.error(
            `Failed to update tax id ${taxId} for customer ${stripeCustomerId} with error: country not supported`,
          );
          throw new ActionError(
            "The country provided is not supported for tax ids. Please try again with a different country or leave the tax id field empty.",
          );
        }

        const taxIds = await stripe.customers.listTaxIds(
          organization.stripeCustomerId || "",
        );

        if (taxIds.data.length) {
          logger.info(
            `Removing existing tax ids for customer ${stripeCustomerId}`,
          );
          for (const taxId of taxIds.data) {
            await stripe.customers.deleteTaxId(stripeCustomerId, taxId.id);
          }
        }

        for (const taxIdType of taxIdTypes) {
          try {
            await stripe.customers.createTaxId(stripeCustomer.id, {
              type: taxIdType,
              value: taxId,
            });

            logger.info(
              `Successfully updated tax id ${taxId} for customer ${stripeCustomer.id}`,
            );
            break;
          } catch (error) {
            // If this is the last tax id type, throw the error
            if (taxIdType === taxIdTypes[taxIdTypes.length - 1]) {
              logger.error(
                `Failed to update tax id ${taxId} for customer ${stripeCustomer.id} with error: ${error}`,
              );
              throw new ActionError(
                "Failed to update tax id. Please check the tax id and try again.",
              );
            } else {
              logger.info(
                `Tax id type ${taxIdType} is not correct. Trying next tax id type.`,
              );
            }
          }
        }
      }
    } catch (error) {
      logger.error(`Failed to update Stripe customer: ${error}`);
    }

    logger.info(`Organization updated ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: updatedOrganization,
    };
  });

export const deleteOrganizationAction = sysAdminActionClient
  .schema(deleteOrganizationSchema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;

    const existingOrganization = await getOrganizationById(organizationId);

    if (!existingOrganization) {
      throw new ActionError("Organization not found");
    }

    const users = await searchUsers({
      organizationId,
    });

    if (users.length > 0) {
      throw new ActionError(
        "Cannot delete organization with users. Please delete users first.",
      );
    }

    const learners = await searchLearners({
      organizationId,
    });

    if (learners.length > 0) {
      throw new ActionError(
        "Cannot delete organization with learners. Please delete learners first.",
      );
    }

    if (existingOrganization.stripeCustomerId) {
      try {
        await stripe.customers.del(existingOrganization.stripeCustomerId);
        logger.info(
          `Stripe customer ${existingOrganization.stripeCustomerId} deleted for organization ${organizationId}`,
        );
      } catch (error) {
        logger.error(
          `Error deleting stripe customer for organization ${organizationId}`,
          error,
        );
      }
    }

    logger.info(`Deleting organization ${organizationId}`);

    const deletedOrganization = await deleteOrganization(organizationId);

    logger.info(`Organization deleted ${organizationId}`);

    revalidatePath("/admin/");

    return {
      organization: deletedOrganization,
    };
  });
