import { verifyTwoFactorAuth } from "@/actions/auth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QRCodeViewer } from "@/components/ui/qr-code";
import { CopyIcon } from "lucide-react";
import Link from "next/link";

export function TFADialog() {
  return (
    <Form action={verifyTwoFactorAuth} id="verify-2fa">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button className="w-fit">Enable 2FA</Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Two Factor Authentication Set Up
            </AlertDialogTitle>
          </AlertDialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm">
                <span className="font-bold">1. </span>
                Download your preferred authenticator app to your phone (any
                will work). If you don&apos;t have a preferred app, we recommend
                using{" "}
                <Link
                  href="https://support.google.com/accounts/answer/1066447?sjid=15411179999775823337-EU"
                  className="text-blue-600"
                  prefetch={false}
                  target="_blank"
                >
                  Google Authenticator
                </Link>
                .
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm">
                <span className="font-bold">2. </span>
                Use your app to take a photo of the QR code.
              </p>
              <div className="flex justify-center">
                <QRCodeViewer url="otpauth://totp/b2b-portal:tevci93%2Blearntail%40gmail.com?secret=Z4TQLJGZE6OUQGYY7OZRRC4JV3O3B6FH&issuer=b2b-portal" />
              </div>
              <p className="text-sm text-center">
                Copy the code below if you can&apos;t take a photo.
              </p>
              <div className="flex gap-2">
                <Input
                  type="password"
                  value="Z4TQLJGZE6OUQGYY7OZRRC4JV3O3B6FH"
                  readOnly
                />
                <Button size="icon" variant="outline">
                  <CopyIcon className="w-4 h-4" />
                  <span className="sr-only">Copy</span>
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm">
                <span className="font-bold">3. </span>
                Enter the 6-digit code provided by your app and then verify.
              </p>
              <div className="space-y-2">
                <Label htmlFor="code">Enter Code</Label>
                <Input id="code" placeholder="Enter Code" name="code" />
              </div>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="ghost">Cancel</Button>
            </AlertDialogCancel>
            <AlertDialogAction>
              <Button type="submit" form="verify-2fa">
                Verify Code
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}
