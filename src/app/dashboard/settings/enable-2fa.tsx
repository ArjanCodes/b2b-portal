import { enableTwoFactorAuth } from "@/actions/auth";
import { Form } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

type Props = {};

export const EnableTFA = (props: Props) => {
  return (
    <Form action={enableTwoFactorAuth}>
      <SubmitButton className="w-fit" type="submit">
        Enable 2FA
      </SubmitButton>
    </Form>
  );
};
