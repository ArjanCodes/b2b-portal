import { validateSession } from "@/lib/auth";
import { TFAForm } from "./2fa-form";
import { TFAModal } from "./2fa-modal";

const Page = async () => {
  const { user } = await validateSession();

  return <TFAModal form={<TFAForm />} totpUri={user?.twoFactorUri ?? ""} />;
};

export default Page;
