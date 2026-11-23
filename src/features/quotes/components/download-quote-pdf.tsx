"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";

type Props = {
  quoteId: string;
  number: string;
};

const FALLBACK_ERROR = "An error occurred while downloading the quote PDF";

const saveFile = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

export const DownloadQuotePdf = (props: Props) => {
  const { quoteId, number } = props;
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      const response = await fetch(`/admin/quotes/${quoteId}/pdf`);
      const isPdf = response.headers
        .get("content-type")
        ?.startsWith("application/pdf");

      if (!response.ok || !isPdf) {
        toast.error(response.ok ? FALLBACK_ERROR : await response.text());
        return;
      }

      saveFile(await response.blob(), `${number || quoteId}.pdf`);
    } catch {
      toast.error(FALLBACK_ERROR);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <RowAction
      icon={Download}
      label="Download PDF"
      disabled={isDownloading}
      onClick={download}
    />
  );
};
