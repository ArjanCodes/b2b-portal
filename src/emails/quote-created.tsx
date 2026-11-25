import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "react-email";
import { config } from "@/config";
import "../app/globals.css";

interface QuoteCreatedMailProps {
  organizationName: string;
  quoteNumber: string;
  courseName: string;
  seats: number;
  total: string;
  expiresOn: string;
  quotesUrl: string;
  acceptUrl: string;
  declineUrl: string;
}

const DetailRow = (props: { label: string; value: string | number }) => (
  <Row className="border-0 border-b border-solid border-gray-100">
    <Column className="py-2 text-left text-sm text-gray-700">
      {props.label}
    </Column>
    <Column className="py-2 text-right text-sm font-semibold">
      {props.value}
    </Column>
  </Row>
);

const QuoteCreatedMail = (props: QuoteCreatedMailProps) => {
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
        <Preview>{`Quote ${props.quoteNumber} is ready for you to review`}</Preview>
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
            <Heading className="text-center">Your quote is ready</Heading>
            <Section className="mx-auto my-0">
              <Text className="text-left text-base">
                We created a quote for {props.organizationName}. Accept it to
                receive the invoice and your course seats, or decline it if you
                no longer need it.
              </Text>
            </Section>
            <Section className="my-4">
              <DetailRow label="Quote" value={props.quoteNumber} />
              <DetailRow label="Course" value={props.courseName} />
              <DetailRow label="Seats" value={props.seats} />
              <DetailRow label="Total" value={props.total} />
              <DetailRow label="Valid until" value={props.expiresOn} />
            </Section>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.acceptUrl}
                className="bg-primary text-background mx-2 my-1 rounded-md px-6 py-3 text-center font-semibold"
              >
                Accept quote
              </Button>
              <Button
                href={props.declineUrl}
                className="text-background mx-2 my-1 rounded-md border border-solid border-gray-300 px-6 py-3 text-center font-semibold"
              >
                Decline quote
              </Button>
            </Section>
            <Section>
              <Text className="text-left text-sm text-gray-700">
                Both buttons open the portal and ask you to confirm. Nothing
                changes until you do. You can also{" "}
                <Link href={props.quotesUrl} className="text-primary underline">
                  view all your quotes
                </Link>{" "}
                and download this one as a PDF.
              </Text>
              <Text className="m-0 px-10 text-center text-gray-700">
                If you have any questions, send an email to{" "}
                <Link
                  href={`mailto:${config.email.main}`}
                  className="text-primary underline"
                >
                  {config.email.main}
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
};

QuoteCreatedMail.PreviewProps = {
  organizationName: "Acme Corporation",
  quoteNumber: "QT-1A2B3C4D-0001",
  courseName: "The Software Designer Mindset",
  seats: 10,
  total: "€4,250.00",
  expiresOn: "25 Dec 2026",
  quotesUrl: "",
  acceptUrl: "",
  declineUrl: "",
};

export default QuoteCreatedMail;
