import type { Config } from "tailwindcss";

/** Every color is an OKLCH channel triple in globals.css, so opacity modifiers work. */
const c = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/components/**/*.{js,ts,jsx,tsx,mdx}", "./src/app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: c("canvas"),
        surface: { 1: c("surface-1"), 2: c("surface-2"), 3: c("surface-3") },
        line: { DEFAULT: c("line"), strong: c("line-strong") },
        ink: { DEFAULT: c("ink"), 2: c("ink-2"), 3: c("ink-3") },
        signal: { DEFAULT: c("signal"), ink: c("signal-ink") },
        warn: c("warn"),
        danger: c("danger"),
        info: c("info"),
        background: c("canvas"),
        foreground: c("ink"),
      },
      fontFamily: {
        sans: ["var(--font-body)", "ui-sans-serif", "system-ui"],
        display: ["var(--font-display)", "var(--font-body)", "ui-sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["clamp(3.1rem, 9vw, 9rem)", { lineHeight: "0.9", letterSpacing: "-0.045em" }],
        h1: ["clamp(2.4rem, 5vw, 4.5rem)", { lineHeight: "0.98", letterSpacing: "-0.035em" }],
        h2: ["clamp(1.9rem, 3.4vw, 3rem)", { lineHeight: "1.04", letterSpacing: "-0.03em" }],
        title: ["clamp(1.9rem, 2.6vw, 2.5rem)", { lineHeight: "1.05", letterSpacing: "-0.03em" }],
      },
      borderRadius: { DEFAULT: "4px", md: "6px", lg: "10px" },
      transitionTimingFunction: {
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
        snap: "cubic-bezier(0.23, 1, 0.32, 1)",
        sheet: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
