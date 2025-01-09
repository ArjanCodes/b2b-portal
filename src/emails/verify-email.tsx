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

interface VerifyMailProps {
  name: string;
  verificationCode: string;
  verificationUrl: string;
}

const VerifyMail = (props: VerifyMailProps) => {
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
          Take the final step to access your dashboard by verifying your email
          address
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
            <Heading className="text-center">
              Thanks for signing up,{" "}
              <span className="text-primary">{props.name}!</span>
            </Heading>
            <Text className="text-center text-base">
              Your account has been approved. To complete your registration,
              please verify your email address by entering the code below on the
              verification page.
            </Text>
            <Section className="mx-auto my-4 w-full max-w-xs rounded-md bg-gray-100">
              <Heading className="mx-auto inline-block w-full py-2 text-center tracking-widest text-black">
                {props.verificationCode}
              </Heading>
            </Section>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.verificationUrl}
                className="mx-auto rounded-md bg-primary px-6 py-3 text-center font-semibold text-background"
              >
                Verify Email
              </Button>
            </Section>
            <Section className="pt-4">
              <Text className="m-0 px-8 text-center text-gray-700">
                If you encounter any issues, please contact support at{" "}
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

VerifyMail.PreviewProps = {
  name: "John Doe",
  verificationCode: "564871",
  verificationUrl: "",
};

export default VerifyMail;
