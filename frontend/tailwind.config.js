/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        display: ['"Space Grotesk"', '"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        accent: {
          DEFAULT: "#6366f1",
          bright: "#22d3ee",
          amber: "#f59e0b",
          soft: "rgba(99, 102, 241, 0.16)",
        },
        surface: {
          950: "#060913",
          900: "#0b1120",
          850: "#11182d",
          800: "#162038",
        },
      },
    },
  },
  plugins: [],
};
