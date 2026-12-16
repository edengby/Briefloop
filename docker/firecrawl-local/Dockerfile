# Firecrawl Local crate 0.1.1 (v2 scrape API; evaluated in firecrawl-eval experiment).
# Build: docker build -t briefloop-firecrawl-local:0.1.1 -f docker/firecrawl-local/Dockerfile .

FROM rust:1.84-bookworm AS builder
ENV CARGO_REGISTRIES_CRATES_IO_PROTOCOL=sparse
# Transitive deps may require edition2024; nightly cargo satisfies the install.
RUN rustup toolchain install nightly \
  && cargo +nightly install firecrawl-local --version 0.1.1 --locked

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