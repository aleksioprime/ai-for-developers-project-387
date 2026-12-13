type CommentEvent = {
  action: string;
  comment?: { body: string; user: { login: string; type: string }; author_association: string };
};
type Branch = { repo: { full_name: string } | null; ref?: string };
type PullRequest = { state: string; head: Branch; base: Branch };

const commands = /^\/(?:oc|opencode)\s+([^\s][\s\S]*)$/i;

export function instruction(event: CommentEvent, owner: string, actor: string) {
  const c = event.comment;
  if (
    event.action !== "created" ||
    c?.user?.type !== "User" ||
    c.user.login !== owner ||
    actor !== owner ||
    c.author_association !== "OWNER"
  )
    return;
  return commands.exec(c.body.trim())?.[1];
}

export function validPR(pr: PullRequest, repo: string) {
  return (
    pr.state === "open" &&
    pr.head.repo?.full_name === repo &&
    pr.base.repo?.full_name === repo &&
    pr.base.ref === "main"
  );
}

type Receipt = { user: { login: string }; body: string };
export function allowance(comments: Receipt[], id: number, limit = 5) {
  const prefix = "<!-- calendar-run:";
  const key = `${prefix}${id} -->`;
  const receipts = comments.filter(
    (c) => c.user.login === "github-actions[bot]" && c.body.startsWith(prefix),
  );
  const duplicate = receipts.some((c) => c.body.startsWith(key));
  return { key, duplicate, count: receipts.length, allowed: !duplicate && receipts.length < limit };
}

export function needsTriage(labels: { name: string }[]) {
  return !labels.some(({ name }) => name === "ready-for-agent" || name === "ready-for-human");
}

type Run = { display_title: string; actor: { login: string }; id: number; run_attempt: number };
export function attempts(runs: Run[], number: number, id: string, owner: string) {
  const key = `Calendar command PR ${number}`;
  const matching = runs.filter((r) => r.display_title === key && r.actor.login === owner);
  if (!matching.some((r) => String(r.id) === id))
    throw Error("Нет текущего запуска в истории Actions");
  return matching.reduce((total, r) => total + r.run_attempt, 0);
}
