import { MoveRightIcon } from "lucide-react";
import Link from "next/link";
import { SettingsSection } from "@/components/dashboard/page-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOrganizationById } from "@/features/organizations/db";
import { getCurrentSession } from "@/lib/auth/session";
import { CopyAppId } from "./copy-app-id";
import { DeleteApiKey } from "./delete";
import { GenerateApiKey } from "./generate";
import { RegenerateApiKey } from "./regenerate";

export const ApiKeySettings = async () => {
  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    return null;
  }

  const { apiKey, appId } = organization;

  return (
    <SettingsSection
      title="API Credentials"
      description="You can generate, regenerate, and delete your API key here. Once your API key is generated, you cannot retrieve it again. Make sure to store it in a safe place. You can use this key to authenticate your requests to the API. If you lose your key, you can regenerate it."
    >
      {apiKey ? (
        <>
          <div className="grid gap-2">
            <Label>App id</Label>
            <div className="flex items-center gap-2">
              <Input
                name="appId"
                readOnly
                defaultValue={appId}
                className="font-mono text-[13px]"
              />
              <CopyAppId appId={appId} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>API key</Label>
            <div className="flex items-center gap-2">
              <Input
                name="apiKey"
                disabled
                type="password"
                value="************************************"
              />
              <RegenerateApiKey />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="outline" className="max-sm:w-full">
              <Link href="/api/v0/reference" target="_blank" prefetch={false}>
                Go to API documentation
                <MoveRightIcon className="ml-2 size-4" />
              </Link>
            </Button>
            <div className="max-sm:w-full">
              <DeleteApiKey />
            </div>
          </div>
        </>
      ) : (
        <GenerateApiKey />
      )}
    </SettingsSection>
  );
};
