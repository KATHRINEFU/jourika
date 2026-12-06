import express, { type Express } from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { sessionMiddleware } from "./middlewares/session";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// CORS: when serving a non-same-origin client (e.g. the Expo web bundle in
// dev) we still want browsers to send and accept the session cookie. In
// production the website is served by this same server (below), so web +
// api share one origin and this is mostly defensive.
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMiddleware);

app.use("/api", router);

// Serve the built website (artifacts/travel-viz) from this same server so the
// whole app is one service with one URL. The server bundle lives at
// artifacts/api-server/dist/index.mjs; override with WEB_DIST_DIR if needed.
const webDist = process.env["WEB_DIST_DIR"]
  ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../travel-viz/dist/public");
if (existsSync(path.join(webDist, "index.html"))) {
  app.use(express.static(webDist, { index: false, maxAge: "1h" }));
  // Client-side routing: any non-API GET falls back to index.html.
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.set("Cache-Control", "no-cache").sendFile(path.join(webDist, "index.html"));
  });
}

export default app;
