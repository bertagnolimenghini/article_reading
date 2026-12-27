#!/usr/bin/env node
/**
 * 跨平台执行 Android Gradle assembleDebug。
 * Windows 使用 gradlew.bat，macOS/Linux 使用 ./gradlew。
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const androidDir = path.join(rootDir, "android");
const isWindows = process.platform === "win32";
const command = isWindows ? "cmd.exe" : "./gradlew";
const args = isWindows ? ["/c", "gradlew.bat", "assembleDebug"] : ["assembleDebug"];

const result = spawnSync(command, args, {
  cwd: androidDir,
  stdio: "inherit",
});

if (result.error) {
  console.error("无法启动 Gradle 构建：", result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
