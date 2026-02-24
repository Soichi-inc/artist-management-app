import { NextRequest, NextResponse } from "next/server";
import { getStockUsages, addStockUsage, updateStockUsage, deleteStockUsage } from "@/lib/sheets";

export async function GET() {
  try {
    const usages = await getStockUsages();
    return NextResponse.json(usages);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === "add") {
      const id = await addStockUsage(body.usageDate, body.itemName, body.amount);
      return NextResponse.json({ id });
    }
    if (action === "update") {
      const ok = await updateStockUsage(body.id, body.usageDate, body.itemName, body.amount);
      if (!ok) return NextResponse.json({ error: "更新に失敗しました" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (action === "delete") {
      const ok = await deleteStockUsage(body.id);
      if (!ok) return NextResponse.json({ error: "削除に失敗しました" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
