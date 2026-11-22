import { NextResponse } from "next/server";
import { auditIndexableUrls, loadGscIndexAudit } from "@/lib/admin/gsc/inspect";
import { requireStaffApi } from "@/lib/staff-auth";

export const maxDuration = 60;

export async function GET() {
  const auth = await requireStaffApi("content.pages");
  if (auth instanceof NextResponse) return auth;
  const audit = await loadGscIndexAudit(auth.siteId);
  return NextResponse.json({ audit });
}

export async function POST() {
  const auth = await requireStaffApi("content.pages");
  if (auth instanceof NextResponse) return auth;
  const audit = await auditIndexableUrls(auth.siteId);
  if (audit.error && audit.indexed + audit.notified + audit.left === 0) {
    return NextResponse.json({ ok: false, audit }, { status: 500 });
  }
  return NextResponse.json({ ok: true, audit });
}
