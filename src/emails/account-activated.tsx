import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "react-email";
import { config } from "@/config";
import "../app/globals.css";

interface AccountActivatedMailProps {
  firstName: string;
  orderUrl: string;
}

const AccountActivatedMail = (props: AccountActivatedMailProps) => {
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
        <Preview>Your account is now active</Preview>
        <Body className="text-center font-sans">
          <Container className="mx-auto mt-5 w-full max-w-md rounded-lg border border-solid border-gray-100 bg-white p-[20px]">
            <Section>
              <Img
                src={`${config.url}/logo-light.png`}
                alt="Arjan Codes"
                width={160}
                className="mx-auto"
              />
            </Section>
            <Section className="mx-auto my-0">
              <Text className="text-left text-base">
                Dear {props.firstName},
              </Text>
              <Text className="text-left text-base">
                Thank you for registering your company on the ArjanCodes
                Business Portal. We&apos;re happy to confirm that your account
                has been activated. You can now login to the portal, place
                orders and assign seats.
              </Text>
            </Section>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.orderUrl}
                className="bg-primary text-background mx-auto rounded-md px-6 py-3 text-center font-semibold"
              >
                Order your first seats
              </Button>
            </Section>
            <Section className="mx-auto my-0">
              <Text className="text-left text-base">
                For a walkthrough of the portal and its capabilities, check out
                this video:
              </Text>
              <Link href={config.portalOverviewVideo.url}>
                <Img
                  src={config.portalOverviewVideo.thumbnailUrl}
                  alt="ArjanCodes - Business Portal Overview"
                  className="h-auto w-full max-w-full rounded-lg"
                />
              </Link>
            </Section>
            <Section className="mx-auto my-0">
              <Text className="text-left text-base">
                If you have any questions or suggestions, feel free to reach out
                to us by sending an email to{" "}
                <Link
                  href={`mailto:${config.email.support}`}
                  className="text-primary underline"
                >
                  {config.email.support}
                </Link>
                .
              </Text>
              <Text className="text-left text-base">
                Cheers,
                <br />
                Arjan
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
};

AccountActivatedMail.PreviewProps = {
  firstName: "Nina",
  orderUrl: "",
};

export default AccountActivatedMail;
