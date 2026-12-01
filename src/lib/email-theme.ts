import type { TailwindConfig } from "react-email";

export const emailTailwindConfig = {
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: "#142D45",
          light: "#2A5677",
        },
        primary: {
          DEFAULT: "#00D396",
          light: "#A1F7DB",
        },
        fog: {
          DEFAULT: "#EDEDF0",
        },
      },
    },
  },
} satisfies TailwindConfig;
