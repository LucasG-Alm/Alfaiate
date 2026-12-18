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

    p.setDefaultTimeout(6000);
    await p.fill("#shirtColor", "#da4664");
    assert.equal(await p.evaluate(() => shirtColor.value.getHexString()), "da4664");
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
    await p.click("#assign");
    await p.locator("#list select").first().selectOption("G");
    await p.click("#done");
    await p.selectOption("#filter", "G");
    await p.waitForTimeout(500);
    assert.equal(await p.locator("article:visible").count(), 1);
    await p.fill("#side", "0.2");
    await p.fill("#height", "-0.4");
    await p.fill("#scale", "0.83");
    let [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    assert.equal(await dl.failure(), null);
    await p.selectOption("#filter", "P");
    assert.match(await p.locator("#note").textContent(), /Nenhum vínculo/);
    await p.selectOption("#filter", "");
    await p.waitForTimeout(600);
    await p.setInputFiles("#file", "local/art.jpg");
    await p.waitForFunction(
      () => document.querySelector("h1").textContent === "art.jpg",
    );
    assert.equal(await p.evaluate(() => shirtColor.value.getHexString()), "da4664");
    await p.click("#reset");
    await p.click("#next");
    await p.waitForFunction(() => views[0].k === 9);
    assert.deepEqual(
      await p.evaluate(() => [views[0].k, custom.value]),
      [9, 1],
    );
    assert.equal(await p.evaluate(() => shirtColor.value.getHexString()), "da4664");
    console.log("Provador OK");
  } finally {
    await browser.close();
  }
})();
