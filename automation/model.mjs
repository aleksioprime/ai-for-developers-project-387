import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function answer(task) {
  const home = mkdtempSync(join(tmpdir(), "calendar-"));
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    CI: "true",
    OPENCODE_DISABLE_AUTOUPDATE: "true",
    OPENCODE_DISABLE_DEFAULT_PLUGINS: "true",
  };
  const config = join(home, "opencode.json");
  try {
    for (const model of ["opencode/big-pickle", "opencode/deepseek-v4.1-flash-free"]) {
      writeFileSync(
        config,
        JSON.stringify({ model, small_model: model, enabled_providers: ["opencode"] }),
      );
      const result = spawnSync(
        "opencode",
        ["run", "--pure", "--format", "json", "-m", model, task],
        {
          env: { ...env, OPENCODE_CONFIG: config },
          encoding: "utf8",
          timeout: 150000,
          maxBuffer: 4_000_000,
        },
      );
      const events =
        result.stdout
          ?.split("\n")
          .filter((line) => line.startsWith("{"))
          .map((line) => JSON.parse(line)) || [];
      const reply = events
        .filter((e) => e.type === "text")
        .map((e) => e.part.text)
        .join("\n")
        .trim();
      if (result.status === 0 && reply && !events.some((e) => e.type === "error"))
        return { model, reply };
      console.warn(
        model,
        "не дал ответа",
        result.status,
        result.error?.code,
        events.find((e) => e.type === "error")?.error?.name,
        result.stderr?.slice(-350),
      );
    }
    throw Error("Нет ответа бесплатных моделей. Проверьте лимит и доступность.");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}
