import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import { searchUsers } from "@/lib/crud/users";
import { StartImpersonation } from "./start-impersonation";
type Props = {
  organizationId?: string;
};

export async function Users(props: Props) {
  const { organizationId } = props;

  const { user } = await validateLuciaSession();

  const users = await searchUsers({
    organizationId: organizationId || undefined,
  });

  return (
    <>
      {users.map((u) => {
        return (
          <TableRow key={u.id} className="h-12">
            <TableCell>{u.name}</TableCell>
            <TableCell>{u.email}</TableCell>
            <TableCell className="hidden md:table-cell">
              {new Date(u.createdAt!).toLocaleDateString()}
            </TableCell>
            <TableCell className="flex items-center justify-end gap-4">
              {u.id !== user?.id ? <StartImpersonation userId={u.id} /> : null}
              {u.id !== user?.id ? (
                <Button variant="destructive" size="sm">
                  Delete
                </Button>
              ) : null}
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}
