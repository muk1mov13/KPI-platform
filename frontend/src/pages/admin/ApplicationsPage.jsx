import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { appsAPI } from "../../api";
import { LoadingPage } from "../../components/common/UI";
import {
  BookOpen,
  Check,
  X,
  Clock,
  AlertCircle,
  MapPin,
  Calendar,
  Users,
  GraduationCap,
  FileText,
  Sparkles,
  Award,
  Star,
  File,
  Image,
  Video,
  Eye,
} from "lucide-react";
import toast from "react-hot-toast";

const API_BASE = "http://localhost:8000";

/* ─── Konfiguratsiya ────────────────────────────────────────────── */
const STATUS_CFG = {
  pending: {
    label: "Ko'rilmagan",
    bg: "#fffbeb",
    border: "#fde68a",
    color: "#d97706",
    dot: "#f59e0b",
    icon: Clock,
  },
  approved: {
    label: "Ruxsat berildi",
    bg: "#f0fdf4",
    border: "#bbf7d0",
    color: "#059669",
    dot: "#10b981",
    icon: Check,
  },
  rejected: {
    label: "Rad etildi",
    bg: "#fef2f2",
    border: "#fecaca",
    color: "#dc2626",
    dot: "#ef4444",
    icon: X,
  },
  missed: {
    label: "Bajarilmagan",
    bg: "#f8fafc",
    border: "#e2e8f0",
    color: "#64748b",
    dot: "#94a3b8",
    icon: AlertCircle,
  },
};
const getSt = (s) => STATUS_CFG[s] || STATUS_CFG.pending;

const ALL_FILTERS = [
  { key: "", label: "Barchasi", icon: FileText, color: "#6366f1" },
  { key: "ochiq_dars", label: "Ochiq dars", icon: BookOpen, color: "#3b82f6" },
  {
    key: "sayyor_dars",
    label: "Sayyor dars",
    icon: GraduationCap,
    color: "#8b5cf6",
  },
  {
    key: "oquv_qollanma",
    label: "O'quv qo'llanma",
    icon: BookOpen,
    color: "#059669",
  },
  {
    key: "ilmiy_daraja",
    label: "Ilmiy daraja (PhD)",
    icon: Award,
    color: "#d97706",
  },
  {
    key: "iqtidorli",
    label: "Iqtidorli talabalar",
    icon: Star,
    color: "#7c3aed",
  },
  { key: "ttj_tadbir", label: "TTJ / To'garak", icon: Users, color: "#0891b2" },
];

const REPORT_SET = new Set([
  "oquv_qollanma",
  "ilmiy_daraja",
  "iqtidorli",
  "ttj_tadbir",
]);
const KPI_BONUSES = {
  oquv_qollanma: 10,
  ilmiy_daraja: 25,
  iqtidorli: 10,
  ttj_tadbir: 5,
};
const KPI_PENALTIES = {
  ochiq_dars: 5,
  sayyor_dars: 5,
};

/* ─── Kichik komponentlar ───────────────────────────────────────── */
function StatusBadge({ status }) {
  const c = getSt(status);
  const Icon = c.icon;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "5px 12px",
        borderRadius: 20,
        flexShrink: 0,
        background: c.bg,
        border: `1.5px solid ${c.border}`,
        fontSize: 11,
        fontWeight: 700,
        color: c.color,
      }}
    >
      <Icon size={11} /> {c.label}
    </span>
  );
}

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
          maxWidth: 580,
          maxHeight: "92vh",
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
export default function AdminApplicationsPage() {
  const [allApps, setAllApps] = useState([]);
  const [filter, setFilter] = useState(""); // app_type filter
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const r = await appsAPI.list({});
      setAllApps(r.data.data || []);
    } catch {
      toast.error("Yuklab bo'lmadi");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const apps = filter ? allApps.filter((a) => a.app_type === filter) : allApps;

  const review = async (status) => {
    if (!selected) return;
    setSaving(true);
    try {
      const r = await appsAPI.review(selected.id, {
        status,
        review_note: reviewNote,
      });
      const bonus = r.data?.kpi_bonus;
      const penalty = r.data?.kpi_penalty;

      if (status === "approved") {
        if (bonus) toast.success(`Tasdiqlandi! +${bonus}% KPI yozildi`);
        else toast.success("Ruxsat berildi");
      } else if (status === "rejected") {
        toast("Rad etildi", { icon: "✗" });
      } else if (status === "missed") {
        if (penalty)
          toast(`Bajarilmagan: -${penalty}% KPI yozildi`, { icon: "⚠️" });
        else toast("Bajarilmagan deb belgilandi", { icon: "⚠️" });
      } else {
        toast("Holat yangilandi");
      }

      const updated = { ...selected, status, review_note: reviewNote };
      setSelected(updated);
      setAllApps((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a)),
      );
    } catch {
      toast.error("Xato");
    } finally {
      setSaving(false);
    }
  };

  const counts = {
    total: allApps.length,
    pending: allApps.filter((a) => a.status === "pending").length,
    approved: allApps.filter((a) => a.status === "approved").length,
    rejected: allApps.filter((a) => a.status === "rejected").length,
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
                color: "#dbeafe",
                marginBottom: 8,
              }}
            >
              <Sparkles size={12} /> Applications
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "white",
                margin: 0,
              }}
            >
              Arizalar & Hisobotlar
            </h1>
            <p
              style={{
                fontSize: 13,
                color: "rgba(191,219,254,0.8)",
                margin: 0,
              }}
            >
              O'qituvchilar arizalari va KPI hisobotlari
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {counts.pending > 0 && (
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
              {counts.pending} kutilmoqda
            </div>
          )}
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
            {counts.approved} tasdiqlangan
          </div>
        </div>
      </div>

      {/* ── Statistika ── */}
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
            val: counts.total,
            icon: FileText,
            border: "#bfdbfe",
            grad: "linear-gradient(135deg,#3b82f6,#6366f1)",
            glow: "rgba(59,130,246,0.18)",
          },
          {
            label: "Kutilmoqda",
            val: counts.pending,
            icon: Clock,
            border: "#fde68a",
            grad: "linear-gradient(135deg,#f59e0b,#f97316)",
            glow: "rgba(245,158,11,0.18)",
          },
          {
            label: "Tasdiqlangan",
            val: counts.approved,
            icon: Check,
            border: "#bbf7d0",
            grad: "linear-gradient(135deg,#10b981,#059669)",
            glow: "rgba(16,185,129,0.18)",
          },
          {
            label: "Rad etilgan",
            val: counts.rejected,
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

      {/* ── Filter tablar ── */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {ALL_FILTERS.map(({ key, label, icon: Icon, color }) => {
          const cnt = key
            ? allApps.filter((a) => a.app_type === key).length
            : allApps.length;
          const pendCnt = key
            ? allApps.filter(
                (a) => a.app_type === key && a.status === "pending",
              ).length
            : counts.pending;
          const active = filter === key;
          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 10,
                cursor: "pointer",
                background: active ? "#eff6ff" : "white",
                border: `1.5px solid ${active ? "#bfdbfe" : "#e5e7eb"}`,
                color: active ? color : "#64748b",
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                boxShadow: active ? "0 2px 8px rgba(59,130,246,0.12)" : "none",
                transition: "all 0.15s",
              }}
            >
              <Icon size={13} color={active ? color : "#94a3b8"} />
              {label}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: active ? color : "#94a3b8",
                }}
              >
                ({cnt})
              </span>
              {pendCnt > 0 && (
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: "50%",
                    background: "#ef4444",
                    color: "white",
                    fontSize: 9,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {pendCnt > 9 ? "9+" : pendCnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Ro'yxat ── */}
      {apps.length === 0 ? (
        <div
          style={{
            background: "white",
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
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <FileText size={28} color="#3b82f6" />
          </div>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "#374151",
              margin: "0 0 6px",
            }}
          >
            Arizalar yo'q
          </p>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
            {filter
              ? `"${ALL_FILTERS.find((f) => f.key === filter)?.label}" uchun ariza kelmagan`
              : "Hali hech qanday ariza yo'q"}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {apps.map((app) => {
            const isReport = REPORT_SET.has(app.app_type);
            return (
              <div
                key={app.id}
                onClick={() => {
                  setSelected(app);
                  setReviewNote(app.review_note || "");
                }}
                style={{
                  background: "white",
                  borderRadius: 18,
                  border: `1.5px solid ${app.status === "pending" ? (isReport ? "#fde68a" : "#fde68a") : "#f1f5f9"}`,
                  padding: "16px 20px",
                  cursor: "pointer",
                  boxShadow:
                    app.status === "pending"
                      ? "0 2px 10px rgba(245,158,11,0.1)"
                      : "0 1px 4px rgba(0,0,0,0.04)",
                  transition: "all 0.15s",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow =
                    "0 4px 20px rgba(59,130,246,0.12)";
                  e.currentTarget.style.borderColor = "#bfdbfe";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow =
                    app.status === "pending"
                      ? "0 2px 10px rgba(245,158,11,0.1)"
                      : "0 1px 4px rgba(0,0,0,0.04)";
                  e.currentTarget.style.borderColor =
                    app.status === "pending" ? "#fde68a" : "#f1f5f9";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 12,
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        flexShrink: 0,
                        background: isReport
                          ? "linear-gradient(135deg,#f59e0b,#d97706)"
                          : "linear-gradient(135deg,#3b82f6,#6366f1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: isReport
                          ? "0 4px 10px rgba(245,158,11,0.25)"
                          : "0 4px 10px rgba(59,130,246,0.25)",
                      }}
                    >
                      {isReport ? (
                        <FileText size={20} color="white" />
                      ) : (
                        <BookOpen size={20} color="white" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* Tur + o'qituvchi */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 4,
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: isReport ? "#fffbeb" : "#eff6ff",
                            color: isReport ? "#d97706" : "#1d4ed8",
                            border: `1px solid ${isReport ? "#fde68a" : "#bfdbfe"}`,
                          }}
                        >
                          {app.app_type_label || app.app_type}
                        </span>
                        {isReport && app.kpi_bonus && (
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 20,
                              background:
                                app.status === "approved"
                                  ? "#f0fdf4"
                                  : "#f8fafc",
                              color:
                                app.status === "approved"
                                  ? "#059669"
                                  : "#64748b",
                              border: `1px solid ${app.status === "approved" ? "#bbf7d0" : "#e5e7eb"}`,
                            }}
                          >
                            {app.status === "approved"
                              ? `+${app.kpi_bonus}% KPI yozildi`
                              : `+${app.kpi_bonus}% KPI`}
                          </span>
                        )}
                      </div>

                      <p
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "#6366f1",
                          margin: "0 0 4px",
                        }}
                      >
                        {app.teacher_name}
                      </p>

                      {isReport ? (
                        <p
                          style={{
                            fontSize: 12,
                            color: "#64748b",
                            margin: 0,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {app.description || "—"}
                        </p>
                      ) : (
                        <div
                          style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                        >
                          {[
                            app.subject && {
                              icon: BookOpen,
                              text: app.subject,
                            },
                            app.lesson_date && {
                              icon: Calendar,
                              text: `${app.lesson_date}${app.lesson_time ? ` · ${app.lesson_time}` : ""}`,
                            },
                            app.location && {
                              icon: MapPin,
                              text: app.location,
                            },
                          ]
                            .filter(Boolean)
                            .map(({ icon: Icon, text }, i) => (
                              <span
                                key={i}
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
                                  fontWeight: 500,
                                }}
                              >
                                <Icon size={10} color="#94a3b8" /> {text}
                              </span>
                            ))}
                        </div>
                      )}

                      {/* Fayl soni */}
                      {(app.report_files || []).length > 0 && (
                        <div
                          style={{
                            marginTop: 6,
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            fontSize: 11,
                            color: "#3b82f6",
                            fontWeight: 600,
                          }}
                        >
                          <File size={11} /> {app.report_files.length} ta fayl
                          yuklangan
                        </div>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══ Detail modal ══════════════════════════════════════════════ */}
      <ModalWrap open={!!selected} onClose={() => setSelected(null)}>
        {selected &&
          (() => {
            const isReport = REPORT_SET.has(selected.is_report);
            return (
              <>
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
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 12 }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        background: isReport
                          ? "linear-gradient(135deg,#f59e0b,#d97706)"
                          : "linear-gradient(135deg,#1e40af,#6366f1)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: isReport
                          ? "0 4px 12px rgba(245,158,11,0.3)"
                          : "0 4px 12px rgba(30,64,175,0.3)",
                        flexShrink: 0,
                      }}
                    >
                      {isReport ? (
                        <FileText size={22} color="white" />
                      ) : (
                        <BookOpen size={22} color="white" />
                      )}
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
                        {selected.app_type_label || selected.app_type}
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
                  style={{ height: 1, background: "#f1f5f9", marginBottom: 18 }}
                />

                {/* O'qituvchi */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 16,
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1px solid #f1f5f9",
                  }}
                >
                  <Users size={16} color="#6366f1" />
                  <div>
                    <p
                      style={{
                        fontSize: 11,
                        color: "#94a3b8",
                        margin: 0,
                        fontWeight: 700,
                        textTransform: "uppercase",
                      }}
                    >
                      O'qituvchi
                    </p>
                    <p
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: "#0f172a",
                        margin: 0,
                      }}
                    >
                      {selected.teacher_name}
                    </p>
                  </div>
                  {isReport && selected.kpi_bonus && (
                    <div
                      style={{
                        marginLeft: "auto",
                        padding: "6px 14px",
                        borderRadius: 10,
                        background:
                          selected.status === "approved"
                            ? "#f0fdf4"
                            : "#fffbeb",
                        border: `1.5px solid ${selected.status === "approved" ? "#bbf7d0" : "#fde68a"}`,
                        fontSize: 13,
                        fontWeight: 800,
                        color:
                          selected.status === "approved"
                            ? "#059669"
                            : "#d97706",
                      }}
                    >
                      {selected.status === "approved"
                        ? `+${selected.kpi_bonus}% KPI YOZILDI`
                        : `Tasdiqlansa +${selected.kpi_bonus}%`}
                    </div>
                  )}
                </div>

                {/* Kontent */}
                {isReport ? (
                  <div style={{ marginBottom: 16 }}>
                    <p
                      style={{
                        fontSize: 11,
                        color: "#94a3b8",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        marginBottom: 6,
                      }}
                    >
                      Izoh / tavsif
                    </p>
                    <div
                      style={{
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "#fafafa",
                        border: "1.5px solid #f1f5f9",
                        fontSize: 13,
                        color: "#374151",
                        lineHeight: 1.6,
                      }}
                    >
                      {selected.description || "—"}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      marginBottom: 16,
                    }}
                  >
                    {[
                      {
                        icon: BookOpen,
                        label: "Mavzu",
                        value: selected.subject,
                      },
                      {
                        icon: GraduationCap,
                        label: "Kurs",
                        value: selected.course_name,
                      },
                      {
                        icon: Users,
                        label: "Guruh",
                        value:
                          `${selected.group_number || ""} ${selected.group_name || ""}`.trim(),
                      },
                      {
                        icon: Calendar,
                        label: "Sana/Soat",
                        value: selected.lesson_date
                          ? `${selected.lesson_date}  ${selected.lesson_time || ""}  (${selected.lesson_pair || ""}-juftlik)`
                          : null,
                      },
                      {
                        icon: MapPin,
                        label: "Manzil",
                        value: selected.location,
                      },
                      selected.description && {
                        icon: FileText,
                        label: "Izoh",
                        value: selected.description,
                      },
                    ]
                      .filter(Boolean)
                      .filter((r) => r.value)
                      .map(({ icon: Icon, label, value }, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 8,
                              background: "#f8fafc",
                              border: "1px solid #f1f5f9",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <Icon size={14} color="#6366f1" />
                          </div>
                          <div>
                            <p
                              style={{
                                fontSize: 10,
                                color: "#94a3b8",
                                margin: "0 0 2px",
                                fontWeight: 700,
                                textTransform: "uppercase",
                              }}
                            >
                              {label}
                            </p>
                            <p
                              style={{
                                fontSize: 13,
                                color: "#0f172a",
                                margin: 0,
                                fontWeight: 600,
                              }}
                            >
                              {value}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {/* Fayl ko'rish */}
                {(selected.report_files || []).length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <p
                      style={{
                        fontSize: 11,
                        color: "#94a3b8",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        marginBottom: 8,
                      }}
                    >
                      Yuklangan fayllar
                    </p>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      {selected.report_files.map((f, i) => {
                        const isPdf = f.type === "pdf";
                        const isImg = f.type === "image";
                        const isExcel = f.type === "excel";
                        const accent = isPdf
                          ? "#fde68a"
                          : isImg
                            ? "#bfdbfe"
                            : isExcel
                              ? "#bbf7d0"
                              : "#ddd6fe";
                        const iconBg = isPdf
                          ? "#fffbeb"
                          : isImg
                            ? "#eff6ff"
                            : isExcel
                              ? "#f0fdf4"
                              : "#f5f3ff";
                        const iconCol = isPdf
                          ? "#f59e0b"
                          : isImg
                            ? "#3b82f6"
                            : isExcel
                              ? "#16a34a"
                              : "#7c3aed";
                        return (
                          <div
                            key={i}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: "8px 12px",
                              borderRadius: 10,
                              background: "#f8fafc",
                              border: `1px solid ${accent}`,
                            }}
                          >
                            <div
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 7,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                background: iconBg,
                              }}
                            >
                              {isPdf ? (
                                <File size={14} color={iconCol} />
                              ) : isImg ? (
                                <Image size={14} color={iconCol} />
                              ) : isExcel ? (
                                <FileText size={14} color={iconCol} />
                              ) : (
                                <Video size={14} color={iconCol} />
                              )}
                            </div>
                            <span
                              style={{
                                flex: 1,
                                fontSize: 12,
                                color: "#374151",
                                fontWeight: 500,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {f.name}
                            </span>
                            <a
                              href={`${API_BASE}${f.url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "4px 10px",
                                borderRadius: 7,
                                background: "white",
                                border: "1px solid #e2e8f0",
                                fontSize: 11,
                                color: "#6366f1",
                                fontWeight: 600,
                                textDecoration: "none",
                              }}
                            >
                              <Eye size={11} /> Ko'rish
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Izoh input */}
                {isReport && (
                  <div style={{ marginBottom: 18 }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#374151",
                        marginBottom: 8,
                      }}
                    >
                      {selected.status === "pending"
                        ? "Izoh"
                        : "Izoh (ko'rinish uchun)"}
                      <span style={{ color: "#94a3b8", fontWeight: 400 }}>
                        {" "}
                        (ixtiyoriy)
                      </span>
                    </label>
                    <textarea
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      rows={2}
                      placeholder="Rad etish sababi yoki eslatma..."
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
                )}

                {/* Tasdiqlash tugmalari */}
                {selected.status === "pending" && isReport ? (
                  <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                    <button
                      onClick={() => review("approved")}
                      disabled={saving}
                      style={{
                        flex: 2,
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
                      <Check size={15} />
                      {isReport && selected.kpi_bonus
                        ? `Tasdiqlash (+${selected.kpi_bonus}% KPI)`
                        : "Ruxsat berish"}
                    </button>
                    <button
                      onClick={() => review("rejected")}
                      disabled={saving}
                      style={{
                        flex: 2,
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
                        boxShadow: saving
                          ? "none"
                          : "0 4px 14px rgba(239,68,68,0.3)",
                      }}
                    >
                      <X size={15} /> Rad etish
                    </button>
                  </div>
                ) : (
                  selected.status === "pending" && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                        marginBottom: 16,
                      }}
                    >
                      <p style={{ textAlign: "center", color: "#94a3b8" }}>
                        Hali hech qanday hujjat yuklanmagan
                      </p>
                      <button
                        onClick={() => review("missed")}
                        disabled={saving}
                        title="Bajarilmagan deb belgilash — W1_OCHIQ_YOQ indikatori bo'yicha -5% KPI jarima"
                        style={{
                          flex: 2,
                          padding: "13px",
                          borderRadius: 12,
                          border: "1.5px solid #fde68a",
                          background: saving
                            ? "#f8fafc"
                            : "linear-gradient(135deg,#fef3c7,#fde68a)",
                          color: saving ? "#94a3b8" : "#92400e",
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: saving ? "not-allowed" : "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                          boxShadow: saving
                            ? "none"
                            : "0 4px 14px rgba(245,158,11,0.18)",
                        }}
                      >
                        <AlertCircle size={15} /> Bajarilmadi (-5%)
                      </button>
                    </div>
                  )
                )}

                {selected.status !== "pending" && (
                  <div
                    style={{
                      padding: "12px 16px",
                      borderRadius: 12,
                      background: "#f8fafc",
                      border: "1px solid #f1f5f9",
                      textAlign: "center",
                      marginBottom: 16,
                    }}
                  >
                    <p
                      style={{
                        fontSize: 13,
                        color: "#64748b",
                        margin: 0,
                        fontWeight: 500,
                      }}
                    >
                      Bu ariza allaqachon ko'rib chiqilgan
                    </p>
                    {selected.review_note && (
                      <p
                        style={{
                          fontSize: 12,
                          color: "#94a3b8",
                          margin: "6px 0 0",
                          fontStyle: "italic",
                        }}
                      >
                        Izoh: {selected.review_note}
                      </p>
                    )}
                  </div>
                )}
              </>
            );
          })()}
      </ModalWrap>
    </div>
  );
}
