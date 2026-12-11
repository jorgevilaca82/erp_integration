import { env } from "./env.ts";
import { Router, type Request, type Response } from "express";
import {
  ensureWhiteListedURLs,
  forwardRequestMiddleware,
} from "./protheus/protheus.middlewares.ts";
import ProtheusClient from "./protheus/protheus.client.ts";

const router: Router = Router();

const protheusClient = new ProtheusClient(env.protheus);

// router.get("/getToken", async (req: Request, res: Response) => {
//   const authToken: string = await protheusClient.getAccessToken();
//   res.send(authToken);
// });

router.use("/apiprotheus", [
  ensureWhiteListedURLs(env.protheus.API_WHITELISTED_PATHS),
  forwardRequestMiddleware(protheusClient),
]);

export default router;
