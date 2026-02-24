import { NextRequest, NextResponse } from "next/server";
import { getProjects, addProject, updateProject, deleteProject } from "@/lib/sheets";

export async function GET(req: NextRequest) {
  try {
    const yearMonth = req.nextUrl.searchParams.get("yearMonth") || undefined;
    const memberIdStr = req.nextUrl.searchParams.get("memberId");
    const memberId = memberIdStr ? parseInt(memberIdStr) : undefined;
    const projects = await getProjects(yearMonth, memberId);
    return NextResponse.json(projects);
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
      const id = await addProject(
        body.yearMonth,
        body.memberId,
        body.projectName,
        body.revenue,
        body.expense
      );
      return NextResponse.json({ id });
    }
    if (action === "update") {
      const ok = await updateProject(
        body.id,
        body.yearMonth,
        body.memberId,
        body.projectName,
        body.revenue,
        body.expense
      );
      if (!ok) return NextResponse.json({ error: "更新に失敗しました" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (action === "delete") {
      const ok = await deleteProject(body.id);
      if (!ok) return NextResponse.json({ error: "削除に失敗しました" }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
