const assert = require("node:assert/strict"),
  dest = "dist/index.html";
(async () => {
  let browser = await require("playwright").chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await browser.newPage({ viewport: { width: 1380, height: 880 } });
    p.on("pageerror", (e) => {
      throw e;
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 450));
    });
    await p.goto(
      require("url").pathToFileURL(require("path").resolve(dest)).href,
    );
    await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
    await p.evaluate(() => {
      window.sheet = document.createElement("canvas");
      sheet.width = 1440;
      sheet.height = 5 * 458;
      let ctx = sheet.getContext("2d");
      ctx.fillStyle = "#f5f5f1";
      ctx.fillRect(0, 0, sheet.width, sheet.height);
    });

    // R-WEB-001: a malha tem altura 1, então cm por unidade é a altura da pessoa.
    const alturas = await p.evaluate(() =>
      config.map((c, k) => {
        const largura = printSpec(k, 0).scale * c[2] * 0.94 * textureFraction;
        return Math.round(printWidth / largura);
      }),
    );
    console.log("R-WEB-001 alturas", alturas.join(" "));
    for (const [k, cm] of alturas.entries())
      if (k !== 10) assert.ok(cm >= 150 && cm <= 205, `modelo ${k}: ${cm} cm`);

    p.setDefaultTimeout(6000);
    await p.click("#compare");
    await p.waitForFunction(()=>views.length===4 && !document.querySelector("#next").disabled);
    await p.screenshot({path:"dist/tamanhos.jpg",quality:94});
    await p.click("#compare");
    await p.waitForFunction(()=>!document.querySelector("#next").disabled);
    await p.fill("#shirtColor", "#da4664");
    assert.equal(
      await p.evaluate(() => shirtColor.value.getHexString()),
      "da4664",
    );
    await p.locator("#originalColor").check();
    assert.equal(await p.evaluate(() => useShirtColor.value), 0);
    await p.locator("#originalColor").uncheck();
    assert.equal(await p.evaluate(() => useShirtColor.value), 1);
    await p.screenshot({ path: "dist/exemplo.jpg", quality: 92 });
    const sample = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 400;
      let g = c.getContext("2d");
      g.fillStyle = "#ec3652";
      g.beginPath();
      g.arc(320, 200, 180, 0, 7);
      g.fill();
      g.fillStyle = "#fff";
      g.font = "bold 120px Arial";
      g.fillText("07", 250, 240);
      return c.toDataURL().split(",")[1];
    });
    await p.setInputFiles("#file", {
      name: "teste.png",
      mimeType: "image/png",
      buffer: Buffer.from(sample, "base64"),
    });
    await p.waitForFunction(() => custom.value === 1);
    await p.screenshot({ path: "dist/arte.jpg" });
    const groups = await p.evaluate(() =>
      sizes.map((sz) => Object.values(grade).filter((s) => s === sz).length),
    );
    assert.deepEqual(groups, [3, 4, 4, 3]);
    await p.click("#compare");
    await p.waitForFunction(
      () => views.length === 4 && !document.querySelector("#next").disabled,
    );
    const defaults = await p.evaluate(() => views.map((v) => grade[v.k]));
    assert.deepEqual(defaults, ["P", "M", "G", "GG"]);
    await p.screenshot({ path: "dist/grade.jpg", quality: 93 });
    await p.click("#compare");
    await p.click("#assign");
    await p.locator("#list select").first().selectOption("G");
    await p.click("#done");
    await p.selectOption("#filter", "G");
    await p.waitForTimeout(500);
    assert.equal(await p.locator("article:visible").count(), 3);
    assert.equal(await p.evaluate(() => manual[4]), "G");
    await p.fill("#side", "0.2");
    await p.fill("#height", "-0.4");
    await p.fill("#cmWidth", "23.5");
    let [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    assert.equal(await dl.failure(), null);
    await p.selectOption("#filter", "P");
    assert.equal(await p.locator("article:visible").count(), 3);
    await p.selectOption("#filter", "");
    await p.waitForTimeout(600);
    await p.setInputFiles("#file", "local/art.jpg");
    await p.waitForFunction(
      () => document.querySelector("h1").textContent === "art.jpg",
    );
    assert.equal(
      await p.evaluate(() => shirtColor.value.getHexString()),
      "da4664",
    );
    await p.click("#reset");
    await p.click("#next");
    await p.waitForFunction(() => views[0].k === 9);
    assert.deepEqual(
      await p.evaluate(() => [views[0].k, custom.value]),
      [9, 1],
    );
    assert.equal(
      await p.evaluate(() => shirtColor.value.getHexString()),
      "da4664",
    );
    await p.click("#compare");
    await p.waitForFunction(
      () => views.length === 4 && !document.querySelector("#next").disabled,
    );
    assert.equal(await p.locator("article:visible").count(), 4);
    await p.click("#calibrate");
    for (const [i, width] of [45, 50, 55, 60].entries()) {
      await p.locator("#sizeRows input").nth(i).fill(String(width));
    }
    await p.click("#applyWidths");
    await p.fill("#cmWidth", "30");
    await p.click("#relative");
    const widthsBySize = () =>
      p.evaluate(() =>
        views.map((view, slot) =>
          Number.parseFloat(
            printSpec(view.k, slot).label.split(" · ")[1].replace(",", "."),
          ),
        ),
      );
    assert.deepEqual(await widthsBySize(), [27, 30, 33, 36]);
    await p.click("#fixed");
    assert.deepEqual(await widthsBySize(), [30, 30, 30, 30]);
    await p.click("#calibrate");
    await p.click("#suggest");
    await p.click("#applyWidths");
    assert.deepEqual(await widthsBySize(), [24.8, 27.5, 30.3, 33]);
    const [comparison] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    assert.equal(await comparison.failure(), null);
    await p.reload();
    await p.waitForFunction(() => window.ready);
    assert.equal(await p.evaluate(() => grade[4]), "G");
    await p.click("#assign");
    await p.locator("#list select").first().selectOption("");
    await p.click("#done");
    assert.equal(await p.evaluate(() => grade[4]), "M");
    console.log("Provador OK");
  } finally {
    await browser.close();
  }
})();
