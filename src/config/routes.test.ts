import { describe, expect, it } from "vitest";
import {
  adminRoutes,
  apiRoutes,
  PRIVATE_PATHS,
  ROUTE_PREFIX,
  isAtOrUnder,
  routes,
  segmentAfter,
  skillFiles,
} from "./routes";

describe("routes", () => {
  it("builds the public page addresses", () => {
    expect(routes.country("ukraine")).toBe("/country/ukraine");
    expect(routes.region("sub-saharan-africa")).toBe("/region/sub-saharan-africa");
    expect(routes.issue("sahel")).toBe("/global-issue/sahel");
    expect(routes.entry("migrant-smuggling")).toBe("/entries/migrant-smuggling");
    expect(routes.entry("migrant-smuggling", "topic-2")).toBe("/entries/migrant-smuggling#topic-2");
    expect(routes.entry("migrant-smuggling", "")).toBe("/entries/migrant-smuggling");
    expect(routes.entry("migrant-smuggling", null)).toBe("/entries/migrant-smuggling");
    expect(routes.author("jana-novak")).toBe("/authors/jana-novak");
    expect(routes.view("hdi")).toBe("/view/hdi");
    expect(routes.view("hdi", "hun")).toBe("/view/hdi#hun");
    expect(routes.skill("atlas-web")).toBe("/skills/atlas-web");
    expect(routes.career("editor")).toBe("/careers/editor");
    expect(routes.explainer("why-x")).toBe("/explainers/why-x");
  });

  it("builds the addresses of the skills' files", () => {
    expect(skillFiles.raw("atlas-web")).toBe("/skills/atlas-web/SKILL.md");
    expect(skillFiles.zip("atlas-web")).toBe("/skills/atlas-web.zip");
    expect(skillFiles.all).toBe("/skills/all.zip");
  });

  it("maps an article to its address by kind", () => {
    expect(routes.article("entry", "migrant-smuggling")).toBe("/entries/migrant-smuggling");
    expect(routes.article("news", "sahel-coup-belt")).toBe("/entries/sahel-coup-belt");
  });

  it("inserts slugs as they are (the database allows only [a-z0-9-])", () => {
    // Same output as the hand-built template literals it replaced.
    expect(routes.country("a b/č")).toBe("/country/a b/č");
    expect(routes.entry("x?y#z")).toBe("/entries/x?y#z");
    expect(routes.issue("")).toBe("/global-issue/");
  });

  it("encodes only the search query", () => {
    expect(routes.searchFor("Côte d'Ivoire & co")).toBe(
      `/search?q=${encodeURIComponent("Côte d'Ivoire & co")}`,
    );
    expect(routes.searchFor("a b")).toBe("/search?q=a%20b");
  });

  it("keeps the static addresses", () => {
    expect(routes).toMatchObject({
      home: "/",
      entries: "/entries",
      globalIssues: "/global-issues",
      countries: "/countries",
      about: "/about",
      search: "/search",
      newsletter: "/newsletter",
      careers: "/careers",
      explainers: "/explainers",
      membership: "/membership",
      checkout: "/membership/checkout",
      thankYou: "/membership/thank-you",
      manageMembership: "/membership/manage",
      privacy: "/privacy",
      terms: "/terms",
      accessibility: "/accessibility",
      skills: "/skills",
      login: "/login",
      loginConfirm: "/login/confirm",
      account: "/account",
      invitation: "/invite",
      signOut: "/auth/signout",
      admin: "/admin",
    });
    expect(ROUTE_PREFIX.issue).toBe("/global-issue");
    expect(ROUTE_PREFIX.author).toBe("/authors");
  });

  it("lists the private paths for robots.txt", () => {
    expect(PRIVATE_PATHS).toEqual([
      "/membership/checkout",
      "/membership/thank-you",
      "/membership/manage",
      "/preview/",
      "/account",
      "/invite",
    ]);
  });

  it("uses English path segments only (old Czech addresses redirect, config/redirects.ts)", () => {
    const paths = Object.values(routes).filter((value) => typeof value === "string");
    for (const path of [...paths, ...Object.values(apiRoutes)]) {
      expect(path, path).toMatch(/^\/[a-z0-9/-]*$/);
      expect(path, path).not.toMatch(/\/(ucet|pozvanka|prihlaseni|clenstvi|novinky)(\/|$)/);
    }
  });

  it("matches a page and the pages under it", () => {
    expect(isAtOrUnder("/entries", "/entries")).toBe(true);
    expect(isAtOrUnder("/entries/x", "/entries")).toBe(true);
    expect(isAtOrUnder("/entriesx", "/entries")).toBe(false);
    expect(isAtOrUnder("/", "/entries")).toBe(false);
  });

  it("reads the segment after a prefix", () => {
    expect(segmentAfter("/global-issue/sahel", ROUTE_PREFIX.issue)).toBe("sahel");
    expect(segmentAfter("/global-issue/sahel/more", ROUTE_PREFIX.issue)).toBe("sahel");
    expect(segmentAfter("/global-issue/", ROUTE_PREFIX.issue)).toBeUndefined();
    expect(segmentAfter("/global-issue", ROUTE_PREFIX.issue)).toBeUndefined();
    expect(segmentAfter("/global-issues/sahel", ROUTE_PREFIX.issue)).toBeUndefined();
    expect(segmentAfter("/region/sahel", ROUTE_PREFIX.issue)).toBeUndefined();
  });
});

describe("adminRoutes", () => {
  it("keeps the admin section addresses", () => {
    expect(adminRoutes).toMatchObject({
      overview: "/admin",
      myDrafts: "/admin/content?mine=1&status=draft",
      newTopic: "/admin/content/new?kind=entry",
      approvals: "/admin/approvals",

      homePage: "/admin/home",
      newCustomRegion: "/admin/global-issues/new?kind=region",
      appearance: "/admin/appearance",
      readers: "/admin/accounts?kind=readers",
      invitations: "/admin/accounts/invitations",
      volunteers: "/admin/volunteers",
      careerApplications: "/admin/careers/applications",
      roles: "/admin/roles",
      audit: "/admin/roles/audit",
      members: "/admin/members",
      patrons: "/admin/patrons",
      account: "/admin/account",
      skills: "/admin/skills",
    });
    expect(adminRoutes.overview).toBe(routes.admin);
  });

  it("builds a section's index, new form and record pages", () => {
    expect(adminRoutes.content.list).toBe("/admin/content");
    expect(adminRoutes.content.new).toBe("/admin/content/new");
    expect(adminRoutes.content("abc")).toBe("/admin/content/abc");
    expect(adminRoutes.authors.new).toBe("/admin/authors/new");
    expect(adminRoutes.entryTemplates("t1")).toBe("/admin/entry-templates/t1");
    expect(adminRoutes.regions.list).toBe("/admin/regions");
    expect(adminRoutes.regions("africa")).toBe("/admin/regions/africa");
    expect(adminRoutes.country("chad")).toBe("/admin/regions/countries/chad");
    expect(adminRoutes.globalIssues("sahel")).toBe("/admin/global-issues/sahel");
    expect(adminRoutes.data.new).toBe("/admin/data/new");
    expect(adminRoutes.areas("lake-chad")).toBe("/admin/areas/lake-chad");
    expect(adminRoutes.accounts.list).toBe("/admin/accounts");
    expect(adminRoutes.accounts("u1")).toBe("/admin/accounts/u1");
    expect(adminRoutes.redirects.list).toBe("/admin/redirects");
    expect(adminRoutes.redirects("r1")).toBe("/admin/redirects/r1");
    expect(adminRoutes.switches.list).toBe("/admin/switches");
    expect(adminRoutes.sitePages("about")).toBe("/admin/pages/about");
    expect(adminRoutes.patronFaq.new).toBe("/admin/patrons/faq/new");
    expect(adminRoutes.patronFaq("q1")).toBe("/admin/patrons/faq/q1");
    expect(adminRoutes.careers.new).toBe("/admin/careers/new");
    expect(adminRoutes.careers("p1")).toBe("/admin/careers/p1");
    expect(adminRoutes.explainers.new).toBe("/admin/explainers/new");
    expect(adminRoutes.explainers("e1")).toBe("/admin/explainers/e1");
    expect(adminRoutes.careerCv("a1")).toBe("/admin/careers/applications/a1/cv");
    expect(adminRoutes.siteSettings).toBe("/admin/site");
    expect(adminRoutes.socialLink("s1")).toBe("/admin/site/socials/s1");
    expect(adminRoutes.switches("maintenance")).toBe("/admin/switches/maintenance");
  });

  it("adds a query to a record page only when there is one", () => {
    expect(adminRoutes.content("abc", { tab: "seo" })).toBe("/admin/content/abc?tab=seo");
    expect(adminRoutes.authors("a1", { saved: "1" })).toBe("/admin/authors/a1?saved=1");
    expect(adminRoutes.content("abc", {})).toBe("/admin/content/abc");
  });
});
