"use client";

import { createEmptySeatsAction } from "@/actions/admin/seats";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createEmptySeatsSchema } from "@/validations/admin/seats";
import { zodResolver } from "@hookform/resolvers/zod";
import { Product } from "@prisma/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  organizationId: string;
  products: Product[];
};

export const CreateEmptySeats = (props: Props) => {
  const { organizationId, products } = props;

  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<z.infer<typeof createEmptySeatsSchema>>({
    resolver: zodResolver(createEmptySeatsSchema),
    mode: "onChange",
    defaultValues: {
      organizationId,
      productId: products[0].id,
      seats: 1,
    },
  });

  const { executeAsync, isExecuting } = useAction(createEmptySeatsAction, {
    onSuccess: () => {
      toast.success("Empty seats created successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError ||
          error.serverError ||
          "An error occurred while creating the user",
      );
    },
  });

  async function onSubmit(values: z.infer<typeof createEmptySeatsSchema>) {
    await executeAsync(values);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="mr-2 size-4" />
          Create empty seats
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create empty seats for a course</DialogTitle>
          <DialogDescription>
            Select a product and the number of empty seats you want to create.
            You can assign these seats to users later.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            id="create-user"
          >
            <FormField
              control={form.control}
              name="productId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Product</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a product" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="seats"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Number of seats</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} max={100} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-user" disabled={isExecuting}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
