import type { Request, Response, NextFunction, RequestHandler } from "express";
import ProtheusClient from "./protheus.client.ts";

/**
 * * Middleware to ensure that the requested URL is white listed
 * @param req
 * @param res
 * @param next
 */
export const ensureWhiteListedURLs = (whiteList: string[]): RequestHandler => {
  return async (
    req: Request,
    resp: Response,
    next: NextFunction,
  ): Promise<void> => {
    const { path } = req;
    const isWhiteListed = whiteList.some((whiteUrl) => path === whiteUrl);
    if (!isWhiteListed) {
      resp.status(401).json({ error: "URL not whitelisted" });
      return;
    }
    next();
  };
};

export const forwardRequestMiddleware = (
  client: ProtheusClient,
): RequestHandler => {
  const config = client.getConfig();

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // 1. Ensure we have a valid Protheus token
      const token = await client.getAccessToken();
      if (!token) {
        res.status(401).json({
          error:
            "[ForwardRequestMiddleware] Access token is missing or expired",
        });
        return;
      }

      // 2. Build target URL (req.url already strips '/apiProtheus' and keeps query params)
      const targetUrl = new URL(
        req.url.replace(/^\//, ""),
        `${config.API_BASE_URL.replace(/\/$/, "")}/`,
      );

      // 3. Map incoming headers, filter hop-by-hop headers, and inject Bearer token
      const forwardedHeaders = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (!value || config.HOP_BY_HOP_HEADERS.includes(key.toLowerCase())) continue;

        if (Array.isArray(value)) {
          value.forEach((v) => forwardedHeaders.append(key, v));
        } else {
          forwardedHeaders.set(key, value);
        }
      }
      forwardedHeaders.set("Authorization", `Bearer ${token}`);

      // 4. Prepare body for non-GET/HEAD methods
      const hasBody = !["GET", "HEAD"].includes(req.method.toUpperCase());
      let body: BodyInit | undefined;

      if (hasBody && req.body !== undefined) {
        body =
          typeof req.body === "string" ? req.body : JSON.stringify(req.body);
        if (!forwardedHeaders.has("content-type")) {
          forwardedHeaders.set("content-type", "application/json");
        }
      }

      // 5. Forward request to Protheus
      const serviceRes = await fetch(targetUrl.toString(), {
        method: req.method,
        headers: forwardedHeaders,
        body,
        signal: AbortSignal.timeout(15000),
      });

      // 6. Map response headers back to the client
      serviceRes.headers.forEach((value, key) => {
        if (
          !config.HOP_BY_HOP_HEADERS.includes(key.toLowerCase()) &&
          key.toLowerCase() !== "content-encoding"
        ) {
          res.setHeader(key, value);
        }
      });

      // 7. Send status and body back to client
      const responseBuffer = Buffer.from(await serviceRes.arrayBuffer());
      res.status(serviceRes.status).send(responseBuffer);
    } catch (error) {
      next(error);
    }
  };
};
