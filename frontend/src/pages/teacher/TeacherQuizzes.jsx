import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";
import {
  BookOpen,
  Upload,
  CheckCircle,
  XCircle,
  Clock,
  Play,
  Trophy,
  AlertTriangle,
  X,
  Sparkles,
  Star,
  FileSpreadsheet,
  Eye,
  Loader2,
} from "lucide-react";
import { quizzesAPI } from "../../api";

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

const STATUS_META = {
  pending: {
    label: "Kutilmoqda",
    bg: "#fffbeb",
    border: "#fde68a",
    color: "#92400e",
    dot: "#f59e0b",
    icon: Clock,
  },
  approved: {
    label: "Tasdiqlangan",
    bg: "#f0fdf4",
    border: "#bbf7d0",
    color: "#065f46",
    dot: "#22c55e",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rad etildi",
    bg: "#fef2f2",
    border: "#fecaca",
    color: "#991b1b",
    dot: "#ef4444",
    icon: XCircle,
  },
  solved: {
    label: "Yechildi",
    bg: "#eff6ff",
    border: "#bfdbfe",
    color: "#1e40af",
    dot: "#3b82f6",
    icon: Trophy,
  },
};

const inputSt = (focused, name) => ({
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 13px",
  borderRadius: 10,
  fontSize: 13,
  background: "#f8fafc",
  color: "#0f172a",
  outline: "none",
  transition: "border-color 0.2s",
  border: `1.5px solid ${focused === name ? "#a5b4fc" : "#e5e7eb"}`,
});

/* ── Upload Modal ──────────────────────────────────────────────────── */
function UploadModal({ open, onClose, onSuccess }) {
  const [form, setForm] = useState({
    subject: "",
    title: "",
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [focused, setFocused] = useState("");
  const fileRef = useRef();

  const upload = async () => {
    if (!file) return toast.error("Excel fayl tanlang");
    if (!form.subject || !form.title)
      return toast.error("Fan va sarlavha kiriting");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subject", form.subject);
      fd.append("title", form.title);
      fd.append("year", form.year);
      fd.append("month", form.month);
      const r = await quizzesAPI.upload(fd);
      toast.success(`Test yuklandi! ${r.data.question_count} savol topildi.`);
      setFile(null);
      setForm({
        subject: "",
        title: "",
        year: new Date().getFullYear(),
        month: new Date().getMonth() + 1,
      });
      onSuccess();
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Yuklash xatosi");
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(15,23,42,0.6)",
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
          maxWidth: 480,
          boxShadow: "0 24px 64px rgba(0,0,0,0.2)",
          animation: "modalIn 0.2s ease",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "linear-gradient(135deg,#3b82f6,#6366f1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 12px rgba(59,130,246,0.3)",
              }}
            >
              <FileSpreadsheet size={20} color="white" />
            </div>
            <div>
              <h2
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: "#0f172a",
                  margin: 0,
                }}
              >
                Test Yuklash
              </h2>
              <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                Excel fayl orqali savollar
              </p>
            </div>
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
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            borderRadius: 12,
            padding: "10px 14px",
            marginBottom: 18,
            fontSize: 12,
            color: "#1d4ed8",
          }}
        >
          📊 <strong>Format:</strong> A: Savol | B–E: Variantlar | F: To'g'ri
          javob (A/B/C/D). Kamida 5 ta savol.
        </div>
        <div style={{ height: 1, background: "#f1f5f9", marginBottom: 18 }} />

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 700,
                color: "#374151",
                marginBottom: 6,
              }}
            >
              Fan nomi *
            </label>
            <input
              style={inputSt(focused, "subject")}
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Masalan: Matematika"
              onFocus={() => setFocused("subject")}
              onBlur={() => setFocused("")}
            />
          </div>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 700,
                color: "#374151",
                marginBottom: 6,
              }}
            >
              Test sarlavhasi *
            </label>
            <input
              style={inputSt(focused, "title")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Masalan: 1-semestr yakuniy nazorat"
              onFocus={() => setFocused("title")}
              onBlur={() => setFocused("")}
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 6,
                }}
              >
                Yil
              </label>
              <input
                type="number"
                style={inputSt(focused, "year")}
                value={form.year}
                onChange={(e) => setForm({ ...form, year: +e.target.value })}
                onFocus={() => setFocused("year")}
                onBlur={() => setFocused("")}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#374151",
                  marginBottom: 6,
                }}
              >
                Oy
              </label>
              <select
                style={inputSt(focused, "month")}
                value={form.month}
                onChange={(e) => setForm({ ...form, month: +e.target.value })}
                onFocus={() => setFocused("month")}
                onBlur={() => setFocused("")}
              >
                {[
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
                ].map((m, i) => (
                  <option key={i + 1} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 700,
                color: "#374151",
                marginBottom: 6,
              }}
            >
              Excel fayl (.xlsx) *
            </label>
            <div
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${file ? "#3b82f6" : "#e2e8f0"}`,
                borderRadius: 14,
                padding: "24px",
                textAlign: "center",
                cursor: "pointer",
                transition: "all 0.2s",
                background: file ? "#eff6ff" : "#f8fafc",
              }}
              onMouseEnter={(e) => {
                if (!file) e.currentTarget.style.borderColor = "#a5b4fc";
              }}
              onMouseLeave={(e) => {
                if (!file) e.currentTarget.style.borderColor = "#e2e8f0";
              }}
            >
              {file ? (
                <>
                  <FileSpreadsheet
                    size={24}
                    color="#3b82f6"
                    style={{ margin: "0 auto 6px" }}
                  />
                  <p
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#3b82f6",
                      margin: "0 0 2px",
                    }}
                  >
                    {file.name}
                  </p>
                  <p style={{ fontSize: 11, color: "#94a3b8", margin: 0 }}>
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                </>
              ) : (
                <>
                  <Upload
                    size={22}
                    color="#94a3b8"
                    style={{ margin: "0 auto 8px" }}
                  />
                  <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                    Faylni tanlash uchun bosing
                  </p>
                  <p
                    style={{
                      fontSize: 11,
                      color: "#94a3b8",
                      margin: "4px 0 0",
                    }}
                  >
                    .xlsx yoki .xls
                  </p>
                </>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              style={{ display: "none" }}
              onChange={(e) => setFile(e.target.files[0])}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 22 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "13px",
              borderRadius: 12,
              border: "1.5px solid #e2e8f0",
              background: "#f8fafc",
              color: "#64748b",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Bekor
          </button>
          <button
            onClick={upload}
            disabled={uploading || !file}
            style={{
              flex: 2,
              padding: "13px",
              borderRadius: 12,
              border: "none",
              background:
                uploading || !file
                  ? "#e2e8f0"
                  : "linear-gradient(135deg,#3b82f6,#6366f1)",
              color: uploading || !file ? "#94a3b8" : "white",
              fontWeight: 700,
              fontSize: 13,
              cursor: uploading || !file ? "not-allowed" : "pointer",
              boxShadow:
                uploading || !file
                  ? "none"
                  : "0 4px 14px rgba(59,130,246,0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            {uploading ? (
              "Yuklanmoqda..."
            ) : (
              <>
                <Upload size={15} /> Yuklash
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ── Pre-Test Warning ──────────────────────────────────────────────── */
function PreTestWarning({ quiz, questionCount, onStart }) {
  const totalMinutes = questionCount * 2;

  const handleStart = () => {
    onStart();
  };

  const rules = [
    { icon: "⏱", text: `Vaqt limiti: ${totalMinutes} daqiqa (${questionCount} savol × 2 daqiqa)`, color: "#1d4ed8", bg: "#eff6ff", border: "#bfdbfe" },
    { icon: "🔀", text: "Tab almashtirish taqiqlangan — boshqa tab/oynaga o'tsangiz buzilish", color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
    { icon: "📋", text: "Nusxalash (Ctrl+C) va o'ng tugma taqiqlangan", color: "#dc2626", bg: "#fef2f2", border: "#fecaca" },
    { icon: "⚠️", text: "5 ta buzilishdan keyin test avtomatik topshiriladi", color: "#991b1b", bg: "#fef2f2", border: "#fecaca" },
  ];

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16, paddingBottom: 32 }}>
      <div style={{ background: "linear-gradient(130deg,#0f172a 0%,#1e3a5f 60%,#3b82f6 100%)", borderRadius: 20, padding: "22px 24px" }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "white", margin: "0 0 4px" }}>{quiz.title}</h1>
        <p style={{ fontSize: 12, color: "rgba(191,219,254,0.8)", margin: 0 }}>
          {quiz.subject} — {questionCount} ta savol
        </p>
      </div>

      <div style={{ background: "white", borderRadius: 16, border: "1.5px solid #e2e8f0", padding: "20px 22px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <h2 style={{ fontSize: 15, fontWeight: 800, color: "#0f172a", margin: "0 0 14px" }}>
          🔒 Proctoring qoidalari
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {rules.map(({ icon, text, color, bg, border }, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 14px", borderRadius: 10, background: bg, border: `1px solid ${border}` }}>
              <span style={{ fontSize: 16, flexShrink: 0, lineHeight: 1.4 }}>{icon}</span>
              <span style={{ fontSize: 13, color, fontWeight: 600, lineHeight: 1.4 }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={handleStart}
        style={{
          padding: "15px",
          borderRadius: 14,
          border: "none",
          background: "linear-gradient(135deg,#3b82f6,#6366f1)",
          color: "white",
          fontWeight: 700,
          fontSize: 15,
          cursor: "pointer",
          boxShadow: "0 6px 20px rgba(59,130,246,0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <Play size={18} /> Testni Boshlash
      </button>
    </div>
  );
}

/* ── Proctoring Engine (hidden) ────────────────────────────────────── */
function ProctoringEngine({ onViolation }) {
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  useEffect(() => {
    const fire = (type) => onViolationRef.current(type);

    const onVisibility = () => {
      if (document.hidden) fire("tab_switch");
    };
    const onKeydown = (e) => {
      if (e.ctrlKey && ["c", "a", "v"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        fire("copy_attempt");
      }
    };
    const onContextmenu = (e) => {
      e.preventDefault();
      fire("copy_attempt");
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("contextmenu", onContextmenu);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("keydown", onKeydown);
      document.removeEventListener("contextmenu", onContextmenu);
    };
  }, []);

  return null;
}

/* ── Timer Bar ─────────────────────────────────────────────────────── */
function TimerBar({ totalSeconds, onExpire }) {
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          setTimeout(() => onExpireRef.current(), 0);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const pct = totalSeconds > 0 ? (timeLeft / totalSeconds) * 100 : 0;
  const barColor = pct > 50 ? "#3b82f6" : pct > 20 ? "#f59e0b" : "#ef4444";
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secs = String(timeLeft % 60).padStart(2, "0");

  return (
    <div style={{ background: "white", borderRadius: 14, padding: "12px 18px", border: `1.5px solid ${pct < 20 ? "#fecaca" : "#e2e8f0"}`, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", transition: "border-color 0.5s" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>⏱ Qolgan vaqt</span>
        <span style={{ fontSize: 20, fontWeight: 900, color: barColor, fontVariantNumeric: "tabular-nums" }}>
          {mins}:{secs}
        </span>
      </div>
      <div style={{ height: 6, background: "#f1f5f9", borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: barColor, borderRadius: 99, transition: "width 1s linear, background 0.5s" }} />
      </div>
    </div>
  );
}

/* ── Solve Screen ──────────────────────────────────────────────────── */
function SolveScreen({ solving, onBack, onDone }) {
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [testStarted, setTestStarted] = useState(false);
  const [violations, setViolations] = useState([]);

  const handleBack = () => {
    onBack();
  };

  const submitSolve = async (autoSubmit = false) => {
    if (submitting) return;
    if (!autoSubmit) {
      const unanswered = solving.questions.filter((q) => !answers[q.id]);
      if (unanswered.length > 0)
        return toast.error(`${unanswered.length} ta savol javobsiz`);
    }
    setSubmitting(true);
    try {
      const r = await quizzesAPI.submit(solving.quiz.id, {
        answers,
        violations_count: violations.length,
        violation_log: violations,
        auto_submitted: autoSubmit,
      });
      setResult(r.data.data);
      onDone();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Yuborishda xato");
    } finally {
      setSubmitting(false);
    }
  };

  const submitSolveRef = useRef(null);
  submitSolveRef.current = submitSolve;

  const addViolation = (type) => {
    const labels = {
      tab_switch: "Tab almashtirildi",
      copy_attempt: "Nusxalash urinishi",
    };
    setViolations((prev) => {
      const newV = [...prev, { type, timestamp: new Date().toISOString() }];
      const count = newV.length;
      toast.error(
        `⚠️ Buzilish #${count}: ${labels[type] || type}.${count < 5 ? ` ${5 - count} ta qoldi.` : " Test topshirilmoqda!"}`,
        { duration: 3000 }
      );
      return newV;
    });
  };

  useEffect(() => {
    if (violations.length >= 5 && testStarted && !result) {
      submitSolveRef.current(true);
    }
  }, [violations.length]);

  if (!testStarted) {
    return (
      <PreTestWarning
        quiz={solving.quiz}
        questionCount={solving.questions.length}
        onStart={() => setTestStarted(true)}
      />
    );
  }

  /* ── Natija ekrani ── */
  if (result) {
    const finalOk =
      result.final_passed !== undefined ? result.final_passed : result.passed;
    const isNeutral = result.indicator === "0"; // AI rad + teacher o'tdi → 0 ball

    // Badge rang
    const badgeBg = isNeutral ? "#fffbeb" : finalOk ? "#dcfce7" : "#fee2e2";
    const badgeColor = isNeutral ? "#92400e" : finalOk ? "#16a34a" : "#dc2626";
    const badgeBorder = isNeutral ? "#fde68a" : finalOk ? "#86efac" : "#fca5a5";
    const badgeText = isNeutral ? "0%" : finalOk ? "+5%" : "-5%";

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          paddingBottom: 32,
          maxWidth: 680,
          margin: "0 auto",
        }}
      >
        {/* Asosiy natija */}
        <div
          style={{
            borderRadius: 24,
            padding: "36px 28px",
            textAlign: "center",
            background: isNeutral
              ? "linear-gradient(135deg,#fffbeb,#fef3c7)"
              : finalOk
                ? "linear-gradient(135deg,#f0fdf4,#dcfce7)"
                : "linear-gradient(135deg,#fef2f2,#fee2e2)",
            border: `2px solid ${badgeBorder}`,
            boxShadow: isNeutral
              ? "0 12px 40px rgba(245,158,11,0.15)"
              : finalOk
                ? "0 12px 40px rgba(22,163,74,0.15)"
                : "0 12px 40px rgba(220,38,38,0.15)",
          }}
        >
          <div style={{ fontSize: 56, marginBottom: 12 }}>
            {isNeutral ? "⚖️" : finalOk ? "🏆" : "📚"}
          </div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 900,
              lineHeight: 1,
              color: badgeColor,
              marginBottom: 8,
            }}
          >
            {result.score_pct}%
          </div>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "#0f172a",
              margin: "0 0 4px",
            }}
          >
            {result.correct_count} / {result.total} to'g'ri javob
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 700,
              marginBottom: 0,
              color: result.passed ? "#16a34a" : "#dc2626",
            }}
          >
            {result.passed
              ? "✅ Test topshiriqdan o'tdingiz!"
              : "❌ Test topshirig'idan o'tmadingiz (90% kerak)"}
          </p>
        </div>

        {/* AI + Teacher birlashtirilgan tahlil */}
        <div
          style={{
            background: "white",
            borderRadius: 18,
            border: "1.5px solid #e2e8f0",
            boxShadow: "0 4px 16px rgba(15,23,42,0.06)",
            padding: "20px 24px",
          }}
        >
          <h3
            style={{
              fontSize: 14,
              fontWeight: 800,
              color: "#0f172a",
              margin: "0 0 16px",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            🤖 AI + O'qituvchi birlashtirilgan tahlil
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
              marginBottom: 14,
            }}
          >
            {/* AI sifat */}
            <div
              style={{
                padding: "14px 16px",
                borderRadius: 12,
                background:
                  (result.ai_score ?? 0) >= 70 ? "#f0fdf4" : "#fef2f2",
                border: `1.5px solid ${(result.ai_score ?? 0) >= 70 ? "#bbf7d0" : "#fecaca"}`,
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
                AI TEST SIFATI
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: (result.ai_score ?? 0) >= 70 ? "#16a34a" : "#dc2626",
                }}
              >
                {result.ai_score !== undefined ? `${result.ai_score}/100` : "—"}
              </div>
              <div
                style={{
                  fontSize: 11,
                  marginTop: 3,
                  color: result.ai_acceptable ? "#16a34a" : "#dc2626",
                  fontWeight: 600,
                }}
              >
                {result.ai_acceptable ? "✅ Test sifatli" : "❌ Test sifatsiz"}
              </div>
            </div>
            {/* Teacher natijasi */}
            <div
              style={{
                padding: "14px 16px",
                borderRadius: 12,
                background: result.passed ? "#f0fdf4" : "#fef2f2",
                border: `1.5px solid ${result.passed ? "#bbf7d0" : "#fecaca"}`,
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
                TEST NATIJANGIZ
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: result.passed ? "#16a34a" : "#dc2626",
                }}
              >
                {result.score_pct}%
              </div>
              <div
                style={{
                  fontSize: 11,
                  marginTop: 3,
                  color: result.passed ? "#16a34a" : "#dc2626",
                  fontWeight: 600,
                }}
              >
                {result.passed ? "✅ 90%+ o'tdingiz" : "❌ 90% dan past"}
              </div>
            </div>
          </div>

          {/* Yakuniy qaror */}
          <div
            style={{
              padding: "14px 18px",
              borderRadius: 12,
              background: badgeBg,
              border: `1.5px solid ${badgeBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#64748b",
                  marginBottom: 3,
                }}
              >
                YAKUNIY QAROR
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: badgeColor,
                  lineHeight: 1.5,
                }}
              >
                {result.analysis_note ||
                  (isNeutral
                    ? "AI rad etdi, lekin siz 90%+ oldingiz — foiz neytrallashdi"
                    : finalOk
                      ? "AI va test natijangiz ijobiy"
                      : "AI yoki test natijangiz salbiy")}
              </div>
            </div>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: 12,
                fontSize: 22,
                fontWeight: 900,
                flexShrink: 0,
                background: badgeBg,
                color: badgeColor,
                border: `2px solid ${badgeBorder}`,
              }}
            >
              {badgeText}
            </div>
          </div>

          {/* Neutral holat tushuntirish */}
          {isNeutral && (
            <div
              style={{
                marginTop: 12,
                padding: "12px 16px",
                borderRadius: 10,
                background: "#fefce8",
                border: "1px solid #fde047",
              }}
            >
              <p
                style={{
                  fontSize: 12,
                  color: "#854d0e",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                ℹ️ <strong>Neytrallashdi:</strong> AI test savollari sifatini
                past deb baholagan, lekin siz testdan muvaffaqiyatli o'tgansiz
                (≥90%). Bu holatda na{" "}
                <span style={{ color: "#16a34a", fontWeight: 700 }}>+5%</span>{" "}
                na{" "}
                <span style={{ color: "#dc2626", fontWeight: 700 }}>-5%</span>{" "}
                foiz berilmaydi — <strong>0%</strong>.
              </p>
            </div>
          )}
        </div>

        <button
          onClick={onBack}
          style={{
            padding: "13px 24px",
            borderRadius: 14,
            background: "white",
            border: "1.5px solid #e2e8f0",
            color: "#374151",
            fontWeight: 700,
            fontSize: 14,
            cursor: "pointer",
            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
          }}
        >
          ← Ortga qaytish
        </button>
      </div>
    );
  }

  /* ── Test yechish ekrani ── */
  const answered = Object.keys(answers).length;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        paddingBottom: 32,
        maxWidth: 720,
        margin: "0 auto",
      }}
    >
      <ProctoringEngine onViolation={addViolation} />
      <TimerBar
        totalSeconds={solving.questions.length * 120}
        onExpire={() => submitSolve(true)}
      />
      {violations.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 12, background: violations.length >= 4 ? "#fef2f2" : "#fffbeb", border: `1.5px solid ${violations.length >= 4 ? "#fecaca" : "#fde68a"}` }}>
          <AlertTriangle size={15} color={violations.length >= 4 ? "#dc2626" : "#d97706"} />
          <span style={{ fontSize: 13, fontWeight: 700, color: violations.length >= 4 ? "#dc2626" : "#92400e" }}>
            Buzilishlar: {violations.length}/5
            {violations.length >= 4 && " — Keyingi buzilishda test topshiriladi!"}
          </span>
        </div>
      )}
      {/* Header */}
      <div
        style={{
          background:
            "linear-gradient(130deg,#0f172a 0%,#1e3a5f 60%,#3b82f6 100%)",
          borderRadius: 20,
          padding: "18px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <h1
            style={{ fontSize: 18, fontWeight: 800, color: "white", margin: 0 }}
          >
            {solving.quiz.title}
          </h1>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 5,
            }}
          >
            <p
              style={{
                fontSize: 12,
                color: "rgba(191,219,254,0.8)",
                margin: 0,
              }}
            >
              {solving.quiz.subject} — {solving.questions.length} ta savol
            </p>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 20,
                fontSize: 10,
                fontWeight: 700,
                background: "rgba(251,191,36,0.2)",
                color: "#fbbf24",
                border: "1px solid rgba(251,191,36,0.3)",
              }}
            >
              🔀 Aralash tartib
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24" }}>
            {answered}/{solving.questions.length} javob
          </span>
          <button
            onClick={handleBack}
            style={{
              background: "rgba(255,255,255,0.15)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: 8,
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            <X size={16} color="white" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div
        style={{
          height: 6,
          background: "#e2e8f0",
          borderRadius: 99,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${(answered / Math.max(solving.questions.length, 1)) * 100}%`,
            background: "linear-gradient(90deg,#3b82f6,#6366f1)",
            borderRadius: 99,
            transition: "width 0.3s ease",
          }}
        />
      </div>

      {/* Questions */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {solving.questions.map((q, i) => (
          <div
            key={q.id}
            style={{
              background: "white",
              borderRadius: 18,
              padding: "18px 20px",
              border: `1.5px solid ${answers[q.id] ? "#bfdbfe" : "#e2e8f0"}`,
              boxShadow: answers[q.id]
                ? "0 2px 12px rgba(59,130,246,0.1)"
                : "0 1px 4px rgba(0,0,0,0.05)",
              transition: "all 0.15s",
            }}
          >
            <p
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: "#0f172a",
                marginBottom: 14,
              }}
            >
              <span style={{ color: "#3b82f6", marginRight: 8, fontSize: 16 }}>
                {i + 1}.
              </span>
              {q.question}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                ["A", q.option_a],
                ["B", q.option_b],
                q.option_c ? ["C", q.option_c] : null,
                q.option_d ? ["D", q.option_d] : null,
              ]
                .filter(Boolean)
                .map(([opt, text]) => {
                  const selected = answers[q.id] === text;
                  return (
                    <button
                      key={opt}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: text }))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "10px 14px",
                        borderRadius: 12,
                        cursor: "pointer",
                        textAlign: "left",
                        border: `1.5px solid ${selected ? "#3b82f6" : "#e2e8f0"}`,
                        background: selected ? "#eff6ff" : "#f8fafc",
                        transition: "all 0.15s",
                      }}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 8,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12,
                          fontWeight: 800,
                          flexShrink: 0,
                          background: selected ? "#3b82f6" : "#e2e8f0",
                          color: selected ? "white" : "#64748b",
                        }}
                      >
                        {opt}
                      </span>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: selected ? 600 : 400,
                          color: selected ? "#1d4ed8" : "#374151",
                        }}
                      >
                        {text}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => submitSolve()}
        disabled={submitting}
        style={{
          padding: "15px",
          borderRadius: 16,
          border: "none",
          cursor: submitting ? "not-allowed" : "pointer",
          background: submitting
            ? "#e2e8f0"
            : "linear-gradient(135deg,#22c55e,#16a34a)",
          color: submitting ? "#94a3b8" : "white",
          fontWeight: 700,
          fontSize: 15,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          boxShadow: submitting ? "none" : "0 6px 20px rgba(22,163,74,0.35)",
          transition: "all 0.15s",
        }}
      >
        {submitting ? (
          "Yuborilmoqda..."
        ) : (
          <>
            <Trophy size={18} /> Natijani ko'rish
          </>
        )}
      </button>
    </div>
  );
}

/* ── Review Screen — yechilgan testni batafsil ko'rish ─────────────── */
function ReviewScreen({ data, onBack }) {
  const ok = data.passed;
  const aiOk = data.ai_acceptable;
  const finalOk = data.final_passed;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        paddingBottom: 32,
        maxWidth: 780,
        margin: "0 auto",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: "#0f172a",
              margin: "0 0 4px",
            }}
          >
            {data.quiz_title}
          </h1>
          <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
            {data.subject} · {MONTHS[data.month]} {data.year} · {data.total} ta
            savol
          </p>
        </div>
        <button
          onClick={onBack}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "9px 16px",
            borderRadius: 10,
            background: "white",
            border: "1.5px solid #e2e8f0",
            color: "#374151",
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          ← Ortga
        </button>
      </div>

      {/* Asosiy natija banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "18px 22px",
          borderRadius: 18,
          background: finalOk
            ? "linear-gradient(135deg,#f0fdf4,#dcfce7)"
            : ok && !aiOk
              ? "linear-gradient(135deg,#fffbeb,#fef3c7)"
              : "linear-gradient(135deg,#fef2f2,#fee2e2)",
          border: `1.5px solid ${finalOk ? "#bbf7d0" : ok && !aiOk ? "#fde68a" : "#fecaca"}`,
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 18,
            background: finalOk
              ? "#16a34a"
              : ok && !aiOk
                ? "#d97706"
                : "#dc2626",
            color: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
            fontWeight: 900,
            boxShadow: "0 6px 16px rgba(0,0,0,0.12)",
          }}
        >
          {Number(data.score_pct).toFixed(0)}%
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: "#0f172a",
              margin: "0 0 4px",
            }}
          >
            {data.correct_count} / {data.total} to'g'ri javob
          </p>
          <p style={{ fontSize: 12, color: "#64748b", margin: "0 0 4px" }}>
            {ok
              ? "✅ 90%+ — siz testdan o'tdingiz"
              : "❌ 90% dan past — o'ta olmadingiz"}
            {data.submitted_at && (
              <span style={{ marginLeft: 8, color: "#94a3b8" }}>
                · {new Date(data.submitted_at).toLocaleString()}
              </span>
            )}
          </p>
          {data.indicator_applied && (
            <span
              style={{
                display: "inline-block",
                marginTop: 4,
                padding: "3px 10px",
                borderRadius: 10,
                background: "#eff6ff",
                color: "#1d4ed8",
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              📊 KPI indikatori yozilgan
            </span>
          )}
        </div>
      </div>

      {/* AI + Teacher tahlil */}
      {data.ai_score != null && (
        <div
          style={{
            background: "white",
            borderRadius: 18,
            border: "1.5px solid #e2e8f0",
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            padding: "16px 20px",
          }}
        >
          <h3
            style={{
              fontSize: 13,
              fontWeight: 800,
              color: "#0f172a",
              margin: "0 0 12px",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            🤖 AI + Sizning natijangiz
          </h3>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}
          >
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: aiOk ? "#f0fdf4" : "#fef2f2",
                border: `1.5px solid ${aiOk ? "#bbf7d0" : "#fecaca"}`,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#64748b",
                  marginBottom: 4,
                }}
              >
                AI TEST SIFATI
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: aiOk ? "#16a34a" : "#dc2626",
                }}
              >
                {data.ai_score}/100
              </div>
              <div
                style={{
                  fontSize: 11,
                  marginTop: 3,
                  color: aiOk ? "#16a34a" : "#dc2626",
                  fontWeight: 600,
                }}
              >
                {aiOk ? "✅ Test sifatli" : "❌ Test sifatsiz"}
              </div>
            </div>
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                background: ok ? "#f0fdf4" : "#fef2f2",
                border: `1.5px solid ${ok ? "#bbf7d0" : "#fecaca"}`,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: "#64748b",
                  marginBottom: 4,
                }}
              >
                SIZNING NATIJANGIZ
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: ok ? "#16a34a" : "#dc2626",
                }}
              >
                {Number(data.score_pct).toFixed(0)}%
              </div>
              <div
                style={{
                  fontSize: 11,
                  marginTop: 3,
                  color: ok ? "#16a34a" : "#dc2626",
                  fontWeight: 600,
                }}
              >
                {ok ? "✅ 90%+ o'tdingiz" : "❌ 90% dan past"}
              </div>
            </div>
          </div>
          {data.ai_summary && (
            <p
              style={{
                fontSize: 12,
                color: "#475569",
                margin: "12px 0 0",
                lineHeight: 1.6,
                fontStyle: "italic",
              }}
            >
              "{data.ai_summary}"
            </p>
          )}
        </div>
      )}

      {/* Savol-javob batafsil */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3
          style={{
            fontSize: 14,
            fontWeight: 800,
            color: "#0f172a",
            margin: "4px 0 0",
          }}
        >
          Savol-javoblar bo'yicha batafsil
        </h3>
        {data.questions.map((q, i) => {
          const isOk = q.is_correct;
          const noAnswer = !q.answered;
          return (
            <div
              key={q.id}
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                background: "white",
                border: `1.5px solid ${isOk ? "#bbf7d0" : noAnswer ? "#e2e8f0" : "#fecaca"}`,
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    flexShrink: 0,
                    background: isOk
                      ? "#dcfce7"
                      : noAnswer
                        ? "#f1f5f9"
                        : "#fee2e2",
                    color: isOk ? "#15803d" : noAnswer ? "#64748b" : "#b91c1c",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {i + 1}
                </span>
                <p
                  style={{
                    fontSize: 14,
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
                    padding: "3px 10px",
                    borderRadius: 10,
                    flexShrink: 0,
                    background: isOk
                      ? "#dcfce7"
                      : noAnswer
                        ? "#f1f5f9"
                        : "#fee2e2",
                    color: isOk ? "#15803d" : noAnswer ? "#64748b" : "#b91c1c",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {isOk ? "✓ TO'G'RI" : noAnswer ? "JAVOBSIZ" : "✗ XATO"}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  marginLeft: 36,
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
                        gap: 10,
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: bg,
                        border: `1px solid ${border}`,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: col,
                          minWidth: 16,
                        }}
                      >
                        {L}.
                      </span>
                      <span style={{ fontSize: 13, color: col, flex: 1 }}>
                        {text}
                      </span>
                      {isCorrect && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: "#15803d",
                            whiteSpace: "nowrap",
                          }}
                        >
                          ✓ to'g'ri javob
                        </span>
                      )}
                      {isGiven && !isCorrect && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: "#b91c1c",
                            whiteSpace: "nowrap",
                          }}
                        >
                          siz tanlagan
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
    </div>
  );
}

/* ── Main component ────────────────────────────────────────────────── */
export default function TeacherQuizzes() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [solving, setSolving] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const load = async () => {
    try {
      const r = await quizzesAPI.my();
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

  const startSolving = async (quiz) => {
    try {
      const r = await quizzesAPI.questions(quiz.id);
      if (!r.data.success) {
        toast.error(r.data.detail || "Xato");
        return;
      }
      setSolving({ quiz, questions: r.data.data });
    } catch (e) {
      toast.error(e.response?.data?.detail || "Testni yuklashda xato");
    }
  };

  const openReview = async (quiz) => {
    setReviewLoading(true);
    try {
      const r = await quizzesAPI.mySubmission(quiz.id);
      setReviewing(r.data?.data || null);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Natijani yuklab bo'lmadi");
    } finally {
      setReviewLoading(false);
    }
  };

  if (solving)
    return (
      <SolveScreen
        solving={solving}
        onBack={() => setSolving(null)}
        onDone={load}
      />
    );

  if (reviewing)
    return <ReviewScreen data={reviewing} onBack={() => setReviewing(null)} />;

  const approved = quizzes.filter((q) => q.status === "approved").length;
  const solved = quizzes.filter((q) => q.status === "solved").length;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 20,
        paddingBottom: 32,
      }}
    >
      {/* ── Premium Header ── */}
      <div
        style={{
          background:
            "linear-gradient(130deg,#0f172a 0%,#1e3a5f 55%,#3b82f6 100%)",
          borderRadius: 24,
          padding: "22px 28px",
          border: "1px solid rgba(59,130,246,0.3)",
          boxShadow: "0 20px 48px rgba(59,130,246,0.2)",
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
              width: 48,
              height: 48,
              borderRadius: 14,
              background: "rgba(255,255,255,0.15)",
              border: "1px solid rgba(255,255,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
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
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 700,
                color: "#bfdbfe",
                marginBottom: 8,
              }}
            >
              <Sparkles size={11} /> Quiz Center
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: "white",
                margin: 0,
              }}
            >
              Mening Testlarim
            </h1>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginTop: 4,
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  color: "rgba(191,219,254,0.85)",
                  fontWeight: 500,
                }}
              >
                Jami: {quizzes.length}
              </span>
              {approved > 0 && (
                <>
                  <span
                    style={{
                      width: 3,
                      height: 3,
                      borderRadius: "50%",
                      background: "rgba(255,255,255,0.3)",
                      display: "inline-block",
                    }}
                  />
                  <span
                    style={{ fontSize: 12, color: "#86efac", fontWeight: 600 }}
                  >
                    ✅ {approved} tayyor
                  </span>
                </>
              )}
              {solved > 0 && (
                <>
                  <span
                    style={{
                      width: 3,
                      height: 3,
                      borderRadius: "50%",
                      background: "rgba(255,255,255,0.3)",
                      display: "inline-block",
                    }}
                  />
                  <span
                    style={{ fontSize: 12, color: "#93c5fd", fontWeight: 600 }}
                  >
                    🏆 {solved} yechildi
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "11px 20px",
            borderRadius: 12,
            border: "none",
            background: "white",
            color: "#1d4ed8",
            fontWeight: 700,
            fontSize: 13,
            cursor: "pointer",
            boxShadow: "0 2px 12px rgba(0,0,0,0.18)",
            transition: "transform 0.15s",
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.transform = "translateY(-1px)")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.transform = "translateY(0)")
          }
        >
          <Upload size={16} /> Test Yuklash
        </button>
      </div>

      {/* ── AI tahlil tushuntirish ── */}
      <div
        style={{
          background: "#fffbeb",
          border: "1.5px solid #fde68a",
          borderRadius: 16,
          padding: "14px 18px",
        }}
      >
        <p
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: "#92400e",
            margin: "0 0 4px",
          }}
        >
          🤖 AI + Teacher birlashtirilgan baholash tizimi
        </p>
        <p style={{ fontSize: 12, color: "#78350f", margin: 0 }}>
          Test yuklangandan so'ng admin AI tahlil o'tkazadi.
          <strong> AI sifat ≥70%</strong> va{" "}
          <strong>Teacher natija ≥90%</strong> bo'lsa →{" "}
          <span style={{ color: "#16a34a", fontWeight: 700 }}>
            +5% (W1_TEST_SIFAT)
          </span>
          . Aks holda →{" "}
          <span style={{ color: "#dc2626", fontWeight: 700 }}>
            -5% (W1_TEST_PAST)
          </span>
          . Savollar va javoblar aralash tartibda beriladi 🔀
        </p>
      </div>

      {/* ── Format hint ── */}
      <div
        style={{
          background: "#eff6ff",
          border: "1.5px solid #bfdbfe",
          borderRadius: 16,
          padding: "14px 18px",
        }}
      >
        <p
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: "#1d4ed8",
            margin: "0 0 4px",
          }}
        >
          📊 Excel fayl formati:
        </p>
        <p style={{ fontSize: 12, color: "#3b82f6", margin: 0 }}>
          A: Savol | B: A varianti | C: B varianti | D: C varianti | E: D
          varianti | F: To'g'ri javob (A/B/C/D)
        </p>
        <p style={{ fontSize: 11, color: "#60a5fa", margin: "4px 0 0" }}>
          1-qator sarlavha bo'lishi mumkin, 2-qatordan savollar boshlanadi.
          Kamida 5 ta savol kerak.
        </p>
      </div>

      {/* ── Quizzes list ── */}
      {loading ? (
        <div
          style={{
            textAlign: "center",
            padding: "40px",
            color: "#94a3b8",
            fontSize: 14,
          }}
        >
          Yuklanmoqda...
        </div>
      ) : quizzes.length === 0 ? (
        <div
          style={{
            background: "white",
            borderRadius: 20,
            border: "1.5px solid #f1f5f9",
            padding: "60px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "#eff6ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 14px",
            }}
          >
            <BookOpen size={26} color="#3b82f6" />
          </div>
          <p
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: "#374151",
              margin: "0 0 6px",
            }}
          >
            Testlar yo'q
          </p>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
            Birinchi testingizni Excel orqali yuklang!
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {quizzes.map((q) => {
            const meta = STATUS_META[q.status] || STATUS_META.pending;
            const Icon = meta.icon;
            const aiOk = q.ai_quality?.quality_score >= 70;
            return (
              <div
                key={q.id}
                style={{
                  background: "white",
                  borderRadius: 18,
                  border: "1.5px solid #e2e8f0",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                  padding: "16px 20px",
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  transition: "box-shadow 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 6px 20px rgba(0,0,0,0.1)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.boxShadow =
                    "0 2px 8px rgba(0,0,0,0.05)")
                }
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 13,
                    flexShrink: 0,
                    background: meta.bg,
                    border: `1.5px solid ${meta.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={20} color={meta.color} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#0f172a",
                      margin: "0 0 4px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {q.title}
                  </p>
                  <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>
                    {q.subject} · {q.question_count} savol · {MONTHS[q.month]}{" "}
                    {q.year}
                  </p>
                  {q.review_note && (
                    <p
                      style={{
                        fontSize: 11,
                        color: "#dc2626",
                        margin: "4px 0 0",
                      }}
                    >
                      💬 {q.review_note}
                    </p>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "4px 12px",
                      borderRadius: 20,
                      background: meta.bg,
                      color: meta.color,
                      border: `1.5px solid ${meta.border}`,
                    }}
                  >
                    {meta.label}
                  </span>
                  {q.status === "approved" && (
                    <button
                      onClick={() => startSolving(q)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 16px",
                        borderRadius: 10,
                        border: "none",
                        background: "linear-gradient(135deg,#22c55e,#16a34a)",
                        color: "white",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        boxShadow: "0 2px 8px rgba(22,163,74,0.3)",
                        transition: "transform 0.15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.transform = "translateY(-1px)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.transform = "translateY(0)")
                      }
                    >
                      <Play size={13} /> Yechish
                    </button>
                  )}
                  {q.status === "solved" && (
                    <button
                      onClick={() => openReview(q)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 16px",
                        borderRadius: 10,
                        border: "none",
                        background: "linear-gradient(135deg,#3b82f6,#2563eb)",
                        color: "white",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        boxShadow: "0 2px 8px rgba(59,130,246,0.3)",
                        transition: "transform 0.15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.transform = "translateY(-1px)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.transform = "translateY(0)")
                      }
                    >
                      <Eye size={13} /> Natijani ko'rish
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <UploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onSuccess={load}
      />

      {reviewLoading && (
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
              boxShadow: "0 12px 32px rgba(0,0,0,0.2)",
            }}
          >
            <Loader2
              size={18}
              style={{ animation: "spin 0.7s linear infinite" }}
              color="#3b82f6"
            />
            <span style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>
              Natija yuklanmoqda...
            </span>
          </div>
        </div>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
