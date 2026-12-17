export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  scope: string;
  token_type: string;
  expires_in: number;
  hasMFA: boolean;
}

export interface JwtPayload {
  iss?: string;
  sub?: string;
  iat?: number;
  exp?: number;
  userid?: string;
  envId?: string;
}

export interface ProtheusApiConfig {
  API_BASE_URL: string;
  API_USER: string;
  API_PASSWORD: string;
  PROTHEUS_API_ENV: string;
  API_AUTH_ENDPOINT: string;
  API_WHITELISTED_PATHS: string[];
  HOP_BY_HOP_HEADERS: string[];
}
