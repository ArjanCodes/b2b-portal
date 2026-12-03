"use client";

import { useRouter } from "next/navigation";
import { listHref, PAGE_SIZE_OPTIONS } from "@/components/admin/list";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Props = {
  pathname: string;
  pageSize: number;
  status?: string;
  organization?: string;
};

export const PageSizeSelect = (props: Props) => {
  const { pathname, pageSize, status, organization } = props;
  const router = useRouter();

  return (
    <div className="flex items-center gap-2">
      <p className="text-[13px] text-muted-foreground">Rows per page</p>
      <Select
        value={`${pageSize}`}
        onValueChange={(value) =>
          router.replace(
            listHref(pathname, {
              status,
              organization,
              pageSize: Number(value),
            }),
          )
        }
      >
        <SelectTrigger aria-label="Rows per page" className="h-8 w-[70px]">
          <SelectValue placeholder={pageSize} />
        </SelectTrigger>
        <SelectContent side="top">
          {PAGE_SIZE_OPTIONS.map((size) => (
            <SelectItem key={size} value={`${size}`}>
              {size}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
