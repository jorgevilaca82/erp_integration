# ERP Integration — Protheus Proxy

A TypeScript library that acts as an authenticated reverse proxy to the TOTVS Protheus REST API. It handles OAuth2 token acquisition and refresh transparently, enforces a URL whitelist, and strips hop-by-hop headers before forwarding requests to Protheus and responses back to the caller.

## How it works

```
Your App  →  /apiprotheus/<path>  →  [whitelist check]  →  [token injection]  →  Protheus API
```

1. **`ProtheusClient`** fetches and caches a JWT access token (password grant). When it expires, the client automatically refreshes it using the refresh token. Concurrent requests that arrive while a login is in-flight share a single auth promise, preventing duplicate logins.
2. **`ensureWhiteListedURLs`** middleware rejects any path not in `PROTHEUS_API_WHITELISTED_PATHS` with a `401`.
3. **`forwardRequestMiddleware`** rebuilds the request (headers, body, method), injects `Authorization: Bearer <token>`, forwards it to Protheus with a 15-second timeout, and pipes the response back.

---

## Requirements

- Node.js 22+ (uses native `fetch` and `Buffer.from(..., 'base64url')`)
- npm 10+

---

## Build

```bash
npm install
npm run build      # tsc → emits to dist/
```

---

## Run (standalone)

The repo includes a small Express app (`src/app.ts`) for testing the proxy on its own.

### 1. Create a `.env` file

```env
PROTHEUS_API_BASE_URL=https://protheus.example.com
PROTHEUS_API_USER=your_user
PROTHEUS_API_PASSWORD=your_password
PROTHEUS_API_AUTH_ENDPOINT=/auth/token        # relative to base URL
PROTHEUS_API_WHITELISTED_PATHS=/customers,/orders,/products
```

`PROTHEUS_API_WHITELISTED_PATHS` is a comma-separated list of exact paths that the proxy will accept (after the `/apiprotheus` prefix).

### 2. Start

```bash
npm start          # node dist/index.js — listens on port 3000
```

Requests to `GET http://localhost:3000/apiprotheus/customers` will be authenticated and forwarded to `https://protheus.example.com/customers`.

---

## Integrate into an existing Node/Express app

### 1. Copy (or install) the source

Copy the `src/protheus/` directory and `src/utils/http-utils.ts` into your project, keeping the relative paths. For example:

```
your-app/
  src/
    protheus/
      protheus.client.ts
      protheus.middlewares.ts
      protheus.tokenManager.ts
      protheus.types.ts
    utils/
      http-utils.ts
```

### 2. Supply the config

The library does not read `process.env` itself — you pass a `ProtheusApiConfig` object when constructing the client, so you can source the values however your app prefers.

```ts
import type { ProtheusApiConfig } from "./protheus/protheus.types.js";

const protheusConfig: ProtheusApiConfig = {
  API_BASE_URL:        process.env.PROTHEUS_API_BASE_URL!,
  API_USER:            process.env.PROTHEUS_API_USER!,
  API_PASSWORD:        process.env.PROTHEUS_API_PASSWORD!,
  API_AUTH_ENDPOINT:   process.env.PROTHEUS_API_AUTH_ENDPOINT!,
  API_WHITELISTED_PATHS: process.env.PROTHEUS_API_WHITELISTED_PATHS!.split(","),
  HOP_BY_HOP_HEADERS: new Set([
    "host", "connection", "keep-alive",
    "proxy-authenticate", "proxy-authorization",
    "te", "trailers", "transfer-encoding", "upgrade", "content-length",
  ]),
};
```

### 3. Mount the proxy on your Express router

```ts
import express from "express";
import ProtheusClient from "./protheus/protheus.client.js";
import {
  ensureWhiteListedURLs,
  forwardRequestMiddleware,
} from "./protheus/protheus.middlewares.js";

const app = express();
app.use(express.json());   // needed if Protheus endpoints accept JSON bodies

const protheusClient = new ProtheusClient(protheusConfig);

app.use(
  "/apiprotheus",
  ensureWhiteListedURLs(protheusConfig.API_WHITELISTED_PATHS),
  forwardRequestMiddleware(protheusClient),
);

app.listen(3000);
```

Any request to `/apiprotheus/<path>` is now proxied to Protheus. Paths that are not in the whitelist receive a `401` before reaching Protheus.

### 4. Use the client directly (without the middleware)

If you need to call Protheus from your own service layer rather than through a proxy route, obtain a token and call the API yourself:

```ts
import ProtheusClient from "./protheus/protheus.client.js";

const client = new ProtheusClient(protheusConfig);

async function fetchCustomers() {
  const token = await client.getAccessToken();   // refreshes automatically

  const res = await fetch(`${protheusConfig.API_BASE_URL}/customers`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  return res.json();
}
```

---

## Environment variables reference

| Variable | Required | Description |
|---|---|---|
| `PROTHEUS_API_BASE_URL` | ✅ | Root URL of the Protheus REST API |
| `PROTHEUS_API_USER` | ✅ | Service account username |
| `PROTHEUS_API_PASSWORD` | ✅ | Service account password |
| `PROTHEUS_API_AUTH_ENDPOINT` | ✅ | Auth endpoint path relative to `BASE_URL` |
| `PROTHEUS_API_WHITELISTED_PATHS` | ✅ | Comma-separated list of allowed proxy paths |

---

## Project structure

```
src/
  protheus/
    protheus.client.ts        # OAuth2 token acquisition and deduplication
    protheus.middlewares.ts   # Express middlewares (whitelist + proxy forward)
    protheus.tokenManager.ts  # In-memory JWT cache with expiry check
    protheus.types.ts         # Shared TypeScript interfaces
  utils/
    http-utils.ts             # HTTP method constants
  env.ts                      # Env variable loader (used by the standalone app)
  api.routes.ts               # Express router wiring (standalone app)
  app.ts                      # Entry point (standalone app)
```
