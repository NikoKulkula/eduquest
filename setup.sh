#!/bin/bash

set -e  # Exit on error
set -u  # Treat unset variables as errors

# Logging function
log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1"
}

log "Starting setup process..."

if [ ! -f .env ]; then
  log "ERROR: .env not found. Run: cp .env.example .env and set POSTGRES_PASSWORD"
  exit 1
fi
# shellcheck disable=SC1091
source .env

# Step 1: Build and start Docker containers
# Pass --reset to wipe the database volume and start from scratch.
if [ "${1:-}" = "--reset" ]; then
  log "--reset given: removing containers AND database volume..."
  docker compose down -v
else
  docker compose down
fi
log "Building and starting Docker containers..."
docker compose build
docker compose up -d

# Step 2: Wait for database to be ready
log "Waiting for database to be ready..."
until docker compose exec db pg_isready -h localhost -p 5432 -U "$POSTGRES_USER"; do
  log "Database is not ready yet..."
  sleep 2
done
log "Database is ready!"

# Step 3: Wait for FastAPI service to be ready
log "Waiting for FastAPI service..."
ATTEMPTS=30
SLEEP_INTERVAL=2

for i in $(seq 1 $ATTEMPTS); do
  if curl -s http://localhost:8000/classes > /dev/null; then
    log "FastAPI service is ready"
    break
  fi
  log "Attempt $i/$ATTEMPTS: Waiting for FastAPI service..."
  sleep $SLEEP_INTERVAL
done

# Step 4: Wait for frontend to be ready
log "Waiting for frontend service..."
for i in $(seq 1 $ATTEMPTS); do
  if curl -s http://localhost:80 > /dev/null; then
    log "Frontend service is ready"
    break
  fi
  log "Attempt $i/$ATTEMPTS: Waiting for frontend service..."
  sleep $SLEEP_INTERVAL
done

log "All services are up and running!"
log "You can now access:"
log "- Frontend: http://localhost:80"
log "- API: http://localhost:8000"
log "- Database: localhost:5432"

# Execute populate script
log "Running database population script..."
chmod +x populate.sh
./populate.sh