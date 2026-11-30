/**
 * BlackBox Lab glue: the CLI is the only thing that reads episode.yaml for the site.
 *
 *   bb lab sync          verified facts → apps/lab/src/generated/facts/<slug>.ts (typed, browser-safe)
 *   bb lab add <slug>    add a published episode to the Lab manifest + cover thumbnail (bb export calls this)
 *   bb lint --lab        fail if any lesson shows a number that is not a verified fact
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { LabManifest, stripNames, type LabFact, type LabImage, type LabManifestEntry } from "@blackbox/schema";
import { assetsDir, readLock } from "./assets";
import { loadEpisode, type Loaded } from "./load";
import { episodesDir, repoRoot } from "./paths";
import { ffmpeg } from "./audio/ffmpeg";
import { norm, numberTokens, type Issue } from "./lint";

export const labDir = join(repoRoot, "apps", "lab");
const manifestFile = join(labDir, "content", "episodes.json");
const generatedDir = join(labDir, "src", "generated", "facts");

const SLUG = /^\d{3}-[a-z0-9-]+$/;
export const allSlugs = () =>
  readdirSync(episodesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && SLUG.test(d.name) && existsSync(join(episodesDir, d.name, "episode.yaml")))
    .map((d) => d.name)
    .sort();

const writeAtomic = (file: string, text: string) => {
  mkdirSync(join(file, ".."), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
};

/** Only facts a human has verified ever leave the episode folder. */
export const verifiedFacts = (l: Loaded): LabFact[] =>
  l.episode.facts
    .filter((f) => f.verified)
    .map((f) => ({
      id: f.id,
      claim: f.claim,
      ...(f.value !== undefined ? { value: f.value } : {}),
      ...(f.unit !== undefined ? { unit: f.unit } : {}),
      ...(f.kind !== undefined ? { kind: f.kind } : {}),
      sources: f.sources.map((s) => ({ title: s.title, publisher: s.publisher, ...(s.url ? { url: s.url } : {}), ...(s.citation ? { citation: s.citation } : {}) })),
    }));

/**
 * Episode titles appear on the hub, so their numbers are held to the narration rule:
 * each must match the `spoken` form of a verified fact. Returns the backing fact ids.
 */
export const titleFacts = (l: Loaded) => {
  const facts = l.episode.facts.filter((f) => f.verified);
  const ids = new Set<string>();
  const unbacked: string[] = [];
  for (const tok of numberTokens(l.episode.title)) {
    const hit = facts.find((f) => f.spoken.map(norm).some((s) => s === norm(tok) || s.split(/\s+/).includes(norm(tok))));
    if (hit) ids.add(hit.id);
    else unbacked.push(tok);
  }
  return { ids: [...ids], unbacked };
};

// ───────────────────────── images ─────────────────────────

/** Web widths for Lab photos. Resized only: aspect kept, never cropped, no overlays. */
const WEB_WIDTHS: readonly number[] = [640, 1280];
const mediaPublicDir = (slug: string) => join(labDir, "public", "episodes", slug, "media");
const sitePath = (slug: string, file: string) => `/episodes/${slug}/media/${file}`;
const evenHeight = (w: number, W: number, H: number) => 2 * Math.round((H * w) / W / 2);

/** Lab-scoped media of an episode with the files and sizes the site will use. */
const labMediaPlan = (l: Loaded) => {
  const lock = readLock(l);
  return Object.entries(l.episode.media).flatMap(([id, m]) => {
    if (m.type !== "photo" || !m.scope.includes("lab")) return [];
    const e = lock[id];
    if (!e || e.type === "map") throw new Error(`${l.slug}: lab image "${id}" is not fetched yet — run \`bb assets ${l.slug}\``);
    const widths = WEB_WIDTHS.filter((w) => w < e.width).concat(e.width < WEB_WIDTHS[WEB_WIDTHS.length - 1]! ? [e.width] : []);
    const files = widths.map((w) => ({ file: `${id}-${w}.jpg`, width: w, height: evenHeight(w, e.width, e.height) }));
    const image: LabImage = {
      id,
      srcset: files.map((f) => ({ src: sitePath(l.slug, f.file), width: f.width })),
      width: files[files.length - 1].width,
      height: files[files.length - 1].height,
      title: e.title,
      author: e.author,
      license: e.license,
      ...(e.licenseUrl ? { licenseUrl: e.licenseUrl } : {}),
      sourceUrl: e.sourceUrl,
      credit: m.credit ?? e.credit,
    };
    return [{ id, src: join(assetsDir(l), e.file), files, image }];
  });
};

/**
 * `bb lab images <slug>`: write the web copies of an episode's lab-scoped media into
 * apps/lab/public (committed, because fetched assets are not). Photos are scaled down
 * only: aspect kept, never cropped.
 */
export const labImages = (slug: string) => {
  const l = loadEpisode(slug);
  const out = mediaPublicDir(slug);
  mkdirSync(out, { recursive: true });
  const written: string[] = [];
  for (const p of labMediaPlan(l))
    for (const f of p.files) {
      ffmpeg(["-y", "-i", p.src, "-vf", `scale=${f.width}:${f.height}:flags=lanczos`, "-q:v", "4", join(out, f.file)]);
      written.push(f.file);
    }
  return written;
};

// ───────────────────────── sync ─────────────────────────

/**
 * One TS module per episode. `as const` keeps each fact's id and value as literal
 * types, so `F.ref("typo")` or an unverified id is a compile error in the lesson.
 */
export const labSync = () => {
  const index: string[] = [];
  for (const slug of allSlugs()) {
    const l = loadEpisode(slug);
    const facts = Object.fromEntries(verifiedFacts(l).map((f) => [f.id, f]));
    const t = titleFacts(l);
    if (t.unbacked.length) throw new Error(`${slug}: title number(s) ${t.unbacked.join(", ")} not backed by a verified fact (run bb lint --lab)`);
    const meta = { slug, title: l.episode.title, titleFacts: t.ids, links: l.episode.links ?? {} };
    const plan = labMediaPlan(l);
    for (const p of plan)
      for (const s of p.image.srcset.map((x) => x.src))
        if (!existsSync(join(labDir, "public", s))) throw new Error(`${slug}: missing ${s} — run \`bb lab images ${slug}\``);
    const images = Object.fromEntries(plan.map((p) => [p.id, p.image]));
    writeAtomic(
      join(generatedDir, `${slug}.ts`),
      `// Generated by \`bb lab sync\` from episodes/${slug}/episode.yaml — do not edit.\n` +
        `// Contains ONLY facts with verified: true.\n` +
        `export const EPISODE = ${JSON.stringify(meta, null, 2)} as const;\n\n` +
        `export const FACTS = ${JSON.stringify(facts, null, 2)} as const;\n\n` +
        `/** Lab-scoped images (credits from assets.lock.json; files from \`bb lab images\`). */\n` +
        `export const IMAGES = ${JSON.stringify(images, null, 2)} as const;\n`,
    );
    index.push(slug);
  }
  writeAtomic(
    join(generatedDir, "index.ts"),
    `// Generated by \`bb lab sync\` — do not edit.\n` +
      index.map((s, i) => `import * as e${i} from "./${s}";`).join("\n") +
      `\n\nexport const EPISODES = {\n${index.map((s, i) => `  ${JSON.stringify(s)}: e${i},`).join("\n")}\n} as const;\n`,
  );
  return index;
};

// ───────────────────────── manifest ─────────────────────────

export const readManifest = (): LabManifest =>
  existsSync(manifestFile) ? LabManifest.parse(JSON.parse(readFileSync(manifestFile, "utf8"))) : { episodes: [] };

/**
 * Add (or refresh) a published episode. `exportDir` is the delivered folder holding cover.png;
 * when given, a 540×960 JPEG thumbnail (~50 KB) is written into the site's public folder.
 */
export const labAdd = (slug: string, opts: { exportDir?: string; publishedAt?: string } = {}) => {
  loadEpisode(slug); // validates the slug + schema
  let cover: string | null = null;
  const png = opts.exportDir ? join(opts.exportDir, "cover.png") : undefined;
  if (png && existsSync(png)) {
    const rel = `episodes/${slug}/cover.jpg`;
    const out = join(labDir, "public", rel);
    mkdirSync(join(out, ".."), { recursive: true });
    ffmpeg(["-y", "-i", png, "-vf", "scale=540:960:flags=lanczos", "-q:v", "4", out]);
    cover = rel;
  }
  const m = readManifest();
  const prev = m.episodes.find((e) => e.slug === slug);
  const entry: LabManifestEntry = {
    slug,
    // Export folders are named <YYYY-MM-DD>_<slug>[_vN]; that date is the publish date.
    publishedAt: opts.publishedAt ?? opts.exportDir?.match(/(\d{4}-\d{2}-\d{2})_[^/]*\/?$/)?.[1] ?? prev?.publishedAt ?? new Date().toISOString().slice(0, 10),
    cover: cover ?? prev?.cover ?? null,
  };
  const episodes = [...m.episodes.filter((e) => e.slug !== slug), entry].sort((a, b) => a.slug.localeCompare(b.slug));
  writeAtomic(manifestFile, JSON.stringify({ episodes }, null, 2) + "\n");
  return { entry, hasLesson: existsSync(join(episodesDir, slug, "lab", "index.ts")) };
};

// ───────────────────────── lint --lab ─────────────────────────

/** Attributes whose string value is shown (or read aloud) to the player. */
const VISIBLE_ATTRS = new Set(["label", "title", "alt", "aria-label", "aria-valuetext", "placeholder", "content", "text"]);
/** Canvas calls that paint text. */
const TEXT_CALLS = new Set(["fillText", "strokeText"]);
/** Digits that make a claim. Model designations ("X-29", "YF-16") are names, not numbers — same rule as narration lint. */
const DIGIT = { test: (s: string) => /\d/.test(stripNames(s)) };

/**
 * Static check of lesson source. A number may only reach the screen through
 * F.ref / F.wrong (a verified fact) or <Measured> (the player's own result).
 * The post-build DOM audit (apps/lab/tests/audit.ts) backs this up at runtime.
 */
export const lintLab = (): Issue[] => {
  const issues: Issue[] = [];
  const err = (where: string, msg: string) => issues.push({ level: "error", where, msg });

  for (const slug of allSlugs()) {
    const t = titleFacts(loadEpisode(slug));
    for (const tok of t.unbacked) err(`episodes/${slug}/episode.yaml: title`, `number "${tok}" in the title is shown on the Lab hub but isn't the spoken form of any verified fact`);
  }

  for (const slug of allSlugs()) {
    const lab = join(episodesDir, slug, "lab");
    if (!existsSync(lab)) continue;
    if (!existsSync(join(lab, "index.ts"))) {
      err(`episodes/${slug}/lab`, "lesson folder needs an index.ts exporting `lesson`");
      continue;
    }
    const l = loadEpisode(slug);
    const verified = new Set(l.episode.facts.filter((f) => f.verified).map((f) => f.id));
    const known = new Set(l.episode.facts.map((f) => f.id));
    const withValue = new Set(l.episode.facts.filter((f) => f.value !== undefined).map((f) => f.id));

    const files = readdirSync(lab, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => join(lab, f));

    for (const file of files) {
      const rel = relative(repoRoot, file);
      const text = readFileSync(file, "utf8");
      const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      // Quiz and article copy: every literal chunk must be digit-free (numbers come from facts).
      const isQuiz = /(quiz|article)\.ts$/.test(file);
      const at = (n: ts.Node) => `${rel}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
      const flag = (n: ts.Node, what: string, s: string) =>
        err(at(n), `${what} shows a number not backed by a verified fact: ${JSON.stringify(s.trim().slice(0, 60))} — use F.ref("<fact>") or <Measured>`);

      if (file.endsWith(".tsx") && !text.includes("@jsxImportSource preact")) err(rel, "lesson .tsx files must start with /** @jsxImportSource preact */");

      const strText = (n: ts.Node): string | null =>
        ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : ts.isTemplateExpression(n) ? [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join(" ") : null;

      const visit = (n: ts.Node) => {
        // 1. Visible JSX text.
        if (ts.isJsxText(n) && DIGIT.test(n.text)) flag(n, "JSX text", n.text);
        // 2. {120} or {"120 ms"} as a JSX child.
        if (ts.isJsxExpression(n) && n.expression && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) {
          const e = n.expression;
          if (ts.isNumericLiteral(e)) flag(n, "JSX child", e.text);
          const s = strText(e);
          if (s !== null && DIGIT.test(s)) flag(n, "JSX child", s);
        }
        // 3. Visible attributes.
        if (ts.isJsxAttribute(n) && n.initializer && VISIBLE_ATTRS.has(n.name.getText(src))) {
          const init = n.initializer;
          const e = ts.isJsxExpression(init) ? init.expression : init;
          const s = e ? strText(e) : null;
          if (s !== null && DIGIT.test(s)) flag(n, `attribute ${n.name.getText(src)}`, s);
          if (e && ts.isNumericLiteral(e)) flag(n, `attribute ${n.name.getText(src)}`, e.text);
        }
        if (ts.isCallExpression(n)) {
          const callee = n.expression;
          const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : "";
          // 4. Canvas text.
          if (TEXT_CALLS.has(name) && n.arguments[0]) {
            const s = strText(n.arguments[0]);
            if (s !== null && DIGIT.test(s)) flag(n, name, s);
          }
          // 5. Fact references must name a verified fact of THIS episode.
          if ((name === "ref" || name === "wrong" || name === "derived") && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) {
            const id = n.arguments[0].text;
            if (!known.has(id)) err(at(n), `unknown fact "${id}" (not in episodes/${slug}/episode.yaml)`);
            else if (!verified.has(id)) err(at(n), `fact "${id}" is not verified: true — it cannot be shown in a lesson`);
            else if ((name === "wrong" || name === "derived") && !withValue.has(id)) err(at(n), `fact "${id}" has no numeric value to derive a number from`);
          }
        }
        // 6. Quiz copy: every literal chunk of quiz text (q`…` and plain strings) must be digit-free.
        if (isQuiz) {
          if (ts.isTaggedTemplateExpression(n)) {
            const t = n.template;
            const chunks = ts.isNoSubstitutionTemplateLiteral(t) ? [t.text] : [t.head.text, ...t.templateSpans.map((s) => s.literal.text)];
            for (const c of chunks) if (DIGIT.test(c)) flag(n, "quiz text", c);
          } else if (ts.isStringLiteral(n) && !ts.isImportDeclaration(n.parent) && !ts.isCallExpression(n.parent) && DIGIT.test(n.text)) {
            flag(n, "quiz string", n.text);
          }
        }
        ts.forEachChild(n, visit);
      };
      visit(src);
    }
  }
  return issues;
};
