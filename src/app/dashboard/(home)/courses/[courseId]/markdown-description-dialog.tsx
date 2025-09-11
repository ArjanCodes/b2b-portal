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
  description: string;
};

export function MarkdownDescriptionDialog(props: Props) {
  const { description } = props;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Read more</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <div className="prose-sm prose-ul:list-disc">
          <Markdown remarkPlugins={[]}>{description}</Markdown>
        </div>
        <DialogFooter className="sm:justify-start">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Close
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
