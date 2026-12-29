const fs = require("node:fs");
const read = (file) => fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
const models = Array.from({ length: 14 }, (_, k) => ({
  ...JSON.parse(read("local/five" + k + ".json")),
  shirtMask:
    "data:image/png;base64," +
    fs.readFileSync("local/shirt" + k + ".png").toString("base64"),
}));
async function build() {
  const config = require("./placement.json");
  await require("./drape.cjs").mapPrint(models, config);
  const html = read("provador.html")
    .replace("PLACEMENTS", JSON.stringify(config))
    .replace("THREE_JS", () => read("node_modules/three/build/three.min.js"))
    .replace(
      "LICENSE_TXT",
      () =>
        read("node_modules/three/LICENSE") +
        read("node_modules/meshoptimizer/LICENSE.md"),
    )
    .replace("DECODER_JS", () =>
      read("node_modules/meshoptimizer/meshopt_decoder.js"),
    )
    .replace("MODELS_DATA", () =>
      JSON.stringify(models).replaceAll("<", "\\u003c"),
    )
    .replace("ARTDATA", fs.readFileSync("local/art.jpg").toString("base64"));
  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync("dist/index.html", html);
}
build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
