import type { JwtPayload } from "./protheus.types.ts";

export class TokenManager {
  static token: string | null = null;
  static refreshToken: string | null = null;

  /**
   * Stores access_token and refresh_token from the auth response.
   */
  static setTokens(access_token: string, refresh_token: string): void {
    this.token = access_token;
    this.refreshToken = refresh_token;
  }

  /**
   * Clears both tokens from memory.
   */
  static clear(): void {
    this.token = null;
    this.refreshToken = null;
  }

  /**
   * Decodes the JWT payload using Node's native Buffer.
   */
  static decode(token: string | null = this.token): JwtPayload | null {
    if (!token) return null;

    try {
      const payloadSegment = token.split(".")[1];
      if (!payloadSegment) return null;

      const decoded = Buffer.from(payloadSegment, "base64url").toString("utf8");
      return JSON.parse(decoded) as JwtPayload;
    } catch {
      return null;
    }
  }

  /**
   * Returns true if the access token is missing, malformed, or expired.
   */
  static isExpired(bufferSeconds = 60): boolean {
    const payload = this.decode();
    if (!payload?.exp) return true;

    const nowInSeconds = Math.floor(Date.now() / 1000);

    return payload.exp <= nowInSeconds + bufferSeconds;
  }

  /**
   * Returns a valid access token or null if expired/missing.
   */
  static getValidToken(bufferSeconds = 60): string | null {
    return this.isExpired(bufferSeconds) ? null : this.token;
  }

  /**
   * Returns the refresh token
   */
  static getRrefreshToken(): string | null {
    return this.refreshToken;
  }
}
