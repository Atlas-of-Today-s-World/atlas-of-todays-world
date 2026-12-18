import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  cleanUp,
  createUser,
  requireDevAccounts,
  service,
  signIn,
  testEmail,
} from "./support/accounts";
import { jsonLdNodes, validateJsonLd } from "../src/lib/seo/jsonld-rules";

/**
 * Dossier (encyclopedia entry): topic tiles and "Learn more" tiles side by
 * side, each opening its panel; FAQ and SEO/GEO overrides on the page; the
 * editor's tabs in the admin. Data is set up with the service key in atlas-dev.
 */
requireDevAccounts();
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const slug = `e2e-dossier-${run}`;
const title = `E2E dossier ${run}`;
let entryId = "";
let authorId = "";
let authorSlug = "";
let editor = "";

test.beforeAll(async () => {
  editor = testEmail("dossier");
  await createUser(editor, "content-editor");

  // An author profile (G8): the DB generates the public slug from the name.
  const { data: author, error: authorError } = await service
    .from("authors")
    .insert({ name: `E2E Autorka ${run}`, slug: "", bio: "Geographer of migration routes." })
    .select("id, slug")
    .single();
  if (authorError) throw authorError;
  authorId = author.id;
  authorSlug = author.slug;

  const { data: entry, error } = await service
    .from("entries")
    .insert({
      slug,
      kind: "entry",
      title,
      summary: "How smuggling networks work and why policies keep failing.",
      category: "Society",
      status: "published",
      published_on: "2026-10-01",
      body_html: "<p>Introduction of the dossier.</p>",
      author_id: authorId,
      seo_title: `Smuggling explained ${run}`,
      geo_summary: "Migrant smuggling is the paid facilitation of irregular border crossing.",
    })
    .select("id")
    .single();
  if (error) throw error;
  entryId = entry.id;

  await service.from("entry_chapters").insert([
    { entry_id: entryId, position: 0, title: "Brief overview", body_html: "<p>Overview text.</p>" },
    { entry_id: entryId, position: 1, title: "Smuggling routes", body_html: "<p>Routes text.</p>" },
  ]);
  const { data: tile } = await service
    .from("learn_more_tiles")
    .insert({ entry_id: entryId, slug: "field-notes", label: "Field notes", icon: "pen" })
    .select("id")
    .single();
  await service.from("entry_tile_notes").insert({
    entry_id: entryId,
    tile_id: tile?.id,
    body_html: "<p>Notes from the Libyan coast.</p>",
  });
  await service.from("resources").insert({
    entry_id: entryId,
    kind: "Videos & Documentaries",
    title: "What is migrant smuggling?",
    source: "UNODC",
    url: "https://www.unodc.org/",
  });
  await service.from("entry_faq").insert({
    entry_id: entryId,
    position: 0,
    question: "Is smuggling trafficking?",
    answer: "No.",
  });
});

test.afterAll(async () => {
  if (service && entryId) await service.from("entries").delete().eq("id", entryId);
  if (service && authorId) await service.from("authors").delete().eq("id", authorId);
  await cleanUp();
});

test("dossier page: chapter and learn-more tiles open their panels", async ({ page }) => {
  await page.goto(`/entries/${slug}`);
  await expect(page).toHaveTitle(`Smuggling explained ${run} — Atlas of Today's World`);
  await expect(page.getByText("Migrant smuggling is the paid facilitation")).toBeVisible();

  // Full-width page: the row of chapter cards, the open chapter right below it.
  const topics = page.getByRole("region", { name: "Chapters", exact: true });
  await expect(topics.getByRole("list").getByRole("button")).toHaveCount(2);
  // The first chapter is open by default.
  await expect(page.getByRole("heading", { level: 2, name: "Brief overview" })).toBeVisible();

  await topics.getByRole("button", { name: /Smuggling routes/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Smuggling routes" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Brief overview" })).toBeHidden();
  await expect(page).toHaveURL(/#topic-2$/);

  const learn = page.getByRole("region", { name: "Learn more" });
  await learn.getByRole("button", { name: /Field notes/ }).click();
  await expect(page.getByText("Notes from the Libyan coast.")).toBeVisible();
  await learn.getByRole("button", { name: /Videos & Documentaries/ }).click();
  await expect(page.getByRole("link", { name: /What is migrant smuggling\?/ })).toBeVisible();

  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.join("")).toContain('"FAQPage"');
});

test("Entries: from the list to a dossier and back to the Atlas", async ({ page, isMobile }) => {
  await page.goto("/entries");
  await expect(page.getByRole("heading", { level: 1, name: "Entries" })).toBeVisible();
  // The globe waits in its window bottom left and leads back to the map; on
  // phones the window stays out of the way (the header has "Back to Atlas").
  const globeWindow = page.locator("[data-globe-window]");
  if (isMobile) await expect(globeWindow).toBeHidden();
  else {
    await expect(globeWindow).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to the Atlas globe" })).toBeVisible();
  }

  // The list is prerendered and cached, so the dossier made for this run may not
  // be in it yet: open the first topic it shows (atlas-dev has imported ones).
  const first = page.locator('a[href^="/entries/"]').first();
  const href = (await first.getAttribute("href")) ?? "";
  expect(href).toMatch(/^\/entries\/[a-z0-9-]+$/);
  await first.click();
  await expect(page).toHaveURL((url) => url.pathname === href);
  await expect(page.getByRole("region", { name: "Chapters", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Back to Atlas", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("[data-globe-window]")).toHaveCount(0);
});

test("SEO & GEO: valid Article graph, author profile and a Markdown version", async ({
  page,
  request,
}) => {
  expect(authorSlug).toBe(`e2e-autorka-${run}`);
  const html = await (await request.get(`/entries/${slug}`)).text();
  const data = [
    ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ].map((block) => JSON.parse((block[1] ?? "").replace(/\\u003c/g, "<")));
  expect(validateJsonLd(data)).toEqual([]);
  const article = data.flatMap(jsonLdNodes).find((node) => node["@type"] === "Article");
  expect(article).toMatchObject({
    abstract: expect.stringContaining("Migrant smuggling"),
    author: { "@type": "Person", url: expect.stringContaining(`/authors/${authorSlug}`) },
  });

  const markdown = await request.get(`/entries/${slug}.md`);
  expect(markdown.headers()["content-type"]).toContain("text/markdown");
  expect(await markdown.text()).toContain("Migrant smuggling is the paid facilitation");

  await page.goto(`/entries/${slug}`);
  await page.getByText(`About the author: E2E Autorka ${run}`).click();
  // The bio unfolds in place: nothing on the entry leads away to the author's page.
  await expect(page.locator('#content a[href*="/authors/"]')).toHaveCount(0);
  await page.goto(`/authors/${authorSlug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`E2E Autorka ${run}`);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("a shared link to a topic opens it and scrolls to it", async ({ page }) => {
  await page.goto(`/entries/${slug}#topic-2`);
  const heading = page.getByRole("heading", { level: 2, name: "Smuggling routes" });
  await expect(heading).toBeVisible();
  // The server renders it hidden, so the browser alone can't scroll there.
  await expect(heading).toBeInViewport();
});

test("a later link to a topic opens it, even after a tile was chosen", async ({ page }) => {
  await page.goto(`/entries/${slug}`);
  await page
    .getByRole("region", { name: "Learn more" })
    .getByRole("button", { name: /Field notes/ })
    .click();
  await expect(page.getByText("Notes from the Libyan coast.")).toBeVisible();
  // As an in-text link `<a href="#topic-2">` would.
  await page.evaluate(() => (window.location.hash = "topic-2"));
  await expect(page.getByRole("heading", { level: 2, name: "Smuggling routes" })).toBeInViewport();
  await expect(page.getByText("Notes from the Libyan coast.")).toBeHidden();
});

test("Previous / Next keep the keyboard focus in the new chapter", async ({ page }) => {
  await page.goto(`/entries/${slug}`);
  const next = page.getByRole("button", { name: "Next chapter: Smuggling routes" });
  await next.focus();
  await page.keyboard.press("Enter");
  const panel = page.locator("#topic-2");
  await expect(panel.getByRole("heading", { level: 2, name: "Smuggling routes" })).toBeFocused();
  await expect(page).toHaveURL(/#topic-2$/);
  await expect(page.locator("#topic-1")).toBeHidden();

  await panel.getByRole("button", { name: "Previous chapter: Brief overview" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator("#topic-1").getByRole("heading", { level: 2, name: "Brief overview" }),
  ).toBeFocused();
});

test("admin: topic tabs, SEO and a new tile with its own icon", async ({ page }) => {
  await signIn(page, editor, `/admin/content/${entryId}`);
  const tabs = page.getByRole("navigation", { name: "Entry sections" });
  await expect(tabs.getByRole("link", { name: "Article" })).toHaveAttribute("aria-current", "page");

  await tabs.getByRole("link", { name: "SEO & GEO" }).click();
  await page.getByLabel("Meta description").fill("Routes, actors and policy of migrant smuggling.");
  await page.getByRole("button", { name: "Save SEO & GEO" }).click();
  await expect(page.getByText("SEO & GEO saved.")).toBeVisible();

  await tabs.getByRole("link", { name: "Learn more" }).click();
  // The topic started from the Standard template: its five tiles plus the custom one.
  await page.getByRole("button", { name: "Add tile" }).click();
  await page.getByLabel("Label").last().fill("Podcasts");
  await page.getByRole("radiogroup").last().getByRole("radio", { name: "Podcast" }).click();
  await page.getByRole("button", { name: "Save tiles" }).click();
  await expect(page.getByText("Tiles saved.")).toBeVisible();

  const { data } = await service
    .from("learn_more_tiles")
    .select("slug, icon")
    .eq("entry_id", entryId)
    .order("slug");
  expect(data?.map((row) => row.slug)).toEqual([
    "education",
    "field-notes",
    "lectures",
    "podcasts",
    "reading",
    "stats",
    "videos",
  ]);
  expect(data?.find((row) => row.slug === "podcasts")?.icon).toBe("podcast");
});
