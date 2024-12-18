import { Step } from ".";

export const steps: {
  tour: string;
  steps: Step[];
}[] = [
  {
    tour: "billing",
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
    tour: "order",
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
        nextRoute: "/dashboard/courses/66951fb942a33dd06c85e346/order",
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
];
