#!/bin/bash
# ============================================================
#  KPI Platform — Avtomatik ishga tushirish skripti
#  Ishga tushirish: chmod +x start.sh && ./start.sh
# ============================================================

set -e  # Xato bo'lsa to'xtat

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; NC='\033[0m'; BOLD='\033[1m'

log()  { echo -e "${GREEN}[✅]${NC} $1"; }
warn() { echo -e "${YELLOW}[⚠️ ]${NC} $1"; }
err()  { echo -e "${RED}[❌]${NC} $1"; exit 1; }
info() { echo -e "${BLUE}[ℹ️ ]${NC} $1"; }

echo -e "\n${BOLD}╔══════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║     KPI PLATFORM — Ishga Tushirish       ║${NC}"
echo -e "${BOLD}╚══════════════════════════════════════════╝${NC}\n"

# ─── 1. DOCKER TEKSHIRISH ─────────────────────────────────
info "Docker tekshirilmoqda..."
if ! command -v docker &>/dev/null; then
    err "Docker topilmadi!\n  O'rnatish: https://docs.docker.com/get-docker/"
fi
if ! docker info &>/dev/null; then
    err "Docker ishlamayapti. Docker Desktop ni ishga tushiring."
fi
log "Docker topildi: $(docker --version | cut -d' ' -f3)"

# ─── 2. PAPKAGA O'TISH ────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
log "Papka: $SCRIPT_DIR"

# ─── 3. .ENV FAYL ─────────────────────────────────────────
if [ ! -f "backend/.env" ]; then
    warn ".env fayl topilmadi, yaratilmoqda..."
    cp backend/.env.example backend/.env
    log "backend/.env yaratildi"
fi

# ─── 4. DOCKER COMPOSE ISHGA TUSHIRISH ───────────────────
info "Docker konteynerlar ishga tushirilmoqda..."
docker compose down --remove-orphans 2>/dev/null || true
docker compose up -d --build

# ─── 5. DATABASE TAYYOR BO'LISHINI KUTISH ─────────────────
info "PostgreSQL tayyor bo'lishini kutish..."
for i in $(seq 1 30); do
    if docker exec kpi_postgres pg_isready -U postgres &>/dev/null; then
        log "PostgreSQL tayyor!"
        break
    fi
    if [ $i -eq 30 ]; then
        err "PostgreSQL 30 soniyada tayyor bo'lmadi!"
    fi
    echo -n "."
    sleep 1
done

# ─── 6. BACKEND TAYYOR BO'LISHINI KUTISH ─────────────────
info "Backend API tayyor bo'lishini kutish..."
for i in $(seq 1 40); do
    if curl -sf http://localhost:8000/api/health &>/dev/null; then
        log "Backend API tayyor!"
        break
    fi
    if [ $i -eq 40 ]; then
        err "Backend 40 soniyada ishga tushmadi! Log: docker logs kpi_backend"
    fi
    echo -n "."
    sleep 1
done

# ─── 7. SEED DATA ─────────────────────────────────────────
info "Boshlang'ich ma'lumotlar yuklanmoqda..."
if docker exec kpi_backend python seed.py 2>&1 | grep -q "muvaffaqiyatli"; then
    log "Seed data yuklandi!"
else
    warn "Seed data allaqachon mavjud yoki xato. Bu normal."
fi

# ─── 8. NATIJA ────────────────────────────────────────────
echo ""
echo -e "${BOLD}╔══════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║         🎉 MUVAFFAQIYATLI ISHGA TUSHDI!  ║${NC}"
echo -e "${BOLD}╠══════════════════════════════════════════╣${NC}"
echo -e "${BOLD}║  🌐 Frontend:   http://localhost:5173    ║${NC}"
echo -e "${BOLD}║  ⚡ Backend:    http://localhost:8000    ║${NC}"
echo -e "${BOLD}║  📚 API Docs:   http://localhost:8000/api/docs ║${NC}"
echo -e "${BOLD}╠══════════════════════════════════════════╣${NC}"
echo -e "${BOLD}║  👤 Admin login:                         ║${NC}"
echo -e "${BOLD}║     Email:  admin@kpi.uz                 ║${NC}"
echo -e "${BOLD}║     Parol:  Admin123!                    ║${NC}"
echo -e "${BOLD}╚══════════════════════════════════════════╝${NC}"
echo ""
echo -e "  To'xtatish:  ${YELLOW}docker compose down${NC}"
echo -e "  Loglar:      ${YELLOW}docker compose logs -f${NC}"
echo ""
