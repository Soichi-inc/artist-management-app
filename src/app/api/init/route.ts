import { NextResponse } from "next/server";
import { initializeSheets } from "@/lib/sheets";

export async function POST() {
  try {
    await initializeSheets();
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
