import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getLearnersByOrganization } from "@/features/learners/db";
import { CreateLearner } from "./create";
import { Learners } from "./table";

type Props = {
  organizationId: string;
};

export const OrganizationLearners = async (props: Props) => {
  const { organizationId } = props;

  const learners = await getLearnersByOrganization(organizationId);

  const data = (learners || []).map((learner) => {
    return {
      id: learner.id || "",
      name: learner.name || "",
      email: learner.email || "",
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Learners</CardTitle>
        <CardDescription>View and manage learners.</CardDescription>
      </CardHeader>
      <CardContent>
        <Learners data={data} />
      </CardContent>
      <CardFooter>
        <CreateLearner />
      </CardFooter>
    </Card>
  );
};
