import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const mode = ["dev", "build", "start"].includes(process.argv[2]) ? process.argv[2] : "dev";
const frontendDir = process.cwd();
const nextDir = path.resolve(frontendDir, ".next");
const lockFile = path.join(nextDir, ".avcare-process.lock");
const targetPort = Number.parseInt(process.env.PORT || "3000", 10);

function isPortListening(port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(350);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, "127.0.0.1");
  });
}

function readLiveLockProcess() {
  if (!fs.existsSync(lockFile)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(lockFile, "utf8"));
    if (raw?.pid && raw.pid !== process.pid) {
      process.kill(raw.pid, 0);
      return raw;
    }
  } catch {
    // Stale lock file from an exited process
    try {
      fs.unlinkSync(lockFile);
    } catch {
      // Ignore unlink race
    }
  }
  return null;
}

function safeCleanNext(reason) {
  if (!fs.existsSync(nextDir)) return;
  const liveLock = readLiveLockProcess();
  if (liveLock) {
    console.error(
      `[av-care] Refusing to delete .next (${reason}) while ${liveLock.mode} process PID ${liveLock.pid} is active.`
    );
    process.exit(1);
  }
  try {
    console.log(`[av-care] Cleaning stale .next directory (${reason}) before ${mode}...`);
    fs.rmSync(nextDir, { recursive: true, force: true });
  } catch (err) {
    const code = err?.code || "ERR";
    console.error(
      `[av-care] Could not clean .next (${code}). Another Next.js process may hold active file locks in .next; stop running Next.js servers first.`
    );
    process.exit(1);
  }
}

async function main() {
  const liveLock = readLiveLockProcess();
  if (liveLock) {
    console.error(
      `[av-care] Active Next.js ${liveLock.mode} process (PID ${liveLock.pid}) detected against .next. Stop it before running ${mode}.`
    );
    process.exit(1);
  }

  if (mode === "dev" || mode === "start") {
    const portBusy = await isPortListening(targetPort);
    if (portBusy) {
      console.error(
        `[av-care] Port ${targetPort} is already in use. Stop the existing server on port ${targetPort} before starting next ${mode}.`
      );
      process.exit(1);
    }
  }

  if (mode === "start") {
    const hasBuildId = fs.existsSync(path.join(nextDir, "BUILD_ID"));
    if (!hasBuildId) {
      console.error(
        "[av-care] Missing .next/BUILD_ID. Run `npm run build` cleanly before `npm run start`."
      );
      process.exit(1);
    }
    return;
  }

  if (!fs.existsSync(nextDir)) return;

  const hasBuildId = fs.existsSync(path.join(nextDir, "BUILD_ID"));
  const hasVendorChunks = fs.existsSync(path.join(nextDir, "server", "vendor-chunks"));
  const hasClerkVendor = fs.existsSync(
    path.join(nextDir, "server", "vendor-chunks", "@clerk.js")
  );
  const hasWebpackRuntime = fs.existsSync(
    path.join(nextDir, "server", "webpack-runtime.js")
  );
  const hasTurbopackChunks = fs.existsSync(path.join(nextDir, "server", "chunks"));

  if (mode === "dev") {
    if (hasBuildId || (hasTurbopackChunks && !hasVendorChunks)) {
      safeCleanNext("previous production/Turbopack build detected");
    } else if (hasWebpackRuntime && hasVendorChunks && !hasClerkVendor) {
      safeCleanNext("incomplete Clerk vendor-chunks cache detected");
    }
  } else if (mode === "build") {
    if (!hasBuildId || hasVendorChunks || fs.existsSync(path.join(nextDir, "server", "dev"))) {
      safeCleanNext("previous dev artifacts detected");
    }
  }
}

await main();
