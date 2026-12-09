/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./newtab.html",
    "./sidepanel.html",
    "./options.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#09090b",
        surface: "#111115",
        border: "#27272a",
      },
    },
  },
  plugins: [],
};
