import { TFADialog } from "@/components/dashboard/settings/2fa-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const Page = () => {
  return (
    // <main className="flex min-h-[calc(100vh_-_theme(spacing.16))] flex-1 flex-col gap-4 bg-muted/40 p-4 md:gap-8 md:p-10">
    //   <div className="mx-auto grid w-full max-w-6xl gap-2">
    //     <h1 className="text-3xl font-semibold">Settings</h1>
    //   </div>
    //   <div className="mx-auto grid w-full max-w-6xl items-start gap-6">
    //     <Card>
    //       <CardHeader>
    //         <CardTitle>2FA Authentication</CardTitle>
    //         <CardDescription>
    //           Add an extra layer of security to your account
    //         </CardDescription>
    //       </CardHeader>
    //       <CardContent>
    //         <TFADialog />
    //       </CardContent>
    //     </Card>
    //   </div>
    // </main>
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div className="flex items-center">
        <h1 className="text-lg font-semibold md:text-2xl">Settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>2FA Authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TFADialog />
        </CardContent>
      </Card>
    </main>
  );
};

export default Page;
