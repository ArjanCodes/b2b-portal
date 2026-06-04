import { config } from "@/config";
import {
  Body,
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

interface VerifyChangeEmailProps {
  newEmail: string;
  oldEmail: string;
}

const VerifyChangeEmail = (props: VerifyChangeEmailProps) => {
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
        <Preview>
          Please review the following information regarding your recent email
          change.
        </Preview>
        <Body className="text-center font-sans">
          <Container className="mx-auto mt-5 w-full max-w-md rounded-lg border border-solid border-gray-100 bg-white p-[20px] shadow-xs">
            <Section>
              <Img
                src={`${config.url}/logo-light.png`}
                alt="Arjan Codes"
                width={160}
                className="mx-auto"
              />
            </Section>
            <Heading className="text-center" as="h1">
              You have successfully changed your email!
            </Heading>
            <Text className="text-center text-base">
              From now on, you will use{" "}
              <span className="font-bold">{props.newEmail}</span> instead of{" "}
              <span className="italic">{props.oldEmail}</span> to log in.
            </Text>
            <Section className="pt-4">
              <Text className="m-0 px-8 text-center text-gray-700">
                If you did not request this change, please contact us at{" "}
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

VerifyChangeEmail.PreviewProps = {
  newEmail: "asd@asd.com",
  oldEmail: "dsa@dsa.com",
};

export default VerifyChangeEmail;
