FROM node:22-bookworm-slim

# Install FFmpeg, Python, edge-tts, and Chromium libs required by Remotion
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    ca-certificates \
    fonts-noto-core \
    fonts-noto-extra \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcairo2 \
    && pip3 install --no-cache-dir --break-system-packages edge-tts \
    && ln -sf /usr/bin/python3 /usr/bin/python \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Pre-download Remotion headless shell, pre-bundle composition, and build Next.js
RUN npx remotion browser ensure || true
RUN node scripts/prebundle-remotion.mjs || true
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_OPTIONS="--max-old-space-size=384"
EXPOSE 3000

CMD ["npm", "run", "start"]
