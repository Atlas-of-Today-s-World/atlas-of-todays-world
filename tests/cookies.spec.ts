import { expect, test } from "@playwright/test";

const google = "https://www.googletagmanager.com/gtag/js?id=G-D8XZ92MJQY";
const clarity = "https://www.clarity.ms/tag/ztexqdxuqd";

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async ({ page }) => {
  for (const tag of [google, clarity]) {
    await page.route(
      (url) => url.href === tag,
      (route) => route.fulfill({ contentType: "application/javascript", body: "" }),
    );
  }
});

test("old notice dismissal is ignored and rejecting analytics persists", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.addInitScript(() => localStorage.setItem("atlas:cookie-notice", "1"));
  await page.goto("/about");
  const notice = page.getByRole("region", { name: "Analytics cookies" });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("link", { name: "Privacy and cookie settings" })).toHaveAttribute(
    "href",
    "/privacy#cookie-settings",
  );
  await notice.getByRole("button", { name: "Reject analytics" }).click();
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(notice).toBeHidden();
  expect(requests).not.toContain(google);
  expect(requests).not.toContain(clarity);
});

test("analytics loads only after acceptance and can be withdrawn from Privacy", async ({
  page,
  context,
}) => {
  await page.goto("/about");
  const notice = page.getByRole("region", { name: "Analytics cookies" });
  const googleRequest = page.waitForRequest(google);
  const clarityRequest = page.waitForRequest(clarity);
  await notice.getByRole("button", { name: "Allow analytics" }).click();
  await Promise.all([googleRequest, clarityRequest]);
  await expect(notice).toBeHidden();
  const consent = await page.evaluate(() => {
    const browser = window as Window & { dataLayer?: IArguments[]; clarity?: { q: unknown[][] } };
    return {
      google: browser.dataLayer?.map((args) => Array.from(args)).slice(0, 2),
      clarity: browser.clarity?.q,
    };
  });
  const advertising = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
  expect(consent).toEqual({
    google: [
      ["consent", "default", { ...advertising, analytics_storage: "denied" }],
      ["consent", "update", { ...advertising, analytics_storage: "granted" }],
    ],
    clarity: [["consentv2", { analytics_Storage: "granted", ad_Storage: "denied" }]],
  });

  const returningGoogle = page.waitForRequest(google);
  const returningClarity = page.waitForRequest(clarity);
  await page.goto("/privacy#cookie-settings");
  await Promise.all([returningGoogle, returningClarity]);
  const settings = page.locator("#cookie-settings");
  await expect(settings.getByRole("button", { name: "Allow analytics" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await context.addCookies([
    { name: "_ga", value: "test", url: page.url() },
    { name: "_clck", value: "test", url: page.url() },
  ]);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const reloaded = page.waitForEvent("load");
  await settings.getByRole("button", { name: "Reject analytics" }).click();
  await reloaded;
  await expect(settings.getByRole("button", { name: "Reject analytics" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await context.cookies()).map(({ name }) => name)).not.toContain("_ga");
  expect((await context.cookies()).map(({ name }) => name)).not.toContain("_clck");
  expect(requests).not.toContain(google);
  expect(requests).not.toContain(clarity);
});
