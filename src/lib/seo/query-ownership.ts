/**
 * Bir arama sorgusunun tek adresi.
 * Site ayarında yoksa Anatolian Paw varsayılanı kullanılır; diğer alan adları boş başlar.
 */

export type SeoQueryOwner = {
  query: string;
  path: string;
  title?: string;
  h1?: string;
};

export type SeoQueryRedirect = {
  from: string;
  to: string;
};

export type QueryOwnership = {
  owners: SeoQueryOwner[];
  redirects: SeoQueryRedirect[];
};

const ANATOLIAN_OWNERS: SeoQueryOwner[] = [
  {
    query: "kurutulmuş köpek ödül maması",
    path: "/",
    title: "Kurutulmuş Köpek Ödül Maması | Anatolian Paw",
    h1: "Kurutulmuş Köpek Ödül Maması",
  },
  {
    query: "köpek ödül maması",
    path: "/collections/kopek-odul-mamasi",
    title: "Köpek Ödül Maması | Doğal ve Tahılsız | Anatolian Paw",
    h1: "Köpek Ödül Maması",
  },
  {
    query: "doğal köpek ödül maması",
    path: "/collections/dogal-kopek-odul-mamasi",
    title: "Doğal Köpek Ödül Maması | Tahılsız & Katkısız | Anatolian Paw",
    h1: "Doğal Köpek Ödül Maması",
  },
];

const ANATOLIAN_REDIRECTS: SeoQueryRedirect[] = [
  { from: "/collections/dogal-kopek-odulu", to: "/collections/dogal-kopek-odul-mamasi" },
  { from: "/collections/odul-mamasi", to: "/collections/dogal-kopek-odul-mamasi" },
];

const GUIDE_MARKERS = ["nedir", "nasıl", "nasil", "rehber", "kılavuz", "kilavuz", "seçilir", "secilir"];

export function normalizePath(value: string): string {
  const path = value.trim().split("?")[0] || "/";
  if (path === "/") return "/";
  return path.replace(/\/+$/, "") || "/";
}

export function normalizeQuery(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\|/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isGuideTitle(title: string): boolean {
  const normalized = normalizeQuery(title);
  return GUIDE_MARKERS.some((marker) => normalized.split(" ").includes(marker) || normalized.includes(` ${marker}`));
}

export function isAnatolianSite(site: { slug?: string | null; name?: string | null }): boolean {
  const slug = (site.slug ?? "").toLowerCase();
  const name = (site.name ?? "").toLocaleLowerCase("tr-TR");
  return slug === "anatolianpaw" || name.includes("anatolian");
}

export function resolveQueryOwnership(
  settings: { seo?: { queryOwners?: SeoQueryOwner[]; queryRedirects?: SeoQueryRedirect[] } } | null | undefined,
  site: { slug?: string | null; name?: string | null },
): QueryOwnership {
  const seo = settings?.seo;
  const fallback = isAnatolianSite(site);
  return {
    owners: seo?.queryOwners ?? (fallback ? ANATOLIAN_OWNERS : []),
    redirects: seo?.queryRedirects ?? (fallback ? ANATOLIAN_REDIRECTS : []),
  };
}

export function homeQueryOwner(ownership: QueryOwnership): SeoQueryOwner | undefined {
  return ownership.owners.find((owner) => normalizePath(owner.path) === "/");
}

export function redirectTargetForPath(ownership: QueryOwnership, path: string): string | null {
  const from = normalizePath(path);
  const hit = ownership.redirects.find((row) => normalizePath(row.from) === from);
  return hit ? normalizePath(hit.to) : null;
}

export function retiredCollectionSlugs(ownership: QueryOwnership): Set<string> {
  const slugs = new Set<string>();
  for (const row of ownership.redirects) {
    const from = normalizePath(row.from);
    const match = from.match(/^\/collections\/([^/]+)$/);
    if (match) slugs.add(match[1]);
  }
  return slugs;
}

/** Başlık, başka bir adresin sahip olduğu sorguyla birebir aynıysa o sahibi döner. */
export function findQueryConflict(
  owners: SeoQueryOwner[],
  input: { path: string; title: string },
): SeoQueryOwner | null {
  if (!input.title.trim() || isGuideTitle(input.title)) return null;
  const query = normalizeQuery(input.title);
  const path = normalizePath(input.path);
  if (!query) return null;
  for (const owner of owners) {
    if (normalizePath(owner.path) === path) continue;
    const ownedQuery = normalizeQuery(owner.query);
    const ownedH1 = normalizeQuery(owner.h1 ?? "");
    if (query === ownedQuery || (ownedH1 && query === ownedH1)) return owner;
  }
  return null;
}

export function queryConflictMessage(title: string, owner: SeoQueryOwner): string {
  return `“${title.trim()}” araması zaten ${owner.path} adresinde. Aynı sorgu için ikinci bir sayfa açmayın. Rehber yazacaksanız başlığa “nedir” veya “nasıl” ekleyin.`;
}

export function formatQueryOwners(owners: SeoQueryOwner[]): string {
  return owners
    .map((owner) => [owner.query, owner.path, owner.title ?? "", owner.h1 ?? ""].join(" | "))
    .join("\n");
}

export function formatQueryRedirects(redirects: SeoQueryRedirect[]): string {
  return redirects.map((row) => `${row.from} | ${row.to}`).join("\n");
}

export function parseQueryOwnershipDraft(
  ownersText: string,
  redirectsText: string,
): { owners: SeoQueryOwner[]; redirects: SeoQueryRedirect[] } | { error: string } {
  const owners: SeoQueryOwner[] = [];
  const seenQueries = new Set<string>();
  const seenPaths = new Set<string>();

  for (const rawLine of ownersText.split(/\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split("|").map((part) => part.trim());
    const query = parts[0] ?? "";
    const path = normalizePath(parts[1] ?? "");
    if (!query || !path.startsWith("/")) {
      return { error: `Sorgu satırı “sorgu | /yol | başlık | h1” biçiminde olmalı: ${line}` };
    }
    const normalized = normalizeQuery(query);
    if (seenQueries.has(normalized)) return { error: `Aynı sorgu iki satırda: ${query}` };
    if (seenPaths.has(path)) return { error: `Aynı adres iki sorguda: ${path}` };
    seenQueries.add(normalized);
    seenPaths.add(path);
    owners.push({
      query,
      path,
      title: parts[2] || undefined,
      h1: parts[3] || undefined,
    });
  }

  const redirects: SeoQueryRedirect[] = [];
  const seenFrom = new Set<string>();
  for (const rawLine of redirectsText.split(/\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split("|").map((part) => part.trim());
    const from = normalizePath(parts[0] ?? "");
    const to = normalizePath(parts[1] ?? "");
    if (!from.startsWith("/") || !to.startsWith("/") || from === to) {
      return { error: `Yönlendirme “/eski | /yeni” biçiminde olmalı: ${line}` };
    }
    if (seenPaths.has(from)) {
      return { error: `${from} bir sorgunun adresi. Yönlendirme kaynağı olamaz.` };
    }
    if (!seenPaths.has(to)) {
      return { error: `${to} için önce bir sorgu satırı tanımlayın.` };
    }
    if (seenFrom.has(from)) return { error: `Aynı yönlendirme iki kez: ${from}` };
    seenFrom.add(from);
    redirects.push({ from, to });
  }

  return { owners, redirects };
}
