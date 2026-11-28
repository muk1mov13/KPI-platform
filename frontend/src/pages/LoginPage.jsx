import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import {
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  GraduationCap,
  BarChart3,
  Users,
  Award,
  TrendingUp,
  Star,
  Zap,
  Mail,
  Lock,
} from "lucide-react";

/* ── Animatsiya stillari ────────────────────────────────────────── */
const STYLES = `
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes floatA {
    0%,100% { transform: translateY(0px) rotate(-1deg); }
    50%      { transform: translateY(-14px) rotate(1deg); }
  }
  @keyframes floatB {
    0%,100% { transform: translateY(0px) rotate(1deg); }
    50%      { transform: translateY(-10px) rotate(-1deg); }
  }
  @keyframes floatC {
    0%,100% { transform: translateY(0px); }
    50%      { transform: translateY(-8px); }
  }
  @keyframes fadeUp {
    from { opacity:0; transform:translateY(24px); }
    to   { opacity:1; transform:translateY(0); }
  }
  @keyframes fadeIn {
    from { opacity:0; } to { opacity:1; }
  }
  @keyframes pulse2 {
    0%,100% { opacity:1; } 50% { opacity:0.5; }
  }
  @keyframes shimmer {
    0%   { background-position: -200% center; }
    100% { background-position:  200% center; }
  }
  @keyframes orb1 {
    0%,100% { transform: translate(0,0) scale(1); }
    33%     { transform: translate(30px,-20px) scale(1.08); }
    66%     { transform: translate(-15px,25px) scale(0.95); }
  }
  @keyframes orb2 {
    0%,100% { transform: translate(0,0) scale(1); }
    33%     { transform: translate(-25px,20px) scale(0.92); }
    66%     { transform: translate(20px,-30px) scale(1.06); }
  }
  @keyframes dotPulse {
    0%,100% { transform:scale(1); opacity:0.6; }
    50%     { transform:scale(1.5); opacity:1; }
  }
  .login-input:focus { border-color:#818cf8 !important; box-shadow: 0 0 0 3px rgba(129,140,248,0.18) !important; }
  .login-input { transition: border-color 0.2s, box-shadow 0.2s; }
  .login-btn:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 18px 36px rgba(99,102,241,0.48) !important; }
  .login-btn { transition: transform 0.18s, box-shadow 0.18s; }
  .autofill-btn:hover { background:#ede9fe !important; border-color:#a5b4fc !important; }
  .autofill-btn { transition: background 0.15s, border-color 0.15s; }
`;

/* ── Floating stat card ─────────────────────────────────────────── */
function FloatCard({
  icon: Icon,
  label,
  value,
  color,
  anim,
  delay,
  top,
  left,
  right,
  bottom,
}) {
  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        right,
        bottom,
        background: "rgba(255,255,255,0.10)",
        backdropFilter: "blur(16px)",
        border: "1px solid rgba(255,255,255,0.18)",
        borderRadius: 18,
        padding: "14px 18px",
        display: "flex",
        alignItems: "center",
        gap: 12,
        boxShadow: "0 8px 32px rgba(0,0,0,0.22)",
        animation: `${anim} 4s ease-in-out ${delay} infinite`,
        zIndex: 5,
        minWidth: 170,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          flexShrink: 0,
          background: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 4px 14px ${color}66`,
        }}
      >
        <Icon size={19} color="white" />
      </div>
      <div>
        <div
          style={{
            color: "rgba(255,255,255,0.6)",
            fontSize: 11,
            fontWeight: 600,
            marginBottom: 2,
          }}
        >
          {label}
        </div>
        <div style={{ color: "white", fontSize: 17, fontWeight: 800 }}>
          {value}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ASOSIY KOMPONENT
══════════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const { login, loading } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const result = await login(email, password);
    if (result.success) navigate("/");
    else setError(result.message);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        fontFamily: "'Inter','Segoe UI',sans-serif",
      }}
    >
      <style>{STYLES}</style>

      {/* ══════════════════════════════════════════════
          CHAP PANEL — Branding + Animated cards
      ══════════════════════════════════════════════ */}
      <div
        className="hidden lg:flex"
        style={{
          flex: "0 0 52%",
          position: "relative",
          overflow: "hidden",
          background:
            "linear-gradient(145deg,#050818 0%,#0f1535 28%,#1a1060 58%,#2d0a6e 80%,#1a0a3d 100%)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Animated orbs */}
        <div
          style={{
            position: "absolute",
            top: "-10%",
            right: "-8%",
            width: 520,
            height: 520,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(99,102,241,0.38) 0%,transparent 68%)",
            animation: "orb1 12s ease-in-out infinite",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-15%",
            left: "-10%",
            width: 600,
            height: 600,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(168,85,247,0.3) 0%,transparent 65%)",
            animation: "orb2 15s ease-in-out infinite",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "40%",
            left: "30%",
            width: 280,
            height: 280,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(59,130,246,0.18) 0%,transparent 70%)",
            animation: "orb1 18s ease-in-out 3s infinite",
          }}
        />

        {/* Dot grid */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 1,
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.07) 1px,transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Content */}
        <div
          style={{
            position: "relative",
            zIndex: 10,
            display: "flex",
            flexDirection: "column",
            height: "100%",
            padding: "40px 48px",
          }}
        >
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                background: "linear-gradient(135deg,#6366f1,#a855f7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 12px 32px rgba(99,102,241,0.55)",
              }}
            >
              <GraduationCap size={27} color="white" />
            </div>
            <div>
              <div
                style={{
                  color: "white",
                  fontWeight: 900,
                  fontSize: 22,
                  letterSpacing: "-0.5px",
                  lineHeight: 1,
                }}
              >
                KPI
              </div>
              <div
                style={{
                  color: "rgba(167,139,250,0.85)",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "1px",
                  textTransform: "uppercase",
                }}
              >
                Performance Platform
              </div>
            </div>
          </div>

          {/* Center content */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              paddingTop: 32,
              paddingBottom: 32,
              position: "relative",
            }}
          >
            {/* Floating stat cards */}
            <FloatCard
              icon={Users}
              label="Faol o'qituvchilar"
              value="248 ta"
              color="rgba(99,102,241,0.9)"
              anim="floatA"
              delay="0s"
              top="4%"
              left="0%"
            />
            <FloatCard
              icon={TrendingUp}
              label="O'rtacha KPI"
              value="87.4%"
              color="rgba(16,185,129,0.9)"
              anim="floatB"
              delay="1s"
              top="18%"
              right="-4%"
            />
            <FloatCard
              icon={Award}
              label="Ustama olganlar"
              value="134 ta"
              color="rgba(245,158,11,0.9)"
              anim="floatC"
              delay="0.5s"
              bottom="30%"
              right="10%"
            />
            <FloatCard
              icon={BarChart3}
              label="Oy hisoboti"
              value="98.2%"
              color="rgba(239,68,68,0.9)"
              anim="floatA"
              delay="2s"
              bottom="10%"
              left="-3%"
            />

            {/* Main heading */}
            <div style={{ maxWidth: 400, paddingLeft: 4 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  background: "rgba(99,102,241,0.18)",
                  border: "1px solid rgba(129,140,248,0.35)",
                  borderRadius: 999,
                  padding: "6px 14px",
                  marginBottom: 22,
                }}
              >
                <Zap size={13} color="#a5b4fc" />
                <span
                  style={{
                    color: "#a5b4fc",
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.5px",
                  }}
                >
                  Real-time KPI Intelligence
                </span>
              </div>

              <h1
                style={{
                  color: "white",
                  fontSize: 44,
                  fontWeight: 900,
                  lineHeight: 1.15,
                  letterSpacing: "-1.5px",
                  margin: "0 0 18px",
                }}
              >
                O'qituvchilar
                <br />
                <span
                  style={{
                    background:
                      "linear-gradient(90deg,#a5b4fc 0%,#c4b5fd 40%,#f0abfc 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundSize: "200% auto",
                    animation: "shimmer 4s linear infinite",
                  }}
                >
                  samaradorligini
                </span>
                <br />
                <span style={{ color: "rgba(255,255,255,0.92)" }}>
                  oshiring
                </span>
              </h1>

              <p
                style={{
                  color: "rgba(196,181,253,0.7)",
                  fontSize: 15,
                  lineHeight: 1.75,
                  margin: 0,
                }}
              >
                Oliy ta'lim muassasasi o'qituvchilari
                <br />
                faoliyatini avtomatik baholash tizimi
              </p>

              {/* Feature pills */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  marginTop: 28,
                }}
              >
                {[
                  { icon: BarChart3, text: "KPI monitoring" },
                  { icon: Star, text: "Reyting tizimi" },
                  { icon: Award, text: "Bonus hisoblash" },
                ].map(({ icon: Icon, text }) => (
                  <div
                    key={text}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      background: "rgba(255,255,255,0.07)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 10,
                      padding: "8px 14px",
                      color: "rgba(224,231,255,0.85)",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    <Icon size={14} color="#a5b4fc" />
                    {text}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#22c55e",
                animation: "pulse2 2s infinite",
              }}
            />
            <span style={{ color: "rgba(148,163,184,0.6)", fontSize: 12 }}>
              © 2025 OXU · Barcha huquqlar himoyalangan
            </span>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          O'NG PANEL — Login form
      ══════════════════════════════════════════════ */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 24px",
          background:
            "linear-gradient(160deg,#fafbff 0%,#f3f4f9 50%,#ede9f8 100%)",
          minHeight: "100vh",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Soft bg blobs */}
        <div
          style={{
            position: "absolute",
            top: "-5%",
            right: "-5%",
            width: 360,
            height: 360,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(167,139,250,0.12) 0%,transparent 65%)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "5%",
            left: "-8%",
            width: 300,
            height: 300,
            borderRadius: "50%",
            background:
              "radial-gradient(circle,rgba(99,102,241,0.1) 0%,transparent 65%)",
            pointerEvents: "none",
          }}
        />

        {/* Mobile logo */}
        <div
          className="flex lg:hidden"
          style={{ alignItems: "center", gap: 12, marginBottom: 32 }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(99,102,241,0.38)",
            }}
          >
            <GraduationCap size={23} color="white" />
          </div>
          <span
            style={{
              fontWeight: 900,
              fontSize: 22,
              color: "#1e1b4b",
              letterSpacing: "-0.5px",
            }}
          >
            OXU KPI
          </span>
        </div>

        {/* Card */}
        <div
          style={{
            width: "100%",
            maxWidth: 440,
            position: "relative",
            zIndex: 1,
            opacity: mounted ? 1 : 0,
            transform: mounted ? "translateY(0)" : "translateY(28px)",
            transition: "opacity 0.5s ease, transform 0.5s ease",
          }}
        >
          {/* Card glow */}
          <div
            style={{
              position: "absolute",
              inset: -1,
              borderRadius: 30,
              background:
                "linear-gradient(135deg,rgba(99,102,241,0.25),rgba(168,85,247,0.15),rgba(99,102,241,0.25))",
              filter: "blur(1px)",
              zIndex: -1,
            }}
          />

          <div
            style={{
              borderRadius: 28,
              padding: "36px 32px",
              background: "rgba(255,255,255,0.88)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(226,232,240,0.8)",
              boxShadow:
                "0 32px 64px rgba(15,23,42,0.1),0 0 0 1px rgba(255,255,255,0.6)",
            }}
          >
            {/* Header */}
            <div style={{ marginBottom: 30, textAlign: "center" }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 20,
                  margin: "0 auto 18px",
                  background: "linear-gradient(135deg,#4f46e5,#7c3aed,#a855f7)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 12px 30px rgba(99,102,241,0.42)",
                }}
              >
                <GraduationCap size={32} color="white" />
              </div>
              <h2
                style={{
                  fontSize: 26,
                  fontWeight: 900,
                  color: "#0f172a",
                  letterSpacing: "-0.7px",
                  margin: "0 0 8px",
                }}
              >
                Tizimga kirish
              </h2>
              <p
                style={{
                  color: "#64748b",
                  fontSize: 14,
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                Hisobingizga kirish uchun
                <br />
                ma'lumotlaringizni kiriting
              </p>
            </div>

            {/* Error */}
            {error && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  background: "#fff1f2",
                  border: "1.5px solid #fecdd3",
                  borderRadius: 12,
                  padding: "12px 16px",
                  marginBottom: 22,
                  color: "#be123c",
                  fontSize: 13,
                  fontWeight: 500,
                  animation: "fadeUp 0.25s ease",
                }}
              >
                <AlertCircle
                  size={16}
                  style={{ flexShrink: 0, color: "#f43f5e" }}
                />
                {error}
              </div>
            )}

            {/* Form */}
            <form
              onSubmit={handleSubmit}
              style={{ display: "flex", flexDirection: "column", gap: 18 }}
            >
              {/* Email */}
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#374151",
                    marginBottom: 8,
                    letterSpacing: "0.2px",
                  }}
                >
                  Email manzil
                </label>
                <div style={{ position: "relative" }}>
                  <Mail
                    size={16}
                    color="#94a3b8"
                    style={{
                      position: "absolute",
                      left: 14,
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    className="login-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@oxu.uz"
                    required
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "13px 16px 13px 42px",
                      borderRadius: 13,
                      fontSize: 14,
                      background: "#f8fafc",
                      color: "#0f172a",
                      border: "1.5px solid #e2e8f0",
                      outline: "none",
                    }}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#374151",
                    marginBottom: 8,
                    letterSpacing: "0.2px",
                  }}
                >
                  Parol
                </label>
                <div style={{ position: "relative" }}>
                  <Lock
                    size={16}
                    color="#94a3b8"
                    style={{
                      position: "absolute",
                      left: 14,
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    className="login-input"
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "13px 46px 13px 42px",
                      borderRadius: 13,
                      fontSize: 14,
                      background: "#f8fafc",
                      color: "#0f172a",
                      border: "1.5px solid #e2e8f0",
                      outline: "none",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    style={{
                      position: "absolute",
                      right: 13,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "#94a3b8",
                      padding: 4,
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                className="login-btn"
                type="submit"
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "14px 24px",
                  marginTop: 4,
                  borderRadius: 14,
                  border: "none",
                  cursor: loading ? "not-allowed" : "pointer",
                  background: loading
                    ? "linear-gradient(135deg,#a5b4fc,#c4b5fd)"
                    : "linear-gradient(135deg,#4f46e5 0%,#6d28d9 55%,#a855f7 100%)",
                  color: "white",
                  fontWeight: 800,
                  fontSize: 15,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 9,
                  boxShadow: loading
                    ? "none"
                    : "0 12px 28px rgba(99,102,241,0.42)",
                  letterSpacing: "0.3px",
                }}
              >
                {loading ? (
                  <>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        border: "2.5px solid rgba(255,255,255,0.3)",
                        borderTopColor: "white",
                        borderRadius: "50%",
                        animation: "spin 0.7s linear infinite",
                        display: "inline-block",
                      }}
                    />
                    Kirish...
                  </>
                ) : (
                  <>
                    Kirish <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                margin: "26px 0 20px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: 1,
                  background: "linear-gradient(90deg,transparent,#e2e8f0)",
                }}
              />
              <span
                style={{
                  color: "#cbd5e1",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.8px",
                  textTransform: "uppercase",
                }}
              >
                Demo kirish
              </span>
              <div
                style={{
                  flex: 1,
                  height: 1,
                  background: "linear-gradient(90deg,#e2e8f0,transparent)",
                }}
              />
            </div>

            {/* Demo info box */}
            <div
              style={{
                background: "linear-gradient(145deg,#fafbff,#f5f3ff)",
                border: "1.5px solid #ede9fe",
                borderRadius: 16,
                padding: "16px 18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <GraduationCap size={14} color="white" />
                </div>
                <span
                  style={{ fontSize: 13, fontWeight: 700, color: "#4338ca" }}
                >
                  Admin hisobi
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "auto 1fr",
                  gap: "6px 12px",
                  fontSize: 13,
                }}
              >
                <span style={{ color: "#94a3b8", fontWeight: 500 }}>
                  Email:
                </span>
                <code
                  style={{
                    color: "#4f46e5",
                    fontWeight: 700,
                    background: "#eef2ff",
                    padding: "1px 6px",
                    borderRadius: 5,
                  }}
                >
                  admin@oxu.uz
                </code>
                <span style={{ color: "#94a3b8", fontWeight: 500 }}>
                  Parol:
                </span>
                <code
                  style={{
                    color: "#4f46e5",
                    fontWeight: 700,
                    background: "#eef2ff",
                    padding: "1px 6px",
                    borderRadius: 5,
                  }}
                >
                  Admin@123
                </code>
              </div>
              <button
                className="autofill-btn"
                onClick={() => {
                  setEmail("admin@oxu.uz");
                  setPassword("Admin@123");
                }}
                style={{
                  marginTop: 14,
                  width: "100%",
                  padding: "9px",
                  borderRadius: 10,
                  border: "1.5px solid #ddd6fe",
                  background: "#f5f3ff",
                  color: "#6d28d9",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                }}
              >
                <Zap size={13} /> Avtomatik to'ldirish
              </button>
            </div>
          </div>
        </div>

        {/* Bottom label */}
        <p
          style={{
            marginTop: 24,
            color: "#94a3b8",
            fontSize: 12,
            textAlign: "center",
            opacity: mounted ? 1 : 0,
            transition: "opacity 0.8s ease 0.4s",
          }}
        >
          Muammo yuzaga kelsa administrator bilan bog'laning
        </p>
      </div>
    </div>
  );
}
