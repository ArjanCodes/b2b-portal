import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import Markdown from "react-markdown";

type Props = {
  buttonText?: string;
  description: string;
};

export function MarkdownDescriptionDialog(props: Props) {
  const { description, buttonText } = props;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg">
          {buttonText || "Show Details"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <div className="prose-sm prose-ul:list-disc">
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
