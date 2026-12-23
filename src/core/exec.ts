import { execFile, spawn } from "node:child_process";

export interface ExecResult {
  stdout: string;
  stderr: string;
}

export interface ExecOptions {
  cwd?: string;
  stdin?: string;
  timeoutMs?: number;
  maxBufferBytes?: number;
}

/**
 * Safely executes a binary directly without a shell.
 */
export function execBinary(
  binary: string,
  args: readonly string[],
  options: ExecOptions = {},
): Promise<ExecResult> {
  const timeoutMs = options.timeoutMs ?? 60_000;
  const maxBufferBytes = options.maxBufferBytes ?? 16 * 1024 * 1024;

  return new Promise((resolve, reject) => {
    const child = execFile(
      binary,
      [...args],
      {
        cwd: options.cwd,
        timeout: timeoutMs,
        maxBuffer: maxBufferBytes,
        windowsHide: true,
        encoding: "utf8",
      },
      (error, stdout, stderr) => {
        if (error) {
          const detail = (stderr || stdout || error.message || "").trim();
          reject(new Error(detail || `${binary} exited with an error.`));
          return;
        }
        resolve({ stdout, stderr });
      },
    );

    if (options.stdin !== undefined && child.stdin) {
      child.stdin.on("error", () => {
        // Ignore EPIPE if process exits early; execFile callback reports real error.
      });
      child.stdin.end(options.stdin, "utf8");
    }
  });
}

/**
 * Launches a desktop GUI application detached from BB.
 */
export function launchDetached(binary: string, args: readonly string[]): void {
  const child = spawn(binary, [...args], {
    detached: true,
    stdio: "ignore",
    windowsHide: false,
  });
  child.unref();
}
