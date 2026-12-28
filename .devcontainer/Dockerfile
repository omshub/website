FROM mcr.microsoft.com/devcontainers/typescript-node:26-bookworm

RUN npm install --prefix /opt/pnpm pnpm@12.31.0
ENV PATH="/opt/pnpm/node_modules/.bin:${PATH}"
