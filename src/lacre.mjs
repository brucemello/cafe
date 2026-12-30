// Recalcula o código do script na política de segurança (CSP) de index.html
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const f = new URL("../index.html", import.meta.url), s = readFileSync(f, "utf8");
const all = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (all.length !== 1) throw new Error("Esperava 1 script na página, achei " + all.length);
const h = createHash("sha256").update(all[0][1]).digest("base64");
writeFileSync(f, s.replace(/'sha256-[^']*'/, `'sha256-${h}'`));
console.log("ok", h);
