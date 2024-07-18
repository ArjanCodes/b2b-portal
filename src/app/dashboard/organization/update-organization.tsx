"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Organization } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { updateOrganizationAction } from "./action";

type Props = {
  organization: Organization;
};

export const UpdateOrganizationForm = (props: Props) => {
  const { organization } = props;

  // @ts-expect-error
  const boundUpdateOrganizationAction = updateOrganizationAction.bind(
    null,
    organization.id,
  );

  const { execute, status } = useAction(boundUpdateOrganizationAction);

  return (
    <form className="grid gap-6" action={execute}>
      <div className="grid gap-2">
        <Label>Organization Name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={organization.name}
          required
        />
      </div>
      <Button type="submit" className="w-fit" disabled={status === "executing"}>
        {status === "executing" ? (
          <Loader2Icon className="mr-2 size-4 animate-spin" />
        ) : null}
        Save changes
      </Button>
    </form>
  );
};
