"use client";

import Markdown from "react-markdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Props = {
  trigger: React.ReactNode;
  description: string;
};

export function MarkdownDescriptionDialog(props: Props) {
  const { description, trigger } = props;
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[85dvh] grid-rows-[minmax(0,1fr)_auto] sm:max-w-xl">
        <DialogTitle className="sr-only">Course description</DialogTitle>
        <div className="prose-sm prose-ul:list-disc overflow-y-auto pr-2">
          <Markdown remarkPlugins={[]}>{description}</Markdown>
        </div>
        <DialogFooter className="sm:justify-start">
          <DialogClose asChild>
            <Button type="button">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
