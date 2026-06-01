import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  BookOpen,
  CheckCircle,
  XCircle,
  Clock,
  Brain,
  X,
  Bot,
  Eye,
  ThumbsUp,
  ThumbsDown,
  FileQuestion,
  Loader2,
  Sparkles,
  Users,
  Check,
  ChevronRight,
} from "lucide-react";
import { quizzesAPI } from "../../api";
import { LoadingPage } from "../../components/common/UI";

/* ─── Status konfiguratsiya ──────────────────────────────────────── */
const STATUS_CFG = {
  pending: {
    label: "Kutilmoqda",
    bg: "#fffbeb",
    border: "#fde68a",
    color: "#d97706",
    dot: "#f59e0b",
    icon: Clock,
  },
  approved: {
    label: "Tasdiqlangan",
    bg: "#f0fdf4",
    border: "#bbf7d0",
    color: "#059669",
    dot: "#10b981",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rad etildi",
    bg: "#fef2f2",
    border: "#fecaca",
    color: "#dc2626",
    dot: "#ef4444",
    icon: XCircle,
  },
  solved: {
    label: "Yechildi",
    bg: "#eff6ff",
    border: "#bfdbfe",
    color: "#1d4ed8",
    dot: "#3b82f6",
    icon: BookOpen,
  },
};

function StatusBadge({ status }) {
  const c = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "4px 10px",
        borderRadius: 20,
        background: c.bg,
        border: `1px solid ${c.border}`,
        fontSize: 11,
        fontWeight: 700,
        color: c.color,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: c.dot,
          display: "inline-block",
        }}
      />
      {c.label}
    </span>
  );
}

/* ─── AI sifat ko'rsatgich ──────────────────────────────────────── */
function QualityScore({ score }) {
  if (score == null)
    return <span style={{ fontSize: 11, color: "#cbd5e1" }}>—</span>;
  const color = score >= 70 ? "#059669" : score >= 50 ? "#d97706" : "#dc2626";
  const bg = score >= 70 ? "#f0fdf4" : score >= 50 ? "#fffbeb" : "#fef2f2";
  return (
    <span
      style={{
        padding: "3px 8px",
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 800,
        background: bg,
        color,
      }}
    >
      {score}/100
    </span>
  );
}

/* ─── Modal wrapper ─────────────────────────────────────────────── */
function ModalWrap({ onClose, children }) {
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
          maxWidth: 520,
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

/* ── Violations Modal ───────────────────────────────────────────────── */
function ViolationsModal({ submission, onClose }) {
  const log = submission.violation_log || [];
  const typeLabels = {
    tab_switch: { icon: "🔀", label: "Tab almashtirish" },
    copy_attempt: { icon: "📋", label: "Nusxalash urinishi" },
  };

  return (
    <ModalWrap onClose={onClose}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 18,
        }}
      >
        <div>
          <h2
            style={{
              fontSize: 16,
              fontWeight: 800,
              color: "#0f172a",
              margin: "0 0 2px",
            }}
          >
            🔒 Proctoring Hisoboti
          </h2>
          <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
            {submission.teacher_name}
          </p>
        </div>
        <button
          onClick={onClose}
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: submission.violations_count > 0 ? "#fef2f2" : "#f0fdf4",
            border: `1.5px solid ${submission.violations_count > 0 ? "#fecaca" : "#bbf7d0"}`,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#64748b",
              marginBottom: 4,
            }}
          >
            JAMI BUZILISH
          </div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 900,
              color: submission.violations_count > 0 ? "#dc2626" : "#16a34a",
            }}
          >
            {submission.violations_count}
          </div>
        </div>
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: submission.auto_submitted ? "#fef2f2" : "#f0fdf4",
            border: `1.5px solid ${submission.auto_submitted ? "#fecaca" : "#bbf7d0"}`,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#64748b",
              marginBottom: 4,
            }}
          >
            AVTOMATIK
          </div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 800,
              color: submission.auto_submitted ? "#dc2626" : "#16a34a",
              marginTop: 6,
            }}
          >
            {submission.auto_submitted ? "🚨 Ha" : "✅ Yo'q"}
          </div>
        </div>
      </div>

      {log.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "24px",
            color: "#94a3b8",
            fontSize: 13,
          }}
        >
          ✅ Buzilishlar qayd etilmagan
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: "#374151",
              marginBottom: 4,
            }}
          >
            Buzilishlar ro'yxati:
          </div>
          {log.map((v, i) => {
            const meta = typeLabels[v.type] || { icon: "❓", label: v.type };
            const time = v.timestamp
              ? new Date(v.timestamp).toLocaleTimeString()
              : "—";
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "9px 12px",
                  borderRadius: 10,
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                }}
              >
                <span style={{ fontSize: 16, flexShrink: 0 }}>{meta.icon}</span>
                <span
                  style={{
                    flex: 1,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#7f1d1d",
                  }}
                >
                  {meta.label}
                </span>
                <span style={{ fontSize: 11, color: "#94a3b8", flexShrink: 0 }}>
                  {time}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </ModalWrap>
  );
}

/* ─── Filter tab ─────────────────────────────────────────────────── */
function FilterTab({ label, count, active, color, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "9px 16px",
        borderRadius: 10,
        cursor: "pointer",
        background: active ? color.bg : "white",
        border: `1.5px solid ${active ? color.border : "#e5e7eb"}`,
        color: active ? color.text : "#64748b",
        fontSize: 13,
        fontWeight: active ? 700 : 500,
        transition: "all 0.15s",
        boxShadow: active ? `0 2px 8px ${color.shadow}` : "none",
      }}
    >
      {label}
      <span
        style={{
          padding: "1px 7px",
          borderRadius: 10,
          fontSize: 11,
          fontWeight: 700,
          background: active ? color.badgeBg : "#f1f5f9",
          color: active ? color.badgeText : "#94a3b8",
        }}
      >
        {count}
      </span>
    </button>
  );
}

const TAB_COLORS = {
  all: {
    bg: "#f5f3ff",
    border: "#ddd6fe",
    text: "#5b21b6",
    shadow: "rgba(139,92,246,0.2)",
    badgeBg: "#ddd6fe",
    badgeText: "#5b21b6",
  },
  pending: {
    bg: "#fffbeb",
    border: "#fde68a",
    text: "#92400e",
    shadow: "rgba(245,158,11,0.2)",
    badgeBg: "#fde68a",
    badgeText: "#92400e",
  },
  approved: {
    bg: "#f0fdf4",
    border: "#bbf7d0",
    text: "#065f46",
    shadow: "rgba(16,185,129,0.2)",
    badgeBg: "#bbf7d0",
    badgeText: "#065f46",
  },
  rejected: {
    bg: "#fef2f2",
    border: "#fecaca",
    text: "#991b1b",
    shadow: "rgba(239,68,68,0.2)",
    badgeBg: "#fecaca",
    badgeText: "#991b1b",
  },
  solved: {
    bg: "#eff6ff",
    border: "#bfdbfe",
    text: "#1e40af",
    shadow: "rgba(59,130,246,0.2)",
    badgeBg: "#bfdbfe",
    badgeText: "#1e40af",
  },
};

/* ─── Asosiy sahifa ─────────────────────────────────────────────── */
export default function QuizzesAdminPage() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [aiChecking, setAiChecking] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [violationsModal, setViolationsModal] = useState(null);

  // Modal ochilganda topshiriqlarni yuklash (faqat tasdiqlangan / yechilgan testlar uchun)
  useEffect(() => {
    if (!selected) {
      setSubmissions([]);
      return;
    }
    if (selected.status !== "approved" && selected.status !== "solved") {
      setSubmissions([]);
      return;
    }
    let cancelled = false;
    setSubsLoading(true);
    quizzesAPI
      .submissions(selected.id)
      .then((r) => {
        if (!cancelled) setSubmissions(r.data?.data || []);
      })
      .catch(() => {
        if (!cancelled) setSubmissions([]);
      })
      .finally(() => {
        if (!cancelled) setSubsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id, selected?.status]);

  const openSubmission = async (sid) => {
    if (!selected) return;
    setDetailLoading(true);
    try {
      const r = await quizzesAPI.submissionDetail(selected.id, sid);
      setDetail(r.data?.data || null);
    } catch {
      toast.error("Topshiriqni yuklab bo'lmadi");
    } finally {
      setDetailLoading(false);
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const r = await quizzesAPI.list();
      setQuizzes(r.data.data || []);
    } catch {
      toast.error("Yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const aiCheck = async (id) => {
    setAiChecking(true);
    try {
      const r = await quizzesAPI.aiCheck(id);
      toast.success(
        r.data.auto_rejected
          ? "⚠️ AI test sifatini past deb baholadi — test yopildi (foiz o'qituvchi yechgandan keyin hisoblanadi)"
          : "✅ AI tahlil tayyor",
      );
      setSelected((prev) =>
        prev ? { ...prev, ai_quality: r.data.data } : null,
      );
      load();
    } catch {
      toast.error("AI tekshiruvi xatosi");
    } finally {
      setAiChecking(false);
    }
  };

  const review = async (id, action) => {
    try {
      await quizzesAPI.review(id, { action, note: rejectNote });
      toast.success(action === "approve" ? "✅ Tasdiqlandi" : "❌ Rad etildi");
      setSelected(null);
      setRejectNote("");
      setShowReject(false);
      load();
    } catch {
      toast.error("Xato");
    }
  };

  const count = (status) =>
    status === "all"
      ? quizzes.length
      : quizzes.filter((q) => q.status === status).length;
  const filtered =
    filter === "all" ? quizzes : quizzes.filter((q) => q.status === filter);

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
            "linear-gradient(130deg,#0f172a 0%,#1e3a8a 55%,#2563eb 100%)",
          borderRadius: 24,
          padding: "22px 28px",
          border: "1px solid rgba(147,197,253,0.35)",
          boxShadow: "0 20px 48px rgba(30,64,175,0.32)",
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
            <BookOpen size={24} color="white" />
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
                color: "#dbeafe",
                marginBottom: 8,
              }}
            >
              <Sparkles size={12} />
              Premium Quizzes
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "white",
                margin: 0,
              }}
            >
              Testlar Boshqaruvi
            </h1>
            <p
              style={{
                fontSize: 13,
                color: "rgba(191,219,254,0.8)",
                margin: 0,
              }}
            >
              O'qituvchilar yuklagan testlarni ko'rib chiqish
            </p>
          </div>
        </div>
        {/* Summary badges */}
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
            {count("pending")} kutilmoqda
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
            {count("approved")} tasdiqlangan
          </div>
        </div>
      </div>

      {/* ── Filter tabs ── */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          ["all", "Barchasi"],
          ["pending", "Kutilmoqda"],
          ["approved", "Tasdiqlangan"],
          ["rejected", "Rad etildi"],
          ["solved", "Yechildi"],
        ].map(([val, label]) => (
          <FilterTab
            key={val}
            label={label}
            count={count(val)}
            active={filter === val}
            color={TAB_COLORS[val]}
            onClick={() => setFilter(val)}
          />
        ))}
      </div>

      {/* ── Jadval ── */}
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
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8fafc",
                  borderBottom: "2px solid #e2e8f0",
                }}
              >
                {[
                  "O'qituvchi",
                  "Fan",
                  "Test nomi",
                  "Savollar",
                  "Holat",
                  "AI sifat",
                  "Amallar",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "13px 16px",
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
                    colSpan={7}
                    style={{ padding: "56px", textAlign: "center" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          width: 56,
                          height: 56,
                          borderRadius: 14,
                          background: "#f1f5f9",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <FileQuestion size={26} color="#94a3b8" />
                      </div>
                      <p
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: "#64748b",
                          margin: 0,
                        }}
                      >
                        Testlar yo'q
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {filtered.map((q, idx) => (
                <tr
                  key={q.id}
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
                      padding: "12px 16px",
                      fontWeight: 600,
                      color: "#0f172a",
                      maxWidth: 150,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {q.teacher_name || "—"}
                  </td>
                  <td
                    style={{
                      padding: "12px 16px",
                      color: "#64748b",
                      maxWidth: 120,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {q.subject}
                  </td>
                  <td
                    style={{
                      padding: "12px 16px",
                      color: "#374151",
                      maxWidth: 190,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {q.title}
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "center" }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#374151",
                      }}
                    >
                      <FileQuestion size={13} color="#94a3b8" />
                      {q.question_count}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <StatusBadge status={q.status} />
                  </td>
                  <td style={{ padding: "12px 16px", textAlign: "center" }}>
                    <QualityScore
                      score={q.ai_quality?.score || q.ai_quality?.quality_score}
                    />
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => setSelected(q)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "5px 10px",
                          borderRadius: 7,
                          border: "1.5px solid #bfdbfe",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Eye size={11} /> Ko'rish
                      </button>
                      {q.status === "pending" && (
                        <>
                          <button
                            onClick={() => aiCheck(q.id)}
                            disabled={aiChecking}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 10px",
                              borderRadius: 7,
                              border: "1.5px solid #ddd6fe",
                              background: "#f5f3ff",
                              color: "#6d28d9",
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: aiChecking ? "not-allowed" : "pointer",
                              opacity: aiChecking ? 0.6 : 1,
                            }}
                          >
                            <Bot size={11} /> AI
                          </button>
                          <button
                            onClick={() => review(q.id, "approve")}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 10px",
                              borderRadius: 7,
                              border: "1.5px solid #bbf7d0",
                              background: "#f0fdf4",
                              color: "#059669",
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <ThumbsUp size={11} />
                          </button>
                          <button
                            onClick={() => {
                              setSelected({ ...q, showReject: true });
                              setShowReject(true);
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "5px 10px",
                              borderRadius: 7,
                              border: "1.5px solid #fecaca",
                              background: "#fef2f2",
                              color: "#dc2626",
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <ThumbsDown size={11} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══ Detail modal ════════════════════════════════════════ */}
      {selected && (
        <ModalWrap
          onClose={() => {
            setSelected(null);
            setRejectNote("");
            setShowReject(false);
          }}
        >
          {/* Modal header */}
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
                  background: "linear-gradient(135deg,#1e40af,#6366f1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 4px 12px rgba(99,102,241,0.3)",
                }}
              >
                <BookOpen size={22} color="white" />
              </div>
              <div>
                <h2
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: "#0f172a",
                    margin: "0 0 4px",
                    maxWidth: 340,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {selected.title}
                </h2>
                <StatusBadge status={selected.status} />
              </div>
            </div>
            <button
              onClick={() => {
                setSelected(null);
                setRejectNote("");
                setShowReject(false);
              }}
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

          {/* Info grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
              marginBottom: 18,
            }}
          >
            {[
              { label: "O'qituvchi", val: selected.teacher_name },
              { label: "Savollar", val: `${selected.question_count} ta` },
              { label: "Fan", val: selected.subject },
              { label: "Davr", val: `${selected.month}/${selected.year}` },
            ].map(({ label, val }) => (
              <div
                key={label}
                style={{
                  background: "#f8fafc",
                  border: "1px solid #f1f5f9",
                  borderRadius: 12,
                  padding: "12px 14px",
                }}
              >
                <p
                  style={{
                    fontSize: 10,
                    color: "#94a3b8",
                    margin: "0 0 4px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#0f172a",
                    margin: 0,
                  }}
                >
                  {val || "—"}
                </p>
              </div>
            ))}
          </div>

          {/* AI sifat tahlili */}
          {selected.ai_quality ? (
            <div
              style={{
                background: "linear-gradient(135deg,#f5f3ff,#faf5ff)",
                border: "1.5px solid #ddd6fe",
                borderRadius: 14,
                padding: "16px",
                marginBottom: 16,
              }}
            >
              <h3
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#5b21b6",
                  margin: "0 0 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Brain size={15} color="#8b5cf6" /> AI Sifat Tahlili
              </h3>
              {/* Score bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    flex: 1,
                    height: 10,
                    background: "#f1f5f9",
                    borderRadius: 5,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${selected.ai_quality.quality_score}%`,
                      background:
                        selected.ai_quality.quality_score >= 70
                          ? "linear-gradient(90deg,#10b981,#059669)"
                          : selected.ai_quality.quality_score >= 50
                            ? "linear-gradient(90deg,#f59e0b,#d97706)"
                            : "linear-gradient(90deg,#ef4444,#dc2626)",
                      borderRadius: 5,
                      transition: "width 0.6s ease",
                    }}
                  />
                </div>
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color:
                      selected.ai_quality.quality_score >= 70
                        ? "#059669"
                        : selected.ai_quality.quality_score >= 50
                          ? "#d97706"
                          : "#dc2626",
                    minWidth: 55,
                    textAlign: "right",
                  }}
                >
                  {selected.ai_quality.quality_score}/100
                </span>
              </div>
              <p
                style={{
                  fontSize: 13,
                  color: "#374151",
                  lineHeight: 1.7,
                  margin: "0 0 10px",
                }}
              >
                {selected.ai_quality.summary}
              </p>
              {selected.ai_quality.issues?.length > 0 && (
                <div
                  style={{
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    borderRadius: 10,
                    padding: "10px 14px",
                  }}
                >
                  {selected.ai_quality.issues.map((issue, i) => (
                    <p
                      key={i}
                      style={{
                        fontSize: 12,
                        color: "#dc2626",
                        margin: i === 0 ? 0 : "4px 0 0",
                      }}
                    >
                      ⚠️ {issue}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            selected.status === "pending" && (
              <button
                onClick={() => aiCheck(selected.id)}
                disabled={aiChecking}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: aiChecking
                    ? "#e2e8f0"
                    : "linear-gradient(135deg,#7c3aed,#8b5cf6)",
                  color: aiChecking ? "#94a3b8" : "white",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: aiChecking ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  marginBottom: 16,
                  boxShadow: aiChecking
                    ? "none"
                    : "0 4px 14px rgba(124,58,237,0.3)",
                }}
              >
                {aiChecking ? (
                  <Loader2
                    size={16}
                    style={{ animation: "spin 0.7s linear infinite" }}
                  />
                ) : (
                  <Brain size={16} />
                )}
                {aiChecking ? "AI tekshiryapti..." : "🤖 AI bilan tekshirish"}
              </button>
            )
          )}

          {/* ── O'qituvchilarning yechgan testlari ── */}
          {(selected.status === "approved" || selected.status === "solved") && (
            <div style={{ marginBottom: 16 }}>
              <h3
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#1e40af",
                  margin: "0 0 10px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Users size={15} color="#3b82f6" />
                Yechgan o'qituvchilar
                {submissions.length > 0 && (
                  <span
                    style={{
                      padding: "1px 8px",
                      borderRadius: 10,
                      background: "#dbeafe",
                      color: "#1e40af",
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {submissions.length}
                  </span>
                )}
              </h3>
              {subsLoading ? (
                <div
                  style={{
                    padding: "14px",
                    textAlign: "center",
                    color: "#94a3b8",
                    fontSize: 12,
                  }}
                >
                  <Loader2
                    size={14}
                    style={{
                      animation: "spin 0.7s linear infinite",
                      verticalAlign: "middle",
                    }}
                  />{" "}
                  Yuklanmoqda...
                </div>
              ) : submissions.length === 0 ? (
                <div
                  style={{
                    padding: "14px",
                    textAlign: "center",
                    color: "#94a3b8",
                    fontSize: 12,
                    background: "#f8fafc",
                    border: "1px dashed #e2e8f0",
                    borderRadius: 10,
                  }}
                >
                  Hozircha hech kim yechmagan
                </div>
              ) : (
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  {submissions.map((s) => {
                    const ok = s.passed;
                    return (
                      <button
                        key={s.id}
                        onClick={() => openSubmission(s.id)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "10px 14px",
                          borderRadius: 10,
                          cursor: "pointer",
                          background: "white",
                          border: `1.5px solid ${ok ? "#bbf7d0" : "#fecaca"}`,
                          transition: "background 0.15s",
                          textAlign: "left",
                        }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = "#f8fafc")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = "white")
                        }
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            flexShrink: 0,
                            background: ok ? "#dcfce7" : "#fee2e2",
                            color: ok ? "#16a34a" : "#dc2626",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 13,
                            fontWeight: 800,
                          }}
                        >
                          {ok ? <Check size={15} /> : <X size={15} />}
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
                            {s.teacher_name || "—"}
                          </p>
                          <p
                            style={{
                              fontSize: 11,
                              color: "#94a3b8",
                              margin: "2px 0 0",
                            }}
                          >
                            {s.submitted_at
                              ? new Date(s.submitted_at).toLocaleString()
                              : ""}
                          </p>
                        </div>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 800,
                            color: ok ? "#16a34a" : "#dc2626",
                            padding: "4px 10px",
                            borderRadius: 8,
                            background: ok ? "#f0fdf4" : "#fef2f2",
                            border: `1px solid ${ok ? "#bbf7d0" : "#fecaca"}`,
                          }}
                        >
                          {Number(s.score_pct).toFixed(0)}%
                        </div>
                        {s.violations_count > 0 && (
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setViolationsModal(s);
                            }}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              padding: "3px 8px",
                              borderRadius: 8,
                              background: s.auto_submitted
                                ? "#fef2f2"
                                : "#fffbeb",
                              border: `1px solid ${s.auto_submitted ? "#fecaca" : "#fde68a"}`,
                              color: s.auto_submitted ? "#dc2626" : "#d97706",
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {s.auto_submitted ? "🚨" : "⚠️"}{" "}
                            {s.violations_count}
                          </span>
                        )}
                        <ChevronRight size={14} color="#94a3b8" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Rad etish sababi */}
          {selected.status === "pending" && showReject && (
            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#dc2626",
                  marginBottom: 7,
                }}
              >
                ⚠️ Rad etish sababi:
              </label>
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                rows={3}
                placeholder="Rad etish sababini yozing..."
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontSize: 13,
                  background: "white",
                  color: "#0f172a",
                  resize: "none",
                  border: "1.5px solid #fecaca",
                  outline: "none",
                  lineHeight: 1.6,
                }}
                onFocus={(e) => (e.target.style.borderColor = "#f87171")}
                onBlur={(e) => (e.target.style.borderColor = "#fecaca")}
              />
            </div>
          )}

          {/* Action buttons */}
          {selected.status === "pending" && (
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => review(selected.id, "approve")}
                style={{
                  flex: 1,
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: "linear-gradient(135deg,#10b981,#059669)",
                  color: "white",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  boxShadow: "0 4px 14px rgba(16,185,129,0.3)",
                }}
              >
                <CheckCircle size={16} /> Tasdiqlash
              </button>
              <button
                onClick={() =>
                  showReject
                    ? review(selected.id, "reject")
                    : setShowReject(true)
                }
                style={{
                  flex: 1,
                  padding: "13px",
                  borderRadius: 12,
                  border: "none",
                  background: showReject
                    ? "linear-gradient(135deg,#ef4444,#dc2626)"
                    : "#fef2f2",
                  color: showReject ? "white" : "#dc2626",
                  ...(showReject ? {} : { border: "1.5px solid #fecaca" }),
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  boxShadow: showReject
                    ? "0 4px 14px rgba(239,68,68,0.3)"
                    : "none",
                }}
              >
                <XCircle size={16} />{" "}
                {showReject ? "Rad etishni tasdiqlash" : "Rad etish"}
              </button>
            </div>
          )}
        </ModalWrap>
      )}

      {/* ═══ Submission detail modal (savol-javob batafsil) ═══ */}
      {detail && (
        <ModalWrap onClose={() => setDetail(null)}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: "0 0 4px",
                }}
              >
                {detail.teacher_name} — Test natijasi
              </h2>
              <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                {detail.quiz_title} · {detail.subject}
              </p>
            </div>
            <button
              onClick={() => setDetail(null)}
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

          {/* Umumiy ko'rsatgich */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "14px 16px",
              borderRadius: 14,
              marginBottom: 16,
              background: detail.passed
                ? "linear-gradient(135deg,#f0fdf4,#dcfce7)"
                : "linear-gradient(135deg,#fef2f2,#fee2e2)",
              border: `1.5px solid ${detail.passed ? "#bbf7d0" : "#fecaca"}`,
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                background: detail.passed ? "#16a34a" : "#dc2626",
                color: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
                fontWeight: 900,
              }}
            >
              {Number(detail.score_pct).toFixed(0)}%
            </div>
            <div style={{ flex: 1 }}>
              <p
                style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: detail.passed ? "#15803d" : "#b91c1c",
                  margin: "0 0 3px",
                }}
              >
                {detail.correct_count} / {detail.total} to'g'ri javob
              </p>
              <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                {detail.passed
                  ? "✅ 90%+ — testdan o'tdi"
                  : "❌ 90% dan past — o'ta olmadi"}
                {detail.indicator_applied && (
                  <span
                    style={{
                      marginLeft: 8,
                      padding: "2px 8px",
                      borderRadius: 10,
                      background: "#eff6ff",
                      color: "#1d4ed8",
                      fontWeight: 700,
                    }}
                  >
                    KPI indikatori yozildi
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Savol-javob batafsil */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {detail.questions.map((q, i) => {
              const ok = q.is_correct;
              const noAnswer = !q.answered;
              return (
                <div
                  key={q.id}
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "white",
                    border: `1.5px solid ${ok ? "#bbf7d0" : noAnswer ? "#e2e8f0" : "#fecaca"}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        flexShrink: 0,
                        background: ok
                          ? "#dcfce7"
                          : noAnswer
                            ? "#f1f5f9"
                            : "#fee2e2",
                        color: ok
                          ? "#15803d"
                          : noAnswer
                            ? "#64748b"
                            : "#b91c1c",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {i + 1}
                    </span>
                    <p
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "#0f172a",
                        margin: 0,
                        lineHeight: 1.5,
                        flex: 1,
                      }}
                    >
                      {q.question}
                    </p>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 10,
                        flexShrink: 0,
                        background: ok
                          ? "#dcfce7"
                          : noAnswer
                            ? "#f1f5f9"
                            : "#fee2e2",
                        color: ok
                          ? "#15803d"
                          : noAnswer
                            ? "#64748b"
                            : "#b91c1c",
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {ok ? "TO'G'RI" : noAnswer ? "JAVOBSIZ" : "XATO"}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 5,
                      marginLeft: 30,
                    }}
                  >
                    {["A", "B", "C", "D"].map((L) => {
                      const text = q.options[L];
                      if (!text) return null;
                      const isCorrect =
                        (text || "").trim() === (q.correct_text || "").trim();
                      const isGiven =
                        !noAnswer &&
                        (text || "").trim() === (q.given_text || "").trim();
                      const bg = isCorrect
                        ? "#f0fdf4"
                        : isGiven
                          ? "#fef2f2"
                          : "#f8fafc";
                      const border = isCorrect
                        ? "#bbf7d0"
                        : isGiven
                          ? "#fecaca"
                          : "#e2e8f0";
                      const col = isCorrect
                        ? "#15803d"
                        : isGiven
                          ? "#b91c1c"
                          : "#475569";
                      return (
                        <div
                          key={L}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "6px 10px",
                            borderRadius: 8,
                            background: bg,
                            border: `1px solid ${border}`,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              color: col,
                              minWidth: 14,
                            }}
                          >
                            {L}.
                          </span>
                          <span style={{ fontSize: 12, color: col, flex: 1 }}>
                            {text}
                          </span>
                          {isCorrect && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#15803d",
                              }}
                            >
                              ✓ to'g'ri
                            </span>
                          )}
                          {isGiven && !isCorrect && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#b91c1c",
                              }}
                            >
                              tanlangan
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </ModalWrap>
      )}

      {detailLoading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            background: "rgba(15,23,42,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              background: "white",
              borderRadius: 14,
              padding: "20px 28px",
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Loader2
              size={18}
              style={{ animation: "spin 0.7s linear infinite" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>
              Topshiriq yuklanmoqda...
            </span>
          </div>
        </div>
      )}

      {violationsModal && (
        <ViolationsModal
          submission={violationsModal}
          onClose={() => setViolationsModal(null)}
        />
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
