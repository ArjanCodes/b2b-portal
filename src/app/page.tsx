import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";

const Page = async () => {
  const { user } = await validateLuciaSession();

  if (!user) {
    return redirect("/auth/login");
  } else if (!user.emailVerified) {
    return redirect("/auth/email-verification");
  } else {
    return redirect("/dashboard");
  }
};

export default Page;
