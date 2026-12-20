ARG PLAYWRIGHT_VERSION=1.65.2
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble

# npm workspaces install at the repository root, so copy the root manifest,
# the lock file, and the manifest of every workspace before installing.
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY packages/ui/package.json packages/ui/
RUN npm ci

WORKDIR /workspace/frontend

CMD ["npm", "run", "test:e2e"]
