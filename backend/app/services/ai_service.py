"""
AI xizmati — Google Gemini integratsiyasi bilan.
Rule-based tahlil Gemini mavjud bo'lmasa ishlatiladi (fallback).
"""

from typing import Optional
import httpx
import json

from app.core.config import settings


# ─── GEMINI KLIENT ────────────────────────────────────────────────────────────


async def _gemini_generate(prompt: str, max_tokens: int = 1024) -> Optional[str]:
    """Gemini API ga so'rov yuborish va javob olish."""
    if not settings.AI_API_KEY:
        return None
    import asyncio

    # Asosiy model, fallback sifatida gemini-2.0-flash
    models_to_try = [settings.AI_MODEL, "gemini-2.0-flash", "gemini-2.0-flash-lite"]

    # gemini-2.5-* thinking modellarda thinkingBudget=0 o'chiradi va 3-4x tezlashadi
    is_thinking_model = "2.5" in (settings.AI_MODEL or "")
    gen_config: dict = {"temperature": 0.4, "maxOutputTokens": max_tokens}
    if is_thinking_model:
        gen_config["thinkingConfig"] = {"thinkingBudget": 0}

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": gen_config,
    }

    async with httpx.AsyncClient(timeout=25) as client:
        for model in models_to_try:
            url = (
                f"{settings.AI_BASE_URL}/models/{model}"
                f":generateContent?key={settings.AI_API_KEY}"
            )
            for attempt in range(2):  # 1 retry per model
                try:
                    resp = await client.post(url, json=payload)
                    if resp.status_code in (429, 503):
                        print(
                            f"[AI] {resp.status_code} ({model}), kutilmoqda {attempt + 1}s..."
                        )
                        await asyncio.sleep(attempt + 1)
                        continue
                    if resp.status_code != 200:
                        break  # Bu model ishlamaydi, keyingisini sinab ko'r
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    # JSON markdown clean
                    clean = text.strip()
                    if clean.startswith("```"):
                        parts = clean.split("```")
                        clean = parts[1] if len(parts) > 1 else clean
                        clean = clean.replace("json", "", 1).strip()
                    try:
                        return json.loads(clean)
                    except Exception:
                        return text
                except Exception as e:
                    print(f"[AI] {model} xatosi: {type(e).__name__}: {str(e)[:80]}")
                    break

    print("[AI] Barcha modellar muvaffaqiyatsiz — fallback ishlatiladi")
    return None


# ─── MAQOLA DARAJASI ANIQLASH ─────────────────────────────────────────────────

INTERNATIONAL_KEYWORDS = [
    "scopus",
    "web of science",
    "wos",
    "q1",
    "q2",
    "springer",
    "elsevier",
    "ieee",
    "nature",
    "science",
    "lancet",
    "wiley",
    "oxford",
    "cambridge",
    "doi",
    "impact factor",
    "indexed",
    "international journal",
]
NATIONAL_KEYWORDS = [
    "milliy",
    "uzbek",
    "o'zbek",
    "respublika",
    "vak",
    "hak",
    "xalqaro",
    "iqtisodiyot",
    "toshkent",
    "samarqand",
    "buxoro",
]
CONFERENCE_KEYWORDS = [
    "conference",
    "konferensiya",
    "anjuman",
    "symposium",
    "workshop",
    "proceedings",
    "abstracts",
    "theses",
]


async def analyze_article(title: str, content: str = "", url: str = "") -> dict:
    """
    Maqola darajasini aniqlash — 4 darajali tizim:
    Mahalliy (+5%) / OAK (+10%) / Scopus (+15%) / Web of Science (+15%)
    Avval Gemini, agar xato bo'lsa — rule-based fallback.
    """
    gemini_prompt = f"""
    Sen ilmiy maqolalarni baholovchi AI ekspertsan. O'zbekiston oliy ta'lim
    tizimi KPI uchun maqolani BATAFSIL tahlil qil va sifatini baholab ber.

    Maqola ma'lumotlari:
    - Sarlavha: {title}
    - URL: {url or "ko'rsatilmagan"}
    - Mazmun (qisqacha): {content[:1200] if content else "ko'rsatilmagan"}

    Darajalar va KPI foizlari:
    1. "Scopus/WoS" — Scopus yoki Web of Science indekslangan jurnal (+15%, eng yuqori)
    2. "OAK" — O'zbekiston OAK ro'yxatidagi yoki nufuzli xalqaro nashriyot (+10%)
    3. "Mahalliy" — Mahalliy nashriyot, universitet jurnali, konferensiya (+5%)

    Tahlilingda quyidagilarni majburiy hisobga ol:
    - Tavsiya etiladigan daraja (level)
    - Adminga foiz tanlashi bo'yicha aniq tavsiya
    - Qisqa kontentli xulosa (summary) — 2-3 gap
    - Yangilik/originallik (novelty) — past/o'rta/yuqori
    - Metodologiya sifati (methodology) — qisqa baho
    - Tezisning kuchli tomonlari (strengths) — 2-3 ta
    - Kamchiliklar (weaknesses) — 2-3 ta
    - Tavsiya etilgan foiz uchun ishonch darajasi (confidence) — 0-100
    - Jurnal/nashriyot turi (journal_type)

    FAQAT quyidagi JSON formatida (qo'shimcha matnsiz) javob ber:
    {{
      "level": "Scopus/WoS" | "OAK" | "Mahalliy",
      "kpi_bonus_percent": 15 | 10 | 5,
      "recommended_pct": 15 | 10 | 5,
      "confidence": 0-100 butun son,
      "score": 0-100 butun son,
      "journal_type": "qisqa tavsif",
      "summary": "2-3 gap maqola haqida",
      "novelty": "past" | "o'rta" | "yuqori",
      "methodology": "qisqa baho",
      "strengths": ["kuchli tomon 1", "kuchli tomon 2"],
      "weaknesses": ["kamchilik 1", "kamchilik 2"],
      "recommendations": ["tavsiya 1", "tavsiya 2", "tavsiya 3"],
      "reasons": ["sabab 1", "sabab 2"],
      "admin_hint": "Admin uchun qisqa maslahat: qaysi foizni tanlash kerakligi va sabab"
    }}
    """
    result = await _gemini_generate(gemini_prompt, max_tokens=3000)
    if isinstance(result, dict) and "level" in result:
        # Level ni normalize qilish
        level_norm = _normalize_level(result["level"])
        result["level"] = level_norm
        result["kpi_bonus_percent"] = LEVEL_BONUS.get(level_norm, 5)
        result["kpi_score"] = LEVEL_SCORES.get(level_norm, 5)
        result["recommended_pct"] = result.get("recommended_pct") or LEVEL_BONUS.get(
            level_norm, 5
        )
        result.setdefault("confidence", result.get("score", 70))
        result.setdefault("summary", "")
        result.setdefault("novelty", "o'rta")
        result.setdefault("methodology", "")
        result.setdefault("strengths", [])
        result.setdefault("weaknesses", [])
        result.setdefault("admin_hint", "")
        result["ai_powered"] = True
        return result

    # Fallback
    return _analyze_article_rules(title, content, url)


# ─── LEVEL MAPPING ───────────────────────────────────────────────────────────
# ArticleLevel enum bilan mos: scopus="Scopus/WoS", vak="OAK", mahalliy="Mahalliy"
LEVEL_BONUS = {
    "Scopus/WoS": 15,
    "OAK": 10,
    "Mahalliy": 5,
}
LEVEL_SCORES = {  # IndicatorRecord uchun foiz
    "Scopus/WoS": 15,
    "OAK": 10,
    "Mahalliy": 5,
}


def _normalize_level(level_text: str) -> str:
    """AI dan kelgan ixtiyoriy darajani 3 ta standart darajadan biriga aylantirish"""
    t = str(level_text).lower()
    if any(k in t for k in ["scopus", "wos", "web of science", "q1", "q2"]):
        return "Scopus/WoS"
    if any(k in t for k in ["oak", "vak", "hak", "attestatsiya", "respublika"]):
        return "OAK"
    return "Mahalliy"


def _analyze_article_rules(title: str, content: str = "", url: str = "") -> dict:
    """Gemini ishlamasa ishlaydigan rule-based tahlil."""
    full_text = (title + " " + content + " " + url).lower()
    intl_score = sum(1 for kw in INTERNATIONAL_KEYWORDS if kw in full_text)
    natl_score = sum(1 for kw in NATIONAL_KEYWORDS if kw in full_text)
    conf_score = sum(1 for kw in CONFERENCE_KEYWORDS if kw in full_text)

    if intl_score >= 3 or any(
        kw in full_text for kw in ["scopus", "web of science", "wos", "q1", "q2"]
    ):
        level = "Scopus/WoS"
        score = min(90 + intl_score, 100)
        recommendations = [
            "Maqola xalqaro darajada ✓",
            "Impact factor tekshiring",
            "Hammuallif xorijiy olimlar qo'shing",
        ]
        reasons = [
            "Scopus/WoS kalit so'zlari aniqlandi",
            f"Xalqaro ko'rsatkich: {intl_score}",
        ]
        novelty = "yuqori"
        strengths = ["Xalqaro indekslangan jurnal", "Yuqori ilmiy ahamiyat"]
        weaknesses = ["Mazmun chuqurroq tahlil talab qiladi"]
        journal_type = "Xalqaro indekslangan jurnal (Scopus/WoS)"
        admin_hint = "AI tavsiyasi: +15% (Scopus/WoS). Maqolaning indekslanganligini DOI/jurnal sayti orqali tasdiqlang."
    elif intl_score >= 1 or any(
        kw in full_text
        for kw in ["vak", "oak", "hak", "springer", "elsevier", "ieee", "wiley"]
    ):
        level = "OAK"
        score = min(65 + intl_score * 3, 85)
        recommendations = [
            "OAK ro'yxatidagi nashr ✓",
            "Scopus indeksiga kiritishga harakat qiling",
            "Impact factor oshiring",
        ]
        reasons = ["OAK/xalqaro nashriyot kalit so'zi aniqlandi"]
        novelty = "o'rta"
        strengths = ["Tan olingan nashriyot", "OAK ro'yxati ehtimoli yuqori"]
        weaknesses = ["Xalqaro indekslar mavjud emas"]
        journal_type = "Milliy OAK ro'yxatidagi jurnal yoki nufuzli xalqaro nashriyot"
        admin_hint = "AI tavsiyasi: +10% (OAK). OAK ro'yxatini rasmiy sayt orqali tekshirish tavsiya etiladi."
    else:
        level = "Mahalliy"
        score = min(20 + (natl_score + conf_score) * 5, 50)
        recommendations = [
            "Xalqaro jurnallarga yuboring",
            "Ingliz tilidagi versiyani tayyorlang",
            "DOI raqami oling",
        ]
        reasons = ["Indekslash belgilariga ega emas"]
        novelty = "past"
        strengths = ["Maqola yozilgan"]
        weaknesses = ["Indekslash belgilari yo'q", "Xalqaro kalit so'zlari kam"]
        journal_type = "Mahalliy nashriyot, universitet jurnali yoki konferensiya"
        admin_hint = (
            "AI tavsiyasi: +5% (Mahalliy). Maqolaning nashr joyini aniqlashtiring."
        )

    return {
        "level": level,
        "kpi_bonus_percent": LEVEL_BONUS[level],
        "kpi_score": LEVEL_SCORES[level],
        "recommended_pct": LEVEL_BONUS[level],
        "score": score,
        "confidence": score,
        "journal_type": journal_type,
        "summary": f"Maqola sarlavhasi va kalit so'zlar tahliliga ko'ra '{level}' darajasiga to'g'ri keladi.",
        "novelty": novelty,
        "methodology": "Avtomatik tahlil (rule-based) — to'liq metodologiya bahosi uchun AI kerak",
        "strengths": strengths,
        "weaknesses": weaknesses,
        "recommendations": recommendations,
        "reasons": reasons,
        "admin_hint": admin_hint,
        "international_keywords_found": intl_score,
        "national_keywords_found": natl_score,
        "ai_powered": False,
    }


# ─── O'QITUVCHI TAHLILI (GEMINI) ─────────────────────────────────────────────


async def analyze_teacher_ai(
    teacher_name: str,
    department: str,
    history: list,
    latest_score: float,
    strengths: list,
    weaknesses: list,
) -> dict:
    """
    Gemini orqali o'qituvchi uchun shaxsiy tavsiya va tahlil.
    history: [{year, month, score, grade}]
    """
    history_text = "\n".join(
        [
            f"  {h['year']}/{h['month']:02d}: {h['score']:+.1f}% ({h['grade']})"
            for h in history[-6:]  # so'nggi 6 oy
        ]
    )

    prompt = f"""
Sen oliy ta'lim KPI tizimida o'qituvchi faoliyatini tahlil qiluvchi AI assistantsan.
KPI tizimi foiz asosida ishlaydi: musbat foiz — ustama, manfiy foiz — jarima.

O'qituvchi: {teacher_name}
Kafedra: {department or "noma'lum"}
So'nggi KPI foizi: {latest_score:+.1f}%
Kuchli tomonlar: {", ".join(strengths) if strengths else "aniqlanmagan"}
Zaif tomonlar: {", ".join(weaknesses) if weaknesses else "aniqlanmagan"}

KPI tarixi (so'nggi oylar):
{history_text if history_text else "  Ma'lumot yo'q"}

Ushbu ma'lumotlar asosida JSON formatida tahlil ber:
{{
  "summary": "2-3 jumlali umumiy baho (o'zbek tilida)",
  "strengths_analysis": "kuchli tomonlar tahlili (1-2 jumla)",
  "improvement_areas": "yaxshilanishi kerak bo'lgan sohalar (1-2 jumla)",
  "recommendations": ["aniq tavsiya 1", "aniq tavsiya 2", "aniq tavsiya 3"],
  "motivation": "rag'batlantiruvchi xulosa (1 jumla)"
}}
"""
    result = await _gemini_generate(prompt, max_tokens=600)
    if isinstance(result, dict) and "summary" in result:
        result["ai_powered"] = True
        return result

    # Fallback
    return {
        "summary": _rule_based_summary(latest_score),
        "strengths_analysis": f"Kuchli tomonlar: {', '.join(strengths[:2]) if strengths else 'aniqlanmagan'}",
        "improvement_areas": f"Yaxshilanishi kerak: {', '.join(weaknesses[:2]) if weaknesses else "yo'q"}",
        "recommendations": _rule_based_recommendations(latest_score, weaknesses),
        "motivation": "Istiqbolga ishoning va izchil mehnat qiling!",
        "ai_powered": False,
    }


# ─── KAFEDRA REYTINGI AI TAHLILI ─────────────────────────────────────────────


async def analyze_department_ai(ranking: list, year: int, month: int) -> str:
    """
    Gemini orqali kafedralar reytingiga umumiy tahlil.
    ranking: [{dept_name, avg_score, grade, trend}]
    """
    if not ranking:
        return "Ma'lumot yetarli emas."

    ranking_text = "\n".join(
        [
            f"  {i + 1}. {d['dept_name']}: {d['avg_score']:+.1f}% ({d['grade']}) — trend: {d['trend']}"
            for i, d in enumerate(ranking)
        ]
    )

    prompt = f"""
Sen oliy ta'lim muassasasi KPI monitoring tizimining AI assistantisan.

{year}-yil {month}-oy kafedra reytingi:
{ranking_text}

Quyidagi JSON formatida qisqa tahlil ber (o'zbek tilida):
{{
  "overall": "umumiy holat haqida 2 jumlali baho",
  "best_dept_comment": "eng yaxshi kafedra haqida izoh",
  "weak_dept_comment": "eng zaif kafedra uchun tavsiya",
  "action_items": ["muhim qadam 1", "muhim qadam 2"]
}}
"""
    result = await _gemini_generate(prompt, max_tokens=400)
    if isinstance(result, dict) and "overall" in result:
        result["ai_powered"] = True
        return result

    # Fallback
    best = ranking[0]
    worst = ranking[-1]
    return {
        "overall": (
            f"Jami {len(ranking)} ta kafedra baholandi. "
            f"O'rtacha foiz: {sum(d['avg_score'] for d in ranking) / len(ranking):+.1f}%."
        ),
        "best_dept_comment": f"🏆 {best['dept_name']} — {best['avg_score']:+.1f}% bilan yetakchi.",
        "weak_dept_comment": f"⚠️ {worst['dept_name']} ({worst['avg_score']:+.1f}%) qo'shimcha e'tiborga muhtoj.",
        "action_items": [
            "Past ko'rsatkichli o'qituvchilar bilan individual ishlang",
            "Yetakchi kafedralar tajribasini tarqating",
        ],
        "ai_powered": False,
    }


# ─── MONITORING TAVSIYA ───────────────────────────────────────────────────────


async def generate_monitoring_insight(
    indicator_name: str, values: list, unit: str = ""
) -> dict:
    """Bitta indikator bo'yicha AI prognoz."""
    if not values:
        return {"insight": "Ma'lumot yo'q", "trend": "stable", "suggestion": ""}

    avg = sum(values) / len(values)

    if len(values) >= 2 and values[-1] > values[-2]:
        trend, insight = "up", f"O'sish (+{values[-1] - values[-2]:.1f}{unit})"
    elif len(values) >= 2 and values[-1] < values[-2]:
        trend, insight = "down", f"Pasayish ({values[-1] - values[-2]:.1f}{unit})"
    else:
        trend, insight = "stable", f"Barqaror ({avg:.1f}{unit} o'rtacha)"

    # Gemini tavsiya
    prompt = f"""
KPI indikatori «{indicator_name}» bo'yicha qiymatlar: {values}
Trend: {trend}, O'rtacha: {avg:.1f}{unit}

JSON formatida qisqa tavsiya ber:
{{"suggestion": "1-2 jumlali aniq tavsiya (o'zbek tilida)"}}
"""
    result = await _gemini_generate(prompt, max_tokens=150)
    suggestion = ""
    if isinstance(result, dict) and "suggestion" in result:
        suggestion = result["suggestion"]
    elif isinstance(result, str):
        suggestion = result[:200]
    else:
        suggestion = _default_suggestion(indicator_name, trend)

    return {
        "trend": trend,
        "insight": insight,
        "suggestion": suggestion,
        "avg": round(avg, 1),
        "max": round(max(values), 1),
        "min": round(min(values), 1),
    }


# ─── YORDAMCHI FALLBACK FUNKSIYALAR ──────────────────────────────────────────


def _rule_based_summary(score: float) -> str:
    if score > 20:
        return "Ustama natija. O'qituvchi yuqori faollik ko'rsatmoqda."
    if score > 0:
        return "Musbat natija. Bir qancha yo'nalishlarni yanada rivojlantirish mumkin."
    if score == 0:
        return "Neytral natija. Faollikni oshirish tavsiya etiladi."
    if score > -20:
        return "Salbiy ko'rsatkichlar mavjud. Bir nechta muhim yo'nalishlar yaxshilanishi shart."
    return "Jarima zonasida. Zudlik bilan qo'shimcha chora ko'rish kerak."


def _rule_based_recommendations(score: float, weaknesses: list) -> list:
    recs = []
    if weaknesses:
        recs.append(f"Zaif sohalarga e'tibor qarating: {', '.join(weaknesses[:2])}")
    if score < 0:
        recs.append("Barcha indikatorlar bo'yicha faollikni oshiring")
        recs.append("Kafedra mudiri bilan maslahatlashing")
    elif score == 0:
        recs.append("Ilmiy faoliyatni kuchaytiring")
        recs.append("Ochiq dars va tadbirlarni ko'paytiring")
    else:
        recs.append("Tajribangizni yosh o'qituvchilarga o'rgating")
        recs.append("Xalqaro loyihalarda ishtirok eting")
    return recs[:3]


def _default_suggestion(indicator_name: str, trend: str) -> str:
    if trend == "down":
        return f"«{indicator_name}» ko'rsatkichi pasaymoqda. Sababini aniqlash va chora ko'rish tavsiya etiladi."
    elif trend == "up":
        return f"«{indicator_name}» yaxshilanmoqda. Bu tajribani boshqa o'qituvchilarga tarqating."
    return f"«{indicator_name}» barqaror. Yangi imkoniyatlar qidirish tavsiya etiladi."


def _score_to_grade(score: float) -> str:
    if score > 0:
        return "Ustama"
    if score < 0:
        return "Jarima"
    return "Neytral"


# ─── MONITORING: KAFEDRA INDIKATOR AI TAVSIYASI ───────────────────────────────


async def generate_dept_indicator_advice(ind_name: str, dept_data: list) -> str:
    """
    Bitta indikator bo'yicha kafedralar taqqoslanishi uchun AI tavsiya.
    dept_data: [{name, last_value}]
    """
    if not dept_data:
        return "Ma'lumot yo'q."

    sorted_data = sorted(dept_data, key=lambda x: x["last_value"])
    rows = "\n".join(
        f"  • {d['name']}: {d['last_value']:.0f}%" for d in reversed(sorted_data)
    )
    prompt = f"""
Sen oliy ta'lim KPI monitoring assistantisan. O'zbek tilida javob ber.

«{ind_name}» indikatori bo'yicha kafedra natijalari:
{rows}

Quyidagi JSON formatida qisqa tahlil ber:
{{
  "summary": "Umumiy holat haqida 1-2 jumla",
  "best": "Eng yaxshi kafedraga izoh (1 jumla)",
  "worst": "Eng zaif kafedraga aniq tavsiya (1 jumla)",
  "action": "Tezkor choralar (1-2 jumla)"
}}
"""
    result = await _gemini_generate(prompt, max_tokens=300)
    if isinstance(result, dict) and "summary" in result:
        parts = [
            result.get("summary", ""),
            result.get("best", ""),
            result.get("worst", ""),
            result.get("action", ""),
        ]
        return "\n".join(p for p in parts if p)

    # Fallback
    worst = sorted_data[0]
    best = sorted_data[-1]
    return (
        f"📊 '{ind_name}' bo'yicha tahlil:\n"
        f"• Eng yuqori natija: {best['name']} ({best['last_value']:.0f}%)\n"
        f"• Eng past natija: {worst['name']} ({worst['last_value']:.0f}%) — e'tiborni talab qiladi.\n"
        f"• Tavsiya: {worst['name']} kafedrasi o'qituvchilariga qo'shimcha treninglar zarur."
    )


# ─── MONITORING: O'QITUVCHI TREND AI TAVSIYASI ────────────────────────────────


async def generate_teacher_monitoring_advice(name: str, scores: list) -> str:
    """
    O'qituvchi oylik KPI dinamikasi uchun Gemini AI matn tavsiyasi.
    scores: float list (chronologik oylik KPI foizlari)
    """
    if not scores:
        return "Hali natijalar mavjud emas."

    try:
        import numpy as np

        x = np.arange(len(scores))
        y = np.array([float(s) for s in scores])
        coeffs = np.polyfit(x, y, 1) if len(scores) >= 2 else [0, float(scores[-1])]
        next_val = int(round(float(np.polyval(coeffs, len(scores)))))
    except Exception:
        n = len(scores)
        slope = (float(scores[-1]) - float(scores[0])) / max(n - 1, 1) if n > 1 else 0
        next_val = int(round(float(scores[-1]) + slope))

    avg = int(round(sum(float(s) for s in scores) / len(scores)))
    prompt = f"""
Sen oliy ta'lim KPI monitoring assistantisan. O'zbek tilida qisqa javob ber.

O'qituvchi: {name}
Oylik KPI foizlari: {[int(round(float(s))) for s in scores]}
O'rtacha: {avg:+d}%, Keyingi oy bashorati: {next_val:+d}%

Quyidagi JSON formatida tavsiya ber:
{{
  "trend_comment": "dinamika haqida 1 jumla",
  "forecast_comment": "bashorat haqida 1 jumla",
  "advice": "eng muhim tavsiya (1-2 jumla)"
}}
"""
    result = await _gemini_generate(prompt, max_tokens=250)
    if isinstance(result, dict) and "advice" in result:
        parts = [
            result.get("trend_comment", ""),
            result.get("forecast_comment", ""),
            result.get("advice", ""),
        ]
        return "\n".join(p for p in parts if p)

    # Fallback
    avg_f = int(round(sum(float(s) for s in scores) / len(scores)))
    trend_txt = ""
    if len(scores) >= 2:
        diff = int(round(float(scores[-1]) - float(scores[-2])))
        trend_txt = (
            f"📈 So'nggi oyda {'+' if diff > 0 else ''}{diff}% ga o'zgardi. "
            f"{'Ijobiy dinamika!' if diff > 0 else "E'tibor talab qiladi."}"
        )
    forecast_txt = f"🔮 Keyingi oy bashorati: taxminan {next_val:+d}%."
    advice_txt = (
        "✅ Ustama natija! Davom eting."
        if avg_f > 20
        else "⚠️ Musbat natija. Zaif indikatorlarga e'tibor bering."
        if avg_f > 0
        else "❗ Jarima zonasi. Darhol chora ko'rish zarur."
    )
    return f"{trend_txt}\n{forecast_txt}\n{advice_txt}".strip()
