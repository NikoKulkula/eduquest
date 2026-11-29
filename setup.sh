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
# Step 1b: where Ollama runs, picked automatically in this order:
#   host    Ollama installed on the PC (Docker Desktop only). Uses any GPU Ollama
#           supports, including AMD, Intel and Apple, which Docker Desktop cannot
#           pass to containers.
#   nvidia  Ollama container on an NVIDIA GPU
#   amd     Ollama container on an AMD GPU with ROCm (Linux only)
#   cpu     Ollama container on the CPU (answers are slower)
# Force a choice with OLLAMA_GPU, e.g. OLLAMA_GPU=cpu sh setup.sh
# (OLLAMA_GPU=1 and OLLAMA_GPU=0 still mean nvidia and cpu.)
OLLAMA_GPU="${OLLAMA_GPU:-auto}"
case "$OLLAMA_GPU" in
  1) OLLAMA_GPU=nvidia ;;
  0) OLLAMA_GPU=cpu ;;
  auto|host|nvidia|amd|cpu) ;;
  *) log "ERROR: OLLAMA_GPU must be auto, host, nvidia, amd or cpu"; exit 1 ;;
esac
OLLAMA_MODEL="${OLLAMA_MODEL:-gemma3:4b}"

host_ollama_up() {
  curl -s -m 3 http://localhost:11434/api/version > /dev/null 2>&1
}
if [ "$OLLAMA_GPU" = "auto" ] && host_ollama_up \
   && docker info --format '{{.OperatingSystem}}' 2>/dev/null | grep -q "Docker Desktop"; then
  OLLAMA_GPU=host
fi
if [ "$OLLAMA_GPU" = "host" ] && ! host_ollama_up; then
  log "ERROR: OLLAMA_GPU=host but Ollama is not running on localhost:11434. Start Ollama and try again."
  exit 1
fi

COMPOSE_FILES="-f docker-compose.yml"
if [ "$OLLAMA_GPU" = "host" ]; then
  # The Ollama container is not used, so its image (3.4 GB with the model) is not built
  COMPOSE_FILES="$COMPOSE_FILES -f docker-compose.host-ollama.yml"
fi

log "Building Docker images..."
# shellcheck disable=SC2086  # COMPOSE_FILES is a list of flags
docker compose $COMPOSE_FILES build

if [ "$OLLAMA_GPU" = "auto" ]; then
  # Ask Docker for the GPU with a throwaway container from the image just built.
  # This fails cleanly when there is no card, driver or container toolkit.
  if docker run --rm --gpus all --entrypoint /bin/true eduquest-ollama > /dev/null 2>&1; then
    OLLAMA_GPU=nvidia
  elif [ -e /dev/kfd ] && docker run --rm --device /dev/kfd --device /dev/dri \
       --entrypoint /bin/true eduquest-ollama > /dev/null 2>&1; then
    OLLAMA_GPU=amd
  else
    OLLAMA_GPU=cpu
  fi
fi

case "$OLLAMA_GPU" in
  host)
    log "Ollama on this PC is running: using it, so it can use the GPU"
    log "Making sure $OLLAMA_MODEL is downloaded in it (3.4 GB the first time)..."
    if ! curl -s http://localhost:11434/api/pull \
         -d "{\"model\": \"$OLLAMA_MODEL\", \"stream\": false}" | grep -q '"success"'; then
      log "ERROR: could not download $OLLAMA_MODEL. Try: ollama pull $OLLAMA_MODEL"
      exit 1
    fi
    ;;
  nvidia)
    COMPOSE_FILES="$COMPOSE_FILES -f docker-compose.gpu.yml"
    log "NVIDIA GPU available: Ollama runs on the GPU"
    ;;
  amd)
    COMPOSE_FILES="$COMPOSE_FILES -f docker-compose.amd.yml"
    log "AMD GPU available: building the ROCm Ollama image..."
    # shellcheck disable=SC2086
    docker compose $COMPOSE_FILES build ollama
    log "Ollama runs on the AMD GPU"
    ;;
  cpu)
    log "No usable GPU for Docker: Ollama runs on the CPU (answers are slower)"
    if command -v powershell.exe > /dev/null 2>&1 \
       && powershell.exe -NoProfile -Command "(Get-CimInstance Win32_VideoController).Name" 2>/dev/null \
          | grep -qi 'amd\|radeon\|intel.*arc'; then
      log "Tip: Docker cannot use this PC's GPU, but Ollama for Windows can."
      log "     Install it from https://ollama.com/download, start it and run setup.sh again."
    fi
    ;;
esac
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