"""Direct psycopg2 seed — no SQLAlchemy/pydantic needed."""

import psycopg2
import bcrypt
import uuid
import random
import json

DSN = "host=localhost port=5432 dbname=kpi_db user=postgres password=root123"


def uid():
    return str(uuid.uuid4())


def pw(p):
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


conn = psycopg2.connect(DSN)
cur = conn.cursor()

# ── TRUNCATE ALL ──────────────────────────────────────────────────────────────
cur.execute("""
    TRUNCATE TABLE audit_logs, survey_responses, quiz_submissions, quiz_questions,
        quizzes, surveys, tasks, messages, applications, articles,
        indicator_records, kpi_results, indicators, indicator_categories,
        teachers, users, departments, roles
    RESTART IDENTITY CASCADE
""")
print("Jadvallar tozalandi")

# ── ROLES ─────────────────────────────────────────────────────────────────────
cur.execute("""
    INSERT INTO roles(name,description) VALUES
        ('admin',          'Ta''lim sifat xodimi'),
        ('kafedra_mudiri', 'Kafedra mudiri'),
        ('teacher',        'O''qituvchi')
""")
cur.execute("SELECT id,name FROM roles")
roles = {r[1]: r[0] for r in cur.fetchall()}
print(f"Roles: {list(roles.keys())}")

# ── DEPARTMENTS ───────────────────────────────────────────────────────────────
cur.executemany(
    "INSERT INTO departments(name,code) VALUES(%s,%s)",
    [
        ("Informatika kafedrasi", "INF"),
        ("Matematika kafedrasi", "MAT"),
        ("Fizika kafedrasi", "FIZ"),
        ("Iqtisodiyot kafedrasi", "IQT"),
        ("Pedagogika kafedrasi", "PED"),
    ],
)
cur.execute("SELECT id,code FROM departments")
depts = {r[1]: r[0] for r in cur.fetchall()}
print(f"Departments: {list(depts.keys())}")

# ── ADMIN ─────────────────────────────────────────────────────────────────────
admin_id = uid()
cur.execute(
    "INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,is_active) VALUES(%s,%s,%s,%s,%s,%s,%s)",
    (
        admin_id,
        "admin@oxu.uz",
        pw("Admin@123"),
        "Aliyev Abdulaziz Boqijonovich",
        "+998901000001",
        roles["admin"],
        True,
    ),
)
print("Admin: admin@oxu.uz / Admin@123")

# ── INDICATOR CATEGORIES (3 ta: W1, W2, W3) ──────────────────────────────────
cur.executemany(
    "INSERT INTO indicator_categories(name,code,sort_order,is_active) VALUES(%s,%s,%s,%s)",
    [
        ("O'quv-uslubiy faoliyat",  "W1", 1, True),
        ("Ilmiy-tadqiqot faoliyat", "W2", 2, True),
        ("Ustoz-shogird faoliyat",  "W3", 3, True),
    ],
)
cur.execute("SELECT id,code FROM indicator_categories ORDER BY sort_order")
cats = {r[1]: r[0] for r in cur.fetchall()}
print(f"Categories: {list(cats.keys())}")

# ── INDICATORS (15 ta) ────────────────────────────────────────────────────────
inds_data = [
    # ─── W1 — O'quv-uslubiy (Teaching) ───────────────────────────────────────
    (
        "W1",
        "Professor o'qituvchining dars jarayonidagi mas'uliyati",
        "W1_DARS_MAS",
        "+",
        5,
        "Dars sifati, o'quvchilar bilan muloqot, vaqtni boshqarish.",
        1,
    ),
    (
        "W1",
        "AKT dan foydalanish darajasi",
        "W1_AKT",
        "+",
        5,
        "Axborot-kommunikatsiya texnologiyalarini darsda qo'llash.",
        2,
    ),
    (
        "W1",
        "O'quv qo'llanma va uslubiy ko'rsatmalar nashr etish",
        "W1_OQUV_QOLLANMA",
        "+",
        10,
        "Vazirlik yoki Universitet Kengashi grifi bilan darslik yoki o'quv qo'llanma chiqarish.",
        3,
    ),
    (
        "W1",
        "Hemis axborot tizimi bilan ishlashdagi mas'uliyatsizlik",
        "W1_HEMIS_YOQ",
        "-",
        5,
        "Hemis tizimida talabalar davomati, jurnallar va oraliq baholarni o'z vaqtida kiritmaslik.",
        4,
    ),
    (
        "W1",
        "Ochiq darslarni tasdiqlangan reja asosida namunali o'tish",
        "W1_OCHIQ_DARS",
        "+",
        5,
        "Kafedra mudiri roziligi va ekspertlar ishtirokida fan bo'yicha namunaviy ochiq dars o'tishi.",
        5,
    ),
    (
        "W1",
        "Ochiq dars / sayyor dars / tadbir bajarmaslik",
        "W1_OCHIQ_YOQ",
        "-",
        5,
        "Belgilangan ochiq dars yoki tadbirni o'tkazmaslik.",
        6,
    ),
    (
        "W1",
        "Dars mashg'ulotining asossiz buzilishi (Sriv)",
        "W1_SRIV",
        "-",
        10,
        "Sababsiz dars o'tkazmaslik, ma'ruza yoki seminar mashg'ulotini o'z vaqtida tashkil qilmaslik.",
        7,
    ),
    (
        "W1",
        "LMS uchun raqamli ta'lim resurslarini tayyorlash",
        "W1_ZAMONAVIY",
        "+",
        5,
        "LMS yoki NB platformasi uchun mualliflik videodarslari va interaktiv test materiallari joylash.",
        8,
    ),
    (
        "W1",
        "Fanga doir tuzilgan testlar sifati",
        "W1_TEST_SIFAT",
        "+",
        5,
        "AI avtomatik baholaydi. Test savollari sifati, pedagogik jihat.",
        9,
    ),
    (
        "W1",
        "Test savollari sifati pastligi",
        "W1_TEST_PAST",
        "-",
        5,
        "AI avtomatik rad etilgan testlar uchun jarima. 50 ball dan past natija.",
        10,
    ),
    # ─── W2 — Ilmiy-tadqiqot (Research) ──────────────────────────────────────
    (
        "W2",
        "Ilmiy maqola chop etish (OAK, Scopus)",
        "W2_MAQOLA",
        "+",
        5,
        "OAK ro'yxatidagi Mahalliy, Xorijiy hamda Scopus / Web of Science bazasidagi maqolalar.",
        1,
    ),
    (
        "W2",
        "Ilmiy daraja himoya qilish (PhD, DSc)",
        "W2_PHD_DSC",
        "+",
        25,
        "Joriy yilda falsafa doktori (PhD) yoki fan doktori (DSc) ilmiy darajasini himoya qilishi.",
        2,
    ),
    (
        "W2",
        "So'rovnoma natijalari tahlili",
        "W2_SOROVNOMA",
        "-",
        5,
        "AI avtomatik. Talabalar so'rovnomasida salbiy natija asosida jarima.",
        3,
    ),
    # ─── W3 — Ustoz-shogird (Service) ────────────────────────────────────────
    (
        "W3",
        "Iqtidorli talabalar bilan ishlash natijalari",
        "W3_IQTIDORLI",
        "+",
        10,
        "Shogirdlarining Nomdor stipendiya yoki Respublika olimpiadalarida g'olib bo'lishi.",
        1,
    ),
    (
        "W3",
        "Ma'naviy-ma'rifiy va tarbiyaviy tadbirlar (TTJ va to'garaklar)",
        "W3_TADBIR",
        "+",
        5,
        "Talabalar turar joyida va universitet miqyosida fanga oid to'garaklar tashkil etish.",
        2,
    ),
    (
        "W3",
        "Kafedra mudiri tomonidan ustama (kafedra ishlarida faollik)",
        "W3_USTAMASI",
        "+",
        5,
        "Kafedra mudiri o'qituvchining kafedra ishlaridagi faolligi uchun har oyda bir marta ustama beradi.",
        3,
    ),
]

for cat_code, name, code, sign, score, desc, sort in inds_data:
    cur.execute(
        "INSERT INTO indicators(category_id,name,code,sign,base_score,description,sort_order,is_active) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)",
        (cats[cat_code], name, code, sign, score, desc, sort, True),
    )

cur.execute(
    "SELECT id,sign,base_score,code,category_id FROM indicators ORDER BY category_id,sort_order"
)
all_inds = cur.fetchall()
print(f"{len(all_inds)} indicators created")

# ── max/min possible — har bir kategoriya uchun ───────────────────────────────
max_by_cat = {}
min_by_cat = {}
for _id, sign, base, code, cat_id in all_inds:
    cur.execute("SELECT code FROM indicator_categories WHERE id=%s", (cat_id,))
    cc = cur.fetchone()[0]
    if sign == "+":
        max_by_cat[cc] = max_by_cat.get(cc, 0) + float(base)
    else:
        min_by_cat[cc] = min_by_cat.get(cc, 0) - float(base)

max_possible = round(sum(max_by_cat.values()), 2)
min_possible = round(sum(min_by_cat.values()), 2)
print(f"Max possible: +{max_possible}%  |  Min possible: {min_possible}%")

# ── KAFEDRA MUDIRLARI (5 ta) ──────────────────────────────────────────────────
mudiri_data = [
    ("j.karimov@oxu.uz",  "Karimov Jasur Abdullayevich",  "+998901000002", "INF"),
    ("sh.rahimov@oxu.uz", "Rahimov Sherzod Toxirovich",   "+998901000003", "MAT"),
    ("a.nazarov@oxu.uz",  "Nazarov Akbar Xolmatovich",    "+998901000004", "FIZ"),
    ("n.yusupov@oxu.uz",  "Yusupov Nodir Karimovich",     "+998901000005", "IQT"),
    ("z.mirzayev@oxu.uz", "Mirzayev Zafar Hamidovich",    "+998901000006", "PED"),
]

for i, (email, name, phone, dept_code) in enumerate(mudiri_data, start=1):
    uid_m = uid()
    cur.execute(
        "INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,department_id,is_active) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)",
        (uid_m, email, pw("Kafedra@123"), name, phone, roles["kafedra_mudiri"], depts[dept_code], True),
    )
    cur.execute(
        "INSERT INTO teachers(id,user_id,department_id,employee_id,position,teacher_type) VALUES(%s,%s,%s,%s,%s,%s)",
        (uid(), uid_m, depts[dept_code], f"MUD{i:03d}", "Dotsent", "shtat"),
    )
print("5 kafedra mudirlari yaratildi")

# ── TEACHERS (15 ta: 3 per department) ───────────────────────────────────────
teachers_data = [
    # INF
    ("m.sobirov@oxu.uz",   "Sobirov Mansur Otajonovich",     "+998901001001", "INF", "shtat",   "Dotsent"),
    ("d.toshmatov@oxu.uz", "Toshmatov Dilshod Hamroyevich",  "+998901001002", "INF", "shtat",   "Katta o'qituvchi"),
    ("g.nazarova@oxu.uz",  "Nazarova Gulnora Ibragimovna",   "+998901001003", "INF", "soatbay", "O'qituvchi"),
    # MAT
    ("m.ergasheva@oxu.uz", "Ergasheva Malika Yusupovna",     "+998901001004", "MAT", "shtat",   "Professor"),
    ("b.xoliqov@oxu.uz",   "Xoliqov Bahodir Salimovich",     "+998901001005", "MAT", "shtat",   "Dotsent"),
    ("n.rashidova@oxu.uz", "Rashidova Nilufar Abdullayevna", "+998901001006", "MAT", "soatbay", "O'qituvchi"),
    # FIZ
    ("a.qodirov@oxu.uz",   "Qodirov Anvar Mirzayevich",      "+998901001007", "FIZ", "shtat",   "Dotsent"),
    ("s.usmonova@oxu.uz",  "Usmonova Sarvinoz Nishonova",    "+998901001008", "FIZ", "shtat",   "Katta o'qituvchi"),
    ("r.xasanov@oxu.uz",   "Xasanov Rustam Botirov",         "+998901001009", "FIZ", "soatbay", "O'qituvchi"),
    # IQT
    ("f.mirzayev@oxu.uz",  "Mirzayev Farrux Xudoyberdiyev",  "+998901001010", "IQT", "shtat",  "Professor"),
    ("x.tursunov@oxu.uz",  "Tursunov Xurshid Kamolov",       "+998901001011", "IQT", "shtat",  "Dotsent"),
    ("o.yunusova@oxu.uz",  "Yunusova Oydin Ortiqova",         "+998901001012", "IQT", "soatbay","O'qituvchi"),
    # PED
    ("l.xolmatova@oxu.uz", "Xolmatova Laylo Tursunova",      "+998901001013", "PED", "shtat",   "Dotsent"),
    ("h.mamatov@oxu.uz",   "Mamatov Hamza Ismoilovich",      "+998901001014", "PED", "shtat",   "Katta o'qituvchi"),
    ("p.rahimova@oxu.uz",  "Rahimova Parizod Norqulova",     "+998901001015", "PED", "soatbay", "O'qituvchi"),
]

teacher_ids = []
for i, (email, name, phone, dept_code, ttype, position) in enumerate(teachers_data, start=1):
    uid_u = uid()
    cur.execute(
        "INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,department_id,is_active) VALUES(%s,%s,%s,%s,%s,%s,%s,%s)",
        (uid_u, email, pw("Teacher@123"), name, phone, roles["teacher"], depts[dept_code], True),
    )
    tid = uid()
    cur.execute(
        "INSERT INTO teachers(id,user_id,department_id,employee_id,position,teacher_type) VALUES(%s,%s,%s,%s,%s,%s)",
        (tid, uid_u, depts[dept_code], f"TCH{i:03d}", position, ttype),
    )
    teacher_ids.append(tid)

print(f"{len(teacher_ids)} teachers created")

# ── INDICATOR RECORDS + KPI RESULTS (3 oy: 2025/03-05) ───────────────────────
cur.execute("SELECT id,code FROM indicator_categories")
cat_lookup = {r[0]: r[1] for r in cur.fetchall()}

random.seed(42)
MONTHS = [(2025, 3), (2025, 4), (2025, 5)]

for year, month in MONTHS:
    for tid in teacher_ids:
        total = 0.0
        w_scores = {"W1": 0.0, "W2": 0.0, "W3": 0.0}

        for ind_id, sign, base_score, code, cat_id in all_inds:
            # W2_MAQOLA uchun seed da random yozmaymiz — faqat articles.py dan keladi
            if code == "W2_MAQOLA":
                continue

            is_plus = sign == "+"
            done = random.random() < (0.70 if is_plus else 0.25)
            score_val = (
                (float(base_score) if is_plus else -float(base_score)) if done else 0.0
            )

            cur.execute(
                "INSERT INTO indicator_records(id,teacher_id,indicator_id,year,month,is_done,score) VALUES(%s,%s,%s,%s,%s,%s,%s)",
                (uid(), tid, ind_id, year, month, done, score_val),
            )

            if done:
                total += score_val
                cat_code = cat_lookup.get(cat_id)
                if cat_code in w_scores:
                    w_scores[cat_code] += score_val

        grade = "Ustama" if total > 0 else ("Jarima" if total < 0 else "Neytral")
        details = {
            "categories": [
                {
                    "cat_id":    cats[k],
                    "cat_name":  k,
                    "cat_code":  k,
                    "total_pct": round(w_scores[k], 2),
                    "max_pct":   round(max_by_cat.get(k, 0), 2),
                    "min_pct":   round(min_by_cat.get(k, 0), 2),
                }
                for k in ("W1", "W2", "W3")
            ],
            "max_possible": max_possible,
            "min_possible": min_possible,
        }

        cur.execute(
            """
            INSERT INTO kpi_results(id,teacher_id,year,month,total_score,grade,w1_score,w2_score,w3_score,w4_score,details)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
            (
                uid(),
                tid,
                year,
                month,
                round(total, 2),
                grade,
                round(w_scores["W1"], 2),
                round(w_scores["W2"], 2),
                round(w_scores["W3"], 2),
                0,
                json.dumps(details),
            ),
        )

    print(f"  {year}/{month:02d} done")

conn.commit()
cur.close()
conn.close()
print("\nSeed muvaffaqiyatli yakunlandi!")
print("  admin@oxu.uz        / Admin@123")
print("  j.karimov@oxu.uz    / Kafedra@123  (Informatika)")
print("  sh.rahimov@oxu.uz   / Kafedra@123  (Matematika)")
print("  a.nazarov@oxu.uz    / Kafedra@123  (Fizika)")
print("  n.yusupov@oxu.uz    / Kafedra@123  (Iqtisodiyot)")
print("  z.mirzayev@oxu.uz   / Kafedra@123  (Pedagogika)")
print("  m.sobirov@oxu.uz    / Teacher@123  (INF)")
print("  m.ergasheva@oxu.uz  / Teacher@123  (MAT)")
