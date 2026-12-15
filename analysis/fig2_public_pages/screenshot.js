const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 1000 }, deviceScaleFactor: 2 });
  const out = {};
  for (const [name, hash] of [['lacak', '#/lacak/DEMO-K001'], ['verif', '#/verifikasi/DEMO-KAMBING01-P001']]) {
    await p.goto('http://localhost:3000/' + hash);
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${name}_full.png`, fullPage: true });
    out[name] = await p.evaluate(() => [...document.querySelectorAll('.kartu, .verif')].map((e) => {
      const r = e.getBoundingClientRect(); return { cls: e.className, y: r.top + scrollY, h: r.height, t: e.innerText.slice(0, 40) };
    }));
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
