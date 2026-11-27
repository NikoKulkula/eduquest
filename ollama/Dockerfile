FROM ollama/ollama:latest

# Expose required ports
EXPOSE 11434/udp
EXPOSE 11434/tcp

# Ensure the Ollama client is installed
RUN curl -fsSL https://ollama.ai/install.sh | sh

# Start the Ollama service and pull the required model
RUN nohup bash -c "ollama serve &" && sleep 5 && ollama pull llama3.2

# Command to start the service when the container is run
CMD ["serve"]
