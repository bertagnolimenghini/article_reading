#!/usr/bin/env node
/**
 * 提交与构建前密钥泄露检查脚本。
 *
 * 检查全部 Git 追踪文件（以及可选的 dist 构建产物），拦截：
 * - 误提交的 .env / 密钥库 / 私钥文件
 * - 疑似真实 API Key（sk-*、AIza*）、GitHub PAT（ghp_*、github_pat_*）与 PEM 私钥
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const FORBIDDEN_TRACKED_FILE_PATTERNS = [
  /^\.env(?!\.example$)/iu,
  /(?:^|\/)\.env(?!\.example$)/iu,
  /\.(?:keystore|jks|pem|key|p12)$/iu,
  /(?:^|\/)local\.properties$/iu,
  /^data\/article-reading-sync\.json$/iu,
];

const SKIP_CONTENT_PATTERNS = [
  /^pnpm-lock\.yaml$/u,
  /\.(?:png|jpg|jpeg|webp|ico|jar|apk|pdf|woff2?)$/iu,
];

const SECRET_PATTERNS = [
  { name: "API Key (sk-*)", regex: /\bsk-(?:proj-|ant-|or-v1-)?[A-Za-z0-9_-]{20,}\b/gu },
  { name: "GitHub Classic PAT (ghp_*)", regex: /\bghp_[A-Za-z0-9]{20,}\b/gu },
  { name: "GitHub Fine-grained PAT", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/gu },
  { name: "Google API Key (AIza*)", regex: /\bAIza[0-9A-Za-z_-]{30,}\b/gu },
  { name: "Private Key Block", regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/gu },
];

function listTrackedFiles() {
  const output = execFileSync("git", ["ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  return output.split("\0").filter(Boolean);
}

function listFilesRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

const findings = [];

for (const file of listTrackedFiles()) {
  if (FORBIDDEN_TRACKED_FILE_PATTERNS.some((pattern) => pattern.test(file))) {
    findings.push(`禁止追踪的敏感文件：${file}`);
    continue;
  }
  if (SKIP_CONTENT_PATTERNS.some((pattern) => pattern.test(file)) || !fs.existsSync(file)) {
    continue;
  }

  const content = fs.readFileSync(file, "utf8");
  for (const { name, regex } of SECRET_PATTERNS) {
    regex.lastIndex = 0;
    const match = regex.exec(content);
    if (match) {
      findings.push(`${file} 命中疑似 ${name}（前缀：${match[0].slice(0, 10)}…）`);
    }
  }
}

if (process.argv.includes("--include-dist")) {
  for (const file of listFilesRecursive("dist")) {
    if (SKIP_CONTENT_PATTERNS.some((pattern) => pattern.test(file))) continue;
    const content = fs.readFileSync(file, "utf8");
    for (const { name, regex } of SECRET_PATTERNS) {
      regex.lastIndex = 0;
      const match = regex.exec(content);
      if (match) {
        findings.push(`${file}（构建产物）命中疑似 ${name}（前缀：${match[0].slice(0, 10)}…）`);
      }
    }
  }
}

if (findings.length > 0) {
  console.error("密钥安全检查未通过：");
  for (const item of findings) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log("密钥安全检查通过：未发现真实 API 密钥、Token 或受禁敏感文件。");
