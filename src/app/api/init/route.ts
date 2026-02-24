import { NextResponse } from "next/server";
import { initializeDb } from "@/lib/db";

export async function POST() {
  try {
    await initializeDb();
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
