import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { attempts, validPR } from "./guard.ts";

const env = process.env;
const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
const pr = event.pull_request?.number || (event.issue?.pull_request && event.issue.number);
const api = (path, ...args) =>
  JSON.parse(
    execFileSync("gh", ["api", `repos/${env.GITHUB_REPOSITORY}/${path}`, ...args], {
      encoding: "utf8",
      maxBuffer: 64000000,
    }),
  );
const output = (name, value) => appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
if (!pr) {
  output("allowed", "true");
  process.exit(0);
}
const pull = api(`pulls/${pr}`);
if (!validPR(pull, env.GITHUB_REPOSITORY)) process.exit(0);
output("number", pr);
output("sha", pull.head.sha);
const history = api(
  "actions/workflows/opencode.yml/runs?per_page=100",
  "--paginate",
  "--slurp",
).flatMap((page) => page.workflow_runs);
const count = attempts(history, pr, env.GITHUB_RUN_ID, event.repository.owner.login);
console.log(`PR #${pr} · ${count}/2 · ${pull.head.sha}`);
output("allowed", count <= 2);
output("count", count);
