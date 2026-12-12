module.exports = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        parchment: "#FAF8F5",
        ink: "#18181B",
        stoneMuted: "#71717A",
        paperBorder: "#E7E5E4",
        indigoAccent: "#4F46E5",
        emeraldAccent: "#059669",
        coralAccent: "#E11D48",
      },
      fontFamily: {
        display: ["Plus Jakarta Sans", "sans-serif"],
        sans: ["Plus Jakarta Sans", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      screens: {
        xs: "450px",
      },
    },
  },
  plugins: [],
};
