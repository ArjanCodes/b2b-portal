import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCourses } from "@/features/courses/db";
import { getOrganizationById } from "@/features/organizations/db";
import { toQuoteView } from "@/features/quotes/core";
import { listQuotes } from "@/features/quotes/stripe";
import { CreateQuote } from "./create";
import { QuotesTable } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationQuotes = async (props: Props) => {
  const { organizationId } = props;

  const [organization, courses] = await Promise.all([
    getOrganizationById(organizationId),
    getCourses(),
  ]);

  if (!organization) {
    return null;
  }

  // An organization without a Stripe customer has no quotes to list; the tab
  // still renders with its empty state.
  const quotes = organization.stripeCustomerId
    ? (await listQuotes({ customer: organization.stripeCustomerId })).data.map(
        toQuoteView,
      )
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quotes</CardTitle>
        <CardDescription>View and manage organization quotes.</CardDescription>
      </CardHeader>
      <CardContent>
        <QuotesTable
          data={quotes.map((quote) => ({
            id: quote.id,
            organizationId,
            number: quote.number || "",
            status: quote.status,
            statusLabel: quote.statusLabel,
            amountTotal: quote.amountTotal,
            currency: quote.currency,
            expiresAt: Math.floor(quote.expiresAt.getTime() / 1000),
          }))}
        />
      </CardContent>
      <CardFooter>
        <CreateQuote
          organizationId={organizationId}
          courses={courses.filter((course) => !course.archived)}
        />
      </CardFooter>
    </Card>
  );
};
