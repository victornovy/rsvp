import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#EEF0EE",
        card: "#FFFFFF",
        ink: {
          DEFAULT: "#17191B",
          muted: "#5B6360",
          faint: "#8B928F",
        },
        line: "#DCDFDA",
        plum: {
          DEFAULT: "#3F1832",
          soft: "#6C2F58",
          deep: "#280F20",
        },
        guava: {
          DEFAULT: "#E2551F",
          dark: "#B8410F",
          light: "#FBE4D8",
          // Para texto/detalhes sobre fundo ameixa: o DEFAULT dá só 4,0:1
          // ali (3,1:1 nas manchas mais claras); este dá 6,5:1 / 5,0:1.
          bright: "#FF8A4C",
        },
      },
      // Mesmos tokens do app (as classes já eram usadas aqui sem efeito).
      borderRadius: {
        card: "20px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(23, 25, 27, 0.04), 0 8px 24px -12px rgba(23, 25, 27, 0.12)",
      },
      fontFamily: {
        display: ["var(--font-display)", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
