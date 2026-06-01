import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { kpiAPI, deptsAPI, quizzesAPI, surveysAPI } from "../../api";
import { useKpiStore, MONTHS } from "../../store/kpiStore";
import { useAuthStore } from "../../store/authStore";
import { GradeBadge, ScoreDial, LoadingPage } from "../../components/common/UI";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  Award,
  Building2,
  BookOpen,
  ClipboardList,
  AlertTriangle,
  ChevronRight,
  ArrowUpRight,
  Medal,
  Sparkles,
} from "lucide-react";

const BAR_COLORS = ["#6366f1", "#8b5cf6", "#10b981", "#f59e0b", "#3b82f6"];

/* ─── küçük yardamchi komponentlar ───────────────────────────────────── */

function StatCard({
  icon: Icon,
  title,
  value,
  sub,
  color,
  onClick,
  delay = 0,
}) {
  const PALETTE = {
    blue: {
      bg: "#eff6ff",
      icon: "#3b82f6",
      border: "#bfdbfe",
      text: "#1d4ed8",
      glow: "rgba(59,130,246,0.18)",
      grad: "linear-gradient(135deg,#3b82f6,#6366f1)",
    },
    green: {
      bg: "#f0fdf4",
      icon: "#10b981",
      border: "#bbf7d0",
      text: "#065f46",
      glow: "rgba(16,185,129,0.18)",
      grad: "linear-gradient(135deg,#10b981,#059669)",
    },
    purple: {
      bg: "#f5f3ff",
      icon: "#8b5cf6",
      border: "#ddd6fe",
      text: "#5b21b6",
      glow: "rgba(139,92,246,0.18)",
      grad: "linear-gradient(135deg,#8b5cf6,#6d28d9)",
    },
    amber: {
      bg: "#fffbeb",
      icon: "#f59e0b",
      border: "#fde68a",
      text: "#92400e",
      glow: "rgba(245,158,11,0.18)",
      grad: "linear-gradient(135deg,#f59e0b,#ef4444)",
    },
    red: {
      bg: "#fef2f2",
      icon: "#ef4444",
      border: "#fecaca",
      text: "#991b1b",
      glow: "rgba(239,68,68,0.18)",
      grad: "linear-gradient(135deg,#ef4444,#dc2626)",
    },
  };
  const p = PALETTE[color] || PALETTE.blue;

  return (
    <div
      onClick={onClick}
      style={{
        background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        border: `1.5px solid ${p.border}`,
        borderRadius: 18,
        padding: "20px 18px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
        cursor: onClick ? "pointer" : "default",
        transition: "box-shadow 0.22s, transform 0.18s, border-color 0.18s",
        boxShadow: "0 4px 16px rgba(15,23,42,0.06)",
        animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${delay}ms both`,
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-3px)";
        e.currentTarget.style.boxShadow = `0 14px 34px ${p.glow}, 0 4px 12px rgba(15,23,42,0.06)`;
        e.currentTarget.style.borderColor = p.icon;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "0 4px 16px rgba(15,23,42,0.06)";
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.borderColor = p.border;
      }}
    >
      {/* top accent bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: p.grad,
          borderRadius: "18px 18px 0 0",
        }}
      />
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          background: p.grad,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 4px 12px ${p.glow}`,
        }}
      >
        <Icon size={21} color="white" />
      </div>
      <div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 800,
            color: "#0f172a",
            lineHeight: 1,
          }}
        >
          {value}
        </div>
        <div
          style={{
            fontSize: 12,
            color: "#64748b",
            marginTop: 4,
            fontWeight: 500,
          }}
        >
          {title}
        </div>
        {sub && (
          <div
            style={{
              fontSize: 11,
              color: p.text,
              marginTop: 2,
              fontWeight: 600,
            }}
          >
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionCard({ title, action, actionLabel, children }) {
  return (
    <div
      style={{
        background: "linear-gradient(180deg, #ffffff 0%, #fcfcff 100%)",
        borderRadius: 22,
        border: "1.5px solid #eef2ff",
        boxShadow: "0 8px 28px rgba(15,23,42,0.07)",
        padding: "24px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 3,
              height: 18,
              borderRadius: 2,
              background: "linear-gradient(180deg,#6366f1,#8b5cf6)",
            }}
          />
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
            {title}
          </h2>
        </div>
        {action && (
          <button
            onClick={action}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              fontWeight: 600,
              color: "#6366f1",
              background: "#f5f3ff",
              border: "1px solid #ddd6fe",
              cursor: "pointer",
              padding: "6px 12px",
              borderRadius: 8,
              transition: "background 0.15s, box-shadow 0.15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#ede9fe";
              e.currentTarget.style.boxShadow =
                "0 2px 8px rgba(99,102,241,0.15)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#f5f3ff";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            {actionLabel} <ChevronRight size={14} />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

/* ─── asosiy komponent ────────────────────────────────────────────────── */

export default function AdminDashboard() {
  const { currentYear, currentMonth, setYear, setMonth } = useKpiStore();
  const { role, departmentId } = useAuthStore();
  const isMudiri = role === "kafedra_mudiri";
  const navigate = useNavigate();

  const [results, setResults] = useState([]);
  const [depts, setDepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingQ, setPendingQ] = useState(0);
  const [surveys, setSurveys] = useState(0);
  const [lowKpi, setLowKpi] = useState([]);

  useEffect(() => {
    fetchData();
  }, [currentYear, currentMonth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [r1, r2, r3, r4] = await Promise.all([
        kpiAPI.results({
          year: currentYear,
          month: currentMonth,
          department_id: isMudiri ? departmentId : undefined,
        }),
        deptsAPI.list(),
        quizzesAPI
          .list({ status: "pending" })
          .catch(() => ({ data: { data: [] } })),
        surveysAPI.list().catch(() => ({ data: { data: [] } })),
      ]);
      const res = r1.data.data || [];
      setResults(res);
      setDepts(r2.data.data || []);
      setPendingQ((r3.data.data || []).length);
      setSurveys(
        (r4.data.data || []).filter((s) => s.status === "active").length,
      );
      setLowKpi(res.filter((r) => r.total_score < 0).slice(0, 4));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingPage />;

  const gradeCounts = { Ustama: 0, Neytral: 0, Jarima: 0 };
  results.forEach((r) => {
    if (r.grade in gradeCounts) gradeCounts[r.grade]++;
    else if (r.total_score > 0) gradeCounts.Ustama++;
    else if (r.total_score < 0) gradeCounts.Jarima++;
    else gradeCounts.Neytral++;
  });

  const deptChart = depts
    .map((d) => {
      const dr = results.filter((r) => r.department_name === d.name);
      const avg = dr.length
        ? parseFloat(
            (dr.reduce((s, r) => s + r.total_score, 0) / dr.length).toFixed(1),
          )
        : null;
      return {
        name: d.name.replace(" kafedrasi", "").substring(0, 14),
        avg,
        count: dr.length,
      };
    })
    .filter((d) => d.count > 0);

  const topThree = results.slice(0, 3);
  const MEDAL_COLORS = ["#f59e0b", "#94a3b8", "#f97316"];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 24,
        paddingBottom: 32,
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          background:
            "linear-gradient(130deg, #0f172a 0%, #312e81 52%, #6d28d9 100%)",
          borderRadius: 24,
          padding: "24px 28px",
          border: "1px solid rgba(196,181,253,0.35)",
          color: "white",
          boxShadow: "0 20px 48px rgba(49,46,129,0.35)",
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: 999,
              background: "rgba(255,255,255,0.1)",
              padding: "5px 10px",
              fontSize: 11,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <Sparkles size={12} />
            Premium Dashboard
          </div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 800,
              margin: 0,
              letterSpacing: "-0.5px",
            }}
          >
            Bosh sahifa
          </h1>
          <p style={{ fontSize: 14, opacity: 0.8, marginTop: 4 }}>
            {MONTHS[currentMonth]} {currentYear} — KPI monitoring
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            {
              val: currentMonth,
              setter: setMonth,
              opts: MONTHS.slice(1).map((m, i) => ({ v: i + 1, l: m })),
            },
            {
              val: currentYear,
              setter: setYear,
              opts: [2024, 2025, 2026].map((y) => ({ v: y, l: y })),
            },
          ].map(({ val, setter, opts }, idx) => (
            <select
              key={idx}
              value={val}
              onChange={(e) => setter(+e.target.value)}
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "1px solid rgba(255,255,255,0.3)",
                color: "white",
                borderRadius: 12,
                padding: "8px 12px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                outline: "none",
              }}
            >
              {opts.map(({ v, l }) => (
                <option key={v} value={v} style={{ color: "#0f172a" }}>
                  {l}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
          gap: 16,
        }}
      >
        <StatCard
          delay={0}
          title="Ustama o'qituvchilar"
          value={gradeCounts.Ustama}
          icon={Award}
          color="purple"
          sub={`${results.length ? ((gradeCounts.Ustama / results.length) * 100).toFixed(0) : 0}% ulush`}
        />
        <StatCard
          delay={60}
          title="Jarima o'qituvchilar"
          value={gradeCounts.Jarima}
          icon={AlertTriangle}
          color="red"
          sub={`${results.length ? ((gradeCounts.Jarima / results.length) * 100).toFixed(0) : 0}% ulush`}
        />
        {!isMudiri && (
          <StatCard
            delay={120}
            title="Kafedralar"
            value={depts.length}
            icon={Building2}
            color="amber"
            onClick={() => navigate("/admin/departments")}
          />
        )}
        {!isMudiri && (
          <StatCard
            delay={180}
            title="Kutilayotgan test"
            value={pendingQ}
            icon={BookOpen}
            color="blue"
            onClick={() => navigate("/admin/quizzes")}
          />
        )}
        {!isMudiri && (
          <StatCard
            delay={240}
            title="Faol so'rovnoma"
            value={surveys}
            icon={ClipboardList}
            color="green"
            onClick={() => navigate("/admin/surveys")}
          />
        )}
      </div>

      {/* ── Alert: low KPI ── */}
      {lowKpi.length > 0 && (
        <div
          style={{
            background: "linear-gradient(180deg, #fff7ed 0%, #fffbeb 100%)",
            border: "1.5px solid #fdba74",
            borderRadius: 18,
            padding: "16px 20px",
            boxShadow: "0 8px 22px rgba(251,146,60,0.16)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13,
                fontWeight: 700,
                color: "#c2410c",
              }}
            >
              <AlertTriangle size={15} /> Qoniqarsiz KPI — tezkor chora ko'ring
            </span>
            <button
              onClick={() => navigate("/admin/rating")}
              style={{
                fontSize: 12,
                color: "#ea580c",
                background: "none",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              Reyting <ArrowUpRight size={13} />
            </button>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(160px,1fr))",
              gap: 10,
            }}
          >
            {lowKpi.map((r) => (
              <div
                key={r.teacher_id}
                style={{
                  background: "white",
                  borderRadius: 12,
                  padding: "12px 14px",
                  border: "1px solid #fed7aa",
                }}
              >
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#0f172a",
                    margin: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {r.full_name}
                </p>
                <p
                  style={{
                    fontSize: 11,
                    color: "#94a3b8",
                    margin: "2px 0 6px",
                  }}
                >
                  {r.department_name}
                </p>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span
                    style={{ fontSize: 20, fontWeight: 800, color: "#ef4444" }}
                  >
                    {r.total_score > 0
                      ? `+${r.total_score}%`
                      : `${r.total_score}%`}
                  </span>
                  <GradeBadge grade={r.grade} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Middle Row: Top-3 podium + Top list ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Podium */}
        <SectionCard title="🏆 Eng yaxshi 3 o'qituvchi">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {topThree.map((r, i) => (
              <div
                key={r.teacher_id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: i === 0 ? "#fffbeb" : "#f8fafc",
                  border: `1.5px solid ${i === 0 ? "#fde68a" : "#f1f5f9"}`,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    flexShrink: 0,
                    background:
                      i === 0 ? "#fef3c7" : i === 1 ? "#f1f5f9" : "#fff7ed",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Medal size={18} color={MEDAL_COLORS[i]} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#0f172a",
                      margin: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.full_name}
                  </p>
                  <p
                    style={{
                      fontSize: 11,
                      color: "#94a3b8",
                      margin: "2px 0 0",
                    }}
                  >
                    {r.department_name}
                  </p>
                </div>
                <ScoreDial score={r.total_score} size={44} />
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Top-5 list */}
        <SectionCard
          title="Top-5 Reyting"
          action={() =>
            navigate(isMudiri ? "/kafedra/rating" : "/admin/rating")
          }
          actionLabel="Hammasi"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {results.slice(0, 5).map((r, i) => (
              <div
                key={r.teacher_id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 10,
                  transition: "background 0.15s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "#f8fafc")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 11,
                    fontWeight: 700,
                    background:
                      i === 0
                        ? "#fef3c7"
                        : i === 1
                          ? "#f1f5f9"
                          : i === 2
                            ? "#fff7ed"
                            : "#f8fafc",
                    color: i === 0 ? "#92400e" : i <= 2 ? "#475569" : "#94a3b8",
                  }}
                >
                  {i + 1}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#0f172a",
                      margin: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {r.full_name}
                  </p>
                  <p style={{ fontSize: 10, color: "#94a3b8", margin: 0 }}>
                    {r.department_name}
                  </p>
                </div>
                <GradeBadge grade={r.grade} />
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: r.total_score >= 0 ? "#059669" : "#dc2626",
                    minWidth: 40,
                    textAlign: "right",
                  }}
                >
                  {r.total_score > 0
                    ? `+${r.total_score}%`
                    : `${r.total_score}%`}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* ── Bar Chart: Kafedra ── */}
      {deptChart.length > 0 && (
        <SectionCard title="Kafedra bo'yicha o'rtacha foiz (%)">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={deptChart}
              margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#f1f5f9"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine y={0} stroke="#e2e8f0" strokeWidth={1.5} />
              <Tooltip
                formatter={(v) => [`${v}%`, "O'rtacha foiz"]}
                labelFormatter={(label) => `${label} kafedrasi`}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
                  fontSize: 12,
                }}
                cursor={{ fill: "#f8fafc" }}
              />
              <Bar
                dataKey="avg"
                name="O'rtacha foiz (%)"
                radius={[8, 8, 0, 0]}
                maxBarSize={56}
              >
                {deptChart.map((d, i) => (
                  <Cell
                    key={i}
                    fill={
                      d.avg > 0
                        ? BAR_COLORS[i % BAR_COLORS.length]
                        : d.avg < 0
                          ? "#ef4444"
                          : "#94a3b8"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      )}
    </div>
  );
}
