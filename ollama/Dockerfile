# Pinned version for reproducible builds; the base image already ships Ollama
FROM ollama/ollama:0.5.7

# Pull the model at build time so the container works offline
RUN ollama serve & sleep 5 && ollama pull llama3.2

EXPOSE 11434
CMD ["serve"]
