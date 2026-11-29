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
. ./.env

# Step 1: Build and start Docker containers
# Pass --reset to wipe the database volume and start from scratch.
if [ "${1:-}" = "--reset" ]; then
  log "--reset given: removing containers AND database volume..."
  docker compose down -v
else
  docker compose down
fi
log "Building Docker images..."
docker compose build

# Step 1b: GPU or CPU for Ollama
# Ask Docker for a GPU with a throwaway container from the image just built. This
# fails cleanly on machines without a usable NVIDIA GPU (no card, an AMD card, no
# driver, no container toolkit), which then run the model on the CPU.
# Force a choice with OLLAMA_GPU=1 or OLLAMA_GPU=0, e.g. OLLAMA_GPU=0 sh setup.sh
COMPOSE_FILES="-f docker-compose.yml"
OLLAMA_GPU="${OLLAMA_GPU:-auto}"
if [ "$OLLAMA_GPU" = "auto" ]; then
  if docker run --rm --gpus all --entrypoint /bin/true eduquest-ollama > /dev/null 2>&1; then
    OLLAMA_GPU=1
  else
    OLLAMA_GPU=0
  fi
fi
if [ "$OLLAMA_GPU" = "1" ]; then
  COMPOSE_FILES="$COMPOSE_FILES -f docker-compose.gpu.yml"
  log "NVIDIA GPU available: Ollama runs on the GPU"
else
  log "No usable NVIDIA GPU: Ollama runs on the CPU (answers are slower)"
fi
# Explicit -f files turn off Compose's automatic override file, so add it back
if [ -f docker-compose.override.yml ]; then
  COMPOSE_FILES="$COMPOSE_FILES -f docker-compose.override.yml"
fi

log "Starting Docker containers..."
# shellcheck disable=SC2086  # COMPOSE_FILES is a list of flags
docker compose $COMPOSE_FILES up -d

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