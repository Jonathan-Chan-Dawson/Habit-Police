# One image for the whole app: FastAPI serves the API under /api and the Expo web build at /.
FROM node:24-slim AS web
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Expo writes these into the public JavaScript at build time, so never put a secret here.
ARG EXPO_PUBLIC_REPORT_MODE=demo
ARG EXPO_PUBLIC_API_URL=
ARG EXPO_PUBLIC_VISITOR_AI=1
# The publishable key only. The secret or service_role key must never be used here.
ARG EXPO_PUBLIC_SUPABASE_URL=
ARG EXPO_PUBLIC_SUPABASE_KEY=
RUN npx expo export -p web

FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.12.5 /uv /usr/local/bin/uv
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy
WORKDIR /srv/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev --no-cache
COPY backend/app ./app
COPY api /srv/api
COPY --from=web /src/frontend/dist /srv/frontend/dist
ENV PATH="/srv/backend/.venv/bin:$PATH"
USER nobody
EXPOSE 8000
# Railway sets PORT and terminates HTTPS in front of the container.
CMD ["sh", "-c", "exec uvicorn app.web:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
