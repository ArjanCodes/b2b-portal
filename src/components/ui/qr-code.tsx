"use client";
import { logger } from "@/lib/logger";
import qrcode from "qrcode";
import { useLayoutEffect } from "react";

type Props = {
  url: string;
};

export const QRCodeViewer = (props: Props) => {
  const { url } = props;

  useLayoutEffect(() => {
    qrcode.toCanvas(document.getElementById("qrcode"), url, function (error) {
      if (error) {
        logger.error("Error generating QR code", { error });
      }
    });
  }, [url]);

  return <canvas id="qrcode"></canvas>;
};
