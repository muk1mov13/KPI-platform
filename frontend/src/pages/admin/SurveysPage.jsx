import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  ClipboardList,
  Plus,
  Users,
  X,
  BarChart2,
  Link2,
  Bot,
  ChevronDown,
  Star,
  CheckCircle,
  Clock,
  Sparkles,
  FileText,
  TrendingUp,
  Download,
  Award,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  RadialBarChart,
  RadialBar,
} from "recharts";
import { surveysAPI, teachersAPI } from "../../api";
import { LoadingPage } from "../../components/common/UI";

const MONTHS = [
  "",
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

// ─────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────
function SelectBox({ value, onChange, children, style = {} }) {
  return (
    <div style={{ position: "relative", ...style }}>
      <select
        value={value}
        onChange={onChange}
        style={{
          width: "100%",
          appearance: "none",
          padding: "11px 36px 11px 14px",
          borderRadius: 12,
          fontSize: 13,
          fontWeight: 600,
          background: "white",
          color: "#334155",
          border: "1.5px solid #dbe3f1",
          outline: "none",
          cursor: "pointer",
          boxSizing: "border-box",
        }}
      >
        {children}
      </select>
      <ChevronDown
        size={13}
        color="#94a3b8"
        style={{
          position: "absolute",
          right: 12,
          top: "50%",
          transform: "translateY(-50%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

function ModalWrap({ onClose, children, maxWidth = 520 }) {
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "white",
          borderRadius: 24,
          padding: "28px",
          width: "100%",
          maxWidth,
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          animation: "modalIn 0.2s ease",
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

function StatusBadge({ status }) {
  return status === "active" ? (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "4px 10px",
        borderRadius: 20,
        background: "#f0fdf4",
        border: "1px solid #bbf7d0",
        fontSize: 11,
        fontWeight: 700,
        color: "#059669",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: "#10b981",
          display: "inline-block",
        }}
      />
      Faol
    </span>
  ) : (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "4px 10px",
        borderRadius: 20,
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        fontSize: 11,
        fontWeight: 700,
        color: "#64748b",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: "#94a3b8",
          display: "inline-block",
        }}
      />
      Yopilgan
    </span>
  );
}

function RatingStars({ value }) {
  if (!value) return <span style={{ fontSize: 12, color: "#94a3b8" }}>—</span>;
  const color = value >= 4 ? "#10b981" : value >= 3 ? "#f59e0b" : "#ef4444";
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <Star size={13} color={color} fill={color} />
      <span style={{ fontSize: 13, fontWeight: 800, color }}>
        {Number(value).toFixed(1)}
      </span>
    </span>
  );
}

function RatingBar({ label, pct, color }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 4,
        }}
      >
        <span style={{ fontSize: 12, color: "#374151", fontWeight: 600 }}>
          {label}
        </span>
        <span style={{ fontSize: 12, color, fontWeight: 700 }}>{pct}%</span>
      </div>
      <div
        style={{
          height: 8,
          background: "#f1f5f9",
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: color,
            borderRadius: 99,
            transition: "width 0.6s ease",
          }}
        />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// Tab component
// ─────────────────────────────────────────────────────────
function Tab({ tabs, active, onChange }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 4,
        background: "#f1f5f9",
        borderRadius: 14,
        padding: 4,
      }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          style={{
            flex: 1,
            padding: "9px 16px",
            borderRadius: 10,
            border: "none",
            background:
              active === t.id
                ? "linear-gradient(135deg,#6366f1,#8b5cf6)"
                : "transparent",
            color: active === t.id ? "white" : "#64748b",
            fontWeight: 700,
            fontSize: 12,
            cursor: "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          {t.icon && <t.icon size={13} />}
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// Asosiy sahifa
// ─────────────────────────────────────────────────────────
export default function SurveysPage() {
  const [surveys, setSurveys] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState(null);
  const [closingId, setClosingId] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [activeTab, setActiveTab] = useState("surveys"); // 'surveys' | 'report'
  const [filterTeacher, setFilterTeacher] = useState("");

  const [form, setForm] = useState({
    teacher_id: "",
    title: "O'qituvchi baholash so'rovnomasi",
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [sv, tc] = await Promise.all([
        surveysAPI.list(),
        teachersAPI.list(),
      ]);
      setSurveys(sv.data.data || []);
      const td = tc.data?.data || tc.data || [];
      setTeachers(Array.isArray(td) ? td : []);
    } catch {
      toast.error("Yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    if (!form.teacher_id) return toast.error("O'qituvchini tanlang");
    try {
      await surveysAPI.create(form);
      toast.success("So'rovnoma yaratildi!");
      setShowCreate(false);
      load();
    } catch {
      toast.error("Xato yuz berdi");
    }
  };

  const closeSurvey = async (id) => {
    setClosingId(id);
    try {
      const r = await surveysAPI.close(id);
      const { indicator_applied, no_responses, data: aiData } = r.data || {};
      if (no_responses) {
        toast("So'rovnoma yopildi (javoblar yo'q — AI tahlil o'tkazilmadi)", {
          icon: "📋",
        });
      } else if (indicator_applied) {
        toast.error(
          "So'rovnoma yopildi • AI: reyting 75% dan past — −5% indikator yozildi",
        );
      } else {
        toast.success("So'rovnoma yopildi • AI tahlil yakunlandi ✓");
      }
      load();
      if (selected?.id === id)
        setSelected((s) => ({
          ...s,
          status: "closed",
          ai_result: aiData ?? s.ai_result,
        }));
    } catch {
      toast.error("Xato");
    } finally {
      setClosingId(null);
    }
  };

  const analyze = async (id) => {
    setAnalyzingId(id);
    try {
      const r = await surveysAPI.analyze(id);
      const applied = r.data.indicator_applied;
      const aiResult = r.data.data;
      toast.success(
        applied
          ? "⚠️ AI tahlil: O'rtacha reyting 75% dan past — -5% yozildi!"
          : "✅ AI tahlil yakunlandi",
      );
      setSurveys((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ai_result: aiResult } : s)),
      );
      if (selected?.id === id)
        setSelected((s) => ({ ...s, ai_result: aiResult }));
    } catch {
      toast.error("AI tahlil xatosi");
    } finally {
      setAnalyzingId(null);
    }
  };

  const copyLink = (token) => {
    navigator.clipboard.writeText(`${window.location.origin}/survey/${token}`);
    toast.success("Havola nusxalandi!");
  };

  // ── Eksport (XLSX — backend API) ───────────────────────
  const [exporting, setExporting] = useState(false);
  const exportXlsx = async () => {
    setExporting(true);
    try {
      const r = await surveysAPI.exportXlsx();
      const url = URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `sorovnoma_hisobot_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Excel fayl yuklab olindi!");
    } catch {
      toast.error("Eksport xatosi");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingPage />;

  // ── Report data ─────────────────────────────────────────
  const enriched = surveys.map((s) => ({
    ...s,
    name: teachers.find((t) => t.id === s.teacher_id)?.full_name || "Noma'lum",
    avg_pct: s.avg_rating ? Math.round((s.avg_rating / 5) * 100) : 0,
    overall_sentiment: s.ai_result?.overall_sentiment || null,
  }));

  const filtered = filterTeacher
    ? enriched.filter((s) => s.teacher_id === filterTeacher)
    : enriched;

  // report: o'qituvchilar kesimida
  const reportData = [...enriched].sort((a, b) => b.avg_rating - a.avg_rating);

  // bar chart data
  const barData = reportData.map((s) => ({
    name: s.name.split(" ")[0],
    pct: s.avg_pct,
    rating: Number(s.avg_rating).toFixed(1),
  }));

  const totalResponses = surveys.reduce(
    (a, s) => a + (s.response_count || 0),
    0,
  );
  const avgAll = surveys.filter((s) => s.avg_rating > 0).length
    ? (
        surveys.reduce((a, s) => a + (s.avg_rating || 0), 0) /
        surveys.filter((s) => s.avg_rating > 0).length
      ).toFixed(2)
    : "—";
  const activeCount = surveys.filter((s) => s.status === "active").length;
  const closedCount = surveys.filter((s) => s.status === "closed").length;

  // pie: sentiment
  const sentPos = enriched.filter(
    (s) => s.overall_sentiment === "positive",
  ).length;
  const sentNeg = enriched.filter(
    (s) => s.overall_sentiment === "negative",
  ).length;
  const sentNeu = enriched.filter(
    (s) => s.overall_sentiment === "neutral",
  ).length;
  const pieData = [
    { name: "Ijobiy", value: sentPos, fill: "#10b981" },
    { name: "Neytral", value: sentNeu, fill: "#f59e0b" },
    { name: "Salbiy", value: sentNeg, fill: "#ef4444" },
  ].filter((d) => d.value > 0);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 20,
        paddingBottom: 32,
      }}
    >
      {/* ── Header ──────────────────────────────────────── */}
      <div
        style={{
          background:
            "linear-gradient(130deg,#0f172a 0%,#312e81 56%,#7c3aed 100%)",
          borderRadius: 24,
          padding: "22px 28px",
          border: "1px solid rgba(196,181,253,0.35)",
          boxShadow: "0 20px 48px rgba(49,46,129,0.34)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: "rgba(255,255,255,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ClipboardList size={24} color="white" />
          </div>
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                border: "1px solid rgba(255,255,255,0.22)",
                borderRadius: 999,
                background: "rgba(255,255,255,0.1)",
                padding: "5px 10px",
                fontSize: 11,
                fontWeight: 700,
                color: "#e0e7ff",
                marginBottom: 8,
              }}
            >
              <Sparkles size={12} /> Anonim So'rovnoma Tizimi
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "white",
                margin: 0,
              }}
            >
              So'rovnomalar
            </h1>
            <p
              style={{
                fontSize: 13,
                color: "rgba(199,210,254,0.7)",
                margin: 0,
              }}
            >
              Talabalar o'qituvchini anonim baholaydi • AI tahlil • Hisobot
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={exportXlsx}
            disabled={exporting}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "11px 16px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.3)",
              background: "rgba(255,255,255,0.12)",
              color: "white",
              fontWeight: 600,
              fontSize: 12,
              cursor: exporting ? "not-allowed" : "pointer",
              opacity: exporting ? 0.7 : 1,
            }}
          >
            <Download size={14} />{" "}
            {exporting ? "Yuklanmoqda..." : "Excel eksport"}
          </button>
          <button
            onClick={() => setShowCreate(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "11px 20px",
              borderRadius: 12,
              border: "none",
              background: "white",
              color: "#4f46e5",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}
          >
            <Plus size={16} /> Yangi so'rovnoma
          </button>
        </div>
      </div>

      {/* ── Stats ────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4,1fr)",
          gap: 14,
        }}
      >
        {[
          {
            label: "Jami",
            val: surveys.length,
            icon: ClipboardList,
            border: "#bfdbfe",
            grad: "linear-gradient(135deg,#3b82f6,#6366f1)",
            glow: "rgba(59,130,246,0.18)",
          },
          {
            label: "Faol",
            val: activeCount,
            icon: CheckCircle,
            border: "#bbf7d0",
            grad: "linear-gradient(135deg,#10b981,#059669)",
            glow: "rgba(16,185,129,0.18)",
          },
          {
            label: "Yopilgan",
            val: closedCount,
            icon: Clock,
            border: "#e2e8f0",
            grad: "linear-gradient(135deg,#64748b,#94a3b8)",
            glow: "rgba(100,116,139,0.18)",
          },
          {
            label: "Jami ovozlar",
            val: totalResponses,
            icon: Users,
            border: "#e9d5ff",
            grad: "linear-gradient(135deg,#9333ea,#7c3aed)",
            glow: "rgba(147,51,234,0.18)",
          },
        ].map(({ label, val, icon: Icon, border, grad, glow }, i) => (
          <div
            key={label}
            style={{
              background: "linear-gradient(180deg,#ffffff 0%,#f8fafc 100%)",
              border: `1.5px solid ${border}`,
              borderRadius: 18,
              padding: "18px 20px",
              display: "flex",
              alignItems: "center",
              gap: 14,
              boxShadow: "0 4px 16px rgba(15,23,42,0.06)",
              transition: "transform 0.18s, box-shadow 0.18s",
              animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms both`,
              position: "relative",
              overflow: "hidden",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-3px)";
              e.currentTarget.style.boxShadow = `0 14px 34px ${glow}`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow =
                "0 4px 16px rgba(15,23,42,0.06)";
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                background: grad,
                borderRadius: "18px 18px 0 0",
              }}
            />
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: grad,
                boxShadow: `0 4px 12px ${glow}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon size={22} color="white" />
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
                {val}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "#64748b",
                  marginTop: 4,
                  fontWeight: 500,
                }}
              >
                {label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tabs ─────────────────────────────────────────── */}
      <Tab
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: "surveys", label: "So'rovnomalar", icon: ClipboardList },
          { id: "report", label: "Hisobot", icon: FileText },
          { id: "charts", label: "Diagrammalar", icon: BarChart2 },
        ]}
      />

      {/* ═══════════════════════════════════════════════════
          TAB 1: So'rovnomalar ro'yxati
      ═══════════════════════════════════════════════════ */}
      {activeTab === "surveys" && (
        <div>
          {/* Filter */}
          <div style={{ marginBottom: 14, maxWidth: 280 }}>
            <SelectBox
              value={filterTeacher}
              onChange={(e) => setFilterTeacher(e.target.value)}
            >
              <option value="">Barcha o'qituvchilar</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </SelectBox>
          </div>

          <div
            style={{
              background: "white",
              borderRadius: 22,
              border: "1.5px solid #eef2ff",
              boxShadow: "0 12px 30px rgba(15,23,42,0.07)",
              overflow: "hidden",
            }}
          >
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 13,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "#f8fafc",
                      borderBottom: "2px solid #e2e8f0",
                    }}
                  >
                    {[
                      "#",
                      "O'qituvchi",
                      "Sarlavha",
                      "Davr",
                      "Javoblar",
                      "Reyting",
                      "Foiz",
                      "Holat",
                      "Amallar",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "13px 14px",
                          textAlign: "left",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#64748b",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        style={{
                          padding: "48px",
                          textAlign: "center",
                          color: "#94a3b8",
                          fontSize: 14,
                        }}
                      >
                        So'rovnomalar yo'q
                      </td>
                    </tr>
                  )}
                  {filtered.map((s, idx) => (
                    <tr
                      key={s.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: idx % 2 === 0 ? "white" : "#fafafa",
                        transition: "background 0.1s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = "#f0f9ff")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background =
                          idx % 2 === 0 ? "white" : "#fafafa")
                      }
                    >
                      <td
                        style={{
                          padding: "10px 14px",
                          color: "#94a3b8",
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          fontWeight: 700,
                          color: "#0f172a",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              background:
                                "linear-gradient(135deg,#6366f1,#8b5cf6)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 12,
                              fontWeight: 700,
                              color: "white",
                              flexShrink: 0,
                            }}
                          >
                            {s.name?.[0] || "?"}
                          </div>
                          <span
                            style={{
                              maxWidth: 130,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {s.name}
                          </span>
                        </div>
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          color: "#64748b",
                          maxWidth: 180,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {s.title}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          color: "#64748b",
                          whiteSpace: "nowrap",
                          fontSize: 12,
                        }}
                      >
                        {MONTHS[s.month]} {s.year}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            color: "#374151",
                            fontWeight: 600,
                          }}
                        >
                          <Users size={13} color="#94a3b8" />
                          {s.response_count}
                        </span>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <RatingStars value={s.avg_rating} />
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {s.avg_rating ? (
                          <span
                            style={{
                              padding: "3px 9px",
                              borderRadius: 20,
                              fontSize: 11,
                              fontWeight: 700,
                              background:
                                s.avg_pct >= 75
                                  ? "#f0fdf4"
                                  : s.avg_pct >= 50
                                    ? "#fffbeb"
                                    : "#fef2f2",
                              color:
                                s.avg_pct >= 75
                                  ? "#059669"
                                  : s.avg_pct >= 50
                                    ? "#d97706"
                                    : "#dc2626",
                              border: `1px solid ${s.avg_pct >= 75 ? "#bbf7d0" : s.avg_pct >= 50 ? "#fde68a" : "#fecaca"}`,
                            }}
                          >
                            {s.avg_pct}%
                          </span>
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: 12 }}>
                            —
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <StatusBadge status={s.status} />
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div
                          style={{ display: "flex", gap: 5, flexWrap: "wrap" }}
                        >
                          <button
                            onClick={() => copyLink(s.token)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 9px",
                              borderRadius: 7,
                              border: "1.5px solid #bfdbfe",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <Link2 size={11} /> Havola
                          </button>
                          <button
                            onClick={() => setSelected(s)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 9px",
                              borderRadius: 7,
                              border: "1.5px solid #ddd6fe",
                              background: "#f5f3ff",
                              color: "#6d28d9",
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Ko'rish
                          </button>
                          {s.status === "active" &&
                            (() => {
                              const isClosing = closingId === s.id;
                              return (
                                <button
                                  onClick={() =>
                                    !isClosing && closeSurvey(s.id)
                                  }
                                  disabled={isClosing}
                                  title="Yopish + AI tahlil avtomatik o'tkaziladi"
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "5px 9px",
                                    borderRadius: 7,
                                    border: "1.5px solid #fed7aa",
                                    background: isClosing
                                      ? "#fef9c3"
                                      : "#fff7ed",
                                    color: "#c2410c",
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: isClosing
                                      ? "not-allowed"
                                      : "pointer",
                                    opacity: isClosing ? 0.7 : 1,
                                    transition: "opacity 0.15s",
                                  }}
                                >
                                  {isClosing ? (
                                    <>
                                      <span
                                        style={{
                                          width: 10,
                                          height: 10,
                                          borderRadius: "50%",
                                          border: "2px solid #c2410c",
                                          borderTopColor: "transparent",
                                          display: "inline-block",
                                          animation:
                                            "spin 0.7s linear infinite",
                                        }}
                                      />{" "}
                                      Yopilmoqda...
                                    </>
                                  ) : (
                                    <>
                                      <Bot size={10} /> Yopish
                                    </>
                                  )}
                                </button>
                              );
                            })()}
                          {s.response_count > 0 &&
                            (() => {
                              const isAnalyzing = analyzingId === s.id;
                              const isClosed = s.status === "closed";
                              const isDisabled = !isClosed || isAnalyzing;
                              return (
                                <button
                                  onClick={() => !isDisabled && analyze(s.id)}
                                  disabled={isDisabled}
                                  title={
                                    !isClosed
                                      ? "AI tahlil qilish uchun avval so'rovnomani yoping"
                                      : "AI tahlilni qayta o'tkazish"
                                  }
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "5px 9px",
                                    borderRadius: 7,
                                    border: `1.5px solid ${!isClosed ? "#e2e8f0" : "#fed7aa"}`,
                                    background: !isClosed
                                      ? "#f8fafc"
                                      : isAnalyzing
                                        ? "#fef9c3"
                                        : "#fff7ed",
                                    color: !isClosed ? "#94a3b8" : "#c2410c",
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: isDisabled
                                      ? "not-allowed"
                                      : "pointer",
                                    opacity: isDisabled ? 0.55 : 1,
                                    transition: "opacity 0.15s",
                                  }}
                                >
                                  {isAnalyzing ? (
                                    <>
                                      <span
                                        style={{
                                          width: 10,
                                          height: 10,
                                          borderRadius: "50%",
                                          border: "2px solid #c2410c",
                                          borderTopColor: "transparent",
                                          display: "inline-block",
                                          animation:
                                            "spin 0.7s linear infinite",
                                        }}
                                      />{" "}
                                      Tahlil...
                                    </>
                                  ) : (
                                    <>
                                      <Bot size={11} /> AI
                                    </>
                                  )}
                                </button>
                              );
                            })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 2: O'qituvchilar kesimida hisobot
      ═══════════════════════════════════════════════════ */}
      {activeTab === "report" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Umumiy stat */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3,1fr)",
              gap: 14,
            }}
          >
            {[
              {
                label: "Umumiy o'rtacha",
                val: avgAll + " ⭐",
                sub: "5 dan",
                c: "#6366f1",
                bg: "#eff6ff",
                border: "#c7d2fe",
              },
              {
                label: "Jami javoblar",
                val: totalResponses,
                sub: "talaba ovozi",
                c: "#059669",
                bg: "#f0fdf4",
                border: "#bbf7d0",
              },
              {
                label: "AI tahlil qilingan",
                val: enriched.filter((s) => s.ai_result).length,
                sub: "so'rovnoma",
                c: "#d97706",
                bg: "#fffbeb",
                border: "#fde68a",
              },
            ].map(({ label, val, sub, c, bg, border }) => (
              <div
                key={label}
                style={{
                  background: bg,
                  border: `1.5px solid ${border}`,
                  borderRadius: 16,
                  padding: "18px 20px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 26, fontWeight: 900, color: c }}>
                  {val}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: "#374151",
                    fontWeight: 600,
                    marginTop: 2,
                  }}
                >
                  {label}
                </div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                  {sub}
                </div>
              </div>
            ))}
          </div>

          {/* Per-teacher report cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {reportData.map((s, idx) => {
              const pct = s.avg_pct;
              const isGood = pct >= 75;
              const isMid = pct >= 50 && pct < 75;
              const color = isGood ? "#059669" : isMid ? "#d97706" : "#dc2626";
              const bg = isGood ? "#f0fdf4" : isMid ? "#fffbeb" : "#fef2f2";
              const border = isGood ? "#bbf7d0" : isMid ? "#fde68a" : "#fecaca";
              return (
                <div
                  key={s.id}
                  style={{
                    background: "white",
                    borderRadius: 18,
                    border: "1.5px solid #e2e8f0",
                    boxShadow: "0 4px 16px rgba(15,23,42,0.05)",
                    padding: "18px 22px",
                    display: "grid",
                    gridTemplateColumns: "40px 1fr 160px 160px 120px auto",
                    alignItems: "center",
                    gap: 16,
                  }}
                >
                  {/* Rank */}
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background:
                        idx === 0
                          ? "linear-gradient(135deg,#f59e0b,#f97316)"
                          : idx === 1
                            ? "linear-gradient(135deg,#94a3b8,#64748b)"
                            : idx === 2
                              ? "linear-gradient(135deg,#b45309,#92400e)"
                              : "#f1f5f9",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 14,
                      fontWeight: 800,
                      color: idx < 3 ? "white" : "#64748b",
                    }}
                  >
                    {idx < 3 ? ["🥇", "🥈", "🥉"][idx] : idx + 1}
                  </div>

                  {/* Teacher info */}
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      {s.name}
                    </div>
                    <div
                      style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}
                    >
                      {s.title}
                    </div>
                    <div
                      style={{ fontSize: 11, color: "#64748b", marginTop: 1 }}
                    >
                      {MONTHS[s.month]} {s.year}
                    </div>
                  </div>

                  {/* Ovozlar */}
                  <div style={{ textAlign: "center" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        justifyContent: "center",
                      }}
                    >
                      <Users size={14} color="#94a3b8" />
                      <span
                        style={{
                          fontSize: 18,
                          fontWeight: 800,
                          color: "#0f172a",
                        }}
                      >
                        {s.response_count}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>Ovoz</div>
                  </div>

                  {/* Reyting */}
                  <div style={{ textAlign: "center" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        justifyContent: "center",
                      }}
                    >
                      <Star size={14} color={color} fill={color} />
                      <span style={{ fontSize: 18, fontWeight: 800, color }}>
                        {s.avg_rating ? Number(s.avg_rating).toFixed(2) : "—"}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: "#94a3b8" }}>/ 5.00</div>
                  </div>

                  {/* Foiz */}
                  <div>
                    <div
                      style={{
                        padding: "6px 14px",
                        borderRadius: 20,
                        background: bg,
                        border: `1.5px solid ${border}`,
                        color,
                        fontSize: 15,
                        fontWeight: 800,
                        textAlign: "center",
                      }}
                    >
                      {pct || 0}%
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: "#94a3b8",
                        textAlign: "center",
                        marginTop: 3,
                      }}
                    >
                      {isGood ? "✅ Yaxshi" : isMid ? "⚠️ O'rtacha" : "❌ Past"}
                    </div>
                  </div>

                  {/* AI natija */}
                  <div style={{ textAlign: "center" }}>
                    {s.overall_sentiment ? (
                      <span style={{ fontSize: 18 }}>
                        {s.overall_sentiment === "positive"
                          ? "😊"
                          : s.overall_sentiment === "negative"
                            ? "😟"
                            : "😐"}
                      </span>
                    ) : (
                      <Bot size={16} color="#94a3b8" />
                    )}
                    <div
                      style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}
                    >
                      AI
                    </div>
                  </div>
                </div>
              );
            })}

            {reportData.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  color: "#94a3b8",
                  padding: "48px",
                  fontSize: 14,
                }}
              >
                Hozircha hisobot yo'q
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════
          TAB 3: Tahliliy diagrammalar
      ═══════════════════════════════════════════════════ */}
      {activeTab === "charts" && (
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          {/* Bar chart — o'qituvchi bo'yicha foiz */}
          <div
            style={{
              background: "white",
              borderRadius: 20,
              border: "1.5px solid #e2e8f0",
              boxShadow: "0 8px 24px rgba(15,23,42,0.07)",
              padding: "20px 22px",
              gridColumn: barData.length > 4 ? "1 / -1" : "1",
            }}
          >
            <h3
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: "#0f172a",
                margin: "0 0 18px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <TrendingUp size={16} color="#6366f1" />
              O'qituvchilar bo'yicha qoniqish darajasi
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={barData}
                margin={{ top: 4, right: 8, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  unit="%"
                />
                <Tooltip
                  formatter={(v, n) => [`${v}%`, "Qoniqish"]}
                  contentStyle={{ borderRadius: 10, fontSize: 12 }}
                />
                <Bar dataKey="pct" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={
                        entry.pct >= 75
                          ? "#10b981"
                          : entry.pct >= 50
                            ? "#f59e0b"
                            : "#ef4444"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {/* Legend */}
            <div
              style={{
                display: "flex",
                gap: 16,
                justifyContent: "center",
                marginTop: 10,
              }}
            >
              {[
                { label: "≥75% Yaxshi", color: "#10b981" },
                { label: "50-74% O'rtacha", color: "#f59e0b" },
                { label: "<50% Past", color: "#ef4444" },
              ].map((l) => (
                <span
                  key={l.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    fontSize: 11,
                    color: "#64748b",
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      background: l.color,
                      display: "inline-block",
                    }}
                  />
                  {l.label}
                </span>
              ))}
            </div>
          </div>

          {/* Pie — AI sentiment */}
          <div
            style={{
              background: "white",
              borderRadius: 20,
              border: "1.5px solid #e2e8f0",
              boxShadow: "0 8px 24px rgba(15,23,42,0.07)",
              padding: "20px 22px",
            }}
          >
            <h3
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: "#0f172a",
                margin: "0 0 18px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Bot size={16} color="#8b5cf6" />
              AI Sentiment tahlili
            </h3>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {pieData.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                  <Legend
                    iconType="circle"
                    iconSize={9}
                    formatter={(v) => <span style={{ fontSize: 11 }}>{v}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div
                style={{
                  textAlign: "center",
                  color: "#94a3b8",
                  padding: "40px 0",
                  fontSize: 13,
                }}
              >
                AI tahlil hali o'tkazilmagan
              </div>
            )}
          </div>

          {/* Reyting distribyutsiya */}
          <div
            style={{
              background: "white",
              borderRadius: 20,
              border: "1.5px solid #e2e8f0",
              boxShadow: "0 8px 24px rgba(15,23,42,0.07)",
              padding: "20px 22px",
            }}
          >
            <h3
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: "#0f172a",
                margin: "0 0 18px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Award size={16} color="#f59e0b" />
              Qoniqish darajasi taqsimoti
            </h3>
            {[
              {
                label: "Mukammal (≥90%)",
                pct: Math.round(
                  (enriched.filter((s) => s.avg_pct >= 90).length /
                    Math.max(enriched.length, 1)) *
                    100,
                ),
                color: "#059669",
              },
              {
                label: "Yaxshi (75–89%)",
                pct: Math.round(
                  (enriched.filter((s) => s.avg_pct >= 75 && s.avg_pct < 90)
                    .length /
                    Math.max(enriched.length, 1)) *
                    100,
                ),
                color: "#10b981",
              },
              {
                label: "O'rtacha (50–74%)",
                pct: Math.round(
                  (enriched.filter((s) => s.avg_pct >= 50 && s.avg_pct < 75)
                    .length /
                    Math.max(enriched.length, 1)) *
                    100,
                ),
                color: "#f59e0b",
              },
              {
                label: "Past (<50%)",
                pct: Math.round(
                  (enriched.filter((s) => s.avg_pct > 0 && s.avg_pct < 50)
                    .length /
                    Math.max(enriched.length, 1)) *
                    100,
                ),
                color: "#ef4444",
              },
            ].map((bar) => (
              <RatingBar key={bar.label} {...bar} />
            ))}
          </div>

          {/* Risk jadval */}
          <div
            style={{
              background: "white",
              borderRadius: 20,
              border: "1.5px solid #fecaca",
              boxShadow: "0 8px 24px rgba(239,68,68,0.08)",
              padding: "20px 22px",
            }}
          >
            <h3
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: "#dc2626",
                margin: "0 0 16px",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <AlertTriangle size={16} color="#dc2626" />
              Diqqat talab qiluvchi (
              {
                enriched.filter((s) => s.avg_pct > 0 && s.avg_pct < 75).length
              }{" "}
              ta)
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {enriched
                .filter((s) => s.avg_pct > 0 && s.avg_pct < 75)
                .sort((a, b) => a.avg_pct - b.avg_pct)
                .map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "#0f172a",
                        }}
                      >
                        {s.name}
                      </div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {MONTHS[s.month]} {s.year}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color: "#dc2626",
                        }}
                      >
                        {s.avg_pct}%
                      </div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>
                        {s.response_count} ovoz
                      </div>
                    </div>
                  </div>
                ))}
              {enriched.filter((s) => s.avg_pct > 0 && s.avg_pct < 75)
                .length === 0 && (
                <div
                  style={{
                    textAlign: "center",
                    color: "#94a3b8",
                    padding: "20px",
                    fontSize: 13,
                  }}
                >
                  ✅ Barcha so'rovnomalar yaxshi
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ Yaratish modali ══════════════════════════════ */}
      {showCreate && (
        <ModalWrap onClose={() => setShowCreate(false)} maxWidth={460}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(99,102,241,0.3)",
                }}
              >
                <ClipboardList size={22} color="white" />
              </div>
              <div>
                <h2
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    color: "#0f172a",
                    margin: 0,
                  }}
                >
                  Yangi So'rovnoma
                </h2>
                <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                  Anonim talaba baholash formasi
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowCreate(false)}
              style={{
                background: "#f1f5f9",
                border: "none",
                borderRadius: 8,
                padding: 8,
                cursor: "pointer",
              }}
            >
              <X size={16} color="#64748b" />
            </button>
          </div>

          <div style={{ height: 1, background: "#f1f5f9", marginBottom: 22 }} />

          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 7,
                }}
              >
                O'qituvchi <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <SelectBox
                value={form.teacher_id}
                onChange={(e) =>
                  setForm({ ...form, teacher_id: e.target.value })
                }
              >
                <option value="">Tanlang...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </SelectBox>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 7,
                }}
              >
                Sarlavha
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontSize: 13,
                  background: "white",
                  color: "#0f172a",
                  border: "1.5px solid #e5e7eb",
                  outline: "none",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#a5b4fc")}
                onBlur={(e) => (e.target.style.borderColor = "#e5e7eb")}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#374151",
                    marginBottom: 7,
                  }}
                >
                  Yil
                </label>
                <input
                  type="number"
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: +e.target.value })}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "11px 14px",
                    borderRadius: 10,
                    fontSize: 13,
                    background: "white",
                    color: "#0f172a",
                    border: "1.5px solid #e5e7eb",
                    outline: "none",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#a5b4fc")}
                  onBlur={(e) => (e.target.style.borderColor = "#e5e7eb")}
                />
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#374151",
                    marginBottom: 7,
                  }}
                >
                  Oy
                </label>
                <SelectBox
                  value={form.month}
                  onChange={(e) => setForm({ ...form, month: +e.target.value })}
                >
                  {MONTHS.slice(1).map((m, i) => (
                    <option key={i + 1} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </SelectBox>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 26 }}>
            <button
              onClick={() => setShowCreate(false)}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 12,
                border: "1.5px solid #e2e8f0",
                background: "#f8fafc",
                color: "#64748b",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Bekor qilish
            </button>
            <button
              onClick={create}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                color: "white",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(99,102,241,0.35)",
              }}
            >
              ✓ Yaratish
            </button>
          </div>
        </ModalWrap>
      )}

      {/* ═══ Detail modali ════════════════════════════════ */}
      {selected && (
        <ModalWrap onClose={() => setSelected(null)} maxWidth={540}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: "0 0 6px",
                }}
              >
                {selected.title}
              </h2>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <StatusBadge status={selected.status} />
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  {MONTHS[selected.month]} {selected.year}
                </span>
              </div>
            </div>
            <button
              onClick={() => setSelected(null)}
              style={{
                background: "#f1f5f9",
                border: "none",
                borderRadius: 8,
                padding: 8,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <X size={16} color="#64748b" />
            </button>
          </div>

          {/* Stats */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3,1fr)",
              gap: 10,
              marginBottom: 18,
            }}
          >
            {[
              {
                label: "Javoblar",
                val: selected.response_count,
                color: "#6366f1",
                bg: "#f5f3ff",
                border: "#ddd6fe",
              },
              {
                label: "O'rtacha ⭐",
                val: selected.avg_rating
                  ? Number(selected.avg_rating).toFixed(2)
                  : "—",
                color:
                  selected.avg_rating >= 4
                    ? "#059669"
                    : selected.avg_rating >= 3
                      ? "#d97706"
                      : "#dc2626",
                bg: "#fffbeb",
                border: "#fde68a",
              },
              {
                label: "Foiz",
                val:
                  (enriched.find((s) => s.id === selected.id)?.avg_pct || 0) +
                  "%",
                color:
                  enriched.find((s) => s.id === selected.id)?.avg_pct >= 75
                    ? "#059669"
                    : enriched.find((s) => s.id === selected.id)?.avg_pct >= 50
                      ? "#d97706"
                      : "#dc2626",
                bg: "#f8fafc",
                border: "#e2e8f0",
              },
            ].map(({ label, val, color, bg, border }) => (
              <div
                key={label}
                style={{
                  background: bg,
                  border: `1.5px solid ${border}`,
                  borderRadius: 12,
                  padding: "12px 14px",
                  textAlign: "center",
                }}
              >
                <p
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color,
                    margin: "0 0 3px",
                  }}
                >
                  {val}
                </p>
                <p
                  style={{
                    fontSize: 11,
                    color: "#94a3b8",
                    margin: 0,
                    fontWeight: 500,
                  }}
                >
                  {label}
                </p>
              </div>
            ))}
          </div>

          {/* Havola */}
          <div
            style={{
              background: "#eff6ff",
              border: "1.5px solid #bfdbfe",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 16,
            }}
          >
            <p
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#1d4ed8",
                margin: "0 0 8px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              📎 Talabalar uchun havola
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <code
                style={{
                  fontSize: 11,
                  color: "#374151",
                  flex: 1,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {window.location.origin}/survey/{selected.token}
              </code>
              <button
                onClick={() => copyLink(selected.token)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: "none",
                  background: "#1d4ed8",
                  color: "white",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                Nusxa
              </button>
            </div>
          </div>

          {/* AI Tahlil */}
          {selected.ai_result && (
            <div
              style={{
                background: "#f8fafc",
                border: "1.5px solid #e2e8f0",
                borderRadius: 14,
                padding: "16px",
              }}
            >
              <h3
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#0f172a",
                  margin: "0 0 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <BarChart2 size={15} color="#8b5cf6" /> AI Tahlil natijasi
              </h3>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 12,
                  padding: "10px 14px",
                  borderRadius: 10,
                  background:
                    selected.ai_result.overall_sentiment === "positive"
                      ? "#f0fdf4"
                      : selected.ai_result.overall_sentiment === "negative"
                        ? "#fef2f2"
                        : "#fffbeb",
                }}
              >
                <span style={{ fontSize: 22 }}>
                  {selected.ai_result.overall_sentiment === "positive"
                    ? "😊"
                    : selected.ai_result.overall_sentiment === "negative"
                      ? "😟"
                      : "😐"}
                </span>
                <div>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#0f172a",
                      margin: 0,
                    }}
                  >
                    {selected.ai_result.overall_sentiment === "positive"
                      ? "Ijobiy kayfiyat"
                      : selected.ai_result.overall_sentiment === "negative"
                        ? "Salbiy kayfiyat"
                        : "Neytral kayfiyat"}
                  </p>
                  <p style={{ fontSize: 11, color: "#64748b", margin: 0 }}>
                    O'rtacha: {selected.ai_result.avg_rating}/5
                    {selected.ai_result.avg_pct
                      ? ` (${selected.ai_result.avg_pct}%)`
                      : ""}
                  </p>
                </div>
              </div>

              <p
                style={{
                  fontSize: 13,
                  color: "#374151",
                  lineHeight: 1.7,
                  margin: "0 0 12px",
                }}
              >
                {selected.ai_result.summary}
              </p>

              {/* Reyting bar */}
              {selected.ai_result.avg_pct !== undefined && (
                <div style={{ marginBottom: 12 }}>
                  <RatingBar
                    label="Umumiy qoniqish"
                    pct={selected.ai_result.avg_pct}
                    color={
                      selected.ai_result.avg_pct >= 75
                        ? "#10b981"
                        : selected.ai_result.avg_pct >= 50
                          ? "#f59e0b"
                          : "#ef4444"
                    }
                  />
                  {selected.ai_result.avg_pct < 75 && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 12px",
                        borderRadius: 8,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        marginTop: 8,
                      }}
                    >
                      <AlertTriangle size={13} color="#dc2626" />
                      <span
                        style={{
                          fontSize: 11,
                          color: "#dc2626",
                          fontWeight: 600,
                        }}
                      >
                        ⚠️ Qoniqish 75% dan past — W2_SOROVNOMA indikatori (-5%)
                        yozildi
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selected.ai_result.key_issues?.length > 0 && (
                <div
                  style={{
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    borderRadius: 10,
                    padding: "12px 14px",
                    marginBottom: 12,
                  }}
                >
                  <p
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#dc2626",
                      margin: "0 0 8px",
                    }}
                  >
                    ⚠️ Muammolar:
                  </p>
                  {selected.ai_result.key_issues.map((issue, i) => (
                    <p
                      key={i}
                      style={{
                        fontSize: 12,
                        color: "#374151",
                        margin: "0 0 4px",
                      }}
                    >
                      • {issue}
                    </p>
                  ))}
                </div>
              )}

              {selected.ai_result.recommendations?.length > 0 && (
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: 10,
                    padding: "12px 14px",
                  }}
                >
                  <p
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "#059669",
                      margin: "0 0 8px",
                    }}
                  >
                    💡 Tavsiyalar:
                  </p>
                  {selected.ai_result.recommendations.map((r, i) => (
                    <p
                      key={i}
                      style={{
                        fontSize: 12,
                        color: "#374151",
                        margin: "0 0 4px",
                      }}
                    >
                      • {r}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </ModalWrap>
      )}
    </div>
  );
}
