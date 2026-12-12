import { cpSync, writeFileSync } from "node:fs";
cpSync("web", "dist", { recursive: true });
writeFileSync(
  "dist/version.json",
  JSON.stringify({
    version: "0.1.0",
    commit: process.env.GITHUB_SHA || "local",
  }),
);
