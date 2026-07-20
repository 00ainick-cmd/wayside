// Wayside behavioral gates (handoff section 5), as real clicks in Chromium.
// Full network assertions (Wikimedia images / CARTO tiles / naturalWidth)
// run when ONLINE=1 (GitHub runners); offline runs still exercise every
// flow with external requests tolerated as failures.
import { test, expect } from "@playwright/test";

const ONLINE = process.env.ONLINE === "1";

test.use({
  geolocation: { latitude: 39.7392, longitude: -104.9903 },
  permissions: ["geolocation"],
  viewport: { width: 390, height: 844 },
});

test("wayside app full behavioral flow", async ({ page }) => {
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  const netFails = [];
  page.on("response", (r) => {
    const u = r.url();
    if ((u.includes("upload.wikimedia.org") || u.includes("cartocdn.com")) && r.status() !== 200) {
      netFails.push(`${r.status()} ${u}`);
    }
  });

  // guide API is always mocked; narration never needs the network
  await page.route("https://api.anthropic.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ content: [{ type: "text", text: "Mocked guide reply: the Perkins condition still holds." }] }),
    }),
  );
  if (!ONLINE) {
    await page.route(/upload\.wikimedia\.org|cartocdn\.com/, (route) => route.abort());
  }

  await page.goto("/", { waitUntil: "domcontentloaded" });

  // boot: data fetched, explore rendered
  await expect(page.locator("#nearRail .ncard, #nearRail *").first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#pincount")).toContainText(/\d/, { timeout: 15000 });

  // explore map: 22 pins once Leaflet lays them out
  await expect(page.locator("#mapExplore .leaflet-marker-icon")).toHaveCount(22, { timeout: 15000 });

  // explore: 3 featured route cards on the rail
  await expect(page.locator("#routeRail .rcard")).toHaveCount(3);

  // open the first route from the explore rail
  await page.locator("#routeRail .rcard").first().click();
  await expect(page.locator("#page-route")).toBeVisible();

  // open first story sheet from the chapter rail
  await page.locator("#chRail .scard, #chRail > *").first().click();
  await expect(page.locator("#storySheet")).toBeVisible();

  // start the player from the sheet
  await page.locator(".sheetplay .go").first().click();
  await expect(page.locator("#player")).toBeVisible();
  await expect(page.locator("#plTitle")).not.toBeEmpty();

  // next / prev
  await page.locator("#plNext").click();
  await page.locator("#plPrev").click();

  // close player to mini, then passport tab renders
  await page.locator("#plDown").click();
  await page.locator('.tab[data-tab="passport"]').click();
  await expect(page.locator("#passCount")).toBeVisible();

  // guide chat with mocked API
  await page.locator('.tab[data-tab="docent"]').click();
  await page.locator("#chatInput").fill("Who wrote the Perkins condition?");
  await page.locator("#sendBtn").click();
  await expect(page.locator("#chatLog")).toContainText("Mocked guide reply", { timeout: 10000 });

  // gates
  if (ONLINE) {
    expect(netFails, `non-200 image/tile responses:\n${netFails.join("\n")}`).toHaveLength(0);
    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => i.complete && i.src.startsWith("http") && i.naturalWidth === 0).map((i) => i.src),
    );
    expect(broken, `images with naturalWidth 0:\n${broken.join("\n")}`).toHaveLength(0);
    expect(consoleErrors, `console errors:\n${consoleErrors.join("\n")}`).toHaveLength(0);
  } else {
    const real = consoleErrors.filter((e) => !/wikimedia|cartocdn|ERR_FAILED|net::/i.test(e));
    expect(real, `non-network console errors offline:\n${real.join("\n")}`).toHaveLength(0);
  }
});
