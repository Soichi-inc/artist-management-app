import { NextRequest, NextResponse } from "next/server";
import { getMembers, addMember, updateMember, toggleMember } from "@/lib/sheets";

export async function GET(req: NextRequest) {
  try {
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") !== "false";
    const members = await getMembers(activeOnly);
    return NextResponse.json(members);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, id, name, active } = body;

    if (action === "add") {
      const ok = await addMember(name);
      if (!ok) return NextResponse.json({ error: "同名の担当者が既に存在します" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (action === "update") {
      const ok = await updateMember(id, name);
      if (!ok) return NextResponse.json({ error: "更新に失敗しました" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (action === "toggle") {
      await toggleMember(id, active);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
