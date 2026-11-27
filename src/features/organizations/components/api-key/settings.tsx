import { MoveRightIcon } from "lucide-react";
import Link from "next/link";
import { FORM_WIDTH } from "@/components/dashboard/page";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CopyToClipboardButton } from "@/components/ui/copy-to-clipboard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOrganizationById } from "@/features/organizations/db";
import { isOrganizationAdmin } from "@/lib/auth/policy";
import { getCurrentSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { DeleteApiKey } from "./delete";
import { GenerateApiKey } from "./generate";
import { RegenerateApiKey } from "./regenerate";

export const ApiKeySettings = async () => {
  const authed = await getCurrentSession();

  if (!authed || !isOrganizationAdmin(authed.user)) {
    return null;
  }

  const { user } = authed;

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    return null;
  }

  const { apiKey, appId } = organization;

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>API Credentials</CardTitle>
          <CardDescription>
            You can generate, regenerate, and delete your API key here. Once
            your API key is generated, you cannot retrieve it again. Make sure
            to store it in a safe place. You can use this key to authenticate
            your requests to the API. If you lose your key, you can regenerate
            it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {apiKey ? (
            <div className={cn("grid gap-6", FORM_WIDTH)}>
              <div className="flex items-end gap-2">
                <div className="grid w-full gap-2">
                  <Label htmlFor="app-id">App ID</Label>
                  <Input
                    id="app-id"
                    name="appId"
                    readOnly
                    defaultValue={appId}
                  />
                </div>
                <CopyToClipboardButton title="Copy app ID" value={appId} />
              </div>
              <div className="flex items-end gap-2">
                <div className="grid w-full gap-2">
                  <Label htmlFor="api-key">API key</Label>
                  <Input
                    id="api-key"
                    name="apiKey"
                    disabled
                    type="password"
                    value="************************************"
                  />
                </div>
                <RegenerateApiKey />
              </div>
            </div>
          ) : (
            <GenerateApiKey />
          )}
        </CardContent>
        {apiKey ? (
          <CardFooter>
            <div className="flex flex-wrap gap-3">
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
          </CardFooter>
        ) : null}
      </Card>
    </div>
  );
};
