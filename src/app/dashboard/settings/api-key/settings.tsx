import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { validateLuciaSession } from "@/lib/auth";
import { MoveRightIcon } from "lucide-react";
import Link from "next/link";
import { DeleteApiKey } from "./delete";
import { GenerateApiKey } from "./generate";
import { RegenerateApiKey } from "./regenerate";
type Props = {};

export const ApiKeySettings = async (props: Props) => {
  const { user } = await validateLuciaSession();

  if (!user) {
    return null;
  }

  const { apiKey } = user;

  return (
    <div>
      <Card>
        <CardHeader>
          <CardTitle>API Key Settings</CardTitle>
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
            <div className="flex items-end gap-2">
              <div className="grid w-1/2 gap-2">
                <Label>API Key</Label>
                <Input
                  name="apiKey"
                  disabled
                  type="password"
                  value="************************************"
                />
              </div>
              <RegenerateApiKey />
            </div>
          ) : (
            <GenerateApiKey />
          )}
        </CardContent>
        {apiKey ? (
          <CardFooter>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="max-sm:w-full">
                <Link href="/api/v0/reference/docs" target="_blank">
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
