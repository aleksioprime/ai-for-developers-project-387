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
  let timedOut = false;
  const config = join(home, "model.json");
  try {
    for (const model of [
      "opencode/big-pickle",
      "opencode/mimo-v2.6-flash-free",
      "opencode/nemotron-3.5-lightning-free",
    ]) {
      writeFileSync(
        config,
        JSON.stringify({
          instructions: [],
          model,
          small_model: model,
          enabled_providers: ["opencode"],
          permission: { "*": "deny", external_directory: "deny" },
          share: "disabled",
          autoupdate: false,
        }),
      );
      const result = spawnSync(
        "opencode",
        [
          "run",
          "--pure",
          "--title",
          "Calendar",
          "--print-logs",
          "--log-level",
          "INFO",
          "--format",
          "json",
          "-m",
          model,
          task,
        ],
        {
          env: { ...env, OPENCODE_CONFIG: config },
          encoding: "utf8",
          killSignal: "SIGKILL",
          timeout: model.endsWith("big-pickle") ? 180000 : 75000,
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
      timedOut ||= result.error?.code === "ETIMEDOUT";
      console.warn(
        model,
        "не дал ответа",
        result.status,
        result.error?.code,
        events.find((e) => e.type === "error")?.error?.name,
        events.map((e) => e.type).slice(-8),
        result.stderr?.match(/service=[a-z0-9.-]+/gi)?.slice(-6),
        result.stderr?.match(/(?:statusCode|status|code)[=: ]+\d{3}/gi)?.slice(-3),
      );
    }
    if (timedOut) writeFileSync("model-timeout", "");
    throw Error("Нет ответа бесплатных моделей. Проверьте лимит и доступность.");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}
