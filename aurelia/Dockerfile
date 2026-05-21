# Use official lightweight Python image
FROM python:3.11-slim

# Set environment variables
ENV PYTHONUNBUFFERED=1 \
    PORT=8080

# Set the working directory
WORKDIR /app

# Copy dependency requirements
COPY backend/requirements.txt .

# Install dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application files
COPY backend /app/backend
COPY frontend /app/frontend

# Expose the port that Cloud Run expects
EXPOSE 8080

# Command to run the application using Uvicorn
CMD uvicorn backend.main:app --host 0.0.0.0 --port ${PORT}
