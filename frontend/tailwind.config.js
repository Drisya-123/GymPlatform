import colors from "tailwindcss/colors";

/** Electric blue (brand) + emerald (accent). Dark mode is toggled with the `dark` class on <html>. */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: { brand: colors.blue, accent: colors.emerald },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"] },
      boxShadow: { soft: "0 1px 2px rgba(15,23,42,.04), 0 8px 24px rgba(15,23,42,.06)" },
      keyframes: {
        slideIn: { from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } },
        slideUp: { from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } },
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        pop: { from: { opacity: 0, transform: "scale(.96) translateY(6px)" }, to: { opacity: 1, transform: "none" } },
      },
      animation: {
        "slide-in": "slideIn .25s ease-out",
        "slide-up": "slideUp .25s ease-out",
        "fade-in": "fadeIn .2s ease-out",
        pop: "pop .2s ease-out",
      },
    },
  },
  plugins: [],
};
