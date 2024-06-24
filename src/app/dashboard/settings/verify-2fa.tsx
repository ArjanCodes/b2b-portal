import { Button } from "@/components/ui/button";
import Link from "next/link";

type Props = {};

export const VerifyTfa = (props: Props) => {
  return (
    <Button className="w-fit" variant="outline" asChild>
      <Link href="/dashboard/settings/2fa">Verify 2FA</Link>
    </Button>
  );
};
