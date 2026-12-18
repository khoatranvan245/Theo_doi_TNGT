import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";

export default {
  plugins: [
    tailwindcss({
      content: ["./index.html", "./src/**/*.{jsx,js}"],
    }),
    autoprefixer(),
  ],
};
