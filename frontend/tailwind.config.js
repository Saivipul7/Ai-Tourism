/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        canvas: "#faf9f6",
        surface: "#ffffff",
        charcoal: "#1c2420",
        brand: {
          50: "#f0f7f2",
          100: "#d9ede0",
          200: "#b5dbc3",
          300: "#84c29d",
          400: "#4ea372",
          500: "#247d4e",
          600: "#166534",
          700: "#14532d",
          800: "#114225",
          900: "#0d331d",
        },
        teal: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#115e59",
        },
        accent: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          400: "#f59e0b",
          500: "#d97706",
          600: "#b45309",
          700: "#92400e",
        },
      },
      boxShadow: {
        soft: "0 10px 30px -10px rgba(20, 40, 28, 0.10)",
        card: "0 2px 14px -2px rgba(20, 40, 28, 0.06)",
      },
    },
  },
  plugins: [],
};
