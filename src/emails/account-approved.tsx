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

interface SignupVerifyMailProps {
  name: string;
  loginUrl: string;
}

const AccountApprovedMail = (props: SignupVerifyMailProps) => {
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
        <Preview>Your account has been approved.</Preview>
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
              Your account has been approved!
            </Heading>
            <Text className="text-center text-base">
              Congratulations,{" "}
              <span className="font-semibold">{props.name}</span>! We have
              reviewed your account and approved it. You can now create orders
              and assign seats to your learners.
            </Text>

            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.loginUrl}
                className="mx-auto rounded-md bg-primary px-6 py-3 text-center font-semibold text-background"
              >
                Login to your account
              </Button>
            </Section>
            <Section className="pt-4">
              <Text className="m-0 px-8 text-center text-gray-700">
                If you encounter any issues, please contact support at{" "}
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

AccountApprovedMail.PreviewProps = {
  name: "John Doe",
  verificationCode: "564871",
  loginUrl: "",
};

export default AccountApprovedMail;
