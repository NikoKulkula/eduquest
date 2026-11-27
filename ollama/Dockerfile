# Pinned version for reproducible builds; the base image already ships Ollama
FROM ollama/ollama:0.40.15

# Pull the model at build time so the container works offline
RUN ollama serve & sleep 5 && ollama pull gemma3:4b

EXPOSE 11434
CMD ["serve"]
