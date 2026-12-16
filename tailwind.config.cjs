/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        "paper-deep": "rgb(var(--paper-deep) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        signal: "rgb(var(--signal) / <alpha-value>)",
        "signal-deep": "rgb(var(--signal-deep) / <alpha-value>)",
        ember: "rgb(var(--ember) / <alpha-value>)",
        cobalt: "rgb(var(--cobalt) / <alpha-value>)",
        teal: "rgb(var(--teal) / <alpha-value>)",
        amber: "rgb(var(--amber) / <alpha-value>)",
        magenta: "rgb(var(--magenta) / <alpha-value>)",
        olive: "rgb(var(--olive) / <alpha-value>)",
        violet: "rgb(var(--violet) / <alpha-value>)",
        night: "rgb(var(--night) / <alpha-value>)",
        "night-2": "rgb(var(--night-2) / <alpha-value>)",
        "night-3": "rgb(var(--night-3) / <alpha-value>)",
        "ink-fixed": "#071019",
        "bone-fixed": "#f3eee1",
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["Archivo", "system-ui", "sans-serif"],
        mono: ["Spline Sans Mono", "ui-monospace", "monospace"],
      },
      screens: {
        xs: "450px",
        "3xl": "1680px",
      },
      letterSpacing: {
        tightest: "-0.045em",
      },
      borderRadius: {
        plate: "3px",
        panel: "5px",
        lens: "999px",
      },
      boxShadow: {
        hard: "3px 3px 0 0 rgb(var(--signal) / 0.9)",
        "hard-ink": "3px 3px 0 0 rgb(var(--ink) / 0.9)",
        "hard-signal": "3px 3px 0 0 rgb(var(--ink) / 0.8)",
        lift: "0 30px 80px -48px rgb(var(--night) / 0.55)",
        glow: "0 0 40px -8px rgb(var(--signal) / 0.35)",
        instrument: "inset 0 1px 0 0 rgb(243 238 225 / 0.06), 0 24px 70px -46px rgb(var(--night) / 0.9)",
      },
    },
  },
  plugins: [],
};
