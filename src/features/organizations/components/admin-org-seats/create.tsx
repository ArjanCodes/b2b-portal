"use client";

import type { Course } from "@prisma/client";
import { LayoutGrid, Loader2Icon } from "lucide-react";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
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
import { createEmptySeatsAction } from "@/features/seats/actions";
import { createEmptySeatsSchema } from "@/features/seats/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  organizationId: string;
  courses: Course[];
  variant?: ButtonProps["variant"];
};

export const CreateEmptySeats = (props: Props) => {
  const { organizationId, courses, variant } = props;

  const [isOpen, setIsOpen] = useState(false);

  const { form, onSubmit, isExecuting } = useActionForm(
    createEmptySeatsSchema,
    createEmptySeatsAction,
    {
      mode: "onChange",
      defaultValues: {
        organizationId,
        courseId: courses[0].id,
        seats: 1,
      },
      successMessage: "Empty seats created successfully",
      errorMessage: "An error occurred while creating the user",
      onSuccess: () => setIsOpen(false),
    },
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} className="gap-2 rounded-lg">
          <LayoutGrid className="size-4" />
          Generate empty seats
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create empty seats for a course</DialogTitle>
          <DialogDescription>
            Select a course and the number of empty seats you want to create.
            You can assign these seats to users later.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={onSubmit}
            className="space-y-4"
            id="create-user"
          >
            <FormField
              control={form.control}
              name="courseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Course</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a course" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name}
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
            Create seats
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
