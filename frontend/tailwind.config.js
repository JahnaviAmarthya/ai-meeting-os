/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#0B0F19",
          secondary: "#111827",
        },
        card: "#1A2332",
        accent: {
          DEFAULT: "#7C3AED",
          hover: "#8B5CF6",
          soft: "rgba(124, 58, 237, 0.12)",
        },
        success: "#22C55E",
        warning: "#F59E0B",
        danger: "#EF4444",
        text: {
          primary: "#F8FAFC",
          secondary: "#94A3B8",
        },
        border: {
          subtle: "rgba(148, 163, 184, 0.12)",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(124, 58, 237, 0.15), 0 8px 24px -8px rgba(124, 58, 237, 0.35)",
        card: "0 1px 2px rgba(0,0,0,0.4), 0 8px 24px -12px rgba(0,0,0,0.5)",
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)",
        "surface-gradient": "linear-gradient(180deg, #151B2C 0%, #111827 100%)",
      },
    },
  },
  plugins: [],
};
