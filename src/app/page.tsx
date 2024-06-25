import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";

type Props = {};

const Page = async (props: Props) => {
  const { user } = await validateSession();

  if (!user) {
    return redirect("/auth/login");
  } else if (!user.emailVerified) {
    return redirect("/auth/email-verification");
  } else {
    return redirect("/dashboard");
  }
};

export default Page;
