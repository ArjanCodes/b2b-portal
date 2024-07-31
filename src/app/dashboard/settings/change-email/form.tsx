import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";

type Props = {
  email: string;
};

export const ChangeEmailForm = (props: Props) => {
  const { email } = props;
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" defaultValue={email} disabled />
      </div>
      <Button className="w-fit" asChild>
        <Link href="/dashboard/settings/change-email">Change Email</Link>
      </Button>
    </div>
  );
};
