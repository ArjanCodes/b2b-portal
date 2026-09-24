import { requireSysAdmin } from "@/lib/auth/rsc";

export default async function Page() {
  await requireSysAdmin();

  return (
    <div className="grid gap-4 p-4 lg:gap-6 lg:p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
      <p className="text-sm text-muted-foreground">
        The list of invoices across all organizations arrives soon.
      </p>
    </div>
  );
}
