import HttpMethod from "../utils/http-utils.ts";
import { TokenManager } from "./protheus.tokenManager.ts";
import type { AuthTokenResponse, ProtheusApiConfig } from "./protheus.types.ts";
import { posix } from "node:path";

const GrantType = Object.freeze({
  PASSWORD: "password",
  REFRESH_TOKEN: "refresh_token",
});

// Prevents multiple concurrent requests from triggering duplicate logins at the exact same millisecond
let inFlightAuthPromise: Promise<string> | null = null;

export default class ProtheusClient {
  private _config: ProtheusApiConfig;
  static readonly DEFAULT_HEADERS = { "Content-Type": "application/json" };

  constructor(config: ProtheusApiConfig) {
    this._config = config;
  }

  getConfig = (): ProtheusApiConfig => this._config;

  authPath = (): string => {
    return posix.join(
      this._config.PROTHEUS_API_ENV,
      this._config.API_AUTH_ENDPOINT,
    );
  };

  authBaseUrl = (refresh_token?: string | null): URL => {
    const url = new URL(this.authPath(), this._config.API_BASE_URL);
    let params: Record<string, string> = {
      grant_type: GrantType.PASSWORD,
      username: this._config.API_USER,
      password: this._config.API_PASSWORD,
    };

    if (refresh_token) {
      params = {
        grant_type: GrantType.REFRESH_TOKEN,
        refresh_token: refresh_token,
      };
    }

    const searchParams = new URLSearchParams(params);

    url.search = searchParams.toString();

    return url;
  };

  requestPasswordAuth = async (
    refreshToken: string | null,
  ): Promise<AuthTokenResponse> => {
    // 1. Create the AbortController (and optional timeout)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 seconds timeout

    const reqInit = {
      method: HttpMethod.POST,
      headers: { ...ProtheusClient.DEFAULT_HEADERS },
      signal: controller.signal,
    };

    try {
      const res = await fetch(
        new Request(this.authBaseUrl(refreshToken), reqInit),
      );

      // Read the ReadableStream body
      // Using .text() first avoids JSON.parse crashes if the server returns HTML on error
      const rawBody = await res.text();

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} (${res.statusText}): ${rawBody}`);
      }

      return JSON.parse(rawBody) as AuthTokenResponse;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.error("Request timed out or was manually aborted.");
      } else {
        console.error("Authentication failed:", error);
      }
      throw error;
    } finally {
      // Always clear the timer to prevent memory leaks
      clearTimeout(timeoutId);
    }
  };

  getAccessToken = async (): Promise<string> => {
    const acesssToken = TokenManager.getValidToken();
    const refreshToken = TokenManager.getRrefreshToken();

    if (acesssToken) return acesssToken;

    // 3. Deduplicate concurrent auth requests
    if (inFlightAuthPromise) {
      return inFlightAuthPromise;
    }

    inFlightAuthPromise = this.requestPasswordAuth(refreshToken)
      .then((data) => {
        TokenManager.setTokens(data.access_token, data.refresh_token);
        return data.access_token;
      })
      .finally(() => {
        inFlightAuthPromise = null;
      });

    return inFlightAuthPromise;
  };
}
