#!/bin/bash
# Fills the database with course data.
#   ./populate.sh          seed from src/DB/seed_courseplans.json (fast, offline)
#   ./populate.sh --scrape scrape opinto-opas.kamk.fi (currently blocked by a browser check)
set -e

log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1"
}

if [ "${1:-}" = "--scrape" ]; then
  log "Scraping course plans from opinto-opas.kamk.fi..."
  docker compose exec -T fastapi python -m webscrapers.main
else
  log "Seeding course plans from src/DB/seed_courseplans.json..."
  docker compose exec -T fastapi python -m modules.populate_db src/DB/seed_courseplans.json
fi
log "Database population done."
