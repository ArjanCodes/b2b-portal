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
} from "react-email";
import { config } from "@/config";
import "../app/globals.css";

interface SeatsAvailableMailProps {
  seatAssignmentUrl: string;
}

const SeatsAvailableMail = (props: SeatsAvailableMailProps) => {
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
        <Preview>Seats available for your course</Preview>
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
            <Heading className="text-center">
              Your seats are ready to assign
            </Heading>
            <Section className="mx-auto my-0">
              <Text className="text-left text-base">
                Thank you for placing your order. We&apos;re happy to confirm
                that the course seats you ordered are now available to you in
                the ArjanCodes business portal.
              </Text>
              <Text className="text-left text-base">
                <strong>Each seat is for one person.</strong> Once assigned, a
                seat stays with that team member. You can undo an assignment for{" "}
                {config.seats.gracePeriodHours} hours, after that the seat
                cannot be transferred.
              </Text>
              <Text className="text-left text-base">
                You&apos;ll receive a separate email with the invoice. For a
                walkthrough of the portal and how to assign a course seat to a
                team member, check out this{" "}
                <Link
                  href="https://youtu.be/DgGx5jfbm88"
                  className="text-primary underline"
                >
                  video.
                </Link>
              </Text>
            </Section>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.seatAssignmentUrl}
                className="bg-primary text-background mx-auto rounded-md px-6 py-3 text-center font-semibold"
              >
                Assign your seats
              </Button>
            </Section>
            <Section>
              <Text className="m-0 px-10 text-center text-gray-700">
                If you have any questions or suggestions, feel free to reach out
                to us by sending an email to{" "}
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

SeatsAvailableMail.PreviewProps = {
  seatAssignmentUrl: "",
};

export default SeatsAvailableMail;
