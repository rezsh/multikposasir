FROM oven/bun:latest AS frontend-builder
WORKDIR /app

COPY frontend/package.json ./frontend/
RUN cd frontend && bun install

COPY frontend/ ./frontend/
RUN cd frontend && bun run build

FROM oven/bun:latest
WORKDIR /app

COPY package.json ./
RUN bun install --production

COPY index.ts tsconfig.json ./
COPY src/ ./src/
COPY database/ ./database/
COPY --from=frontend-builder /app/dist ./dist

VOLUME ["/app/database", "/app/cert", "/app/profile_img"]
EXPOSE 80 443 3000 10000

CMD ["bun", "run", "index.ts"]
