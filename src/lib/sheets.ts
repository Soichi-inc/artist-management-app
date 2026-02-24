import { google } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];

function getAuth() {
  const credentials = JSON.parse(
    process.env.GOOGLE_SERVICE_ACCOUNT_KEY || "{}"
  );
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: SCOPES,
  });
  return auth;
}

function getSheets() {
  return google.sheets({ version: "v4", auth: getAuth() });
}

const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID || "";

// ── シート名 ──
const SHEET_PROJECTS = "projects";
const SHEET_STOCK_USAGES = "stock_usages";
const SHEET_MEMBERS = "members";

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

// ── 初期化（シートが無ければヘッダー行を作成） ──
export async function initializeSheets() {
  const sheets = getSheets();

  const res = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const existingSheets =
    res.data.sheets?.map((s) => s.properties?.title) || [];

  const sheetsToCreate = [
    {
      name: SHEET_MEMBERS,
      headers: ["id", "name", "is_active", "created_at"],
    },
    {
      name: SHEET_PROJECTS,
      headers: [
        "id",
        "year_month",
        "member_id",
        "project_name",
        "revenue",
        "expense",
        "created_at",
      ],
    },
    {
      name: SHEET_STOCK_USAGES,
      headers: ["id", "usage_date", "item_name", "amount", "created_at"],
    },
  ];

  for (const s of sheetsToCreate) {
    if (!existingSheets.includes(s.name)) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
          requests: [{ addSheet: { properties: { title: s.name } } }],
        },
      });
      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: `${s.name}!A1`,
        valueInputOption: "RAW",
        requestBody: { values: [s.headers] },
      });
    }
  }

  // デフォルト担当者
  const members = await getMembers();
  if (members.length === 0) {
    const defaults = ["田中太郎", "鈴木花子", "佐藤次郎"];
    for (const name of defaults) {
      await addMember(name);
    }
  }
}

// ── ヘルパー ──
async function getNextId(sheetName: string): Promise<number> {
  const sheets = getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A:A`,
  });
  const values = res.data.values || [];
  if (values.length <= 1) return 1;
  const ids = values
    .slice(1)
    .map((r) => parseInt(r[0]))
    .filter((n) => !isNaN(n));
  return ids.length === 0 ? 1 : Math.max(...ids) + 1;
}

async function getAllRows(sheetName: string): Promise<string[][]> {
  const sheets = getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A:Z`,
  });
  return res.data.values || [];
}

async function findRowIndex(
  sheetName: string,
  id: number
): Promise<number | null> {
  const rows = await getAllRows(sheetName);
  for (let i = 1; i < rows.length; i++) {
    if (parseInt(rows[i][0]) === id) return i + 1; // 1-based for Sheets API
  }
  return null;
}

// ── Members CRUD ──

export interface Member {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export async function getMembers(activeOnly = true): Promise<Member[]> {
  const rows = await getAllRows(SHEET_MEMBERS);
  if (rows.length <= 1) return [];
  return rows
    .slice(1)
    .map((r) => ({
      id: parseInt(r[0]),
      name: r[1],
      isActive: r[2] === "1",
      createdAt: r[3],
    }))
    .filter((m) => (activeOnly ? m.isActive : true));
}

export async function addMember(name: string): Promise<boolean> {
  const existing = await getMembers(false);
  if (existing.some((m) => m.name === name)) return false;
  const sheets = getSheets();
  const id = await getNextId(SHEET_MEMBERS);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_MEMBERS}!A:D`,
    valueInputOption: "RAW",
    requestBody: {
      values: [[id, name, "1", new Date().toISOString()]],
    },
  });
  return true;
}

export async function updateMember(id: number, name: string): Promise<boolean> {
  const existing = await getMembers(false);
  if (existing.some((m) => m.name === name && m.id !== id)) return false;
  const rowIdx = await findRowIndex(SHEET_MEMBERS, id);
  if (!rowIdx) return false;
  const sheets = getSheets();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_MEMBERS}!B${rowIdx}`,
    valueInputOption: "RAW",
    requestBody: { values: [[name]] },
  });
  return true;
}

export async function toggleMember(
  id: number,
  active: boolean
): Promise<void> {
  const rowIdx = await findRowIndex(SHEET_MEMBERS, id);
  if (!rowIdx) return;
  const sheets = getSheets();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_MEMBERS}!C${rowIdx}`,
    valueInputOption: "RAW",
    requestBody: { values: [[active ? "1" : "0"]] },
  });
}

// ── Projects CRUD ──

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

export async function getProjects(
  yearMonth?: string,
  memberId?: number
): Promise<Project[]> {
  const rows = await getAllRows(SHEET_PROJECTS);
  const members = await getMembers(false);
  const memberMap = new Map(members.map((m) => [m.id, m.name]));

  if (rows.length <= 1) return [];

  return rows
    .slice(1)
    .map((r) => {
      const revenue = parseFloat(r[4]) || 0;
      const expense = parseFloat(r[5]) || 0;
      const gp = revenue - expense;
      const dist = calculateDistribution(gp);
      return {
        id: parseInt(r[0]),
        yearMonth: r[1],
        memberId: parseInt(r[2]),
        memberName: memberMap.get(parseInt(r[2])) || "不明",
        projectName: r[3],
        revenue,
        expense,
        grossProfit: gp,
        distArtist: dist.distArtist,
        distManagement: dist.distManagement,
        distStock: dist.distStock,
        distTax: dist.distTax,
        createdAt: r[6],
      };
    })
    .filter((p) => {
      if (yearMonth && p.yearMonth !== yearMonth) return false;
      if (memberId && p.memberId !== memberId) return false;
      return true;
    })
    .sort((a, b) => b.yearMonth.localeCompare(a.yearMonth) || b.id - a.id);
}

export async function addProject(
  yearMonth: string,
  memberId: number,
  projectName: string,
  revenue: number,
  expense: number
): Promise<number> {
  const sheets = getSheets();
  const id = await getNextId(SHEET_PROJECTS);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_PROJECTS}!A:G`,
    valueInputOption: "RAW",
    requestBody: {
      values: [
        [id, yearMonth, memberId, projectName, revenue, expense, new Date().toISOString()],
      ],
    },
  });
  return id;
}

export async function updateProject(
  id: number,
  yearMonth: string,
  memberId: number,
  projectName: string,
  revenue: number,
  expense: number
): Promise<boolean> {
  const rowIdx = await findRowIndex(SHEET_PROJECTS, id);
  if (!rowIdx) return false;
  const sheets = getSheets();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_PROJECTS}!B${rowIdx}:F${rowIdx}`,
    valueInputOption: "RAW",
    requestBody: {
      values: [[yearMonth, memberId, projectName, revenue, expense]],
    },
  });
  return true;
}

export async function deleteProject(id: number): Promise<boolean> {
  const rows = await getAllRows(SHEET_PROJECTS);
  const sheets = getSheets();
  const spreadsheet = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID,
  });
  const sheet = spreadsheet.data.sheets?.find(
    (s) => s.properties?.title === SHEET_PROJECTS
  );
  if (!sheet) return false;

  for (let i = 1; i < rows.length; i++) {
    if (parseInt(rows[i][0]) === id) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId: sheet.properties?.sheetId,
                  dimension: "ROWS",
                  startIndex: i,
                  endIndex: i + 1,
                },
              },
            },
          ],
        },
      });
      return true;
    }
  }
  return false;
}

// ── Stock Usages CRUD ──

export interface StockUsage {
  id: number;
  usageDate: string;
  itemName: string;
  amount: number;
  createdAt: string;
}

export async function getStockUsages(): Promise<StockUsage[]> {
  const rows = await getAllRows(SHEET_STOCK_USAGES);
  if (rows.length <= 1) return [];
  return rows
    .slice(1)
    .map((r) => ({
      id: parseInt(r[0]),
      usageDate: r[1],
      itemName: r[2],
      amount: parseFloat(r[3]) || 0,
      createdAt: r[4],
    }))
    .sort((a, b) => b.usageDate.localeCompare(a.usageDate) || b.id - a.id);
}

export async function addStockUsage(
  usageDate: string,
  itemName: string,
  amount: number
): Promise<number> {
  const sheets = getSheets();
  const id = await getNextId(SHEET_STOCK_USAGES);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_STOCK_USAGES}!A:E`,
    valueInputOption: "RAW",
    requestBody: {
      values: [[id, usageDate, itemName, amount, new Date().toISOString()]],
    },
  });
  return id;
}

export async function updateStockUsage(
  id: number,
  usageDate: string,
  itemName: string,
  amount: number
): Promise<boolean> {
  const rowIdx = await findRowIndex(SHEET_STOCK_USAGES, id);
  if (!rowIdx) return false;
  const sheets = getSheets();
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${SHEET_STOCK_USAGES}!B${rowIdx}:D${rowIdx}`,
    valueInputOption: "RAW",
    requestBody: { values: [[usageDate, itemName, amount]] },
  });
  return true;
}

export async function deleteStockUsage(id: number): Promise<boolean> {
  const rows = await getAllRows(SHEET_STOCK_USAGES);
  const sheets = getSheets();
  const spreadsheet = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID,
  });
  const sheet = spreadsheet.data.sheets?.find(
    (s) => s.properties?.title === SHEET_STOCK_USAGES
  );
  if (!sheet) return false;

  for (let i = 1; i < rows.length; i++) {
    if (parseInt(rows[i][0]) === id) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId: sheet.properties?.sheetId,
                  dimension: "ROWS",
                  startIndex: i,
                  endIndex: i + 1,
                },
              },
            },
          ],
        },
      });
      return true;
    }
  }
  return false;
}

// ── Dashboard Aggregation ──

export async function getDashboardData() {
  const projects = await getProjects();
  const stockUsages = await getStockUsages();

  // 月次サマリー
  const monthlyMap = new Map<
    string,
    {
      revenue: number;
      expense: number;
      grossProfit: number;
      distArtist: number;
      distManagement: number;
      distStock: number;
      distTax: number;
    }
  >();
  for (const p of projects) {
    const existing = monthlyMap.get(p.yearMonth) || {
      revenue: 0,
      expense: 0,
      grossProfit: 0,
      distArtist: 0,
      distManagement: 0,
      distStock: 0,
      distTax: 0,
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
    contribMap.set(
      p.memberName,
      (contribMap.get(p.memberName) || 0) + p.distStock
    );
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

  return {
    monthlySummary,
    memberContributions,
    stockBalance: {
      accumulated: totalAccumulated,
      used: totalUsed,
      balance: totalAccumulated - totalUsed,
    },
    stockBreakdown,
  };
}
