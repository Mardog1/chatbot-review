// MapLibre-ийн web worker-ийг public/ руу хуулна (bundler worker-ийг зөв олохгүй байхаас сэргийлнэ).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const src = require.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs");
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(src, join(out, "maplibre-gl-worker.mjs"));
console.log("maplibre worker → public/maplibre/");
