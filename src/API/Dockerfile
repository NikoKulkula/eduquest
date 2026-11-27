# Use Python 3.12 slim image as the base
FROM python:3.12-slim

# Set the working directory in the container
WORKDIR /app

# Copy requirements file and install dependencies
COPY ../../config/requirements_docker.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy only the necessary application files
COPY src/modules/ src/modules/
COPY src/DB/ src/DB/
COPY src/API/ src/API/
COPY src/webscrapers/ src/webscrapers/

# Set Python path to include the `/app/src` directory
ENV PYTHONPATH=/app/src

# Expose the port FastAPI will use
EXPOSE 8000

# Command to run the FastAPI application with uvicorn
CMD ["uvicorn", "API.courseplanAPI:app", "--host", "0.0.0.0", "--port", "8000"]
