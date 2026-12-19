import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        elevated: "var(--bg-elevated)",
        ink: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
        accent: {
          crimson: "var(--accent-crimson)",
          "crimson-hover": "var(--accent-crimson-hover)",
          brass: "var(--accent-brass)",
          navy: "var(--accent-navy)",
          olive: "var(--accent-olive)",
          danger: "var(--accent-danger)",
        },
        hairline: "var(--border-hairline)",
        "hairline-strong": "var(--border-strong)",
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', "Georgia", '"Times New Roman"', "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        archival: "2px",
        folio: "4px",
      },
      boxShadow: {
        plate: "0 1px 2px rgba(28, 25, 23, 0.06), 0 4px 12px rgba(28, 25, 23, 0.05)",
        drawer: "0 8px 28px rgba(28, 25, 23, 0.14)",
      },
      transitionTimingFunction: {
        archival: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      transitionDuration: {
        fast: "150ms",
        normal: "220ms",
      },
    },
  },
  plugins: [],
};

export default config;
