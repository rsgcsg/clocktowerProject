import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

export function loadRootEnv(metaUrl: string): void {
  let current = dirname(fileURLToPath(metaUrl));

  for (let depth = 0; depth < 8; depth += 1) {
    const candidate = join(current, ".env");
    if (existsSync(candidate)) {
      config({ path: candidate });
      return;
    }

    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  config();
}

