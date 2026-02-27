"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

// ── Types ──
interface Member {
  id: number;
  name: string;
  isActive: boolean;
}
interface Project {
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
}
interface StockUsage {
  id: number;
  usageDate: string;
  itemName: string;
  amount: number;
}
interface DashboardData {
  monthlySummary: {
    yearMonth: string;
    revenue: number;
    expense: number;
    grossProfit: number;
    distArtist: number;
    distManagement: number;
    distStock: number;
    distTax: number;
  }[];
  memberContributions: { name: string; amount: number }[];
  stockBalance: { accumulated: number; used: number; balance: number };
  stockBreakdown: { name: string; amount: number }[];
  artistMonthlyBilling: Record<string, string | number>[];
  artistMembers: string[];
}

// ── Helpers ──
const fmtYen = (v: number) => `¥${v.toLocaleString("ja-JP", { maximumFractionDigits: 0 })}`;

function genYearMonthOptions(n = 18): string[] {
  const now = new Date();
  const opts: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    opts.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return opts;
}

const COLORS = ["#4C9BE8", "#9B59B6", "#E67E22", "#2ECC71", "#E74C3C", "#F39C12", "#1ABC9C"];
const PRESET_ITEMS = ["家賃", "Zoom", "Google Workspace", "Adobe CC", "その他"];

// ── Main App ──
export default function Home() {
  const [page, setPage] = useState("dashboard");
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch("/api/init", { method: "POST" })
      .then(() => setInitialized(true))
      .catch(() => setInitialized(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-lg text-gray-500">初期化中...</div>
      </div>
    );
  }

  const navItems = [
    { key: "dashboard", label: "📊 ダッシュボード" },
    { key: "project-input", label: "📝 案件入力" },
    { key: "stock-input", label: "💸 Stock使用入力" },
    { key: "data-list", label: "📋 データ一覧" },
    { key: "members", label: "⚙️ 担当者管理" },
  ];

  const handleNav = (key: string) => {
    setPage(key);
    setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen">
      {/* Mobile Header */}
      <div className="fixed top-0 left-0 right-0 z-40 bg-gray-900 text-white flex items-center justify-between px-4 py-3 md:hidden">
        <div className="text-lg font-bold">🎵 アーティスト経理管理</div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-white p-1">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {sidebarOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Sidebar Overlay (mobile) */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed top-0 left-0 h-full w-64 bg-gray-900 text-white flex flex-col shrink-0 z-50
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0 md:static md:z-auto
      `}>
        <div className="p-4 text-xl font-bold border-b border-gray-700">
          🎵 アーティスト経理管理
        </div>
        <nav className="flex-1 p-2">
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => handleNav(item.key)}
              className={`w-full text-left px-4 py-3 rounded-lg mb-1 transition-colors ${
                page === item.key
                  ? "bg-blue-600 text-white"
                  : "text-gray-300 hover:bg-gray-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 p-4 pt-16 md:p-6 md:pt-6 overflow-auto">
        {!initialized && (
          <div className="bg-yellow-100 text-yellow-800 p-3 rounded mb-4">
            データベースの初期化に失敗した可能性があります。環境変数を確認してください。
          </div>
        )}
        {page === "dashboard" && <DashboardPage />}
        {page === "project-input" && <ProjectInputPage />}
        {page === "stock-input" && <StockInputPage />}
        {page === "data-list" && <DataListPage />}
        {page === "members" && <MembersPage />}
      </main>
    </div>
  );
}

// ── Dashboard ──
function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  useEffect(() => {
    fetch("/api/dashboard").then((r) => r.json()).then(setData);
  }, []);

  if (!data) return <div className="text-gray-500">読み込み中...</div>;

  const { monthlySummary, memberContributions, stockBalance, stockBreakdown, artistMonthlyBilling, artistMembers } = data;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">📊 ダッシュボード</h1>

      {/* Stock残高メトリクス */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 border-l-4 border-green-500">
          <div className="text-sm text-gray-500">💰 現在のStock残高</div>
          <div className="text-2xl sm:text-3xl font-bold text-green-600">{fmtYen(stockBalance.balance)}</div>
        </div>
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 border-l-4 border-blue-500">
          <div className="text-sm text-gray-500">📈 Stock累計積立額</div>
          <div className="text-2xl sm:text-3xl font-bold text-blue-600">{fmtYen(stockBalance.accumulated)}</div>
        </div>
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 border-l-4 border-red-500">
          <div className="text-sm text-gray-500">📉 Stock使用総額</div>
          <div className="text-2xl sm:text-3xl font-bold text-red-600">{fmtYen(stockBalance.used)}</div>
        </div>
      </div>

      {/* アーティスト別月次請求額 */}
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 mb-8">
        <h2 className="text-lg font-bold mb-2">🎤 アーティスト別 月次請求額（Artist分 25%）</h2>
        <p className="text-sm text-gray-500 mb-4">各アーティストが当月会社に請求できる金額</p>
        {artistMonthlyBilling.length === 0 ? (
          <p className="text-gray-400">データがありません</p>
        ) : (
          <>
            <div className="overflow-x-auto mb-6">
              <table className="w-full text-sm min-w-[400px]">
                <thead>
                  <tr className="bg-blue-50">
                    <th className="px-3 py-2 text-left font-semibold whitespace-nowrap">年月</th>
                    {artistMembers.map((m) => (
                      <th key={m} className="px-3 py-2 text-right font-semibold whitespace-nowrap">{m}</th>
                    ))}
                    <th className="px-3 py-2 text-right font-semibold whitespace-nowrap bg-blue-100">合計</th>
                  </tr>
                </thead>
                <tbody>
                  {artistMonthlyBilling.map((row) => (
                    <tr key={row.yearMonth as string} className="border-t hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium whitespace-nowrap">{row.yearMonth as string}</td>
                      {artistMembers.map((m) => (
                        <td key={m} className="px-3 py-2 text-right whitespace-nowrap">{fmtYen(Number(row[m] || 0))}</td>
                      ))}
                      <td className="px-3 py-2 text-right font-bold whitespace-nowrap bg-blue-50">{fmtYen(Number(row["合計"] || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {artistMembers.length > 0 && (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={artistMonthlyBilling} margin={{ left: 10, right: 10 }}>
                  <XAxis dataKey="yearMonth" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `¥${(v / 10000).toFixed(0)}万`} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => fmtYen(Number(v))} />
                  <Legend />
                  {artistMembers.map((m, i) => (
                    <Bar key={m} dataKey={m} stackId="a" fill={COLORS[i % COLORS.length]} name={m} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </>
        )}
      </div>

      {/* 月次サマリー */}
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 mb-8">
        <h2 className="text-lg font-bold mb-4">📅 月次サマリー</h2>
        {monthlySummary.length === 0 ? (
          <p className="text-gray-400">データがありません</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="bg-gray-100">
                  {["年月", "売上合計", "経費合計", "粗利合計", "Artist", "Mgmt", "Stock", "Tax"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthlySummary.map((row) => (
                  <tr key={row.yearMonth} className="border-t">
                    <td className="px-3 py-2 whitespace-nowrap">{row.yearMonth}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.revenue)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.expense)}</td>
                    <td className="px-3 py-2 font-semibold whitespace-nowrap">{fmtYen(row.grossProfit)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.distArtist)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.distManagement)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.distStock)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(row.distTax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* グラフ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          <h2 className="text-lg font-bold mb-4">👥 担当者別 Stock貢献度</h2>
          {memberContributions.length === 0 ? (
            <p className="text-gray-400">データがありません</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={memberContributions} layout="vertical" margin={{ left: 20, right: 40 }}>
                <XAxis type="number" tickFormatter={(v) => fmtYen(v)} />
                <YAxis type="category" dataKey="name" width={80} />
                <Tooltip formatter={(v) => fmtYen(Number(v))} />
                <Bar dataKey="amount" fill="#4C9BE8" name="Stock貢献額" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          <h2 className="text-lg font-bold mb-4">🍩 Stock使用内訳</h2>
          {stockBreakdown.length === 0 ? (
            <p className="text-gray-400">データがありません</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stockBreakdown}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  label={({ name, percent }) =>
                    `${name || ""} ${((percent as number) * 100).toFixed(0)}%`
                  }
                >
                  {stockBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtYen(Number(v))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 案件入力 ──
function ProjectInputPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [yearMonth, setYearMonth] = useState(genYearMonthOptions()[0]);
  const [memberId, setMemberId] = useState<number>(0);
  const [projectName, setProjectName] = useState("");
  const [revenue, setRevenue] = useState(0);
  const [expense, setExpense] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/members").then((r) => r.json()).then((data: Member[]) => {
      setMembers(data);
      if (data.length > 0) setMemberId(data[0].id);
    });
  }, []);

  const grossProfit = revenue - expense;
  const dist = {
    artist: grossProfit * 0.25,
    management: grossProfit * 0.2,
    stock: grossProfit * 0.3,
    tax: grossProfit * 0.25,
  };

  const handleSubmit = async () => {
    if (!projectName.trim()) { setMsg("案件名を入力してください"); return; }
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", yearMonth, memberId, projectName, revenue, expense }),
    });
    if (res.ok) {
      setMsg(`「${projectName}」を登録しました`);
      setProjectName("");
      setRevenue(0);
      setExpense(0);
    } else {
      setMsg("登録に失敗しました");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">📝 案件入力（売上・経費）</h1>
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-1">年月</label>
            <select className="w-full border rounded-lg px-3 py-2" value={yearMonth} onChange={(e) => setYearMonth(e.target.value)}>
              {genYearMonthOptions().map((ym) => <option key={ym} value={ym}>{ym}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">担当者（アーティスト）</label>
            <select className="w-full border rounded-lg px-3 py-2" value={memberId} onChange={(e) => setMemberId(Number(e.target.value))}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">案件名 / 摘要</label>
          <input className="w-full border rounded-lg px-3 py-2" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="例: ○○アーティスト MV制作" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-1">売上金額（円）</label>
            <input type="number" className="w-full border rounded-lg px-3 py-2" value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} min={0} step={10000} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">経費金額（円）</label>
            <input type="number" className="w-full border rounded-lg px-3 py-2" value={expense} onChange={(e) => setExpense(Number(e.target.value))} min={0} step={1000} />
          </div>
        </div>

        {/* プレビュー */}
        {(revenue > 0 || expense > 0) && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-4">
            {[
              { label: "粗利", value: grossProfit, color: "bg-green-50 border-green-400 text-green-700" },
              { label: "Artist 25%", value: dist.artist, color: "bg-blue-50 border-blue-400 text-blue-700" },
              { label: "Mgmt 20%", value: dist.management, color: "bg-purple-50 border-purple-400 text-purple-700" },
              { label: "Stock 30%", value: dist.stock, color: "bg-orange-50 border-orange-400 text-orange-700" },
              { label: "Tax 25%", value: dist.tax, color: "bg-red-50 border-red-400 text-red-700" },
            ].map((item) => (
              <div key={item.label} className={`text-center p-2 sm:p-3 rounded-lg border ${item.color}`}>
                <div className="text-xs font-bold">{item.label}</div>
                <div className="text-xs sm:text-sm font-bold">{fmtYen(item.value)}</div>
              </div>
            ))}
          </div>
        )}

        <button onClick={handleSubmit} className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors">
          登録する
        </button>
        {msg && <div className="mt-3 text-center text-sm text-green-600">{msg}</div>}
      </div>
    </div>
  );
}

// ── Stock使用入力 ──
function StockInputPage() {
  const [usageDate, setUsageDate] = useState(new Date().toISOString().split("T")[0]);
  const [itemName, setItemName] = useState(PRESET_ITEMS[0]);
  const [customItem, setCustomItem] = useState("");
  const [amount, setAmount] = useState(0);
  const [msg, setMsg] = useState("");
  const [usages, setUsages] = useState<StockUsage[]>([]);

  const loadUsages = useCallback(() => {
    fetch("/api/stock-usages").then((r) => r.json()).then(setUsages);
  }, []);

  useEffect(() => { loadUsages(); }, [loadUsages]);

  const handleSubmit = async () => {
    const finalItem = customItem.trim() || itemName;
    if (amount <= 0) { setMsg("金額を入力してください"); return; }
    const res = await fetch("/api/stock-usages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", usageDate, itemName: finalItem, amount }),
    });
    if (res.ok) {
      setMsg(`「${finalItem}」 ${fmtYen(amount)} を登録しました`);
      setAmount(0);
      setCustomItem("");
      loadUsages();
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">💸 Stock使用入力（共益費）</h1>
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-2xl mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-1">支払日</label>
            <input type="date" className="w-full border rounded-lg px-3 py-2" value={usageDate} onChange={(e) => setUsageDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">項目（プリセット）</label>
            <select className="w-full border rounded-lg px-3 py-2" value={itemName} onChange={(e) => setItemName(e.target.value)}>
              {PRESET_ITEMS.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-1">項目名（自由入力・優先）</label>
            <input className="w-full border rounded-lg px-3 py-2" value={customItem} onChange={(e) => setCustomItem(e.target.value)} placeholder="プリセット以外はここに" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">金額（円）</label>
            <input type="number" className="w-full border rounded-lg px-3 py-2" value={amount} onChange={(e) => setAmount(Number(e.target.value))} min={0} step={1000} />
          </div>
        </div>
        <button onClick={handleSubmit} className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors">
          登録する
        </button>
        {msg && <div className="mt-3 text-center text-sm text-green-600">{msg}</div>}
      </div>

      <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-2xl">
        <h2 className="text-lg font-bold mb-4">📋 最近のStock使用履歴</h2>
        {usages.length === 0 ? (
          <p className="text-gray-400">使用記録がありません</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-100">
                <th className="px-3 py-2 text-left">支払日</th>
                <th className="px-3 py-2 text-left">項目</th>
                <th className="px-3 py-2 text-left">金額</th>
              </tr></thead>
              <tbody>
                {usages.slice(0, 10).map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="px-3 py-2 whitespace-nowrap">{u.usageDate}</td>
                    <td className="px-3 py-2">{u.itemName}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtYen(u.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── データ一覧 ──
function DataListPage() {
  const [tab, setTab] = useState<"projects" | "stock">("projects");
  const [projects, setProjects] = useState<Project[]>([]);
  const [usages, setUsages] = useState<StockUsage[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [filterYm, setFilterYm] = useState("");
  const [msg, setMsg] = useState("");

  // 案件編集用state
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [epYearMonth, setEpYearMonth] = useState("");
  const [epMemberId, setEpMemberId] = useState(0);
  const [epProjectName, setEpProjectName] = useState("");
  const [epRevenue, setEpRevenue] = useState(0);
  const [epExpense, setEpExpense] = useState(0);

  // Stock使用編集用state
  const [editUsage, setEditUsage] = useState<StockUsage | null>(null);
  const [euDate, setEuDate] = useState("");
  const [euItem, setEuItem] = useState("");
  const [euAmount, setEuAmount] = useState(0);

  const loadData = useCallback(() => {
    const params = filterYm ? `?yearMonth=${filterYm}` : "";
    fetch(`/api/projects${params}`).then((r) => r.json()).then(setProjects);
    fetch("/api/stock-usages").then((r) => r.json()).then(setUsages);
    fetch("/api/members").then((r) => r.json()).then(setMembers);
  }, [filterYm]);

  useEffect(() => { loadData(); }, [loadData]);

  // 案件編集を開く
  const openEditProject = (p: Project) => {
    setEditProject(p);
    setEpYearMonth(p.yearMonth);
    setEpMemberId(p.memberId);
    setEpProjectName(p.projectName);
    setEpRevenue(p.revenue);
    setEpExpense(p.expense);
  };

  const handleUpdateProject = async () => {
    if (!editProject) return;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update", id: editProject.id,
        yearMonth: epYearMonth, memberId: epMemberId,
        projectName: epProjectName, revenue: epRevenue, expense: epExpense,
      }),
    });
    if (res.ok) {
      setMsg("案件を更新しました");
      setEditProject(null);
      loadData();
    } else {
      setMsg("更新に失敗しました");
    }
  };

  const handleDeleteProject = async (id: number) => {
    if (!confirm("削除しますか？")) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    setMsg("削除しました");
    loadData();
  };

  // Stock使用編集を開く
  const openEditUsage = (u: StockUsage) => {
    setEditUsage(u);
    setEuDate(u.usageDate);
    setEuItem(u.itemName);
    setEuAmount(u.amount);
  };

  const handleUpdateUsage = async () => {
    if (!editUsage) return;
    const res = await fetch("/api/stock-usages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update", id: editUsage.id,
        usageDate: euDate, itemName: euItem, amount: euAmount,
      }),
    });
    if (res.ok) {
      setMsg("Stock使用記録を更新しました");
      setEditUsage(null);
      loadData();
    } else {
      setMsg("更新に失敗しました");
    }
  };

  const handleDeleteUsage = async (id: number) => {
    if (!confirm("削除しますか？")) return;
    await fetch("/api/stock-usages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    setMsg("削除しました");
    loadData();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">📋 データ一覧・編集</h1>
      {msg && <div className="text-green-600 text-sm mb-4 bg-green-50 border border-green-200 rounded-lg px-4 py-2">{msg}</div>}

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("projects")} className={`px-4 py-2 rounded-lg font-medium ${tab === "projects" ? "bg-blue-600 text-white" : "bg-white border"}`}>
          案件データ
        </button>
        <button onClick={() => setTab("stock")} className={`px-4 py-2 rounded-lg font-medium ${tab === "stock" ? "bg-blue-600 text-white" : "bg-white border"}`}>
          Stock使用データ
        </button>
      </div>

      {/* ── 案件データ ── */}
      {tab === "projects" && (
        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          <div className="mb-4">
            <select className="border rounded-lg px-3 py-2" value={filterYm} onChange={(e) => setFilterYm(e.target.value)}>
              <option value="">すべて</option>
              {genYearMonthOptions().map((ym) => <option key={ym} value={ym}>{ym}</option>)}
            </select>
          </div>
          {projects.length === 0 ? (
            <p className="text-gray-400">データがありません</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[800px]">
                <thead><tr className="bg-gray-100">
                  {["ID", "年月", "担当者", "案件名", "売上", "経費", "粗利", "Artist", "Mgmt", "Stock", "Tax", "操作"].map((h) => (
                    <th key={h} className="px-2 py-2 text-left font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.id} className="border-t hover:bg-gray-50">
                      <td className="px-2 py-2">{p.id}</td>
                      <td className="px-2 py-2">{p.yearMonth}</td>
                      <td className="px-2 py-2">{p.memberName}</td>
                      <td className="px-2 py-2">{p.projectName}</td>
                      <td className="px-2 py-2">{fmtYen(p.revenue)}</td>
                      <td className="px-2 py-2">{fmtYen(p.expense)}</td>
                      <td className="px-2 py-2 font-semibold">{fmtYen(p.grossProfit)}</td>
                      <td className="px-2 py-2">{fmtYen(p.distArtist)}</td>
                      <td className="px-2 py-2">{fmtYen(p.distManagement)}</td>
                      <td className="px-2 py-2">{fmtYen(p.distStock)}</td>
                      <td className="px-2 py-2">{fmtYen(p.distTax)}</td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <button onClick={() => openEditProject(p)} className="text-blue-600 hover:underline text-xs mr-2">編集</button>
                        <button onClick={() => handleDeleteProject(p.id)} className="text-red-600 hover:underline text-xs">削除</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Stock使用データ ── */}
      {tab === "stock" && (
        <div className="bg-white rounded-xl shadow p-4 sm:p-6">
          {usages.length === 0 ? (
            <p className="text-gray-400">データがありません</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-100">
                {["ID", "支払日", "項目", "金額", "操作"].map((h) => (
                  <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {usages.map((u) => (
                  <tr key={u.id} className="border-t hover:bg-gray-50">
                    <td className="px-3 py-2">{u.id}</td>
                    <td className="px-3 py-2">{u.usageDate}</td>
                    <td className="px-3 py-2">{u.itemName}</td>
                    <td className="px-3 py-2">{fmtYen(u.amount)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <button onClick={() => openEditUsage(u)} className="text-blue-600 hover:underline text-xs mr-2">編集</button>
                      <button onClick={() => handleDeleteUsage(u.id)} className="text-red-600 hover:underline text-xs">削除</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── 案件編集モーダル ── */}
      {editProject && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setEditProject(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-4 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">📝 案件を編集（ID: {editProject.id}）</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium mb-1">年月</label>
                <select className="w-full border rounded-lg px-3 py-2" value={epYearMonth} onChange={(e) => setEpYearMonth(e.target.value)}>
                  {genYearMonthOptions().map((ym) => <option key={ym} value={ym}>{ym}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">担当者</label>
                <select className="w-full border rounded-lg px-3 py-2" value={epMemberId} onChange={(e) => setEpMemberId(Number(e.target.value))}>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">案件名</label>
              <input className="w-full border rounded-lg px-3 py-2" value={epProjectName} onChange={(e) => setEpProjectName(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium mb-1">売上金額（円）</label>
                <input type="number" className="w-full border rounded-lg px-3 py-2" value={epRevenue} onChange={(e) => setEpRevenue(Number(e.target.value))} min={0} step={10000} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">経費金額（円）</label>
                <input type="number" className="w-full border rounded-lg px-3 py-2" value={epExpense} onChange={(e) => setEpExpense(Number(e.target.value))} min={0} step={1000} />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleUpdateProject} className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700">更新する</button>
              <button onClick={() => setEditProject(null)} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg font-bold hover:bg-gray-300">キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Stock使用編集モーダル ── */}
      {editUsage && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setEditUsage(null)}>
          <div className="bg-white rounded-xl shadow-2xl p-4 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">💸 Stock使用記録を編集（ID: {editUsage.id}）</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium mb-1">支払日</label>
                <input type="date" className="w-full border rounded-lg px-3 py-2" value={euDate} onChange={(e) => setEuDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">項目名</label>
                <input className="w-full border rounded-lg px-3 py-2" value={euItem} onChange={(e) => setEuItem(e.target.value)} />
              </div>
            </div>
            <div className="mb-6">
              <label className="block text-sm font-medium mb-1">金額（円）</label>
              <input type="number" className="w-full border rounded-lg px-3 py-2" value={euAmount} onChange={(e) => setEuAmount(Number(e.target.value))} min={0} step={1000} />
            </div>
            <div className="flex gap-3">
              <button onClick={handleUpdateUsage} className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700">更新する</button>
              <button onClick={() => setEditUsage(null)} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg font-bold hover:bg-gray-300">キャンセル</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── 担当者管理 ──
function MembersPage() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState("");

  const loadMembers = useCallback(() => {
    fetch("/api/members?activeOnly=false").then((r) => r.json()).then(setMembers);
  }, []);

  useEffect(() => { if (isAdmin) loadMembers(); }, [isAdmin, loadMembers]);

  const handleLogin = () => {
    if (password === (process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "admin1234")) {
      setIsAdmin(true);
    } else {
      setMsg("パスワードが違います");
    }
  };

  const handleAdd = async () => {
    if (!newName.trim()) return;
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", name: newName.trim() }),
    });
    if (res.ok) {
      setNewName("");
      setMsg("追加しました");
      loadMembers();
    } else {
      const d = await res.json();
      setMsg(d.error);
    }
  };

  const handleToggle = async (id: number, active: boolean) => {
    await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id, active }),
    });
    loadMembers();
  };

  if (!isAdmin) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-6">⚙️ 担当者管理</h1>
        <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-md">
          <p className="text-gray-500 mb-4">管理者パスワードを入力してください</p>
          <input type="password" className="w-full border rounded-lg px-3 py-2 mb-3" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleLogin()} />
          <button onClick={handleLogin} className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700">ログイン</button>
          {msg && <div className="mt-3 text-red-600 text-sm">{msg}</div>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">⚙️ 担当者管理</h1>
      <div className="flex items-center gap-3 mb-6">
        <span className="text-green-600 text-sm font-medium">管理者ログイン中</span>
        <button onClick={() => setIsAdmin(false)} className="text-sm text-gray-500 underline">ログアウト</button>
      </div>

      {/* 追加 */}
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-2xl mb-6">
        <h2 className="text-lg font-bold mb-3">担当者を追加</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input className="flex-1 border rounded-lg px-3 py-2" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="担当者名（アーティスト名）" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
          <button onClick={handleAdd} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700">追加</button>
        </div>
        {msg && <div className="mt-2 text-sm text-green-600">{msg}</div>}
      </div>

      {/* 一覧 */}
      <div className="bg-white rounded-xl shadow p-4 sm:p-6 max-w-2xl">
        <h2 className="text-lg font-bold mb-3">担当者一覧</h2>
        {members.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-3 border-b last:border-b-0">
            <div className="flex items-center gap-3">
              <span className="font-medium">{m.name}</span>
              <span className={`text-xs px-2 py-1 rounded-full ${m.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                {m.isActive ? "有効" : "無効"}
              </span>
            </div>
            <button
              onClick={() => handleToggle(m.id, !m.isActive)}
              className={`text-sm px-4 py-1 rounded-lg ${m.isActive ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-green-100 text-green-700 hover:bg-green-200"}`}
            >
              {m.isActive ? "無効化" : "有効化"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
