#!/usr/bin/env node
/**
 * Quick checks against a running app.
 *
 * Opens no browser: fetches pages and verifies they contain what the spec says
 * they should. The point is to catch regressions before someone clicks into them –
 * mainly things that break easily when a route is renamed or moved.
 *
 * Usage: npm run dev (in another window) and then `npm run test:smoke`
 *        or `BASE_URL=https://… npm run test:smoke` against a deployed version.
 */
import { htmlToText } from "./lib/html.mjs";
const BASE = process.env.BASE_URL || "http://localhost:3000";

let passed = 0;
const failures = [];

async function check(name, run) {
  try {
    await run();
    passed += 1;
    process.stdout.write(`  ✓ ${name}\n`);
  } catch (error) {
    failures.push({ name, message: error.message });
    process.stdout.write(`  ✗ ${name}\n      ${error.message}\n`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(path, options = {}) {
  const response = await fetch(BASE + path, { redirect: "manual", ...options });
  const body = response.headers.get("content-type")?.includes("application/json")
    ? JSON.stringify(await response.json())
    : await response.text();
  return { status: response.status, headers: response.headers, body };
}

/**
 * Text the visitor actually sees.
 *
 * Next also ships its hydration data in the page (inside <script>), so searching
 * the whole HTML would report matches that are not on screen. React also splits
 * text with `<!-- -->` comments, so those are removed too.
 */
function visible(html) {
  return htmlToText(html)
    .replace(/\u2019/g, "'")
    .replace(/\s+/g, " ");
}

/** Extracts all structured-data nodes from a page (arrays and `@graph` flattened). */
function jsonLd(html) {
  const blocks = [
    ...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ];
  const flat = (data) =>
    (Array.isArray(data) ? data : [data]).flatMap((node) =>
      node?.["@graph"] ? flat(node["@graph"]) : [node],
    );
  return blocks.flatMap((block) => flat(JSON.parse(block[1].replace(/\\u003c/g, "<"))));
}

async function main() {
  process.stdout.write(`Checks against ${BASE}\n\n`);

  process.stdout.write("Map and hub pages\n");
  for (const path of ["/", "/entries", "/about", "/membership", "/search"]) {
    await check(`${path} responds`, async () => {
      const { status } = await get(path);
      assert(status === 200, `expected 200, got ${status}`);
    });
  }

  process.stdout.write("\nRegion portrait\n");
  await check("opens the full portrait directly", async () => {
    const { status, body } = await get("/region/middle-east-north-africa");
    assert(status === 200, `status ${status}`);
    const text = visible(body);
    assert(text.includes("Topics"), "missing the topics section");
    // No computed regional averages (decision of 2026-10-07): national data live on each
    // country. The editors' sourced key-fact cards may show; computed figures never.
    assert(
      !text.includes("Population-weighted across the countries"),
      "computed regional indicators should be gone",
    );
    assert(
      !text.includes("A Comprehensive Portrait"),
      "portrait label that should be gone is still there",
    );
    assert(
      !/\d+ news items? published/.test(text),
      "news counter that should be gone is still there",
    );
  });

  await check("unwritten sections are left out, the call for support stays", async () => {
    const text = visible((await get("/region/east-asia")).body);
    assert(
      text.includes("Help us complete it – join Atlas Patrons"),
      "missing call to action on an empty portrait",
    );
    // Unwritten parts are left out — no "coming" list duplicating the support call.
    assert(!text.includes("Coming to this portrait"), "the coming-soon list is back");
  });

  await check("a country shows its region's profile below its own data", async () => {
    const text = visible((await get("/country/turkey")).body);
    assert(text.includes("Human Development Index"), "missing the country's own data");
    assert(text.includes("Regional profile"), "missing the regional profile");
    assert(text.includes("Middle East & North Africa"), "missing the region's name");
  });

  await check("old /full URL redirects", async () => {
    const { status, headers } = await get("/region/east-asia/full");
    assert(status === 308, `expected 308, got ${status}`);
    assert(
      headers.get("location")?.endsWith("/region/east-asia"),
      `wrong target: ${headers.get("location")}`,
    );
  });

  process.stdout.write("\nCountry panel\n");
  await check("breadcrumb to the region", async () => {
    const text = visible((await get("/country/ukraine")).body);
    assert(text.includes("Eastern Europe & Central Asia"), "missing region in breadcrumb");
    // The region teaser card is gone (2026-10-16): the region's profile follows
    // under the country instead.
    assert(!text.includes("Explore the region"), "the region card is back");
    assert(!/\d+ news items? published/.test(text), "news counter is still there");
  });

  await check("Kosovo has a profile and data", async () => {
    const { status, body } = await get("/country/kosovo");
    assert(status === 200, `status ${status}`);
    const text = visible(body);
    assert(text.includes("Life expectancy"), "missing indicators");
    assert(text.includes("Disputed territory"), "missing status note");
    assert(text.includes("1244"), "missing the resolution the status rests on");
  });

  await check("Western Sahara is separate", async () => {
    const { status, body } = await get("/country/western-sahara");
    assert(status === 200, `status ${status}`);
    assert(
      visible(body).includes("Non-Self-Governing"),
      "missing non-self-governing territory note",
    );
  });

  process.stdout.write("\nGlobal Issues\n");
  await check("the first global issue is the war in Ukraine", async () => {
    const { status, body } = await get("/global-issue/russia-ukraine-war");
    assert(status === 200, `status ${status}`);
    const text = visible(body);
    assert(text.includes("Russia–Ukraine War"), "missing title");
    assert(text.includes("Ukraine"), "missing issue countries");
  });

  await check("old /special URL redirects", async () => {
    const { status, headers } = await get("/special/russia-ukraine-war");
    assert(status === 308, `expected 308, got ${status}`);
    assert(
      headers.get("location")?.includes("/global-issue/russia-ukraine-war"),
      `wrong target: ${headers.get("location")}`,
    );
  });

  process.stdout.write("\nContent and relations\n");
  await check("entry links its global issue", async () => {
    const { body } = await get("/entries/migrant-smuggling");
    assert(visible(body).includes("Migrant Smuggling"), "missing title");
    // The link, not the issue's name: editors rename issues in the admin.
    assert(/<a [^>]*href="\/global-issue\/[^"]+"[^>]*>[^<]+/.test(body), "missing global issue");
  });

  await check("removed news redirects to entries", async () => {
    const { status, headers } = await get("/news/sahel-coup-belt");
    assert(status === 308, `/news/… returned ${status}`);
    assert(
      headers.get("location")?.endsWith("/entries"),
      `wrong target: ${headers.get("location")}`,
    );
  });

  await check("content contains no dangerous HTML", async () => {
    const { body } = await get("/entries/migrant-smuggling");
    // Markdown goes through sanitize-html; this guards that it still holds after
    // future rendering changes.
    for (const pattern of ["onerror=", "onclick=", "javascript:", "<iframe"]) {
      assert(!body.includes(pattern), `content contains ${pattern}`);
    }
  });

  process.stdout.write("\nStructured data and SEO\n");
  await check("country has valid JSON-LD", async () => {
    const { body } = await get("/country/ukraine");
    const blocks = jsonLd(body);
    assert(blocks.length > 0, "no structured data");
    assert(
      blocks.some((block) => block["@type"] === "Country"),
      "missing type Country",
    );
  });

  await check("sitemap index lists child sitemaps", async () => {
    const { status, body } = await get("/sitemap.xml");
    assert(status === 200, `status ${status}`);
    assert(body.includes("<sitemapindex"), "not a sitemap index");
    for (const name of ["pages", "regions", "countries", "data", "entries"]) {
      assert(body.includes(`/sitemaps/${name}.xml`), `missing ${name} sitemap`);
    }
  });

  await check("sitemap knows regions, English only", async () => {
    const { status, headers, body } = await get("/sitemaps/regions.xml");
    assert(status === 200, `status ${status}`);
    assert(/xml/.test(headers.get("content-type") ?? ""), "not XML");
    assert(body.includes("/region/middle-east-north-africa"), "missing region");
    assert(!body.includes("/cs/"), "sitemap still lists the removed Czech version");
    assert(body.includes("<lastmod>"), "missing lastmod");
    // The removed short/long split: /region/x/full redirects. Not to be mixed up
    // with /region/x/full-page, the full article this sitemap now lists.
    assert(!/\/full</.test(body), "sitemap still offers the removed /full");
    assert(
      body.includes("/region/middle-east-north-africa/full-page"),
      "sitemap misses the region's full page (its canonical URL)",
    );
  });

  await check("robots.txt: AI crawlers allowed, private paths closed, sitemap", async () => {
    const { body } = await get("/robots.txt");
    for (const bot of [
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "PerplexityBot",
      "Google-Extended",
    ]) {
      assert(body.includes(`User-Agent: ${bot}`), `missing ${bot}`);
    }
    assert(body.includes("Disallow: /api/"), "API not disallowed");
    assert(body.includes("Disallow: /membership/checkout"), "checkout not disallowed");
    assert(!/^Host:/m.test(body), "non-standard Host line");
    assert(/Sitemap: \S+\/sitemap\.xml/.test(body), "missing link to the sitemap");
  });

  await check("former Czech URLs redirect to English", async () => {
    const { status, headers } = await get("/cs/about");
    assert(status === 308, `/cs/about vrátil ${status}`);
    assert(headers.get("location")?.endsWith("/about"), `špatný cíl: ${headers.get("location")}`);
  });

  for (const [path, type, marker] of [
    ["/feed.xml", "application/rss+xml", '<rss version="2.0"'],
    ["/atom.xml", "application/atom+xml", "<feed xmlns"],
    ["/llms.txt", "text/plain", "# Atlas of Today's World"],
    ["/llms-full.txt", "text/plain", "# Country data"],
    ["/entries/migrant-smuggling.md", "text/markdown", "# Migrant Smuggling"],
  ]) {
    await check(`${path} is ${type}`, async () => {
      const { status, headers, body } = await get(path);
      assert(status === 200, `status ${status}`);
      assert(headers.get("content-type")?.startsWith(type), `type ${headers.get("content-type")}`);
      assert(body.includes(marker), `missing ${marker}`);
    });
  }

  await check("home links feeds and llms.txt and carries the publisher", async () => {
    const { body } = await get("/");
    assert(/rel="alternate" type="application\/rss\+xml"/.test(body), "missing RSS link");
    assert(body.includes("/llms.txt"), "missing llms.txt link");
    const nodes = jsonLd(body);
    assert(
      nodes.some((node) => node["@type"] === "NGO" && node.logo),
      "missing Organization (NGO) with logo",
    );
    assert(
      nodes.some((node) => node["@type"] === "WebSite"),
      "missing WebSite",
    );
  });

  await check("entry is an Article with breadcrumbs", async () => {
    const nodes = jsonLd((await get("/entries/migrant-smuggling")).body);
    const article = nodes.find((node) => node["@type"] === "Article");
    assert(article?.datePublished && article?.publisher, "incomplete Article");
    assert(
      nodes.some((node) => node["@type"] === "BreadcrumbList"),
      "missing BreadcrumbList",
    );
  });

  await check("preview images are served without a redirect", async () => {
    const html = (await get("/region/east-asia")).body;
    const image = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
    assert(image, "missing og:image");
    const { status } = await get(new URL(image).pathname + new URL(image).search);
    assert(status === 200, `og:image returned ${status}`);
  });

  process.stdout.write("\nSecurity\n");
  await check("responses carry security headers", async () => {
    const { headers } = await get("/");
    assert(headers.get("content-security-policy"), "missing CSP");
    assert(headers.get("x-content-type-options") === "nosniff", "missing nosniff");
    assert(headers.get("x-frame-options") === "DENY", "missing X-Frame-Options");
  });

  await check("admin without sign-in leads to /login", async () => {
    const { status, headers } = await get("/admin");
    assert(status === 307 || status === 302, `/admin returned ${status}`);
    assert(headers.get("location")?.includes("/login"), `wrong target: ${headers.get("location")}`);
  });

  await check("writing content requires sign-in", async () => {
    const { status } = await get("/api/admin/news", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "x" }),
    });
    assert(status === 401, `unexpected status ${status}`);
  });

  await check("login page is kept out of the index", async () => {
    const { status, body } = await get("/login");
    assert(status === 200, `/login returned ${status}`);
    assert(/noindex/.test(body), "missing noindex");
  });

  await check("old Czech account URLs redirect to English, query kept", async () => {
    for (const [old, now] of [
      ["/ucet", "/account"],
      ["/pozvanka?ref=mail", "/invite?ref=mail"],
    ]) {
      const { status, headers } = await get(old);
      assert(status === 308, `${old} returned ${status}`);
      const location = new URL(headers.get("location") ?? "", BASE);
      assert(`${location.pathname}${location.search}` === now, `${old} → ${location}`);
    }
  });

  await check("account menu endpoint answers signed out, never cached", async () => {
    const { status, headers, body } = await get("/api/me");
    assert(status === 200, `/api/me returned ${status}`);
    assert(/no-store/.test(headers.get("cache-control") ?? ""), "/api/me may be cached");
    assert(JSON.parse(body).signedIn === false, `unexpected answer ${body}`);
  });

  // Production build = CI or a deployed site (not a local `next dev`).
  const production = Boolean(process.env.CI) || !BASE.startsWith("http://localhost");

  await check("CSP without unsafe-eval and with HSTS (production build)", async () => {
    const { headers } = await get("/");
    const csp = headers.get("content-security-policy") ?? "";
    if (production) {
      assert(!csp.includes("unsafe-eval"), "CSP in production allows unsafe-eval");
      assert(headers.get("strict-transport-security"), "missing HSTS");
    }
    assert(csp.includes("frame-ancestors 'none'"), "CSP does not forbid framing");
  });

  await check("image optimizer is not an open proxy", async () => {
    const { status } = await get("/_next/image?url=https%3A%2F%2Fexample.org%2Fa.png&w=64&q=75");
    assert(status >= 400, `/_next/image returned ${status} for a foreign host`);
  });

  await check("demo export is not public in production", async () => {
    const { status } = await get("/api/export-demo");
    assert(status === 404 || !production, `/api/export-demo returned ${status}`);
  });

  await check("search has an upper result limit", async () => {
    // "the" starts a word in nearly every text: the broadest query there is.
    const { status, body } = await get("/api/search?q=the&limit=100000");
    assert(status === 200, `/api/search?q=the returned ${status}`);
    const { results } = JSON.parse(body);
    assert(Array.isArray(results) && results.length > 0, "a broad search found nothing");
    assert(results.length <= 40, `result limit does not work (${results.length} results)`);
  });

  await check("a one-letter search answers empty, without searching", async () => {
    const { status, body } = await get("/api/search?q=a&limit=100000");
    assert(status === 200, `/api/search?q=a returned ${status}`);
    const { results } = JSON.parse(body);
    assert(Array.isArray(results) && results.length === 0, "one letter must not search");
  });

  await check("security.txt is available", async () => {
    const { status } = await get("/.well-known/security.txt");
    assert(status === 200, `security.txt returned ${status}`);
  });

  await check("/api/health: database responds and nothing is cached", async () => {
    const { status, body, headers } = await get("/api/health");
    assert(status === 200, `/api/health returned ${status}`);
    const health = JSON.parse(body);
    assert(health.status === "ok" && health.db === "ok", `state ${body}`);
    assert(/no-store/.test(headers.get("cache-control") ?? ""), "health must not be cached");
    // On Vercel: "<edge>::<function region>::<id>". Functions run next to the
    // database in Frankfurt (vercel.json "regions"); iad1 costs ~100 ms per query.
    const vercelId = headers.get("x-vercel-id");
    if (vercelId) {
      const region = vercelId.split("::").at(-2);
      assert(region === "fra1", `function ran in ${region}, expected fra1 (${vercelId})`);
    }
  });

  await check("search answers are cached on the CDN, not in the browser", async () => {
    const { status, headers } = await get("/api/search?q=water");
    assert(status === 200, `/api/search returned ${status}`);
    assert(/max-age=0/.test(headers.get("cache-control") ?? ""), "browser may keep the answer");
    assert(
      /s-maxage=\d+/.test(headers.get("cdn-cache-control") ?? ""),
      "no CDN-Cache-Control s-maxage on the search answer",
    );
  });

  await check("non-existent page returns 404 with a way back to the globe", async () => {
    const { status, body } = await get("/country/atlantis");
    assert(status === 404, `status ${status}`);
    assert(/Back to the globe/.test(body), "missing way back");
    // Both 404 pages (in the map panel and outside the map) name themselves in the tab.
    assert(/<title>Page not found/.test(body), "map 404 without its own title");
    const outside = await get("/this-page-does-not-exist");
    assert(outside.status === 404, `status ${outside.status}`);
    assert(/<title>Page not found/.test(outside.body), "404 without its own title");
  });

  process.stdout.write(`\n${passed} passed, ${failures.length} failed\n`);
  if (failures.length) process.exit(1);
}

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error}\n`);
  process.exit(1);
});
