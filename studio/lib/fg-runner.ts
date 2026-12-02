import { spawnSync } from "node:child_process";
import { getWorkspaceRoot, isVercelShowcaseMode } from "./storage";

const SAFE_SLUG = /^[a-z0-9-]+$/;

export function runLocalFgCommand(args: string[]): {
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
} {
  if (isVercelShowcaseMode()) {
    return {
      ok: false,
      stdout: "",
      stderr: "CLI execution is disabled in Vercel Showcase Mode.",
      exitCode: 1,
    };
  }

  const res = spawnSync("pnpm", ["fg", ...args], {
    cwd: getWorkspaceRoot(),
    encoding: "utf8",
    shell: process.platform === "win32",
    timeout: 180_000,
  });

  return {
    ok: res.status === 0,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    exitCode: res.status ?? 1,
  };
}

export function assertSafeSlug(value: string, label: string): string {
  if (!SAFE_SLUG.test(value)) {
    throw new Error(`Invalid ${label}: expected lowercase alphanumeric slug.`);
  }
  return value;
}
