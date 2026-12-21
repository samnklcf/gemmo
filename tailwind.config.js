module.exports = {
  content: ["./index.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        bordeaux: { DEFAULT: "#7b1e2b", fonce: "#57121c" },
        encre: "#141012",
        papier: "#fbf7f6",
      },
      boxShadow: { barre: "0 -8px 30px -12px rgba(87,18,28,.18)" },
    },
  },
};
