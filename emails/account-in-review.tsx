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
import "../src/app/globals.css";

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
        <Body className="bg-background text-center font-sans">
          <Container className="mx-auto mt-5 w-full max-w-md rounded-lg border border-gray-300 bg-white p-12">
            <Img
              src="/static/logo-light.png"
              alt="ArjanCodes Business"
              width={160}
              height={35}
              className="mx-auto"
            />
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
                  href="mailto:support@arjancodes.com"
                  className="text-primary underline"
                >
                  support@arjancodes.com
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
