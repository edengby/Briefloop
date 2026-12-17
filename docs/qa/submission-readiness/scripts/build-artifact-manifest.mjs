import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve("docs/qa/submission-readiness");
const files = [];

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules") continue;
      walk(p);
    } else {
      const rel = path.relative(root, p).replace(/\\/g, "/");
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
const out = {
  generatedAt: new Date().toISOString(),
  releaseCommit: "391dc548655cbd7fb1401aae281c0a7785b3ff78",
  root: "docs/qa/submission-readiness",
  fileCount: files.length,
  files,
};
fs.writeFileSync(path.join(root, "ARTIFACT_MANIFEST.json"), JSON.stringify(out, null, 2));
console.log("files", files.length);