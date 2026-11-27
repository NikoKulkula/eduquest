#!/bin/bash

set -e  # Exit on error

# Logging function
log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1"
}

log "Starting database population..."

# Step 1: Create the temp_json.json inside the fastapi container
log "Creating temp_json.json using exec_scraping..."
docker compose exec fastapi python -c "
from webscrapers.main import exec_scraping
exec_scraping()
"
log "temp_json.json created successfully!"


# Step 2: Populate the database using temp_json.json
log "Populating the database with temp_json.json..."
docker compose exec fastapi python -c "
import asyncio
from modules.populate_db import populate_courseplans
asyncio.run(populate_courseplans())
"
log "Database populated successfully!"

# Step 3: Remove temp_json.json
log "Removing temp_json.json..."
docker compose exec fastapi rm -f /app/temp_json.json
log "temp_json.json removed successfully!"

log "Database population completed successfully!"
