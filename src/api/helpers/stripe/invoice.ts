import { config } from "@/config";
import SeatsAvailableMail from "@/emails/seats-available";
import { getCourseByStripeId } from "@/lib/crud/courses";
import { createEmptySeatsForCourse } from "@/lib/crud/seats";
import { searchUsers } from "@/lib/crud/users";
import { logger } from "@/lib/logger";
import { sendMail } from "@/lib/scaleway-email";
import stripe from "@/lib/stripe";
import { Course, Organization } from "@prisma/client";
import { render } from "@react-email/components";
import { NextResponse } from "next/server";
import Stripe from "stripe";

export const sendSeatsAvailableEmail = async (
  organization: Organization,
  course: Course,
) => {
  logger.info(
    `Sending seats available email to admin user for course ${course.id} in organization ${organization.id}`,
  );

  const users = await searchUsers(
    {
      organizationId: organization.id,
    },
    { orderBy: { createdAt: "asc" } },
  );

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    logger.error("Admin user not found for organization:", organization.id);
    return new NextResponse("Webhook Error: Admin user not found", {
      status: 400,
    });
  }

  const emailHtml = await render(
    SeatsAvailableMail({
      seatAssignmentUrl: `${config.url}/dashboard/courses/${course.id}/seats`,
    }),
  );

  await sendMail({
    to: adminUser.email,
    subject: "Seats available for your course",
    html: emailHtml,
    cc: ["info@arjancodes.com", "business@arjancodes.com"],
  });

  logger.info(
    `Seats available email sent to admin user ${adminUser.email} for course ${course.id} in organization ${organization.id}`,
  );
};

export const fulfillSeats = async (
  invoice: Stripe.Invoice,
  organization: any,
  expectedPolicy: string,
): Promise<NextResponse | null> => {
  const seatAccessPolicy = organization.seatAccessPolicy;

  if (seatAccessPolicy !== expectedPolicy) {
    logger.info(`Seat access policy is not set to ${expectedPolicy}`);
    return new NextResponse(
      `Webhook: Seat access policy not set to ${expectedPolicy}`,
      {
        status: 200,
      },
    );
  }

  for (const lineItem of invoice.lines.data) {
    if (!lineItem.price) {
      logger.error("Line item price is missing");
      return new NextResponse("Webhook Error: Invalid line item data", {
        status: 400,
      });
    }

    const product = await stripe.products.retrieve(
      lineItem.price.product as string,
    );

    if (!product || !product.metadata) {
      logger.error("Product data is missing");
      return new NextResponse("Webhook Error: Invalid product data", {
        status: 400,
      });
    }

    const course = await getCourseByStripeId(product.id);

    if (!course) {
      logger.error("Course not found for product ID:", product.id);
      return new NextResponse("Webhook Error: Course not found", {
        status: 400,
      });
    }

    const quantity = lineItem.quantity || 0;
    logger.info(
      `Creating ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
    );
    await createEmptySeatsForCourse(course.id, organization.id, quantity);
    logger.info(
      `Created ${quantity} empty seats for course ${course.id} in organization ${organization.id}`,
    );

    await sendSeatsAvailableEmail(organization, course);
  }

  return null;
};
