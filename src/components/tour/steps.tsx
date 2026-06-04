import { config } from "@/config";
import { OnboardingTour } from "@prisma/client";
import { Step } from ".";

export const steps: {
  tour: OnboardingTour;
  steps: Step[];
}[] = [
  {
    tour: "BILLING",
    steps: [
      {
        icon: <>👋</>,
        title: "Welcome to the billing page!",
        content: (
          <>
            In this page you can update your organization&apos;s billing
            details.
          </>
        ),
        selector: "#billing-step1",
        side: "bottom",
        showControls: true,
        pointerPadding: 0,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Verify your details",
        content: (
          <>
            Make sure your organization&apos;s details you have provided during
            the registration are correct.
          </>
        ),
        selector: "#billing-step2",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Update your tax ID",
        content: <>You can enter your organization&apos;s tax ID here.</>,
        selector: "#billing-step3",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Update your billing address",
        content: (
          <>You can update your organization&apos;s billing address here.</>
        ),
        selector: "#billing-step4",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Don't forget to save!",
        content: (
          <>
            Make sure to save your changes by clicking the "Save changes"
            button.
          </>
        ),
        selector: "#billing-step5",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
    ],
  },
  {
    tour: "ORDER",
    steps: [
      {
        icon: <>👋</>,
        title: "Welcome to the courses page!",
        content: (
          <>
            In this page you can purchase courses and assign seats to your
            courses.
          </>
        ),
        selector: "#order-step1",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Select a course",
        content: (
          <>
            You can select a course from the list of available courses to
            purchase.
          </>
        ),
        selector: "#order-step2",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Click purchase seats",
        content: (
          <>
            Once you have selected a course, you can purchase seats for the
            course by clicking the "Purchase seats" button.
          </>
        ),
        selector: "#order-step3",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
        nextRoute: `/dashboard/courses/${config.onboarding.courseId}/order`,
      },
      {
        icon: <></>,
        title: "Select the number of seats",
        content: (
          <>
            You can either select a predefined number of seats or select a
            custom amount of seats.
          </>
        ),
        selector: "#order-step4",
        side: "top",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,

        prevRoute: "/dashboard/courses",
      },
      {
        icon: <></>,
        title: "You can add a reference",
        content: (
          <>
            You can add a reference or PO number to your order by entering it in
            the input field.
          </>
        ),
        selector: "#order-step5",
        side: "top",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "See the price breakdown",
        content: (
          <>
            You can see the price breakdown of your order before you proceed to
            the payment. The more seats you purchase, the more discount you get.
          </>
        ),
        selector: "#order-step6",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Place the order",
        content: (
          <>
            Click the "Place order" button to proceed. We manually process
            orders to make sure everything is correct. An email will be sent to
            you once the order is processed.
          </>
        ),
        selector: "#order-step7",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
    ],
  },
  {
    tour: "SEAT",
    steps: [
      {
        icon: <>👋</>,
        title: "Welcome to the seats page!",
        content: (
          <>
            In this page you can view and manage all the seats that are part of
            a course you have purchased.
          </>
        ),
        selector: "#seat-step1",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Seat overview",
        content: (
          <>
            Here you can see how many seats you have assigned and how many are
            remaining.
          </>
        ),
        selector: "#seat-step2",
        side: "bottom",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,
      },

      {
        icon: <></>,
        title: "Assign seats",
        content: (
          <>
            You can add assign seats to this course in two ways, either by
            filling in their details manually or by importing a csv/xlsx file.
          </>
        ),
        selector: "#seat-step3",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Add a new seat",
        content: (
          <>
            You can add a new seat by entering their name and email address and
            optionally assign them to a course. If you already created a
            learner, you can assign them to a course by selecting their name
            from the dropdown.
          </>
        ),
        selector: "#seat-step4",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "You can assign multiple seats",
        content: (
          <>
            You can add multiple seats at once by clicking the plus icon and
            fill in the details for each seat.
          </>
        ),
        selector: "#seat-step5",
        side: "left",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Submit to assign the seat(s)",
        content: (
          <>
            Click the "Submit" button to assign seat(s) to your course. If you
            tried to add a seat that already exists, they will be skipped.
          </>
        ),
        selector: "#seat-step6",
        side: "top",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Bulk create seats",
        content: (
          <>
            You can also upload a csv/xlsx file to assign multiple seats. Make
            sure you add the required columns.
          </>
        ),
        selector: "#seat-step7",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Upload the file",
        content: (
          <>
            Click the "Choose file" input to select the file you want to upload.
          </>
        ),
        selector: "#seat-step8",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Submit the file to add learners",
        content: (
          <>
            Finally, click the "Submit" button to assign the seats from the
            file. If you tried to add a seat that already exists, they will be
            skipped.
          </>
        ),
        selector: "#seat-step9",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "View assigned seats",
        content: (
          <>
            Once you assign seats, you can view all the assigned seats that are
            part of your course.
          </>
        ),
        selector: "#seat-step10",
        side: "top",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,
      },
    ],
  },
  {
    tour: "LEARNER",
    steps: [
      {
        icon: <>👋</>,
        title: "Welcome to the learners page!",
        content: (
          <>
            In this page you can view and manage all the learners that are part
            of your organization. You can also add new learners to your
            organization.
          </>
        ),
        selector: "#learner-step1",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },

      {
        icon: <></>,
        title: "Add new learners",
        content: (
          <>
            You can add new learners to your organization in two ways, either by
            filling in their details manually or by importing a csv/xlsx file.
          </>
        ),
        selector: "#learner-step2",
        side: "bottom",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Add a new learner",
        content: (
          <>
            You can add a new learner by entering their name and email address
            and optionally assign them to a course.
          </>
        ),
        selector: "#learner-step3",
        side: "top",
        showControls: true,
        pointerPadding: 20,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "You can add multiple learners",
        content: (
          <>You can add multiple learners at once by clicking the plus icon.</>
        ),
        selector: "#learner-step4",
        side: "left",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Submit the new learner(s)",
        content: (
          <>
            Click the "Submit" button to add the new learner(s) to your
            organization. If you tried to add a learner that already exists,
            they will be skipped.
          </>
        ),
        selector: "#learner-step5",
        side: "bottom",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Bulk upload learners",
        content: (
          <>
            You can also bulk upload learners by uploading a csv/xlsx file. Make
            sure you add the required columns.
          </>
        ),
        selector: "#learner-step6",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Upload the file",
        content: (
          <>
            Click the "Choose file" input to select the file you want to upload.
          </>
        ),
        selector: "#learner-step7",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "Submit the file to add learners",
        content: (
          <>
            Finally, click the "Submit" button to add the learners from the
            file. If you tried to add a learner that already exists, they will
            be skipped.
          </>
        ),
        selector: "#learner-step8",
        side: "top",
        showControls: true,
        pointerPadding: 10,
        pointerRadius: 11,
      },
      {
        icon: <></>,
        title: "View learners",
        content: (
          <>
            Once you add learners, you can view all the learners that are part
            of your organization.
          </>
        ),
        selector: "#learner-step9",
        side: "top",
        showControls: true,
        pointerPadding: 30,
        pointerRadius: 11,
      },
    ],
  },
];
