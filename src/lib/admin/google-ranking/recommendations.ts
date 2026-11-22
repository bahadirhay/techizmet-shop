export type RankingRecommendation = {
  id: string;
  intentId: string;
  tone: "do" | "stop" | "wait";
  title: string;
  detail: string;
  action?: "notify" | "apply-meta";
};

type RankingRow = {
  intent: { id: string; query: string; landingPath: string; priority?: number };
  gsc: {
    query: string;
    clicks: number;
    impressions: number;
    position: number;
    matchKind: "exact" | "contains" | "none";
  };
  report: { score: number } | null;
};

function ownerId(row: RankingRow, rows: RankingRow[]): string {
  const same = rows.filter((item) => item.intent.landingPath === row.intent.landingPath);
  return [...same].sort(
    (a, b) => (a.intent.priority ?? 100) - (b.intent.priority ?? 100),
  )[0]?.intent.id ?? row.intent.id;
}

export function buildRankingRecommendations(rows: RankingRow[]): RankingRecommendation[] {
  const out: RankingRecommendation[] = [];
  const seenPaths = new Set<string>();

  for (const row of rows) {
    const owner = ownerId(row, rows);
    if (owner !== row.intent.id) {
      const ownerRow = rows.find((item) => item.intent.id === owner);
      out.push({
        id: `stop-${row.intent.id}`,
        intentId: row.intent.id,
        tone: "stop",
        title: `“${row.intent.query}” için ayrı başlık yazılmaz`,
        detail: `Bu arama ${row.intent.landingPath} adresinde toplanır. Adres “${ownerRow?.intent.query ?? "başka bir sorgu"}” sayfasına ait. Meta uygula o başlığı değiştirir.`,
      });
      continue;
    }

    if (seenPaths.has(row.intent.landingPath)) continue;
    seenPaths.add(row.intent.landingPath);

    const score = row.report?.score ?? 0;
    const measured =
      row.gsc.matchKind === "none"
        ? "Search Console bu sorgu için henüz gösterim vermiyor."
        : row.gsc.matchKind === "contains"
          ? `Google’ın ölçtüğü en yakın sorgu “${row.gsc.query}”: ortalama ${row.gsc.position.toFixed(1)}. sıra, ${row.gsc.impressions} gösterim, ${row.gsc.clicks} tıklama.`
          : `Ortalama ${row.gsc.position.toFixed(1)}. sıra, ${row.gsc.impressions} gösterim, ${row.gsc.clicks} tıklama.`;

    if (row.gsc.matchKind === "exact" && row.gsc.position > 10 && score < 80) {
      out.push({
        id: `meta-${row.intent.id}`,
        intentId: row.intent.id,
        tone: "do",
        action: "apply-meta",
        title: `“${row.intent.query}” başlığını uygula`,
        detail: `${measured} Sayfa skoru ${score}/100. Başlık sorguyla başlayacak şekilde yazılır ve adres bildirilir.`,
      });
      continue;
    }

    if (row.gsc.matchKind !== "exact" || row.gsc.impressions < 30 || row.gsc.position > 10) {
      out.push({
        id: `notify-${row.intent.id}`,
        intentId: row.intent.id,
        tone: "do",
        action: "notify",
        title: `“${row.intent.query}” adresini bildir`,
        detail: `${measured} Sayfa skoru ${score}/100 olduğu için başlık yeniden yazılmaz. Adres bir kez bildirilir; sıra, gösterim artınca ölçülür.`,
      });
      continue;
    }

    out.push({
      id: `keep-${row.intent.id}`,
      intentId: row.intent.id,
      tone: "wait",
      title: `“${row.intent.query}” 1. sayfada`,
      detail: `${measured} Başlık korunur.`,
    });
  }

  return out;
}
