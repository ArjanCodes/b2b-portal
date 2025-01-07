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

interface AccountInReviewMailProps {
  newEmail: string;
  oldEmail: string;
}

const AccountInReviewMail = (props: AccountInReviewMailProps) => {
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
        <Body className="bg-background text-center font-sans">
          <Container className="mx-auto mt-5 w-full max-w-md rounded-lg border border-gray-300 bg-white p-10">
            <Img
              src="/static/logo-light.png"
              alt="ArjanCodes Business"
              width={160}
              height={35}
              className="mx-auto"
            />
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

AccountInReviewMail.PreviewProps = {
  newEmail: "asd@asd.com",
  oldEmail: "dsa@dsa.com",
};

export default AccountInReviewMail;
