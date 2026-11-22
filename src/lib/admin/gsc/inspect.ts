import "server-only";

import { getGscAccessToken, parseGscServiceAccountFromEnv } from "@/lib/admin/gsc/auth";
import { getGscConfig } from "@/lib/admin/gsc/settings";
import { mergeSiteSettings } from "@/lib/merge-site-settings";
import { ensureIndexNowKey, submitIndexNowUrls } from "@/lib/seo/indexnow";
import { getSiteDistribution } from "@/lib/seo/distribution-settings";
import { buildStoreSitemapEntries } from "@/lib/seo/sitemap-builder";
import { parseSiteSettings } from "@/lib/site-settings";
import { prisma } from "@/lib/prisma";

export type GscIndexAction = "indexed" | "notify" | "leave";

export type GscIndexRow = {
  url: string;
  action: GscIndexAction;
  coverageState: string;
  reason: string;
};

export type GscIndexAudit = {
  lastRunAt: string;
  inspected: number;
  indexed: number;
  notified: number;
  left: number;
  indexNowSubmitted: number;
  error?: string;
  rows: GscIndexRow[];
};

type IndexStatus = {
  verdict?: string;
  coverageState?: string;
  robotsTxtState?: string;
  indexingState?: string;
  pageFetchState?: string;
};

function canonicalTargets(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      continue;
    }
    if (parsed.search) continue;
    const url = parsed.toString().replace(/\/$/, "") || parsed.origin;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

function classify(status: IndexStatus): { action: GscIndexAction; reason: string } {
  const coverage = status.coverageState?.trim() || "Durum yok";
  const fetchState = status.pageFetchState ?? "";
  const robots = status.robotsTxtState ?? "";
  const indexing = status.indexingState ?? "";

  if (robots === "DISALLOWED" || indexing.startsWith("BLOCKED")) {
    return { action: "leave", reason: "Robots veya noindex. Dizine gönderilmez." };
  }
  if (fetchState === "NOT_FOUND" || fetchState === "SOFT_404") {
    return { action: "leave", reason: "Sayfa yok. Dizine gönderilmez." };
  }
  if (fetchState === "REDIRECT_ERROR" || fetchState.includes("REDIRECT")) {
    return { action: "leave", reason: "Yönlendirme. Dizinde hedef sayfa kalır." };
  }
  if (status.verdict === "PASS" && /indexed/i.test(coverage)) {
    return { action: "indexed", reason: coverage };
  }
  if (fetchState && fetchState !== "SUCCESSFUL") {
    return { action: "leave", reason: coverage };
  }
  return { action: "notify", reason: coverage };
}

async function inspectUrl(token: string, siteUrl: string, inspectionUrl: string): Promise<IndexStatus> {
  const res = await fetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ inspectionUrl, siteUrl, languageCode: "tr-TR" }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`URL inceleme hatası (${res.status})${text ? `: ${text.slice(0, 180)}` : ""}`);
  }
  const data = (await res.json()) as { inspectionResult?: { indexStatusResult?: IndexStatus } };
  return data.inspectionResult?.indexStatusResult ?? {};
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      out[index] = await fn(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

export async function loadGscIndexAudit(siteId: string): Promise<GscIndexAudit | null> {
  const site = await prisma.storeSite.findUnique({
    where: { id: siteId },
    select: { settingsJson: true },
  });
  if (!site) return null;
  return parseSiteSettings(site.settingsJson).ops?.gscIndexAudit ?? null;
}

export async function auditIndexableUrls(siteId: string): Promise<GscIndexAudit> {
  const config = await getGscConfig(siteId);
  const account = parseGscServiceAccountFromEnv();
  if (!config.credentialsConfigured || !account) {
    return emptyAudit("GSC servis hesabı tanımlı değil");
  }

  const entries = await buildStoreSitemapEntries(siteId);
  const targets = canonicalTargets(entries.map((entry) => entry.url)).slice(0, 80);
  if (!targets.length) return emptyAudit("Kontrol edilecek sayfa yok");

  try {
    const token = await getGscAccessToken(account);
    const rows = await mapPool(targets, 4, async (url) => {
      const status = await inspectUrl(token, config.property, url);
      const decision = classify(status);
      return {
        url,
        action: decision.action,
        coverageState: status.coverageState?.trim() || "",
        reason: decision.reason,
      } satisfies GscIndexRow;
    });

    const notifyUrls = rows.filter((row) => row.action === "notify").map((row) => row.url);
    let indexNowSubmitted = 0;
    if (notifyUrls.length) {
      const site = await prisma.storeSite.findUnique({
        where: { id: siteId },
        select: { settingsJson: true },
      });
      const settings = parseSiteSettings(site?.settingsJson);
      const key = ensureIndexNowKey(getSiteDistribution(settings));
      const submitted = await submitIndexNowUrls(key, notifyUrls);
      indexNowSubmitted = submitted.submitted;
    }

    const audit: GscIndexAudit = {
      lastRunAt: new Date().toISOString(),
      inspected: rows.length,
      indexed: rows.filter((row) => row.action === "indexed").length,
      notified: notifyUrls.length,
      left: rows.filter((row) => row.action === "leave").length,
      indexNowSubmitted,
      rows: rows.filter((row) => row.action !== "indexed"),
    };
    await saveAudit(siteId, audit);
    return audit;
  } catch (e) {
    const audit = emptyAudit(e instanceof Error ? e.message : "İnceleme hatası");
    audit.inspected = targets.length;
    await saveAudit(siteId, audit);
    return audit;
  }
}

function emptyAudit(error: string): GscIndexAudit {
  return {
    lastRunAt: new Date().toISOString(),
    inspected: 0,
    indexed: 0,
    notified: 0,
    left: 0,
    indexNowSubmitted: 0,
    error,
    rows: [],
  };
}

async function saveAudit(siteId: string, audit: GscIndexAudit) {
  const site = await prisma.storeSite.findUnique({
    where: { id: siteId },
    select: { settingsJson: true },
  });
  if (!site) return;
  const current = parseSiteSettings(site.settingsJson);
  const next = mergeSiteSettings(current, {
    ops: { ...current.ops, gscIndexAudit: audit },
  });
  await prisma.storeSite.update({
    where: { id: siteId },
    data: { settingsJson: JSON.stringify(next) },
  });
}
