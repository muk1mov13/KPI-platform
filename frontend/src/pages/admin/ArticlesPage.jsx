import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { articlesAPI } from "../../api";
import { LoadingPage } from "../../components/common/UI";
import {
  FileText,
  Check,
  X,
  Clock,
  ExternalLink,
  Brain,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  User,
  Star,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";

/* ─── Status config ──────────────────────────────────────────────── */
const STATUS_CFG = {
  reviewing: {
    label: "Ko'rilmoqda",
    bg: "#fffbeb",
    border: "#fde68a",
    color: "#d97706",
    dot: "#f59e0b",
    icon: Clock,
  },
  accepted: {
    label: "Qabul qilingan",
    bg: "#f0fdf4",
    border: "#bbf7d0",
    color: "#059669",
    dot: "#10b981",
    icon: Check,
  },
  rejected: {
    label: "Rad etilgan",
    bg: "#fef2f2",
    border: "#fecaca",
    color: "#dc2626",
    dot: "#ef4444",
    icon: X,
  },
};
const getSt = (s) => STATUS_CFG[s] || STATUS_CFG.reviewing;

/* ─── AI daraja config ───────────────────────────────────────────── */
const AI_LEVEL_CFG = {
  "Scopus/WoS": {
    bg: "#fdf4ff",
    border: "#e9d5ff",
    color: "#7e22ce",
    score: 100,
    bonus: 15,
    emoji: "🌐",
  },
  OAK: {
    bg: "#eff6ff",
    border: "#bfdbfe",
    color: "#1d4ed8",
    score: 70,
    bonus: 10,
    emoji: "📋",
  },
  Mahalliy: {
    bg: "#f0fdf4",
    border: "#bbf7d0",
    color: "#065f46",
    score: 40,
    bonus: 5,
    emoji: "🏫",
  },
  Aniqlanmagan: {
    bg: "#f8fafc",
    border: "#e2e8f0",
    color: "#64748b",
    score: 0,
    bonus: 0,
    emoji: "❓",
  },
};
const getAI = (lvl) => AI_LEVEL_CFG[lvl] || AI_LEVEL_CFG["Aniqlanmagan"];

/* ─── Status badge ───────────────────────────────────────────────── */
function StatusBadge({ status }) {
  const c = getSt(status);
  const Icon = c.icon;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "4px 11px",
        borderRadius: 20,
        flexShrink: 0,
        background: c.bg,
        border: `1.5px solid ${c.border}`,
        fontSize: 11,
        fontWeight: 700,
        color: c.color,
      }}
    >
      <Icon size={10} /> {c.label}
    </span>
  );
}

/* ─── AI Score Bar ───────────────────────────────────────────────── */
function AIScoreBar({ level, score }) {
  const ai = getAI(level);
  const pct = score ?? ai.score;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          flex: 1,
          height: 6,
          borderRadius: 3,
          background: "#f1f5f9",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            borderRadius: 3,
            width: `${pct}%`,
            background:
              pct >= 80
                ? "#7e22ce"
                : pct >= 60
                  ? "#3b82f6"
                  : pct >= 40
                    ? "#f59e0b"
                    : "#94a3b8",
            transition: "width 0.5s ease",
          }}
        />
      </div>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: ai.color,
          flexShrink: 0,
        }}
      >
        {pct}%
      </span>
    </div>
  );
}

/* ─── Batafsil AI tahlil (qayta ishlatiluvchi) ──────────────────── */
function AIAnalysisDetails({ article }) {
  if (!article?.ai_level) return null
  const ai = getAI(article.ai_level)
  const an = article.ai_analysis || {}
  const score = an.score ?? ai.score
  const bonusPct = LEVEL_OPTIONS.find(o => o.value === article.ai_level)?.pct || 5

  return (
    <div style={{
      padding: "14px 16px", borderRadius: 14,
      background: "linear-gradient(135deg,#fdf4ff,#f5f3ff)",
      border: "1.5px solid #ddd6fe",
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 8,
          background: "linear-gradient(135deg,#6d28d9,#9333ea)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <Brain size={14} color="white" />
        </div>
        <span style={{ fontSize: 13, fontWeight: 800, color: "#6d28d9" }}>
          AI batafsil tahlil
        </span>
        <span style={{
          marginLeft: "auto", padding: "3px 10px", borderRadius: 20,
          background: "#6d28d9", color: "white", fontSize: 11, fontWeight: 700,
        }}>
          {score}/100
        </span>
      </div>

      {/* Tavsiyasi + ishonch + originallik */}
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
        <span style={{
          padding: "4px 12px", borderRadius: 20,
          background: ai.bg, border: `1px solid ${ai.border}`,
          fontSize: 12, fontWeight: 700, color: ai.color,
        }}>
          AI tavsiyasi: {article.ai_level} (+{bonusPct}%)
        </span>
        {an.confidence != null && (
          <span style={{ fontSize: 11, color: "#8b5cf6", fontWeight: 600 }}>
            Ishonch: {Number(an.confidence) > 1 ? an.confidence : Math.round(an.confidence * 100)}%
          </span>
        )}
        {an.novelty && (
          <span style={{
            fontSize: 11, padding: "2px 8px", borderRadius: 12,
            background: "#fef3c7", color: "#92400e", fontWeight: 600,
          }}>
            Originallik: {an.novelty}
          </span>
        )}
      </div>

      <AIScoreBar level={article.ai_level} score={an.score} />

      {/* Summary */}
      {an.summary && (
        <div style={{
          marginTop: 12, padding: "10px 12px", background: "white",
          borderRadius: 10, border: "1px solid #e9d5ff",
        }}>
          <p style={{
            fontSize: 11, fontWeight: 700, color: "#7e22ce",
            margin: "0 0 4px", textTransform: "uppercase", letterSpacing: "0.4px",
          }}>📄 Qisqacha xulosa</p>
          <p style={{ fontSize: 12, color: "#374151", margin: 0, lineHeight: 1.6 }}>
            {an.summary}
          </p>
        </div>
      )}

      {an.journal_type && (
        <p style={{ fontSize: 11, color: "#6b21a8", margin: "10px 0 0" }}>
          <strong>Jurnal turi:</strong> {an.journal_type}
        </p>
      )}

      {an.methodology && (
        <p style={{ fontSize: 11, color: "#6b21a8", margin: "6px 0 0" }}>
          <strong>Metodologiya:</strong> {an.methodology}
        </p>
      )}

      {/* Strengths */}
      {an.strengths?.length > 0 && (
        <div style={{
          marginTop: 10, padding: "8px 12px", borderRadius: 10,
          background: "#f0fdf4", border: "1px solid #bbf7d0",
        }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: "#15803d", margin: "0 0 4px" }}>
            ✅ Kuchli tomonlari
          </p>
          {an.strengths.map((s, i) => (
            <p key={i} style={{ fontSize: 11, color: "#166534", margin: "2px 0", lineHeight: 1.5 }}>
              • {s}
            </p>
          ))}
        </div>
      )}

      {/* Weaknesses */}
      {an.weaknesses?.length > 0 && (
        <div style={{
          marginTop: 8, padding: "8px 12px", borderRadius: 10,
          background: "#fef2f2", border: "1px solid #fecaca",
        }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: "#b91c1c", margin: "0 0 4px" }}>
            ⚠️ Kamchiliklar
          </p>
          {an.weaknesses.map((w, i) => (
            <p key={i} style={{ fontSize: 11, color: "#991b1b", margin: "2px 0", lineHeight: 1.5 }}>
              • {w}
            </p>
          ))}
        </div>
      )}

      {/* Recommendations */}
      {an.recommendations?.length > 0 && (
        <div style={{
          marginTop: 8, padding: "8px 12px", borderRadius: 10,
          background: "#eff6ff", border: "1px solid #bfdbfe",
        }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: "#1d4ed8", margin: "0 0 4px" }}>
            💡 Tavsiyalar
          </p>
          {an.recommendations.map((r, i) => (
            <p key={i} style={{ fontSize: 11, color: "#1e40af", margin: "2px 0", lineHeight: 1.5 }}>
              • {r}
            </p>
          ))}
        </div>
      )}

      {/* Admin hint */}
      {an.admin_hint && (
        <div style={{
          marginTop: 10, padding: "10px 12px", borderRadius: 10,
          background: "#fffbeb", border: "1.5px dashed #fbbf24",
        }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: "#b45309", margin: "0 0 3px" }}>
            🎯 Admin uchun maslahat
          </p>
          <p style={{ fontSize: 12, color: "#78350f", margin: 0, lineHeight: 1.6 }}>
            {an.admin_hint}
          </p>
        </div>
      )}

      {/* Reasons (fallback rule-based holatlarda mavjud) */}
      {an.reasons?.length > 0 && (
        <div style={{ marginTop: 8 }}>
          {an.reasons.map((r, i) => (
            <p key={i} style={{ fontSize: 10, color: "#8b5cf6", margin: "2px 0", fontStyle: "italic" }}>
              · {r}
            </p>
          ))}
        </div>
      )}

      {an.ai_powered === false && (
        <p style={{ fontSize: 10, color: "#94a3b8", margin: "10px 0 0", fontStyle: "italic" }}>
          ℹ️ Bu tahlil avtomatik qoidalar asosida (AI vaqtincha mavjud emas)
        </p>
      )}
    </div>
  )
}

/* ─── Modal ─────────────────────────────────────────────────────── */
function ModalWrap({ open, onClose, children }) {
  if (!open) return null;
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
          maxWidth: 540,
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

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
const LEVEL_OPTIONS = [
  { value: "Mahalliy", label: "Mahalliy", pct: 5, emoji: "🏫" },
  { value: "OAK", label: "OAK", pct: 10, emoji: "📋" },
  { value: "Scopus/WoS", label: "Scopus/WoS", pct: 15, emoji: "🌐" },
];

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [chosenLevel, setChosenLevel] = useState("Mahalliy");
  const [expanded, setExpanded] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterLevel, setFilterLevel] = useState("all");
  const [focused, setFocused] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await articlesAPI.getAll();
      setArticles(r?.data?.data || []);
    } catch {
      toast.error("Yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const openReview = (art) => {
    setSelected(art);
    setReviewNote(art.review_note || "");
    setChosenLevel(
      art.ai_level && LEVEL_OPTIONS.find((o) => o.value === art.ai_level)
        ? art.ai_level
        : "Mahalliy",
    );
  };

  const review = async (status) => {
    if (!selected) return;
    if (status === "rejected" && !reviewNote.trim()) {
      toast.error("Rad etish uchun sabab majburiy");
      return;
    }
    setSaving(true);
    try {
      const payload = { status, review_note: reviewNote };
      if (status === "accepted") payload.level = chosenLevel;
      await articlesAPI.review(selected.id, payload);
      const pct = LEVEL_OPTIONS.find((o) => o.value === chosenLevel)?.pct || 5;
      toast.success(
        status === "accepted"
          ? `✓ Qabul qilindi · +${pct}% KPI yozildi`
          : "✗ Rad etildi",
      );
      setSelected(null);
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Xato");
    } finally {
      setSaving(false);
    }
  };

  /* Filtering */
  const filtered = articles?.filter((a) => {
    const matchSearch =
      !search ||
      a.title?.toLowerCase().includes(search.toLowerCase()) ||
      a.professor_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    const matchLevel = filterLevel === "all" || a.ai_level === filterLevel;
    return matchSearch && matchStatus && matchLevel;
  });

  const allLevels = [
    ...new Set(articles.map((a) => a.ai_level).filter(Boolean)),
  ];

  const stats = {
    total: articles.length,
    reviewing: articles?.filter((a) => a.status === "reviewing").length,
    accepted: articles?.filter((a) => a.status === "accepted").length,
    rejected: articles?.filter((a) => a.status === "rejected").length,
  };

  if (loading) return <LoadingPage />;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 20,
        paddingBottom: 32,
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          background:
            "linear-gradient(130deg,#0f172a 0%,#4c1d95 55%,#7c3aed 100%)",
          borderRadius: 24,
          padding: "22px 28px",
          border: "1px solid rgba(196,181,253,0.35)",
          boxShadow: "0 20px 48px rgba(109,40,217,0.3)",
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
            <FileText size={24} color="white" />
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
                color: "#ede9fe",
                marginBottom: 8,
              }}
            >
              <Sparkles size={12} />
              Premium Articles
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "white",
                margin: 0,
              }}
            >
              Maqolalar
            </h1>
            <p
              style={{
                fontSize: 13,
                color: "rgba(221,214,254,0.8)",
                margin: 0,
              }}
            >
              O'qituvchilarning ilmiy maqolalari · AI baholash
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div
            style={{
              background: "rgba(251,191,36,0.2)",
              border: "1px solid rgba(251,191,36,0.3)",
              borderRadius: 8,
              padding: "6px 14px",
              fontSize: 12,
              fontWeight: 700,
              color: "#fbbf24",
            }}
          >
            {stats.reviewing} kutilmoqda
          </div>
          <div
            style={{
              background: "rgba(74,222,128,0.2)",
              border: "1px solid rgba(74,222,128,0.3)",
              borderRadius: 8,
              padding: "6px 14px",
              fontSize: 12,
              fontWeight: 700,
              color: "#4ade80",
            }}
          >
            {stats.accepted} qabul
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
          gap: 12,
        }}
      >
        {[
          {
            label: "Jami",
            val: stats.total,
            icon: FileText,
            border: "#bfdbfe",
            grad: "linear-gradient(135deg,#3b82f6,#6366f1)",
            glow: "rgba(59,130,246,0.18)",
          },
          {
            label: "Ko'rilmoqda",
            val: stats.reviewing,
            icon: Clock,
            border: "#fde68a",
            grad: "linear-gradient(135deg,#f59e0b,#f97316)",
            glow: "rgba(245,158,11,0.18)",
          },
          {
            label: "Qabul qilingan",
            val: stats.accepted,
            icon: Check,
            border: "#bbf7d0",
            grad: "linear-gradient(135deg,#10b981,#059669)",
            glow: "rgba(16,185,129,0.18)",
          },
          {
            label: "Rad etilgan",
            val: stats.rejected,
            icon: X,
            border: "#fecaca",
            grad: "linear-gradient(135deg,#ef4444,#dc2626)",
            glow: "rgba(239,68,68,0.18)",
          },
        ].map(({ label, val, icon: Icon, border, grad, glow }, i) => (
          <div
            key={label}
            style={{
              background: "linear-gradient(180deg,#ffffff 0%,#f8fafc 100%)",
              border: `1.5px solid ${border}`,
              borderRadius: 16,
              padding: "16px 18px",
              boxShadow: "0 4px 16px rgba(15,23,42,0.06)",
              display: "flex",
              alignItems: "center",
              gap: 12,
              transition: "transform 0.18s, box-shadow 0.18s",
              animation: `cardEnter 0.4s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms both`,
              position: "relative",
              overflow: "hidden",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = `0 12px 28px ${glow}`;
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
                borderRadius: "16px 16px 0 0",
              }}
            />
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: grad,
                boxShadow: `0 3px 10px ${glow}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon size={17} color="white" />
            </div>
            <div>
              <p
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: 0,
                  lineHeight: 1,
                }}
              >
                {val}
              </p>
              <p
                style={{
                  fontSize: 12,
                  color: "#64748b",
                  margin: "3px 0 0",
                  fontWeight: 500,
                }}
              >
                {label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div
        style={{
          background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
          borderRadius: 18,
          border: "1.5px solid #eef2ff",
          padding: "16px 20px",
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
          boxShadow: "0 10px 26px rgba(15,23,42,0.06)",
        }}
      >
        {/* Search */}
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <Search
            size={14}
            color="#94a3b8"
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Sarlavha yoki muallif bo'yicha qidirish..."
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "10px 14px 10px 34px",
              borderRadius: 10,
              fontSize: 13,
              background: "white",
              color: "#0f172a",
              border: `1.5px solid ${focused ? "#a5b4fc" : "#e5e7eb"}`,
              outline: "none",
              transition: "border-color 0.2s",
            }}
          />
        </div>

        {/* Status filter */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { key: "all", label: "Barchasi", count: articles.length },
            { key: "reviewing", label: "Ko'rilmoqda", count: stats.reviewing },
            { key: "accepted", label: "Qabul", count: stats.accepted },
            { key: "rejected", label: "Rad", count: stats.rejected },
          ].map(({ key, label, count }) => (
            <button
              key={key}
              onClick={() => setFilterStatus(key)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "7px 14px",
                borderRadius: 10,
                cursor: "pointer",
                background: filterStatus === key ? "#f5f3ff" : "#f8fafc",
                border: `1.5px solid ${filterStatus === key ? "#ddd6fe" : "#f1f5f9"}`,
                color: filterStatus === key ? "#5b21b6" : "#64748b",
                fontSize: 12,
                fontWeight: filterStatus === key ? 700 : 500,
                transition: "all 0.15s",
              }}
            >
              {label}
              <span
                style={{
                  padding: "0 5px",
                  borderRadius: 8,
                  fontSize: 10,
                  fontWeight: 700,
                  background: filterStatus === key ? "#ddd6fe" : "#e2e8f0",
                  color: filterStatus === key ? "#5b21b6" : "#94a3b8",
                }}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* AI level filter */}
        {allLevels.length > 0 && (
          <div style={{ position: "relative" }}>
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value)}
              style={{
                padding: "8px 32px 8px 12px",
                borderRadius: 10,
                border: "1.5px solid #e5e7eb",
                background: filterLevel !== "all" ? "#f5f3ff" : "white",
                color: filterLevel !== "all" ? "#5b21b6" : "#64748b",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                outline: "none",
                appearance: "none",
              }}
            >
              <option value="all">🤖 Barcha darajalar</option>
              {allLevels.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <Filter
              size={12}
              color="#94a3b8"
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                pointerEvents: "none",
              }}
            />
          </div>
        )}

        {/* Reset */}
        {(search || filterStatus !== "all" || filterLevel !== "all") && (
          <button
            onClick={() => {
              setSearch("");
              setFilterStatus("all");
              setFilterLevel("all");
            }}
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: "1.5px solid #fecaca",
              background: "#fef2f2",
              color: "#dc2626",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ✕ Tozalash
          </button>
        )}
      </div>

      {/* ── Maqolalar ro'yxati ── */}
      <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: -8 }}>
        {filtered.length} ta natija (jami {articles.length})
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
            borderRadius: 22,
            padding: "60px",
            border: "1.5px solid #eef2ff",
            textAlign: "center",
            boxShadow: "0 12px 30px rgba(15,23,42,0.06)",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#fdf4ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <FileText size={28} color="#8b5cf6" />
          </div>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "#374151",
              margin: "0 0 6px",
            }}
          >
            Maqola topilmadi
          </p>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
            Filtrni o'zgartiring yoki qidiruv so'zini tekshiring
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((art) => {
            const st = getSt(art.status);
            const ai = getAI(art.ai_level);
            const isExp = expanded === art.id;
            const aiScore = art.ai_analysis?.score ?? ai.score;

            return (
              <div
                key={art.id}
                style={{
                  background: "white",
                  borderRadius: 18,
                  border: `1.5px solid ${art.status === "reviewing" ? "#fde68a" : "#f1f5f9"}`,
                  padding: "16px 20px",
                  overflow: "hidden",
                  boxShadow:
                    art.status === "reviewing"
                      ? "0 2px 10px rgba(245,158,11,0.08)"
                      : "0 1px 4px rgba(0,0,0,0.04)",
                  transition: "border-color 0.15s, box-shadow 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#ddd6fe";
                  e.currentTarget.style.boxShadow =
                    "0 4px 16px rgba(139,92,246,0.1)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor =
                    art.status === "reviewing" ? "#fde68a" : "#f1f5f9";
                  e.currentTarget.style.boxShadow =
                    art.status === "reviewing"
                      ? "0 2px 10px rgba(245,158,11,0.08)"
                      : "0 1px 4px rgba(0,0,0,0.04)";
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "flex-start", gap: 14 }}
                >
                  {/* Icon */}
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      flexShrink: 0,
                      background: "linear-gradient(135deg,#6d28d9,#9333ea)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 4px 10px rgba(109,40,217,0.2)",
                    }}
                  >
                    <FileText size={20} color="white" />
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Title row */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 12,
                        marginBottom: 6,
                      }}
                    >
                      <p
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: "#0f172a",
                          margin: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          flex: 1,
                        }}
                      >
                        {art.title}
                      </p>
                      <StatusBadge status={art.status} />
                    </div>

                    {/* Author */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 10,
                      }}
                    >
                      <User size={12} color="#94a3b8" />
                      <span
                        style={{
                          fontSize: 12,
                          color: "#6366f1",
                          fontWeight: 600,
                        }}
                      >
                        {art.professor_name}
                      </span>
                    </div>

                    {/* AI Level chip + Score bar */}
                    {art.ai_level && (
                      <div style={{ marginBottom: 8 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            marginBottom: 6,
                          }}
                        >
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 10px",
                              borderRadius: 20,
                              background: ai.bg,
                              border: `1px solid ${ai.border}`,
                              fontSize: 11,
                              fontWeight: 700,
                              color: ai.color,
                            }}
                          >
                            {ai.emoji} {art.ai_level}
                          </span>
                          {/* KPI foiz badge */}
                          {(art.kpi_bonus_pct || ai.bonus) > 0 && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "3px 10px",
                                borderRadius: 20,
                                background: ai.bg,
                                border: `1px solid ${ai.border}`,
                                fontSize: 11,
                                fontWeight: 800,
                                color: ai.color,
                              }}
                            >
                              📈 +{art.kpi_bonus_pct || ai.bonus}% KPI
                            </span>
                          )}
                          {art.article_url && (
                            <a
                              href={art.article_url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "3px 10px",
                                borderRadius: 20,
                                background: "#f8fafc",
                                border: "1px solid #f1f5f9",
                                fontSize: 11,
                                color: "#64748b",
                                textDecoration: "none",
                                fontWeight: 500,
                              }}
                            >
                              <ExternalLink size={10} /> Havola
                            </a>
                          )}
                        </div>
                        <AIScoreBar level={art.ai_level} score={aiScore} />
                      </div>
                    )}

                    {/* Bottom row: AI expand + review button */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginTop: 4,
                      }}
                    >
                      {art.ai_analysis && (
                        <button
                          onClick={() => setExpanded(isExp ? null : art.id)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            background: isExp ? "#f5f3ff" : "none",
                            border: isExp ? "1px solid #ddd6fe" : "none",
                            borderRadius: 8,
                            cursor: "pointer",
                            fontSize: 12,
                            color: "#6366f1",
                            fontWeight: 600,
                            padding: isExp ? "4px 10px" : "4px 0",
                            transition: "all 0.15s",
                          }}
                        >
                          <Brain size={12} />
                          {isExp ? "AI tahlilni yopish" : "AI batafsil tahlil"}{" "}
                          {isExp ? (
                            <ChevronUp size={12} />
                          ) : (
                            <ChevronDown size={12} />
                          )}
                        </button>
                      )}
                      {art.status === "reviewing" && (
                        <button
                          onClick={() => openReview(art)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "6px 14px",
                            borderRadius: 10,
                            border: "none",
                            cursor: "pointer",
                            background:
                              "linear-gradient(135deg,#6d28d9,#7c3aed)",
                            color: "white",
                            fontSize: 12,
                            fontWeight: 700,
                            boxShadow: "0 2px 8px rgba(109,40,217,0.25)",
                          }}
                        >
                          Ko'rib chiqish →
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* AI Analysis panel — batafsil */}
                {isExp && art.ai_analysis && (
                  <div style={{ marginTop: 16 }}>
                    <AIAnalysisDetails article={art} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ═══ Review modal ════════════════════════════════════════════ */}
      <ModalWrap open={!!selected} onClose={() => setSelected(null)}>
        {selected && (
          <>
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: "linear-gradient(135deg,#6d28d9,#9333ea)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 12px rgba(109,40,217,0.3)",
                    flexShrink: 0,
                  }}
                >
                  <FileText size={22} color="white" />
                </div>
                <div>
                  <h2
                    style={{
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#0f172a",
                      margin: "0 0 4px",
                    }}
                  >
                    Maqolani ko'rib chiqish
                  </h2>
                  <StatusBadge status={selected.status} />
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
            <div
              style={{ height: 1, background: "#f1f5f9", marginBottom: 20 }}
            />

            {/* Maqola info */}
            <div style={{ marginBottom: 18 }}>
              <p
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: "#0f172a",
                  margin: "0 0 6px",
                  lineHeight: 1.5,
                }}
              >
                {selected.title}
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 14,
                }}
              >
                <User size={13} color="#6366f1" />
                <span
                  style={{ fontSize: 13, color: "#6366f1", fontWeight: 600 }}
                >
                  {selected.professor_name}
                </span>
              </div>

              {/* AI Analysis card — batafsil (qayta ishlatiluvchi komponent) */}
              {selected.ai_level && (
                <div style={{ marginBottom: 14 }}>
                  <AIAnalysisDetails article={selected} />
                </div>
              )}

              {selected.article_url && (
                <a
                  href={selected.article_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    borderRadius: 10,
                    background: "#eff6ff",
                    border: "1px solid #bfdbfe",
                    fontSize: 12,
                    color: "#1d4ed8",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <ExternalLink size={13} /> Maqola manbasini ko'rish
                </a>
              )}
            </div>

            {/* Daraja tanlash (admin qarori) */}
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 8,
                }}
              >
                KPI darajasini tanlang{" "}
                <span style={{ color: "#ef4444" }}>*</span>
                <span
                  style={{ color: "#94a3b8", fontWeight: 400, marginLeft: 6 }}
                >
                  (AI tavsiyasi: {selected.ai_level || "—"})
                </span>
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3,1fr)",
                  gap: 8,
                }}
              >
                {LEVEL_OPTIONS.map((opt) => {
                  const active = chosenLevel === opt.value;
                  const isAiPick = selected.ai_level === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setChosenLevel(opt.value)}
                      style={{
                        padding: "10px 8px",
                        borderRadius: 12,
                        cursor: "pointer",
                        border: `2px solid ${active ? "#7c3aed" : isAiPick ? "#c4b5fd" : "#e5e7eb"}`,
                        background: active ? "#f5f3ff" : "white",
                        color: active ? "#5b21b6" : "#374151",
                        fontWeight: 700,
                        fontSize: 12,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 3,
                        transition: "all 0.15s",
                      }}
                    >
                      <span style={{ fontSize: 18 }}>{opt.emoji}</span>
                      <span>{opt.label}</span>
                      <span
                        style={{
                          fontSize: 11,
                          color: active ? "#7c3aed" : "#059669",
                          fontWeight: 800,
                        }}
                      >
                        +{opt.pct}%
                      </span>
                      {isAiPick && (
                        <span
                          style={{
                            fontSize: 9,
                            color: "#8b5cf6",
                            fontWeight: 600,
                          }}
                        >
                          AI
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Izoh / Rad etish sababi */}
            <div style={{ marginBottom: 18 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 7,
                }}
              >
                Admin izohi / Rad etish sababi
                <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>
                <span
                  style={{ color: "#94a3b8", fontWeight: 400, marginLeft: 6 }}
                >
                  (Rad etganda majburiy)
                </span>
              </label>
              <textarea
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                rows={3}
                placeholder="Rad etish sababi yoki izoh..."
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontSize: 13,
                  background: "white",
                  color: "#0f172a",
                  resize: "none",
                  border: "1.5px solid #e5e7eb",
                  outline: "none",
                  lineHeight: 1.6,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#a5b4fc")}
                onBlur={(e) => (e.target.style.borderColor = "#e5e7eb")}
              />
            </div>

            {/* Action buttons */}
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => review("accepted")}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: saving
                    ? "#e2e8f0"
                    : "linear-gradient(135deg,#10b981,#059669)",
                  color: saving ? "#94a3b8" : "white",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: saving ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  boxShadow: saving
                    ? "none"
                    : "0 4px 14px rgba(16,185,129,0.3)",
                }}
              >
                <Check size={15} /> Qabul qilish
              </button>
              <button
                onClick={() => review("rejected")}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: saving
                    ? "#e2e8f0"
                    : "linear-gradient(135deg,#ef4444,#dc2626)",
                  color: saving ? "#94a3b8" : "white",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: saving ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  boxShadow: saving ? "none" : "0 4px 14px rgba(239,68,68,0.3)",
                }}
              >
                <X size={15} /> Rad etish
              </button>
            </div>
          </>
        )}
      </ModalWrap>
    </div>
  );
}
