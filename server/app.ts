import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { ENV } from "./_core/env";
import { csrfGuard } from "./_core/auth";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { billingRouter } from "./routes/billing";
import { errorHandler } from "./routes/helpers";
import { profileRouter } from "./routes/profile";
import { publicRouter } from "./routes/public";
import { surveysRouter } from "./routes/surveys";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers (CSP allows Tailwind/Recharts inline styles used by Vite build).
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'",
    );
    next();
  });

  // CORS for trusted origins (GitHub Pages landing + local dev frontends).
  // Needed so the Pages waiting page can health-check this API cross-origin.
  const CORS_ORIGINS = (
    process.env.CORS_ORIGINS ??
    "https://shadowxx7777.github.io,http://localhost:5173,http://localhost:3001,http://127.0.0.1:5173"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && CORS_ORIGINS.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-mirah-client");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      if (req.method === "OPTIONS") return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "mirah" }));
  app.use("/api/auth", csrfGuard, authRouter);
  app.use("/api/surveys", csrfGuard, surveysRouter);
  app.use("/api/public", csrfGuard, publicRouter);
  app.use("/api/billing", csrfGuard, billingRouter);
  app.use("/api", csrfGuard, profileRouter);
  app.use("/api/admin", csrfGuard, adminRouter);

  app.use(errorHandler);

  // Production: serve the built SPA with history fallback (API paths excluded).
  if (ENV.isProduction) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.join(here, "public");
    if (fs.existsSync(publicDir)) {
      app.use(
        express.static(publicDir, {
          setHeaders(res, filePath) {
            if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              // Hashed JS/CSS: cache forever (filename changes when content changes)
              res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            } else if (filePath.endsWith(".html")) {
              res.setHeader("Cache-Control", "no-cache");
            }
          },
        }),
      );
      app.get("*", (req, res, next) => {
        if (req.path.startsWith("/api/")) return next();
        res.sendFile(path.join(publicDir, "index.html"));
      });
    }
  }
  return app;
}
