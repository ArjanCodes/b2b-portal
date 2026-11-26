"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";

const FALLBACK_ERROR = "An error occurred while downloading the quote PDF";
const PREPARING = "Preparing the quote PDF. This takes a few seconds.";

const saveFile = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

export const useQuotePdfDownload = (href: string, filename: string) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    if (isDownloading) {
      return;
    }

    setIsDownloading(true);
    const id = toast.loading(PREPARING);
    try {
      const response = await fetch(href);
      const isPdf = response.headers
        .get("content-type")
        ?.startsWith("application/pdf");

      if (!response.ok || !isPdf) {
        toast.error(response.ok ? FALLBACK_ERROR : await response.text(), {
          id,
        });
        return;
      }

      saveFile(await response.blob(), `${filename}.pdf`);
      toast.success("Quote PDF downloaded", { id });
    } catch {
      toast.error(FALLBACK_ERROR, { id });
    } finally {
      setIsDownloading(false);
    }
  };

  return { download, isDownloading };
};

type Props = {
  quoteId: string;
  number: string;
};

export const DownloadQuotePdf = (props: Props) => {
  const { quoteId, number } = props;
  const { download, isDownloading } = useQuotePdfDownload(
    `/admin/quotes/${quoteId}/pdf`,
    number || quoteId,
  );

  return (
    <RowAction
      icon={Download}
      label="Download PDF"
      busy={isDownloading}
      onClick={download}
    />
  );
};
