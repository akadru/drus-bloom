import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-dm-sans)", "Google Sans Flex", "ui-sans-serif", "system-ui"],
      },
      colors: {
        // Xood brand palette
        "xood-blue": "#105AFF",
        "xood-deep-blue": "#1E31A8",
        "xood-orange": "#FF5900",
        "xood-grey": "#0C1B21",
        "xood-white": "#F2F2F2",
      },
    },
  },
  plugins: [],
} satisfies Config;
