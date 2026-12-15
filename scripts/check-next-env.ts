import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";

const projectDir = process.cwd();
loadEnvConfig(projectDir);
const hash = process.env.WORKSPACE_PASSWORD_HASH ?? "";
console.log("hash repr:", JSON.stringify(hash));
console.log("compare:", bcrypt.compareSync("mondaybrief", hash));