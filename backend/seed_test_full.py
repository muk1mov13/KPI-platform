"""
seed_test_full.py — KPI Platform uchun TO'LIQ test ma'lumotlari

Foydalanish:
    python seed_test_full.py --yes

DIQQAT: barcha ma'lumotlar TRUNCATE qilinadi va qaytadan yoziladi.
"""

import argparse
import json
import random
import secrets
import sys
import uuid
from datetime import datetime, date, timedelta

import bcrypt
import psycopg2

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

DSN = "host=localhost port=5432 dbname=kpi_db user=postgres password=root123"

NUM_TEACHERS_PER_DEPT = 8
MONTHS = [(2025, m) for m in range(6, 13)] + [(2026, m) for m in range(1, 6)]
RANDOM_SEED = 42

DEPTS = [
    ("Informatika kafedrasi",   "INF"),
    ("Matematika kafedrasi",    "MAT"),
    ("Fizika kafedrasi",        "FIZ"),
    ("Kimyo kafedrasi",         "KIM"),
    ("Biologiya kafedrasi",     "BIO"),
    ("Tarix kafedrasi",         "TAR"),
    ("O'zbek tili kafedrasi",   "UZB"),
    ("Geografiya kafedrasi",    "GEO"),
    ("Iqtisodiyot kafedrasi",   "IQT"),
    ("Pedagogika kafedrasi",    "PED"),
]

MUDIR_NAMES = [
    ("Karimov Jasur Abdullayevich",  "+998901000001"),
    ("Rahimov Sherzod Toxirovich",   "+998901000002"),
    ("Nazarov Akbar Xolmatovich",    "+998901000003"),
    ("Mirzayev Zafar Hamidovich",    "+998901000004"),
    ("Yusupov Nodir Karimovich",     "+998901000005"),
    ("Toshmatov Bahodir Salimovich", "+998901000006"),
    ("Aliyev Farrux Xudoyberdiyev",  "+998901000007"),
    ("Olimov Rustam Botirovich",     "+998901000008"),
    ("Saidov Anvar Mirzayevich",     "+998901000009"),
    ("Usmonov Doniyor Karimov",      "+998901000010"),
]

MALE_FIRST = [
    "Akmal", "Bekzod", "Davron", "Eldor", "Farrux", "Husan", "Ilhom", "Javohir",
    "Karim", "Lochin", "Mansur", "Nodir", "Olim", "Pulat", "Qodir", "Rustam",
    "Sherzod", "Toxir", "Ulugbek", "Valijon", "Xurshid", "Yusuf", "Zafar",
    "Abdulaziz", "Bahodir", "Doniyor", "Eldorbek", "Hamza", "Ismoil", "Anvar",
]

FEMALE_FIRST = [
    "Aziza", "Barno", "Charos", "Dilfuza", "Elnora", "Feruza", "Gulnoza",
    "Hilola", "Iroda", "Jamila", "Kamila", "Lola", "Madina", "Nilufar",
    "Oydin", "Parizoda", "Rayhona", "Sevinch", "Tursunoy", "Umida",
    "Xolida", "Yulduz", "Zarina", "Gulshod", "Munira", "Saodat", "Zebo",
    "Maxfuza", "Nargiza", "Dildora",
]

LAST_NAMES = [
    "Karimov", "Toshmatov", "Yusupov", "Rahmonov", "Aliyev", "Olimov",
    "Nazarov", "Rustamov", "Saidov", "Tursunov", "Usmonov", "Vohidov",
    "Xolmatov", "Zokirov", "Abdullayev", "Boboyev", "Choriyev", "Davronov",
    "Ergashev", "Faiziyev", "Hamidov", "Islomov", "Jumayev", "Latipov",
    "Mirzayev", "Nodirov", "Sobirov", "Xoliqov", "Rashidov", "Pulatov",
]

# (position, academic_degree, academic_title, teacher_type)
POSITIONS = [
    ("Professor",          "DSc", "Professor", "shtat"),
    ("Dotsent",            "PhD", "Dotsent",   "shtat"),
    ("Dotsent",            "PhD", "Dotsent",   "shtat"),
    ("Katta o'qituvchi",   None,  None,        "shtat"),
    ("Katta o'qituvchi",   None,  None,        "shtat"),
    ("Assistent",          None,  None,        "shtat"),
    ("O'qituvchi",         None,  None,        "shtat"),
    ("O'qituvchi",         None,  None,        "soatbay"),
]

ARTICLE_TITLES = [
    "Sun'iy intellekt asoslari va zamonaviy yondashuvlar",
    "Machine Learning algoritmlarini ta'lim sohasida qo'llash",
    "Big Data tahlili va statistik usullar",
    "Differensial tenglamalar yechishning yangi metodlari",
    "Kvant fizikasi va nanotexnologiya",
    "Organik birikmalar sintezi va ularning xossalari",
    "Bioxilma-xillik va ekotizimlar muhofazasi",
    "O'zbekiston tarixi: Mustaqillik davri tahlili",
    "O'zbek adabiyotida realizm ko'rinishlari",
    "Iqtisodiy o'sish va innovatsion siyosat",
    "Raqamli iqtisodiyot va blockchain texnologiyasi",
    "Pedagogik texnologiyalar va distance learning",
    "Yashil energiya manbalari samaradorligi",
    "Genetika va molekulyar biologiya yangiliklari",
    "Geografik axborot tizimlari (GIS) qo'llanishi",
    "Web texnologiyalar va REST API arxitekturasi",
    "Cybersecurity va ma'lumotlar himoyasi",
    "Mobil ilovalar ishlab chiqish metodologiyasi",
    "Cloud Computing va Kubernetes orkestratsiyasi",
    "Data Science va prediktiv tahlil usullari",
]

TASK_TITLES = [
    "Kafedra metodik kengashi uchun tayyorgarlik",
    "Yangi o'quv qo'llanma loyihasini yozish",
    "Talabalar ilmiy doirasini boshqarish",
    "Ochiq dars rejasini tayyorlash",
    "Hemis tizimida joriy baholarni kiritish",
    "Modul testlarini tuzish va tahlil qilish",
    "Iqtidorli talabalar bilan ishlash hisoboti",
    "Kafedra yillik hisobotini topshirish",
    "Sayyor dars o'tkazish",
    "Magistraturaga qabul ishlari",
    "Konferensiya tashkillashtirish",
    "Yillik o'quv-uslubiy kompleks (UMK) tayyorlash",
    "LMS uchun video kontent yaratish",
    "Talabalar uchun maslahat soatlari",
    "Ilmiy maqola bo'yicha taqriz yozish",
    "Tadbir hisobotini rasmiylashtirish",
]

SUBJECTS = [
    "Algoritmlar va ma'lumotlar tuzilmalari",
    "Matematik tahlil", "Fizika asoslari", "Iqtisodiyot nazariyasi",
    "Pedagogika asoslari", "O'zbek tili", "O'zbekiston tarixi",
    "Geografiya", "Umumiy kimyo", "Umumiy biologiya",
    "Sun'iy intellekt", "Database tizimlari",
]

# ── Status taqsimotlari (weighted) ──
APP_TYPES = ["ochiq_dars", "sayyor_dars", "oquv_qollanma", "ilmiy_daraja", "iqtidorli", "ttj_tadbir"]
APP_STATUSES_W = [("approved", 0.55), ("pending", 0.20), ("rejected", 0.15), ("missed", 0.10)]
ARTICLE_LEVELS_W = [("Mahalliy", 0.50), ("OAK", 0.30), ("Scopus/WoS", 0.20)]
ARTICLE_STATUSES_W = [("accepted", 0.55), ("reviewing", 0.30), ("rejected", 0.15)]
LEVEL_SCORES = {"Mahalliy": 5, "OAK": 10, "Scopus/WoS": 15}


# ─── Helpers ────────────────────────────────────────────────────
def uid():
    return str(uuid.uuid4())


def pw(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def weighted_choice(options):
    r = random.random()
    cumulative = 0.0
    for value, w in options:
        cumulative += w
        if r <= cumulative:
            return value
    return options[-1][0]


def rand_dt(year, month):
    return datetime(year, month, random.randint(1, 28),
                    random.randint(8, 20), random.randint(0, 59))


# ─── MAIN ───────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--yes", action="store_true", help="Tasdiqsiz bajarish")
    args = parser.parse_args()

    if not args.yes:
        ans = input("OGOHLANTIRISH: Barcha ma'lumotlar o'chiriladi. Davom etamizmi? (yes/no): ")
        if ans.strip().lower() not in ("yes", "y"):
            print("Bekor qilindi.")
            return

    random.seed(RANDOM_SEED)
    conn = psycopg2.connect(DSN)
    cur = conn.cursor()

    # ALTER TYPE ADD VALUE autocommit modda bo'lishi kerak
    conn.autocommit = True
    cur.execute("ALTER TYPE articlelevel ADD VALUE IF NOT EXISTS 'OAK'")
    conn.autocommit = False

    try:
        # ═══ 1) TRUNCATE ═══════════════════════════════════
        print("\n[1/13] TRUNCATE...")
        cur.execute("""
            TRUNCATE TABLE audit_logs, survey_responses, quiz_submissions, quiz_questions,
                quizzes, surveys, tasks, messages, applications, articles,
                indicator_records, kpi_results, indicators, indicator_categories,
                teachers, users, departments, roles
            RESTART IDENTITY CASCADE
        """)

        # ═══ 2) ROLES ═══════════════════════════════════════
        print("[2/13] Rollar...")
        cur.execute("""
            INSERT INTO roles(name, description) VALUES
                ('admin',          'Ta''lim sifat xodimi'),
                ('kafedra_mudiri', 'Kafedra mudiri'),
                ('teacher',        'O''qituvchi')
        """)
        cur.execute("SELECT id, name FROM roles")
        roles = {r[1]: r[0] for r in cur.fetchall()}

        # ═══ 3) INDICATOR CATEGORIES ═══════════════════════
        print("[3/13] Indikator kategoriyalari...")
        cur.executemany(
            "INSERT INTO indicator_categories(name, code, sort_order, is_active) VALUES(%s,%s,%s,%s)",
            [
                ("O'quv-uslubiy faoliyat",  "W1", 1, True),
                ("Ilmiy-tadqiqot faoliyat", "W2", 2, True),
                ("Ustoz-shogird faoliyat",  "W3", 3, True),
            ],
        )
        cur.execute("SELECT id, code FROM indicator_categories")
        cats = {r[1]: r[0] for r in cur.fetchall()}

        # ═══ 4) INDICATORS ═════════════════════════════════
        print("[4/13] Indikatorlar...")
        inds_data = [
            ("W1", "Professor o'qituvchining dars jarayonidagi mas'uliyati", "W1_DARS_MAS", "+", 5, "Dars sifati, vaqtni boshqarish.", 1),
            ("W1", "AKT dan foydalanish darajasi", "W1_AKT", "+", 5, "Axborot-kommunikatsiya texnologiyalari.", 2),
            ("W1", "O'quv qo'llanma va uslubiy ko'rsatmalar nashr etish", "W1_OQUV_QOLLANMA", "+", 10, "Vazirlik grifi bilan o'quv qo'llanma.", 3),
            ("W1", "Hemis axborot tizimi bilan ishlashdagi mas'uliyatsizlik", "W1_HEMIS_YOQ", "-", 5, "Davomat, jurnallar.", 4),
            ("W1", "Ochiq darslarni tasdiqlangan reja asosida namunali o'tish", "W1_OCHIQ_DARS", "+", 5, "Namunaviy ochiq dars.", 5),
            ("W1", "Ochiq dars / sayyor dars / tadbir bajarmaslik", "W1_OCHIQ_YOQ", "-", 5, "Belgilangan tadbirni o'tkazmaslik.", 6),
            ("W1", "Dars mashg'ulotining asossiz buzilishi (Sriv)", "W1_SRIV", "-", 10, "Sababsiz dars o'tkazmaslik.", 7),
            ("W1", "LMS uchun raqamli ta'lim resurslarini tayyorlash", "W1_ZAMONAVIY", "+", 5, "Video, interaktiv testlar.", 8),
            ("W1", "Fanga doir tuzilgan testlar sifati", "W1_TEST_SIFAT", "+", 5, "AI baholaydi.", 9),
            ("W1", "Test savollari sifati pastligi", "W1_TEST_PAST", "-", 5, "AI rad etgan testlar.", 10),
            ("W2", "Ilmiy maqola chop etish (OAK, Scopus)", "W2_MAQOLA", "+", 5, "OAK, Mahalliy, Scopus.", 1),
            ("W2", "Ilmiy daraja himoya qilish (PhD, DSc)", "W2_PHD_DSC", "+", 25, "PhD/DSc himoyasi.", 2),
            ("W2", "So'rovnoma natijalari tahlili", "W2_SOROVNOMA", "-", 5, "Talabalar so'rovnomasi.", 3),
            ("W3", "Iqtidorli talabalar bilan ishlash natijalari", "W3_IQTIDORLI", "+", 10, "Shogirdlar olimpiadasi.", 1),
            ("W3", "Ma'naviy-ma'rifiy va tarbiyaviy tadbirlar (TTJ va to'garaklar)", "W3_TADBIR", "+", 5, "Tarbiyaviy tadbirlar.", 2),
            ("W3", "Kafedra mudiri tomonidan ustama (kafedra ishlarida faollik)", "W3_USTAMASI", "+", 5, "Mudir ustamasi.", 3),
        ]
        for cat_code, name, code, sign, score, desc, sort in inds_data:
            cur.execute(
                """INSERT INTO indicators(category_id,name,code,sign,base_score,description,sort_order,is_active)
                   VALUES(%s,%s,%s,%s,%s,%s,%s,%s)""",
                (cats[cat_code], name, code, sign, score, desc, sort, True),
            )

        cur.execute("SELECT id, code, sign, base_score, category_id FROM indicators")
        indicators = cur.fetchall()
        cat_id_to_code = {cid: c for c, cid in cats.items()}

        # Max/Min possible per category
        max_by_cat = {"W1": 0, "W2": 0, "W3": 0}
        min_by_cat = {"W1": 0, "W2": 0, "W3": 0}
        for _, code, sign, base, cat_id in indicators:
            cc = cat_id_to_code[cat_id]
            if sign == "+":
                max_by_cat[cc] += base
            else:
                min_by_cat[cc] -= base
        max_possible = sum(max_by_cat.values())
        min_possible = sum(min_by_cat.values())

        # ═══ 5) DEPARTMENTS ════════════════════════════════
        print("[5/13] Kafedralar...")
        cur.executemany(
            "INSERT INTO departments(name, code) VALUES(%s,%s)",
            DEPTS,
        )
        cur.execute("SELECT id, code FROM departments")
        depts = {r[1]: r[0] for r in cur.fetchall()}

        # ═══ 6) ADMIN ══════════════════════════════════════
        print("[6/13] Admin...")
        admin_id = uid()
        cur.execute(
            """INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,is_active)
               VALUES(%s,%s,%s,%s,%s,%s,%s)""",
            (admin_id, "admin@oxu.uz", pw("Admin@123"),
             "Aliyev Abdulaziz Boqijonovich", "+998901000000",
             roles["admin"], True),
        )

        # ═══ 7) KAFEDRA MUDIRLARI ══════════════════════════
        print("[7/13] Kafedra mudirlari...")
        mudir_records = []  # (user_id, teacher_id, dept_code, email)
        for i, (dept_name, dept_code) in enumerate(DEPTS):
            full_name, phone = MUDIR_NAMES[i]
            email = f"mudir.{dept_code.lower()}@oxu.uz"
            user_id = uid()
            teacher_id = uid()
            cur.execute(
                """INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,department_id,is_active)
                   VALUES(%s,%s,%s,%s,%s,%s,%s,%s)""",
                (user_id, email, pw("Kafedra@123"), full_name, phone,
                 roles["kafedra_mudiri"], depts[dept_code], True),
            )
            cur.execute(
                """INSERT INTO teachers(id,user_id,department_id,employee_id,academic_degree,
                       academic_title,position,teacher_type,hire_date)
                   VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (teacher_id, user_id, depts[dept_code], f"MUD{i+1:03d}",
                 "PhD", "Dotsent", "Kafedra mudiri", "shtat", date(2018, 1, 1)),
            )
            cur.execute(
                "UPDATE departments SET head_teacher_id = %s WHERE id = %s",
                (teacher_id, depts[dept_code]),
            )
            mudir_records.append((user_id, teacher_id, dept_code, email))

        # ═══ 8) O'QITUVCHILAR ══════════════════════════════
        print("[8/13] O'qituvchilar...")
        teacher_records = []  # (user_id, teacher_id, dept_code, email, full_name)
        emp_counter = 1
        used_names = set()

        for dept_name, dept_code in DEPTS:
            for slot, (pos, degree, title, ttype) in enumerate(POSITIONS):
                is_female = (slot % 3 == 0)
                first_pool = FEMALE_FIRST if is_female else MALE_FIRST

                # Unique name
                while True:
                    first = random.choice(first_pool)
                    last = random.choice(LAST_NAMES)
                    if is_female and last.endswith("v"):
                        last = last + "a"
                    middle_root = random.choice(LAST_NAMES).replace("ov", "").replace("ev", "")
                    pat = (middle_root + "ovna") if is_female else (middle_root + "ovich")
                    full_name = f"{last} {first} {pat}"
                    if full_name not in used_names:
                        used_names.add(full_name)
                        break

                email = f"{first.lower()}{emp_counter}@oxu.uz"
                phone = f"+9989012{emp_counter:05d}"
                user_id = uid()
                teacher_id = uid()
                cur.execute(
                    """INSERT INTO users(id,email,hashed_password,full_name,phone,role_id,department_id,is_active)
                       VALUES(%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (user_id, email, pw("Teacher@123"), full_name, phone,
                     roles["teacher"], depts[dept_code], True),
                )
                hire = date(random.randint(2015, 2023), random.randint(1, 12), random.randint(1, 28))
                cur.execute(
                    """INSERT INTO teachers(id,user_id,department_id,employee_id,academic_degree,
                           academic_title,position,teacher_type,hire_date)
                       VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (teacher_id, user_id, depts[dept_code], f"TCH{emp_counter:03d}",
                     degree, title, pos, ttype, hire),
                )
                teacher_records.append((user_id, teacher_id, dept_code, email, full_name))
                emp_counter += 1

        print(f"   → {len(teacher_records)} o'qituvchi yaratildi")

        # ═══ 9) ARTICLES ═══════════════════════════════════
        print("[9/13] Maqolalar...")
        article_inserts = []
        accepted_by_tm = {}  # (teacher_id, year, month) → sum of accepted scores
        accepted_count = 0
        for _ in range(120):
            _, teacher_id, _, _, _ = random.choice(teacher_records)
            level = weighted_choice(ARTICLE_LEVELS_W)
            status = weighted_choice(ARTICLE_STATUSES_W)
            title = random.choice(ARTICLE_TITLES)
            y, m = random.choice(MONTHS)
            created = rand_dt(y, m)
            reviewed_at, reviewed_by = None, None
            if status in ("accepted", "rejected"):
                reviewed_at = created + timedelta(days=random.randint(2, 14))
                reviewed_by = admin_id
            article_inserts.append((
                uid(), teacher_id, title, None, None, None,
                level,
                json.dumps({"score": random.randint(60, 95), "summary": f"{level} darajadagi maqola"}),
                status, reviewed_by, reviewed_at, None,
                created, created,
            ))
            if status == "accepted":
                key = (teacher_id, y, m)
                accepted_by_tm[key] = accepted_by_tm.get(key, 0) + LEVEL_SCORES[level]
                accepted_count += 1

        cur.executemany("""
            INSERT INTO articles(id,teacher_id,title,article_url,pdf_path,content,
                ai_level,ai_analysis,status,reviewed_by,reviewed_at,review_note,
                created_at,updated_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, article_inserts)
        print(f"   → {len(article_inserts)} maqola ({accepted_count} ta qabul qilindi)")

        # ═══ 10) INDICATOR RECORDS + KPI RESULTS ═══════════
        print("[10/13] Indikator yozuvlari va KPI natijalari...")
        ind_record_inserts = []
        kpi_inserts = []

        for year, month in MONTHS:
            for _, teacher_id, _, _, _ in teacher_records:
                total = 0
                w_scores = {"W1": 0, "W2": 0, "W3": 0}

                for ind_id, code, sign, base_score, cat_id in indicators:
                    cc = cat_id_to_code[cat_id]

                    if code == "W2_MAQOLA":
                        # Article'lardan keladi
                        s = accepted_by_tm.get((teacher_id, year, month), 0)
                        done = s > 0
                        score_val = s
                    else:
                        is_plus = (sign == "+")
                        done = random.random() < (0.70 if is_plus else 0.25)
                        score_val = (base_score if is_plus else -base_score) if done else 0

                    ind_record_inserts.append((
                        uid(), teacher_id, ind_id, year, month, done, score_val,
                    ))
                    if done:
                        total += score_val
                        w_scores[cc] += score_val

                grade = "Ustama" if total > 0 else ("Jarima" if total < 0 else "Neytral")
                details = {
                    "categories": [
                        {
                            "cat_id":    cats[k],
                            "cat_name":  k,
                            "cat_code":  k,
                            "total_pct": w_scores[k],
                            "max_pct":   max_by_cat[k],
                            "min_pct":   min_by_cat[k],
                        }
                        for k in ("W1", "W2", "W3")
                    ],
                    "max_possible": max_possible,
                    "min_possible": min_possible,
                }
                kpi_inserts.append((
                    uid(), teacher_id, year, month, total, grade,
                    w_scores["W1"], w_scores["W2"], w_scores["W3"], 0,
                    json.dumps(details),
                ))

        cur.executemany(
            """INSERT INTO indicator_records(id,teacher_id,indicator_id,year,month,is_done,score)
               VALUES(%s,%s,%s,%s,%s,%s,%s)""",
            ind_record_inserts,
        )
        cur.executemany(
            """INSERT INTO kpi_results(id,teacher_id,year,month,total_score,grade,
                   w1_score,w2_score,w3_score,w4_score,details)
               VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            kpi_inserts,
        )
        print(f"   → {len(ind_record_inserts)} indikator yozuvi, {len(kpi_inserts)} KPI natija")

        # ═══ 11) APPLICATIONS ══════════════════════════════
        print("[11/13] Arizalar...")
        app_inserts = []
        for _ in range(200):
            _, teacher_id, _, _, _ = random.choice(teacher_records)
            atype = random.choice(APP_TYPES)
            status = weighted_choice(APP_STATUSES_W)
            y, m = random.choice(MONTHS)
            ld = date(y, m, random.randint(1, 28))
            created = rand_dt(y, m)
            reviewed_at, reviewed_by, review_note = None, None, None
            if status == "approved":
                reviewed_at = created + timedelta(days=random.randint(1, 7))
                reviewed_by = admin_id
                review_note = "Tasdiqlandi"
            elif status == "rejected":
                reviewed_at = created + timedelta(days=random.randint(1, 7))
                reviewed_by = admin_id
                review_note = "Rad etildi: hujjatlar yetarli emas"

            app_inserts.append((
                uid(), teacher_id, atype,
                f"{random.choice(SUBJECTS)} bo'yicha {atype}",
                random.choice(SUBJECTS),
                f"{random.randint(1,4)}{random.choice(['A','B','C'])}{random.randint(20,24)}",
                None,
                ld, f"{random.randint(8,18):02d}:00", random.randint(1, 6),
                f"{random.choice(['Bosh bino', '2-bino', 'Konferens zal'])}, {random.randint(100,500)}-xona",
                f"{atype} bo'yicha ariza tafsilotlari",
                status, reviewed_by, reviewed_at, review_note,
                None, created, created,
            ))
        cur.executemany("""
            INSERT INTO applications(id,teacher_id,app_type,subject,course_name,
                group_number,group_name,lesson_date,lesson_time,lesson_pair,
                location,description,status,reviewed_by,reviewed_at,review_note,
                report_files,created_at,updated_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, app_inserts)
        print(f"   → {len(app_inserts)} ariza")

        # ═══ 12) TASKS ═════════════════════════════════════
        print("[12/13] Vazifalar...")
        task_inserts = []
        teachers_by_dept = {}
        for ur, tr, dc, em, fn in teacher_records:
            teachers_by_dept.setdefault(dc, []).append((ur, tr))
        mudir_user_by_dept = {dc: ur for ur, tr, dc, em in mudir_records}

        for _ in range(160):
            dept_code = random.choice(list(teachers_by_dept.keys()))
            mudir_uid = mudir_user_by_dept[dept_code]
            _, teacher_id = random.choice(teachers_by_dept[dept_code])
            y, m = random.choice(MONTHS)
            due = date(y, m, random.randint(1, 28))
            priority = random.choices(["high", "medium", "low"], weights=[25, 50, 25])[0]
            status = random.choices(["pending", "done", "approved", "rejected", "overdue"],
                                    weights=[25, 20, 35, 15, 5])[0]
            created = rand_dt(y, m)
            completed, review_at, review_by, completion_note, review_note = (None,) * 5
            if status in ("done", "approved", "rejected"):
                completed = created + timedelta(days=random.randint(1, 14))
                completion_note = "Vazifa bajarildi va hisobot taqdim etildi"
            if status == "approved":
                review_at = completed + timedelta(days=random.randint(1, 5))
                review_by = mudir_uid
                review_note = "Tasdiqlandi, sifat yuqori"
            elif status == "rejected":
                review_at = completed + timedelta(days=random.randint(1, 5))
                review_by = mudir_uid
                review_note = "Sifati past, qaytadan bajarish kerak"

            task_inserts.append((
                uid(), teacher_id, mudir_uid, random.choice(TASK_TITLES),
                "Vazifa bo'yicha batafsil ko'rsatmalar va deadline.",
                due, 0, priority, status, completed, completion_note,
                review_at, review_by, review_note, created, created,
            ))
        cur.executemany("""
            INSERT INTO tasks(id,teacher_id,created_by,title,description,due_date,
                bonus_points,priority,status,completed_at,completion_note,
                reviewed_at,reviewed_by,review_note,created_at,updated_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, task_inserts)
        print(f"   → {len(task_inserts)} vazifa")

        # ═══ 13) MESSAGES, SURVEYS, QUIZZES ════════════════
        print("[13/13] Xabarlar, so'rovnomalar, testlar...")

        # ── Messages ──
        msg_subjects = ["Yangi qoidalar", "Hisobot muddati", "Yig'ilish haqida",
                        "KPI eslatma", "Tabriklayman!", "Iltimos, ko'rib chiqing"]
        msg_inserts = []

        # 5 broadcast (admin → all)
        for _ in range(5):
            msg_inserts.append((
                uid(), admin_id, None, random.choice(msg_subjects),
                "Hurmatli xodimlar, e'tibor bering: yangi qoidalar bo'yicha ma'lumot.", False,
                datetime(2026, random.randint(3, 5), random.randint(1, 28), 10, 0),
            ))
        # 30 mudir → teacher
        for _ in range(30):
            dc = random.choice(list(teachers_by_dept.keys()))
            mudir_uid = mudir_user_by_dept[dc]
            teacher_uid, _ = random.choice(teachers_by_dept[dc])
            msg_inserts.append((
                uid(), mudir_uid, teacher_uid, random.choice(msg_subjects),
                "Iltimos, ko'rsatilgan vazifani bajaring va menga xabar bering.",
                random.choice([True, False]),
                datetime(2026, random.randint(1, 5), random.randint(1, 28), 14, 0),
            ))
        # 30 teacher → mudir
        cur.execute("SELECT id, user_id FROM teachers")
        teacher_user_map = {r[0]: r[1] for r in cur.fetchall()}
        for _ in range(30):
            _, teacher_id, dc, _, _ = random.choice(teacher_records)
            mudir_uid = mudir_user_by_dept[dc]
            teacher_user_id = teacher_user_map[teacher_id]
            msg_inserts.append((
                uid(), teacher_user_id, mudir_uid, "Savol",
                "Yuborgan arizam qachongacha ko'rib chiqiladi?",
                random.choice([True, False]),
                datetime(2026, random.randint(1, 5), random.randint(1, 28), 16, 0),
            ))
        # 15 mudir → admin
        for _ in range(15):
            mudir_uid = random.choice([mr[0] for mr in mudir_records])
            msg_inserts.append((
                uid(), mudir_uid, admin_id, "Hisobot",
                "Kafedraning oylik hisobotini taqdim etyapman.",
                random.choice([True, False]),
                datetime(2026, random.randint(2, 5), random.randint(1, 28), 11, 0),
            ))
        cur.executemany(
            """INSERT INTO messages(id,sender_id,recipient_id,subject,body,is_read,created_at)
               VALUES(%s,%s,%s,%s,%s,%s,%s)""",
            msg_inserts,
        )

        # ── Surveys + responses ──
        positive_comments = [
            "Juda yaxshi o'qituvchi, darslari qiziqarli va foydali.",
            "Materialni tushuntirishi a'lo darajada, hammasi tushunarli.",
            "Talabalarni hurmat qiladi va doim yordam beradi.",
            "Vaqtda darsga keladi va sifatli ma'ruzalar o'qiydi.",
            "Mavzular real hayotga moslashtirilgan, juda foydali.",
        ]
        neutral_comments = [
            "O'rtacha darajada. Ba'zi joylarda qiyinroq tushuntiradi.",
            "Yaxshilanish kerak ayrim mavzularda.",
        ]
        survey_inserts = []
        response_inserts = []
        for ur, teacher_id, dc, em, fn in teacher_records:
            sy, sm = random.choice(MONTHS[-6:])
            survey_id = uid()
            token = secrets.token_urlsafe(48)[:64]
            survey_inserts.append((
                survey_id, teacher_id, f"{fn} haqida talabalar so'rovnomasi",
                "Sizning fikringiz biz uchun muhim. Anonim javob bering.",
                token, sy, sm, "active", None, ur,
                rand_dt(sy, sm), None,
            ))
            for _ in range(random.randint(5, 10)):
                rating = random.choices([1, 2, 3, 4, 5], weights=[2, 3, 15, 35, 45])[0]
                if rating >= 4:
                    comment, sentiment = random.choice(positive_comments), "positive"
                elif rating == 3:
                    comment, sentiment = random.choice(neutral_comments), "neutral"
                else:
                    comment, sentiment = "Yaxshilanish kerak, ko'p kamchiliklar bor.", "negative"
                response_inserts.append((
                    uid(), survey_id, rating, comment, sentiment,
                    secrets.token_hex(16),
                    rand_dt(sy, sm),
                ))
        cur.executemany("""
            INSERT INTO surveys(id,teacher_id,title,description,token,year,month,
                status,ai_result,created_by,created_at,closed_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, survey_inserts)
        cur.executemany("""
            INSERT INTO survey_responses(id,survey_id,rating,comment,sentiment,
                voter_fingerprint,created_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s)
        """, response_inserts)

        # ── Quizzes + questions + submissions ──
        quiz_inserts = []
        question_inserts = []
        submission_inserts = []
        for _ in range(20):
            _, teacher_id, _, _, _ = random.choice(teacher_records)
            quiz_id = uid()
            sy, sm = random.choice(MONTHS)
            status = random.choices(["pending", "approved", "rejected", "solved"],
                                    weights=[20, 40, 20, 20])[0]
            qcount = random.randint(8, 15)
            subject = random.choice(SUBJECTS)
            quiz_inserts.append((
                quiz_id, teacher_id, subject, f"Modul testi — {subject}",
                None, qcount, status,
                json.dumps({"score": random.randint(60, 95), "feedback": "Test sifatli tuzilgan"}),
                None, None, None, sy, sm,
                rand_dt(sy, sm),
            ))
            for q in range(qcount):
                question_inserts.append((
                    uid(), quiz_id, q + 1,
                    f"Savol {q+1}: {subject} fani bo'yicha to'g'ri javobni tanlang.",
                    "Variant A", "Variant B", "Variant C", "Variant D",
                    random.choice(["a", "b", "c", "d"]),
                ))
            if status in ("approved", "solved"):
                for _ in range(random.randint(2, 6)):
                    _, sub_tid, _, _, _ = random.choice(teacher_records)
                    sub_pct = random.randint(40, 100)
                    submission_inserts.append((
                        uid(), quiz_id, sub_tid,
                        json.dumps({f"q{i}": random.choice(["a","b","c","d"]) for i in range(1, qcount+1)}),
                        sub_pct, sub_pct >= 60, sub_pct >= 80,
                        rand_dt(sy, sm),
                    ))
        cur.executemany("""
            INSERT INTO quizzes(id,teacher_id,subject,title,file_path,question_count,
                status,ai_quality,review_note,reviewed_by,reviewed_at,year,month,created_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, quiz_inserts)
        cur.executemany("""
            INSERT INTO quiz_questions(id,quiz_id,order_num,question,
                option_a,option_b,option_c,option_d,correct)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, question_inserts)
        cur.executemany("""
            INSERT INTO quiz_submissions(id,quiz_id,teacher_id,answers,score_pct,
                passed,indicator_applied,submitted_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s)
        """, submission_inserts)

        # ═══ COMMIT ════════════════════════════════════════
        conn.commit()
        print("\n" + "="*60)
        print("SEED MUVAFFAQIYATLI YAKUNLANDI!")
        print("="*60)

        # ── Statistika ──
        print("\nSTATISTIKA:")
        print(f"  Kafedralar:          {len(DEPTS)}")
        print(f"  Adminlar:            1")
        print(f"  Kafedra mudirlari:   {len(mudir_records)}")
        print(f"  O'qituvchilar:       {len(teacher_records)}")
        print(f"  Indikator yozuvlari: {len(ind_record_inserts)}")
        print(f"  KPI natijalari:      {len(kpi_inserts)}")
        print(f"  Maqolalar:           {len(article_inserts)} ({accepted_count} accepted)")
        print(f"  Arizalar:            {len(app_inserts)}")
        print(f"  Vazifalar:           {len(task_inserts)}")
        print(f"  Xabarlar:            {len(msg_inserts)}")
        print(f"  So'rovnomalar:       {len(survey_inserts)} ({len(response_inserts)} javob)")
        print(f"  Testlar:             {len(quiz_inserts)} quiz, "
              f"{len(question_inserts)} savol, {len(submission_inserts)} topshiriq")

        grades = {"Ustama": 0, "Neytral": 0, "Jarima": 0}
        for k in kpi_inserts:
            grades[k[5]] += 1
        total_k = sum(grades.values())
        print("\nKPI GRADE TAQSIMOTI:")
        for g, n in grades.items():
            print(f"  {g:10s}: {n:4d} ({n*100//total_k}%)")

        # ── Login ma'lumotlari ──
        print("\nLOGIN MA'LUMOTLARI:")
        print(f"  {'admin@oxu.uz':38s} / Admin@123")
        print(f"\n  Kafedra mudirlari (parol: Kafedra@123):")
        for _, _, dc, email in mudir_records:
            dept_name = next(n for n, c in DEPTS if c == dc)
            print(f"    {email:38s}  →  {dept_name}")
        print(f"\n  O'qituvchilar (parol: Teacher@123) — birinchi 5 tasi:")
        for _, _, dc, email, fn in teacher_records[:5]:
            print(f"    {email:38s}  →  {dc}, {fn}")
        print(f"    ... va boshqa {len(teacher_records) - 5} ta o'qituvchi")
        print()

    except Exception as e:
        conn.rollback()
        print(f"\nXATOLIK: {e}", file=sys.stderr)
        raise
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    main()
