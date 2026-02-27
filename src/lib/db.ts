import { sql } from "@vercel/postgres";

// ── 分配率 ──
export const DISTRIBUTION_RATES = {
  artist: 0.25,
  management: 0.2,
  stock: 0.3,
  tax: 0.25,
};

export function calculateDistribution(grossProfit: number) {
  return {
    grossProfit,
    distArtist: grossProfit * DISTRIBUTION_RATES.artist,
    distManagement: grossProfit * DISTRIBUTION_RATES.management,
    distStock: grossProfit * DISTRIBUTION_RATES.stock,
    distTax: grossProfit * DISTRIBUTION_RATES.tax,
  };
}

// ── 初期化 ──
export async function initializeDb() {
  await sql`
    CREATE TABLE IF NOT EXISTS members (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      year_month TEXT NOT NULL,
      member_id INTEGER NOT NULL REFERENCES members(id),
      project_name TEXT NOT NULL,
      revenue NUMERIC NOT NULL DEFAULT 0,
      expense NUMERIC NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS stock_usages (
      id SERIAL PRIMARY KEY,
      usage_date TEXT NOT NULL,
      item_name TEXT NOT NULL,
      amount NUMERIC NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;

  // デフォルト担当者
  const defaults = ["田中太郎", "鈴木花子", "佐藤次郎"];
  for (const name of defaults) {
    await sql`INSERT INTO members (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`;
  }
}

// ── Members ──
export interface Member {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export async function getMembers(activeOnly = true): Promise<Member[]> {
  const result = activeOnly
    ? await sql`SELECT id, name, is_active, created_at FROM members WHERE is_active = true ORDER BY id`
    : await sql`SELECT id, name, is_active, created_at FROM members ORDER BY id`;
  return result.rows.map((r) => ({
    id: r.id,
    name: r.name,
    isActive: r.is_active,
    createdAt: r.created_at,
  }));
}

export async function addMember(name: string): Promise<boolean> {
  try {
    await sql`INSERT INTO members (name) VALUES (${name})`;
    return true;
  } catch {
    return false;
  }
}

export async function updateMember(id: number, name: string): Promise<boolean> {
  try {
    await sql`UPDATE members SET name = ${name} WHERE id = ${id}`;
    return true;
  } catch {
    return false;
  }
}

export async function toggleMember(id: number, active: boolean): Promise<void> {
  await sql`UPDATE members SET is_active = ${active} WHERE id = ${id}`;
}

// ── Projects ──
export interface Project {
  id: number;
  yearMonth: string;
  memberId: number;
  memberName: string;
  projectName: string;
  revenue: number;
  expense: number;
  grossProfit: number;
  distArtist: number;
  distManagement: number;
  distStock: number;
  distTax: number;
  createdAt: string;
}

export async function getProjects(yearMonth?: string, memberId?: number): Promise<Project[]> {
  let result;
  if (yearMonth && memberId) {
    result = await sql`
      SELECT p.id, p.year_month, p.member_id, m.name AS member_name, p.project_name,
             p.revenue, p.expense, p.created_at
      FROM projects p JOIN members m ON p.member_id = m.id
      WHERE p.year_month = ${yearMonth} AND p.member_id = ${memberId}
      ORDER BY p.year_month DESC, p.id DESC
    `;
  } else if (yearMonth) {
    result = await sql`
      SELECT p.id, p.year_month, p.member_id, m.name AS member_name, p.project_name,
             p.revenue, p.expense, p.created_at
      FROM projects p JOIN members m ON p.member_id = m.id
      WHERE p.year_month = ${yearMonth}
      ORDER BY p.year_month DESC, p.id DESC
    `;
  } else if (memberId) {
    result = await sql`
      SELECT p.id, p.year_month, p.member_id, m.name AS member_name, p.project_name,
             p.revenue, p.expense, p.created_at
      FROM projects p JOIN members m ON p.member_id = m.id
      WHERE p.member_id = ${memberId}
      ORDER BY p.year_month DESC, p.id DESC
    `;
  } else {
    result = await sql`
      SELECT p.id, p.year_month, p.member_id, m.name AS member_name, p.project_name,
             p.revenue, p.expense, p.created_at
      FROM projects p JOIN members m ON p.member_id = m.id
      ORDER BY p.year_month DESC, p.id DESC
    `;
  }

  return result.rows.map((r) => {
    const revenue = parseFloat(r.revenue);
    const expense = parseFloat(r.expense);
    const gp = revenue - expense;
    const dist = calculateDistribution(gp);
    return {
      id: r.id,
      yearMonth: r.year_month,
      memberId: r.member_id,
      memberName: r.member_name,
      projectName: r.project_name,
      revenue,
      expense,
      grossProfit: gp,
      distArtist: dist.distArtist,
      distManagement: dist.distManagement,
      distStock: dist.distStock,
      distTax: dist.distTax,
      createdAt: r.created_at,
    };
  });
}

export async function addProject(
  yearMonth: string, memberId: number, projectName: string, revenue: number, expense: number
): Promise<number> {
  const result = await sql`
    INSERT INTO projects (year_month, member_id, project_name, revenue, expense)
    VALUES (${yearMonth}, ${memberId}, ${projectName}, ${revenue}, ${expense})
    RETURNING id
  `;
  return result.rows[0].id;
}

export async function updateProject(
  id: number, yearMonth: string, memberId: number, projectName: string, revenue: number, expense: number
): Promise<boolean> {
  try {
    await sql`
      UPDATE projects SET year_month=${yearMonth}, member_id=${memberId},
             project_name=${projectName}, revenue=${revenue}, expense=${expense}
      WHERE id=${id}
    `;
    return true;
  } catch {
    return false;
  }
}

export async function deleteProject(id: number): Promise<boolean> {
  try {
    await sql`DELETE FROM projects WHERE id = ${id}`;
    return true;
  } catch {
    return false;
  }
}

// ── Stock Usages ──
export interface StockUsage {
  id: number;
  usageDate: string;
  itemName: string;
  amount: number;
  createdAt: string;
}

export async function getStockUsages(): Promise<StockUsage[]> {
  const result = await sql`
    SELECT id, usage_date, item_name, amount, created_at
    FROM stock_usages ORDER BY usage_date DESC, id DESC
  `;
  return result.rows.map((r) => ({
    id: r.id,
    usageDate: r.usage_date,
    itemName: r.item_name,
    amount: parseFloat(r.amount),
    createdAt: r.created_at,
  }));
}

export async function addStockUsage(usageDate: string, itemName: string, amount: number): Promise<number> {
  const result = await sql`
    INSERT INTO stock_usages (usage_date, item_name, amount) VALUES (${usageDate}, ${itemName}, ${amount})
    RETURNING id
  `;
  return result.rows[0].id;
}

export async function updateStockUsage(
  id: number, usageDate: string, itemName: string, amount: number
): Promise<boolean> {
  try {
    await sql`
      UPDATE stock_usages SET usage_date=${usageDate}, item_name=${itemName}, amount=${amount}
      WHERE id=${id}
    `;
    return true;
  } catch {
    return false;
  }
}

export async function deleteStockUsage(id: number): Promise<boolean> {
  try {
    await sql`DELETE FROM stock_usages WHERE id = ${id}`;
    return true;
  } catch {
    return false;
  }
}

// ── Dashboard Aggregation ──
export async function getDashboardData() {
  const projects = await getProjects();
  const stockUsages = await getStockUsages();

  // 月次サマリー
  const monthlyMap = new Map<string, {
    revenue: number; expense: number; grossProfit: number;
    distArtist: number; distManagement: number; distStock: number; distTax: number;
  }>();
  for (const p of projects) {
    const existing = monthlyMap.get(p.yearMonth) || {
      revenue: 0, expense: 0, grossProfit: 0,
      distArtist: 0, distManagement: 0, distStock: 0, distTax: 0,
    };
    existing.revenue += p.revenue;
    existing.expense += p.expense;
    existing.grossProfit += p.grossProfit;
    existing.distArtist += p.distArtist;
    existing.distManagement += p.distManagement;
    existing.distStock += p.distStock;
    existing.distTax += p.distTax;
    monthlyMap.set(p.yearMonth, existing);
  }
  const monthlySummary = Array.from(monthlyMap.entries())
    .map(([yearMonth, data]) => ({ yearMonth, ...data }))
    .sort((a, b) => b.yearMonth.localeCompare(a.yearMonth));

  // 担当者別Stock貢献度
  const contribMap = new Map<string, number>();
  for (const p of projects) {
    contribMap.set(p.memberName, (contribMap.get(p.memberName) || 0) + p.distStock);
  }
  const memberContributions = Array.from(contribMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Stock残高
  const totalAccumulated = projects.reduce((sum, p) => sum + p.distStock, 0);
  const totalUsed = stockUsages.reduce((sum, u) => sum + u.amount, 0);

  // Stock使用内訳
  const breakdownMap = new Map<string, number>();
  for (const u of stockUsages) {
    breakdownMap.set(u.itemName, (breakdownMap.get(u.itemName) || 0) + u.amount);
  }
  const stockBreakdown = Array.from(breakdownMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  // アーティスト別月次請求額（Artist分 = 25%）
  const artistBillingMap = new Map<string, Map<string, number>>();
  const allMembers = new Set<string>();
  const allMonths = new Set<string>();
  for (const p of projects) {
    allMembers.add(p.memberName);
    allMonths.add(p.yearMonth);
    if (!artistBillingMap.has(p.memberName)) {
      artistBillingMap.set(p.memberName, new Map());
    }
    const memberMap = artistBillingMap.get(p.memberName)!;
    memberMap.set(p.yearMonth, (memberMap.get(p.yearMonth) || 0) + p.distArtist);
  }

  const sortedMonths = Array.from(allMonths).sort();
  const artistMonthlyBilling = sortedMonths.map((ym) => {
    const row: Record<string, string | number> = { yearMonth: ym };
    let total = 0;
    for (const member of allMembers) {
      const val = artistBillingMap.get(member)?.get(ym) || 0;
      row[member] = val;
      total += val;
    }
    row["合計"] = total;
    return row;
  });

  return {
    monthlySummary,
    memberContributions,
    stockBalance: { accumulated: totalAccumulated, used: totalUsed, balance: totalAccumulated - totalUsed },
    stockBreakdown,
    artistMonthlyBilling,
    artistMembers: Array.from(allMembers),
  };
}
