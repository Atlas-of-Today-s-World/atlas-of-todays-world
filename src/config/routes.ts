/**
 * Every public URL of the site, built in one place (ARCHITEKTURA 15, one
 * definition of each constant). Components, Server Actions, SEO, the proxy and
 * the layout all ask here instead of writing `/country/${slug}` by hand.
 *
 * Plain TypeScript without imports, so client and server code, the proxy and
 * config files can all use it. Paths are without the language prefix (the
 * i18n `Link` / `localePath` adds it). Slugs are inserted as they are — they
 * come from the database, which allows only `[a-z0-9-]` — so this module does
 * not encode them (the produced URLs stay exactly as before).
 */

/** First path segment of each kind of public page (also the index page of entries). */
export const ROUTE_PREFIX = {
  country: "/country",
  region: "/region",
  issue: "/global-issue",
  entries: "/entries",
  author: "/authors",
  view: "/view",
  preview: "/preview",
  membership: "/membership",
} as const;

const P = ROUTE_PREFIX;
const SEARCH = "/search";
const SKILLS = "/skills";
const CAREERS = "/careers";
const EXPLAINERS = "/explainers";
const ADMIN = "/admin";
const withAnchor = (path: string, anchor?: string | null) => (anchor ? `${path}#${anchor}` : path);
/**
 * Last segment of a place's full-width page: a globe click opens the wide
 * preview in the side panel (`/country/<slug>`), its "Full page view" button
 * leads here (`/country/<slug>/full-page`). Not `/full`: `/region/<slug>/full` is a cached 308 to the region (redirects.ts).
 */
export const FULL_VIEW_SEGMENT = "full-page";
const fullView = (path: string) => `${path}/${FULL_VIEW_SEGMENT}`;

export const routes = {
  home: "/",
  /** Overview of all encyclopedia entries (full-width page, the globe in a corner window). */
  entries: P.entries,
  /**
   * Overview of every global issue (full-width page like Topics). Not under
   * ROUTE_PREFIX.issue: an issue's own portrait is `/global-issue/<slug>`.
   */
  globalIssues: "/global-issues",
  /**
   * Every region, country and global issue as a plain list: the way in without
   * the globe (keyboard, screen readers, browsers without WebGL).
   */
  countries: "/countries",
  about: "/about",
  /** Full search results page (`?q=`, see `searchFor`). */
  search: SEARCH,
  /** Newsletter sign-up page (the "Newsletter" button bottom right). */
  newsletter: "/newsletter",
  /** Open positions in the team (features/careers); each has its own page with the application form. */
  careers: CAREERS,
  /** Short answers to questions in the news, each around one map (features/explainers). */
  explainers: EXPLAINERS,
  /** Donation flow (Atlas Patrons). */
  membership: P.membership,
  checkout: `${P.membership}/checkout`,
  thankYou: `${P.membership}/thank-you`,
  manageMembership: `${P.membership}/manage`,
  privacy: "/privacy",
  terms: "/terms",
  accessibility: "/accessibility",
  /** The project's Claude skills, published to read, download and load (features/skills). */
  skills: SKILLS,
  login: "/login",
  /** The page an e-mail link leads to; its button posts the token to /auth/confirm. */
  loginConfirm: "/login/confirm",
  /**
   * A reader's account settings (download or delete own data), reached from
   * the header's account menu. The team has the same in the admin
   * (`adminRoutes.account`); this page sends them there.
   */
  account: "/account",
  /** Accepting an invitation to the team. */
  invitation: "/invite",
  /** Sign-out (unlocalized; a POST from our own site only). */
  signOut: "/auth/signout",
  /** Administration (unlocalized; its pages are in `adminRoutes`). */
  admin: ADMIN,

  country: (slug: string) => `${P.country}/${slug}`,
  /** A country's page full width (its panel's "Full page view"). */
  countryFull: (slug: string) => fullView(`${P.country}/${slug}`),
  region: (slug: string) => `${P.region}/${slug}`,
  /** A region's page full width. */
  regionFull: (slug: string) => fullView(`${P.region}/${slug}`),
  /** A global issue's portrait. */
  issue: (slug: string) => `${P.issue}/${slug}`,
  /** A global issue's page full width. */
  issueFull: (slug: string) => fullView(`${P.issue}/${slug}`),
  /** An encyclopedia entry; `anchor` opens one of its subtopics. */
  entry: (slug: string, anchor?: string | null) => withAnchor(`${P.entries}/${slug}`, anchor),
  author: (slug: string) => `${P.author}/${slug}`,
  /** One open position and its application form. */
  career: (slug: string) => `${CAREERS}/${slug}`,
  /** One explainer: a question answered around one map. */
  explainer: (slug: string) => `${EXPLAINERS}/${slug}`,
  /** One Claude skill as a page (its raw file and ZIPs: `skillFiles`). */
  skill: (name: string) => `${SKILLS}/${name}`,
  /** A data layer's ranking; `anchor` picks one country (`/view/hdi#hun`). */
  view: (id: string, anchor?: string | null) => withAnchor(`${P.view}/${id}`, anchor),
  /**
   * Public address of an article: an encyclopedia entry under /entries (old
   * /entry/… and /topics/… addresses redirect, next.config). News is no longer
   * published (2026-10-17), so every kind leads there.
   */
  article: (_kind: string, slug: string) => `${P.entries}/${slug}`,
  /** Search results for a query; Enter in the search over the map goes there. */
  searchFor: (query: string) => `${SEARCH}?q=${encodeURIComponent(query)}`,
} as const;

/** Our own JSON endpoints the browser reads (unlocalized; `apiFetch` or a plain link). */
export const apiRoutes = {
  /** Who is signed in, for the header's account menu (never cached). */
  me: "/api/me",
  /** Download of one's own data (GDPR Art. 15 and 20). */
  accountExport: "/api/account/export",
  /** Cookie-less conversion counter (a POST from `navigator.sendBeacon`, features/conversions). */
  event: "/api/e",
  /** Cookie-less Core Web Vitals of real visitors (a POST from `navigator.sendBeacon`, features/web-vitals). */
  vitals: "/api/v",
} as const;

/**
 * Files of the published skills, served by the route handlers in app/skills
 * (unlocalized, like every path the proxy sees as a file by its extension).
 * A ZIP holds `<name>/SKILL.md` and the skill's other files, the layout
 * claude.ai expects; `all` therefore can't be a skill's name.
 */
export const skillFiles = {
  raw: (name: string) => `${SKILLS}/${name}/SKILL.md`,
  zip: (name: string) => `${SKILLS}/${name}.zip`,
  all: `${SKILLS}/all.zip`,
} as const;

/** Anchor of the volunteer editors section on the membership page. */
export const VOLUNTEER_ID = "volunteer";

/**
 * "Write a topic about X" leads to the volunteer form on /membership with the
 * place already filled in (?topic=X#volunteer) instead of a mailto:, which
 * fails for the many visitors without a mail client. The form reads it back
 * with `topicPrefill` (features/volunteers/prefill.ts).
 */
export const VOLUNTEER_TOPIC_PARAM = "topic";

/** Link to the volunteer application form, prefilled with `place`. */
export function volunteerHref(place: string): string {
  const query = new URLSearchParams({ [VOLUNTEER_TOPIC_PARAM]: place });
  return `${routes.membership}?${query.toString()}#${VOLUNTEER_ID}`;
}

type Query = Record<string, string>;

const withQuery = (path: string, query?: Query) => {
  const search = query ? new URLSearchParams(query).toString() : "";
  return search ? `${path}?${search}` : path;
};

/**
 * An admin section with a page per record: `section(id)` is the record's page
 * (`query` adds `?tab=…`, `?saved=1`…), `section.list` the section's index.
 */
const records = (list: string) =>
  Object.assign((id: string, query?: Query) => withQuery(`${list}/${id}`, query), { list });

/** A section whose records are also created in the admin: `section.new` is the empty form. */
const editable = (list: string) => Object.assign(records(list), { new: `${list}/new` });

/**
 * Every administration URL, built in one place like `routes` (the admin menu
 * in config/admin-nav.ts, links, redirects and `revalidatePath` all ask here).
 * Unlocalized. A section with records is callable — `adminRoutes.content(id)`
 * — and carries `.list` (its index) and, where records are created, `.new`;
 * a single-page section is a plain string.
 */
export const adminRoutes = {
  /** Dashboard (the admin's home). */
  overview: ADMIN,
  /** Topics & news: topics (encyclopedia entries) and news (`?tab=` picks a topic editor tab). */
  content: editable(`${ADMIN}/content`),
  /** The signed-in editor's own drafts. */
  myDrafts: `${ADMIN}/content?mine=1&status=draft`,
  /** The new-article form preset to a topic (encyclopedia entry). */
  newTopic: `${ADMIN}/content/new?kind=entry`,
  authors: editable(`${ADMIN}/authors`),
  entryTemplates: editable(`${ADMIN}/entry-templates`),
  approvals: `${ADMIN}/approvals`,
  /** URL redirects by id. */
  redirects: records(`${ADMIN}/redirects`),
  /** The home page's pinned subtopics. */
  homePage: `${ADMIN}/home`,
  /** Editable site pages (about, privacy…) by slug. */
  sitePages: records(`${ADMIN}/pages`),
  /** Site settings (name, contacts) and the list of social links. */
  siteSettings: `${ADMIN}/site`,
  /** The order of the portrait sections, one for the whole site. */
  portraitLayout: `${ADMIN}/portrait-layout`,
  /** A social link by id (new ones are added on the site settings page). */
  socialLink: (id: string) => `${ADMIN}/site/socials/${id}`,
  /** The main menu and the legal links; an item by id (new ones are added on the list). */
  siteNavigation: records(`${ADMIN}/site/navigation`),
  /** The public site's UI texts (buttons, headings, labels) the team can change. */
  uiTexts: `${ADMIN}/site/texts`,
  /** One UI text by its key (a dot path in en.json; may contain spaces and "&", hence encoded). */
  uiText: (key: string) => `${ADMIN}/site/texts/${encodeURIComponent(key)}`,
  /** Regions by slug; their countries are under `country(slug)`. */
  regions: records(`${ADMIN}/regions`),
  country: (slug: string) => `${ADMIN}/regions/countries/${slug}`,
  globalIssues: editable(`${ADMIN}/global-issues`),
  /** The new global-issue form preset to a custom region. */
  newCustomRegion: `${ADMIN}/global-issues/new?kind=region`,
  /** Map data layers (indicators) by id. */
  data: editable(`${ADMIN}/data`),
  /** Custom map areas by slug. */
  areas: editable(`${ADMIN}/areas`),
  appearance: `${ADMIN}/appearance`,
  /** Feature switches and the maintenance message; a switch's note by its key. */
  switches: records(`${ADMIN}/switches`),
  accounts: records(`${ADMIN}/accounts`),
  /** Reader accounts (the accounts list's second tab). */
  readers: `${ADMIN}/accounts?kind=readers`,
  invitations: `${ADMIN}/accounts/invitations`,
  volunteers: `${ADMIN}/volunteers`,
  /** Open positions by id (the /careers page). */
  careers: editable(`${ADMIN}/careers`),
  /** Explainers by id (the /explainers pages). */
  explainers: editable(`${ADMIN}/explainers`),
  /** Applications to the positions, with their CVs. */
  careerApplications: `${ADMIN}/careers/applications`,
  /** One application's CV: a redirect to a short-lived signed URL (route handler). */
  careerCv: (id: string) => `${ADMIN}/careers/applications/${id}/cv`,
  roles: `${ADMIN}/roles`,
  audit: `${ADMIN}/roles/audit`,
  members: `${ADMIN}/members`,
  /** The signed-in team member's own account: profile, data download, deletion. */
  account: `${ADMIN}/account`,
  /** Patron settings (the membership page's texts and FAQ). */
  patrons: `${ADMIN}/patrons`,
  /** Questions of the membership FAQ by id. */
  patronFaq: editable(`${ADMIN}/patrons/faq`),
  /** The published Claude skills and their links (read-only: skills are edited on GitHub). */
  skills: `${ADMIN}/skills`,
} as const;

/** Is `path` the page `prefix` or anything under it (`/entries`, `/entries/x`)? */
export const isAtOrUnder = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/** The first segment after `prefix/` (`/global-issue/sahel/x` → `sahel`), if any. */
export function segmentAfter(path: string, prefix: string): string | undefined {
  if (!path.startsWith(`${prefix}/`)) return undefined;
  return path.slice(prefix.length + 1).split("/")[0] || undefined;
}

/**
 * Private, transactional or per-user pages: nothing for search engines
 * (robots.txt). Localized paths; `/preview/` keeps its trailing slash.
 */
export const PRIVATE_PATHS: readonly string[] = [
  routes.checkout,
  routes.thankYou,
  routes.manageMembership,
  `${P.preview}/`,
  routes.account,
  routes.invitation,
];
