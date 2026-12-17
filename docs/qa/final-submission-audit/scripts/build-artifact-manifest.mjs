import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve("docs/qa/final-submission-audit");
const files = [];

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules") continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      const rel = path.relative(root, p).replace(/\\/g, "/");
      if (rel === "ARTIFACT_MANIFEST.json") continue;
      const buf = fs.readFileSync(p);
      files.push({
        path: rel,
        bytes: st.size,
        sha256: crypto.createHash("sha256").update(buf).digest("hex"),
      });
    }
  }
}

walk(root);
files.sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync(
  path.join(root, "ARTIFACT_MANIFEST.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      releaseCommit: "f93f7c76e4e84f6098e54b32fd20b125ac0ff9b7",
      fileCount: files.length,
      files,
    },
    null,
    2,
  ),
);
console.log("files", files.length);