# Pinned version for reproducible builds; the base image already ships Ollama.
# docker-compose.amd.yml builds the ROCm variant (AMD GPUs on Linux) with OLLAMA_TAG=<version>-rocm
ARG OLLAMA_TAG=0.40.15
FROM ollama/ollama:${OLLAMA_TAG}

# Pull the model at build time so the container works offline
RUN ollama serve & sleep 5 && ollama pull gemma3:4b

EXPOSE 11434
CMD ["serve"]
