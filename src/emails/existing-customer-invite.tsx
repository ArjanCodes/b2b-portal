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

interface ExistingCustomerInviteMailProps {
  resetPasswordUrl: string;
}

const ExistingCustomerInviteMail = (props: ExistingCustomerInviteMailProps) => {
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
        <Preview>You are invited to ArjanCodes Business.</Preview>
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
              You are invited to join ArjanCodes Business
            </Heading>
            <Text className="text-center text-base">
              You have been invited to join ArjanCodes Business. Click the link
              below to set up your password.
            </Text>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.resetPasswordUrl}
                className="mx-auto rounded-md bg-primary px-6 py-3 text-center font-semibold text-background"
              >
                Setup password
              </Button>
            </Section>
            <Section>
              <Text className="m-0 px-10 text-center text-gray-700">
                For any questions, please contact support at{" "}
                <Link
                  href={`mailto:${config.supportEmail}`}
                  className="text-primary underline"
                >
                  {config.supportEmail}
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
};

ExistingCustomerInviteMail.PreviewProps = {
  resetPasswordUrl: "",
};

export default ExistingCustomerInviteMail;
