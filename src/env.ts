import "dotenv/config";
import { readFileSync } from "node:fs";
import { parse } from "yaml";

interface ConfigFile {
  configs: Configs;
}
interface Configs {
  whitelistedPaths: string[];
  hopByhopHeaders: string[];
}

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env variable: ${key}`);
  return value;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

const configFilePath = required("PROTHEUS_API_CONFIG_FILE");
const raw = readFileSync(configFilePath, "utf8");
const parsedConfig = parse(raw) as Partial<ConfigFile> | null;

function loadPathsByDynamicName(key: string): Set<string> {
  const configs = parsedConfig?.configs as Record<string, unknown> | undefined;
  const value = configs?.[key];

  if (!Array.isArray(value)) {
    throw new Error(`Invalid configuration for "${key}" in ${configFilePath}`);
  }

  const normalized = value.map(
    (p) => String(p).trim().replace(/\/+$/, "") || "/",
  );

  return new Set(normalized);
}

const API_WHITELISTED_PATHS = Array.from(
  loadPathsByDynamicName("whitelistedPaths"),
);
const HOP_BY_HOP_HEADERS = Array.from(
  loadPathsByDynamicName("hopByhopHeaders"),
);

export const env = {
  protheus: {
    API_BASE_URL: required("PROTHEUS_API_BASE_URL"),
    API_USER: required("PROTHEUS_API_USER"),
    API_PASSWORD: required("PROTHEUS_API_PASSWORD"),
    PROTHEUS_API_ENV: required("PROTHEUS_API_ENV"),
    API_AUTH_ENDPOINT: required("PROTHEUS_API_AUTH_ENDPOINT"),
    API_WHITELISTED_PATHS: API_WHITELISTED_PATHS,
    HOP_BY_HOP_HEADERS: HOP_BY_HOP_HEADERS,
  },
} as const;
