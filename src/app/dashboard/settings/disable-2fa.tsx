import { disableTwoFactorAuth } from "@/actions/auth";
import { Form } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

type Props = {};

export const DisableTFA = (props: Props) => {
  return (
    <Form action={disableTwoFactorAuth}>
      <SubmitButton className="w-fit" type="submit">
        Disable 2FA
      </SubmitButton>
    </Form>
  );
};
