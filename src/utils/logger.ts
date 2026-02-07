const COLORS = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  red: "\x1b[31m",
};

function timestamp(): string {
  return new Date().toISOString().slice(11, 19);
}

export function logStep(step: number, total: number, message: string): void {
  console.log(
    `${COLORS.cyan}[${timestamp()}]${COLORS.reset} ${COLORS.bright}[${step}/${total}]${COLORS.reset} ${message}`
  );
}

export function logSuccess(message: string): void {
  console.log(
    `${COLORS.green}[${timestamp()}] ✓${COLORS.reset} ${message}`
  );
}

export function logError(message: string, error?: unknown): void {
  console.error(
    `${COLORS.red}[${timestamp()}] ✗${COLORS.reset} ${message}`
  );
  if (error instanceof Error) {
    console.error(`  ${COLORS.dim}${error.message}${COLORS.reset}`);
  }
}

export function logInfo(message: string): void {
  console.log(
    `${COLORS.blue}[${timestamp()}]${COLORS.reset} ${message}`
  );
}

export function logWarn(message: string): void {
  console.log(
    `${COLORS.yellow}[${timestamp()}] ⚠${COLORS.reset} ${message}`
  );
}
