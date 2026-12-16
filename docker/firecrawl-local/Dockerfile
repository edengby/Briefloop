# Firecrawl Local — pinned API compatibility with experiment tag v2.11.162
# Build: docker build -t briefloop-firecrawl-local:2.11.162 -f docker/firecrawl-local/Dockerfile .

FROM rust:1.84-bookworm AS builder
ENV CARGO_REGISTRIES_CRATES_IO_PROTOCOL=sparse
RUN cargo install firecrawl-local --locked

FROM debian:bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    chromium \
    fonts-liberation \
    libnss3 \
    libatk-bridge2.0-0 \
    libgtk-3-0 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
  && rm -rf /var/lib/apt/lists/*
COPY --from=builder /usr/local/cargo/bin/firecrawl-local /usr/local/bin/firecrawl-local
ENV FIRECRAWL_CLOUD=off
ENV CHROME_PATH=/usr/bin/chromium
EXPOSE 3002
CMD ["firecrawl-local", "serve", "--host", "0.0.0.0", "--port", "3002"]