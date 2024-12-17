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
    tour: "tour2",
    steps: [
      {
        icon: <>🌟</>,
        title: "Welcome to Tour 2!",
        content: <>This is step 1 of Tour 2</>,
        selector: "#tour2-step1",
        side: "top",
        showControls: true,
        pointerPadding: 0,
        pointerRadius: 11,
      },
      {
        icon: <>🔥</>,
        title: "Feel the heat!",
        content: <>This is step 2 of Tour 2</>,
        selector: "#tour2-step2",
        side: "top",
        showControls: true,
        pointerPadding: 0,
        pointerRadius: 999,
      },
      {
        icon: <>🎈</>,
        title: "Party time!",
        content: <>This is step 3 of Tour 2</>,
        selector: "#tour2-step3",
        side: "top",
        showControls: true,
        pointerPadding: 0,
        pointerRadius: 11,
        nextRoute: "/page-two",
      },
      {
        icon: <>🎉</>,
        title: "Celebrate!",
        content: <>This is step 4 of Tour 2</>,
        selector: "#tour2-step4",
        side: "top",
        showControls: true,
        pointerPadding: 0,
        pointerRadius: 11,
        prevRoute: "/",
      },
    ],
  },
];
