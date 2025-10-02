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

const AccountInReviewMail = () => {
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
          We are currently reviewing your information to verify your account.
        </Preview>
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
            <Heading className="text-center">Account in review</Heading>
            <Text className="text-center">
              We are currently reviewing your information to verify your
              account. You'll receive a confirmation email as soon as the
              process is complete.
            </Text>

            <Section className="pt-4">
              <Text className="m-0 px-10 text-center text-gray-700">
                If you have any questions in the meantime, feel free to reach
                out to us at{" "}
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

export default AccountInReviewMail;
