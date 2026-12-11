import "dotenv/config";

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env variable: ${key}`);
  return value;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const env = {
  protheus: {
    API_BASE_URL: required("PROTHEUS_API_BASE_URL"),
    API_USER: required("PROTHEUS_API_USER"),
    API_PASSWORD: required("PROTHEUS_API_PASSWORD"),
    API_AUTH_ENDPOINT: required("PROTHEUS_API_AUTH_ENDPOINT"),
    API_WHITELISTED_PATHS: required("PROTHEUS_API_WHITELISTED_PATHS").split(","),
    HOP_BY_HOP_HEADERS: new Set([
      "host",
      "connection",
      "keep-alive",
      "proxy-authenticate",
      "proxy-authorization",
      "te",
      "trailers",
      "transfer-encoding",
      "upgrade",
      "content-length",
    ]),
  },
} as const;
