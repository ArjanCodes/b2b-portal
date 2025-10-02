import { config } from "@/config";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import "../app/globals.css";

interface ResetPasswordMailProps {
  resetPasswordUrl: string;
}

const ResetPasswordMail = (props: ResetPasswordMailProps) => {
  return (
    <Tailwind
      config={{
        theme: {
          extend: {
            colors: {
              background: {
                DEFAULT: "#142D45",
                light: "#2A5677",
              },
              primary: {
                DEFAULT: "#00D396",
                light: "#A1F7DB",
              },
              fog: {
                DEFAULT: "#EDEDF0",
              },
            },
          },
        },
      }}
    >
      <Html>
        <Head />
        <Preview>You have requested to change your password</Preview>
        <Body className="text-center font-sans">
          <Container className="mx-auto mt-5 w-full max-w-md rounded-lg border border-solid border-gray-100 bg-white p-[20px] shadow-sm">
            <Section>
              <Img
                src={`${config.url}/logo-light.png`}
                alt="Arjan Codes"
                width={160}
                className="mx-auto"
              />
            </Section>
            <Heading className="text-center">
              You have requested to reset your password!
            </Heading>
            <Text className="text-center text-base">
              To proceed with this change, click the button below. You will be
              redirected to a page to change your password.
            </Text>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.resetPasswordUrl}
                className="mx-auto rounded-md bg-primary px-6 py-3 text-center font-semibold text-background"
              >
                Reset Password
              </Button>
            </Section>
            <Section>
              <Text className="m-0 px-10 text-center text-gray-700">
                If you did not request this change, please contact support at{" "}
                <Link
                  href={`mailto:${config.email.support}`}
                  className="text-primary underline"
                >
                  {config.email.support}
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
};

ResetPasswordMail.PreviewProps = {
  resetPasswordUrl: "",
};

export default ResetPasswordMail;
