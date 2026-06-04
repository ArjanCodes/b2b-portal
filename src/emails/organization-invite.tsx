import { config } from "@/config";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import "../app/globals.css";

interface OrganizationInviteMailProps {
  inviteeName: string;
  organizationName: string;
  invitationCode: string;
  invitationUrl: string;
}

const OrganizationInviteMail = (props: OrganizationInviteMailProps) => {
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
          {props.inviteeName}, you have been invited to join $
          {props.organizationName} on ArjanCodes Business.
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
            <Heading className="text-center">
              Invitation to join organization
            </Heading>
            <Text className="text-center text-base">
              <span className="font-bold">{props.inviteeName}</span>, you have
              been invited to join{" "}
              <span className="font-bold">{props.organizationName}</span> on
              ArjanCodes Business. Press the join now button and use the
              following code to join the organization.
            </Text>
            <Section className="mx-auto my-4 w-full max-w-xs rounded-md bg-gray-100">
              <Heading className="mx-auto inline-block w-full py-2 text-center tracking-widest text-black">
                {props.invitationCode}
              </Heading>
            </Section>
            <Section className="mx-auto my-7 w-auto">
              <Button
                href={props.invitationUrl}
                className="mx-auto rounded-md bg-primary px-6 py-3 text-center font-semibold text-background"
              >
                Join now!
              </Button>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
};

OrganizationInviteMail.PreviewProps = {
  inviteeName: "John Doe",
  organizationName: "Acme Corporation",
  invitationCode: "564871",
  invitationUrl: "",
};

export default OrganizationInviteMail;
