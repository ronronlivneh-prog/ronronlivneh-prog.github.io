import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (relativePath) => readFileSync(new URL(relativePath, root), "utf8");
const host = "https://www.livnehtalks.co.il";
const profilePages = ["ron-livneh/index.html", "erez-livneh/index.html"];
const lecturePages = [
  "ron-livneh/ai-understand-the-revolution/index.html",
  "ron-livneh/future-of-work/index.html",
  "ron-livneh/future-of-the-human-body/index.html",
  "ron-livneh/dark-side-of-beauty/index.html",
  "erez-livneh/evolution-of-ai/index.html",
  "erez-livneh/create-the-future/index.html",
  "erez-livneh/cinema-vs-science/index.html",
];
const landingPages = [
  "ron-livneh/ai-lectures-for-organizations/index.html",
  "erez-livneh/innovation-futures-for-organizations/index.html",
];
const indexablePages = ["index.html", ...profilePages, ...lecturePages, ...landingPages];

test("the GitHub Pages custom domain is the canonical www host", () => {
  assert.equal(read("CNAME").trim(), "www.livnehtalks.co.il");
  assert.match(read("robots.txt"), /Sitemap: https:\/\/www\.livnehtalks\.co\.il\/sitemap\.xml/);
  assert.doesNotMatch(read("sitemap.xml"), /ronronlivneh-prog\.github\.io/);
});

function attributeContent(html, selectorPattern) {
  return html.match(selectorPattern)?.[1] ?? "";
}

function structuredData(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((match) => JSON.parse(match[1]));
}

function structuredEntities(html) {
  return structuredData(html).flatMap((entry) => entry["@graph"] ?? [entry]);
}

test("Ron's local videos expose visible context, stable posters, and VideoObject data", () => {
  const html = read("ron-livneh/index.html");
  const cards = [...html.matchAll(/<figure class="media-card">([\s\S]*?)<\/figure>/g)].map((match) => match[1]);

  assert.equal(cards.length, 2);
  for (const card of cards) {
    assert.match(card, /<video[^>]+poster="\/assets\/images\/ron\/video-[^"]+-poster\.jpg"/);
    assert.match(card, /<figcaption>[\s\S]*?<h3>[^<]+<\/h3>[\s\S]*?<p>[^<]{40,}<\/p>[\s\S]*?<\/figcaption>/);
  }

  const videos = structuredEntities(html).filter((entry) => entry["@type"] === "VideoObject");
  assert.equal(videos.length, 2);
  for (const video of videos) {
    assert.match(video.name, /רון ליבנה/);
    assert.ok(video.description.length >= 50);
    assert.match(video.thumbnailUrl, /^https:\/\/www\.livnehtalks\.co\.il\/assets\/images\/ron\/video-[^/]+-poster\.jpg$/);
    assert.match(video.uploadDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(video.duration, /^PT(?=.*\d)[\dHMS]+$/);
    assert.match(video.contentUrl, /^https:\/\/www\.livnehtalks\.co\.il\/assets\/videos\/ron\/(channel-14|galileo-kan)\.mp4$/);
    assert.equal(video.creator?.["@id"], `${host}/ron-livneh/#person`);
  }
});

test("approved Hebrew search intents are mapped to visible relevant pages", () => {
  const cases = [
    {
      path: "ron-livneh/index.html",
      phrases: ["רון ליבנה מרצה", "הרצאות מדע וטכנולוגיה"],
    },
    {
      path: "ron-livneh/ai-lectures-for-organizations/index.html",
      phrases: ["מרצה לבינה מלאכותית", "הרצאה על בינה מלאכותית", "הרצאות AI לארגונים", "הרצאה לאירוע חברה"],
    },
    {
      path: "ron-livneh/future-of-work/index.html",
      phrases: ["הרצאה על עתיד העבודה"],
    },
    {
      path: "erez-livneh/index.html",
      phrases: ["ארז ליבנה מרצה", "מרצה לחדשנות", "הרצאות עתידנות", "הרצאות מדע וטכנולוגיה"],
    },
    {
      path: "erez-livneh/innovation-futures-for-organizations/index.html",
      phrases: ["הרצאות חדשנות לארגונים", "סדנת חשיבת עתיד", "סדנת חדשנות ארגונית", "ייעוץ חדשנות להנהלות"],
    },
  ];

  for (const { path, phrases } of cases) {
    const html = read(path);
    const visibleBody = html.match(/<body[\s\S]*<\/body>/)?.[0] ?? "";
    for (const phrase of phrases) assert.match(visibleBody, new RegExp(phrase), `${path}: ${phrase}`);
  }
});

test("homepage serves organization events search intent with visible useful copy", () => {
  const html = read("index.html");
  const section = html.match(/<section id="organization-events"[\s\S]*?<\/section>/)?.[0] ?? "";

  assert.match(section, /הרצאות לארגונים ולאירועי חברה/);
  assert.match(section, /מנהלות משאבי אנוש/);
  assert.match(section, /תרבות ורווחה/);
  assert.match(section, /אירועי עובדים/);
  assert.match(section, /כנסים מקצועיים/);
  assert.doesNotMatch(section, /href="\/ron-livneh\/"/);
  assert.doesNotMatch(section, /href="\/erez-livneh\/"/);
  assert.match(section, /href="\/ron-livneh\/ai-lectures-for-organizations\/"/);
  assert.match(section, /href="\/erez-livneh\/innovation-futures-for-organizations\/"/);
  assert.match(section, />חדשנות וחשיבת עתיד בארגונים עם ארז</);
  assert.doesNotMatch(section, /הכירו את רון|הכירו את ארז/);

  const graph = structuredData(html).find((item) => Array.isArray(item["@graph"]))?.["@graph"] ?? [];
  const organization = graph.find((item) => item["@type"] === "Organization");
  assert.equal(organization?.name, "Livneh Talks");
  assert.deepEqual(organization?.founder?.map((person) => person.name), ["רון ליבנה", "ארז ליבנה"]);
});

test("organization landing pages provide visible buyer-focused content and discovery paths", () => {
  const cases = [
    {
      path: "ron-livneh/ai-lectures-for-organizations/index.html",
      canonical: `${host}/ron-livneh/ai-lectures-for-organizations/`,
      speakerProfile: "/ron-livneh/",
      profilePath: "ron-livneh/index.html",
      phrases: [/הרצאות בינה מלאכותית לארגונים/, /מנהלות משאבי אנוש/, /אירועי? חברה/, /כנסים? מקצועיים?/],
      lectureLinks: [
        "/ron-livneh/ai-understand-the-revolution/",
        "/ron-livneh/future-of-work/",
        "/ron-livneh/future-of-the-human-body/",
      ],
    },
    {
      path: "erez-livneh/innovation-futures-for-organizations/index.html",
      canonical: `${host}/erez-livneh/innovation-futures-for-organizations/`,
      speakerProfile: "/erez-livneh/",
      profilePath: "erez-livneh/index.html",
      phrases: [/הרצאות חדשנות ועתידנות לארגונים/, /מנהלות משאבי אנוש/, /חשיבת עתיד/, /ייעוץ להנהלות/],
      lectureLinks: [
        "/erez-livneh/evolution-of-ai/",
        "/erez-livneh/create-the-future/",
        "/erez-livneh/cinema-vs-science/",
      ],
    },
  ];

  for (const item of cases) {
    const html = read(item.path);
    assert.match(html, new RegExp(`<link rel="canonical" href="${item.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`));
    assert.match(html, new RegExp(`href="${item.speakerProfile}"`));
    for (const phrase of item.phrases) assert.match(html, phrase, item.path);
    for (const href of item.lectureLinks) assert.match(html, new RegExp(`href="${href}"`), item.path);
    assert.match(read(item.profilePath), new RegExp(`href="/${item.path.replace(/index\.html$/, "")}"`));

    const data = structuredData(html).find((entry) => Array.isArray(entry["@graph"]));
    const service = data?.["@graph"].find((entry) => entry["@type"] === "Service");
    const breadcrumbs = data?.["@graph"].find((entry) => entry["@type"] === "BreadcrumbList");
    assert.equal(service?.url, item.canonical, item.path);
    if (item.path.startsWith("ron-livneh/")) {
      assert.deepEqual(service?.areaServed?.map((place) => place.name), ["Israel", "Spain", "Europe"], item.path);
      assert.equal(service?.availableChannel?.serviceUrl, `${host}/ron-livneh/#contact`, item.path);
    } else {
      assert.equal(service?.areaServed, "ישראל", item.path);
    }
    assert.equal(breadcrumbs?.itemListElement?.at(-1)?.item, item.canonical, item.path);
  }
});

test("organization landing pages include proof, event fit, and direct lead forms", () => {
  const cases = [
    {
      path: "ron-livneh/ai-lectures-for-organizations/index.html",
      endpoint: "https://formspree.io/f/xeagpwby",
      client: /אלייד יוניברסל/,
      speaker: "ron",
    },
    {
      path: "erez-livneh/innovation-futures-for-organizations/index.html",
      endpoint: "https://formspree.io/f/xdegyaql",
      client: /Google/,
      speaker: "erez",
    },
  ];

  for (const item of cases) {
    const html = read(item.path);
    assert.match(html, /ימי עיון/, item.path);
    assert.match(html, /אירועי חברה/, item.path);
    assert.match(html, /כנסים/, item.path);
    assert.match(html, /<section[^>]+class="[^"]*proof-section/, item.path);
    assert.match(html, /class="[^"]*logo-strip/, item.path);
    assert.match(html, item.client, item.path);
    assert.match(html, /<section id="contact"[^>]+class="[^"]*contact-panel/, item.path);
    assert.match(html, /<script src="\/assets\/js\/forms\.js" defer><\/script>/, item.path);
    assert.match(html, new RegExp(`action="${item.endpoint.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), item.path);
    assert.match(html, new RegExp(`data-speaker="${item.speaker}"`), item.path);
    assert.match(html, /data-contact-form/, item.path);
    assert.match(html, /שליחת פרטים/, item.path);
  }

  assert.match(read(cases[0].path), /class="testimonial-quote"/);
});

test("Ron's organization lecture cards use stage images with non-overlapping rows", () => {
  const html = read("ron-livneh/ai-lectures-for-organizations/index.html");
  const css = read("assets/css/styles.css");
  const cards = [...html.matchAll(/<article class="content-card">([\s\S]*?)<\/article>/g)];
  const expectedImages = ["ai-revolution.jpg", "future-of-work.jpg", "future-human-body.jpg"];

  assert.equal(cards.length, 3);
  cards.forEach(([, card], index) => {
    assert.match(card, new RegExp(`/assets/images/lectures/${expectedImages[index].replace(".", "\\.")}\\?v=20261117`));
    assert.ok(card.indexOf("<p>") < card.indexOf("lecture-card__image"));
    assert.ok(card.indexOf("lecture-card__image") < card.indexOf("לפרטי ההרצאה"));
  });
  assert.match(css, /\.intent-card-grid \.content-card\s*\{[^}]*grid-template-rows:\s*minmax\(7\.5rem, auto\) minmax\(7\.5rem, auto\) auto 2rem/s);
});

test("Erez's profile presents the Singular School educational venture", () => {
  const html = read("erez-livneh/index.html");

  assert.match(html, /id="singular-school"/);
  assert.match(html, /יזם חינוכי ומייסד בית הספר הסינגולרי/);
  assert.match(html, /זכתה בשני פרסי חינוך ארציים/);
  assert.match(html, /href="https:\/\/singularity-schools\.com\/"/);
  assert.match(html, />לאתר בית הספר הסינגולרי</);
});

test("speaker pages connect visible official profiles with structured identity data", () => {
  const cases = [
    {
      path: "ron-livneh/index.html",
      links: [
        "https://www.facebook.com/RonLivnehTalks",
        "https://www.linkedin.com/in/ronlivneh/",
        "https://www.youtube.com/@ronlivneh4044",
      ],
    },
    {
      path: "erez-livneh/index.html",
      links: [
        "https://www.facebook.com/ErezLivnehTalks",
        "https://www.linkedin.com/in/erez-livneh-4374773/",
        "https://singularity-schools.com/",
      ],
    },
  ];

  for (const { path, links } of cases) {
    const html = read(path);
    const profileLinks = html.match(/<nav class="profile-links"[\s\S]*?<\/nav>/)?.[0] ?? "";
    const person = structuredData(html).find((item) => item["@type"] === "ProfilePage")?.mainEntity;

    for (const link of links) {
      assert.match(profileLinks, new RegExp(`href="${link.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), path);
      assert.ok(person?.sameAs?.includes(link), `${path}: ${link}`);
    }
    assert.match(profileLinks, /target="_blank"/);
    assert.match(profileLinks, /rel="noopener"/);
  }

  const erezData = structuredData(read("erez-livneh/index.html")).find((item) => item["@type"] === "ProfilePage");
  assert.equal(erezData?.hasPart?.url, "https://singularity-schools.com/");
});

test("indexable pages expose unique canonical URLs and matching social metadata", () => {
  const canonicals = indexablePages.map((path) => {
    const html = read(path);
    const canonical = attributeContent(html, /<link rel="canonical" href="([^"]+)">/);
    const openGraphUrl = attributeContent(html, /<meta property="og:url" content="([^"]+)">/);

    assert.ok(canonical.startsWith(`${host}/`), path);
    assert.equal(openGraphUrl, canonical, path);
    assert.match(html, /<meta property="og:locale" content="he_IL">/, path);
    assert.match(html, /<meta property="og:site_name" content="רון ליבנה וארז ליבנה">/, path);
    return canonical;
  });

  assert.equal(new Set(canonicals).size, indexablePages.length);
});

test("the homepage and speaker profiles use entity-focused titles and structured data", () => {
  const homepage = read("index.html");
  assert.match(homepage, /<title>רון ליבנה וארז ליבנה \| הרצאות על חדשנות, עתידנות, מדע וטכנולוגיה<\/title>/);
  assert.ok(structuredData(homepage).some((data) => data["@graph"]?.some((item) => item["@type"] === "WebSite")));

  for (const path of profilePages) {
    const html = read(path);
    const data = structuredData(html).find((item) => item["@type"] === "ProfilePage");
    assert.ok(data, path);
    assert.equal(data.mainEntity?.["@type"], "Person", path);
    assert.ok(data.mainEntity?.name?.includes("ליבנה"), path);
    assert.ok(data.mainEntity?.alternateName, path);
    assert.ok(data.mainEntity?.description, path);
    assert.ok(data.mainEntity?.image?.startsWith(`${host}/assets/images/`), path);
    assert.ok(data.mainEntity?.knowsAbout?.length >= 4, path);
  }
});

test("lecture pages describe the service and its breadcrumb trail", () => {
  for (const path of lecturePages) {
    const html = read(path);
    const data = structuredData(html).find((item) => Array.isArray(item["@graph"]));
    const service = data?.["@graph"].find((item) => item["@type"] === "Service");
    const breadcrumbs = data?.["@graph"].find((item) => item["@type"] === "BreadcrumbList");

    assert.ok(service, path);
    if (path.startsWith("ron-livneh/")) assert.equal(service.serviceType, "הרצאה פרונטלית או אונליין", path);
    else assert.equal(service.serviceType, "הרצאה", path);
    assert.ok(service.provider?.name?.includes("ליבנה"), path);
    assert.ok(service.provider?.url?.startsWith(`${host}/`), path);
    assert.ok(breadcrumbs, path);
    assert.equal(breadcrumbs.itemListElement?.length, 3, path);
    assert.equal(breadcrumbs.itemListElement?.[0]?.item, `${host}/`, path);
    assert.equal(breadcrumbs.itemListElement?.[2]?.item, service.url, path);
  }
});

test("the sitemap matches every canonical page and records the release date", () => {
  const sitemap = read("sitemap.xml");
  const sitemapEntries = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)]
    .map((match) => ({ url: match[1], lastModified: match[2] }));
  const canonicalUrls = indexablePages.map((path) => {
    const html = read(path);
    return attributeContent(html, /<link rel="canonical" href="([^"]+)">/);
  });

  assert.deepEqual(
    new Set(sitemapEntries.map((entry) => entry.url)),
    new Set(canonicalUrls),
  );
  assert.ok(sitemapEntries.every((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.lastModified)));
});
