import assert from "node:assert/strict";
import test from "node:test";
import { instruction, validPR } from "../automation/guard.ts";

test("Только новая команда владельца в начале комментария запускает работу", () => {
  const event = {
    action: "created",
    comment: {
      user: { login: "owner", type: "User" },
      author_association: "OWNER",
      body: "/oc explain this issue",
    },
  };
  const check = (body: string) =>
    instruction({ ...event, comment: { ...event.comment, body } }, "owner", "owner");
  assert.equal(check("/oc explain this issue"), "explain this issue");
  assert.equal(check("/opencode review"), "review");
  for (const text of ["текст /oc hello", "/octopus x", "/oc", "/oc  ", "запись без команды"])
    assert.equal(check(text), undefined);
  assert.equal(instruction({ ...event, action: "edited" }, "owner", "owner"), undefined);
  assert.equal(instruction(event, "owner", "other"), undefined);
  assert.equal(
    instruction(
      { ...event, comment: { ...event.comment, user: { login: "owner", type: "Bot" } } },
      "owner",
      "owner",
    ),
    undefined,
  );
});
test("Форк и закрытый PR не проходят проверку", () => {
  const repo = { full_name: "owner/calendar" };
  const pr = { state: "open", head: { repo }, base: { repo, ref: "main" } };
  assert(validPR(pr, repo.full_name));
  assert(!validPR({ ...pr, head: { repo: null } }, repo.full_name));
  assert(!validPR({ ...pr, head: { repo: { full_name: "other/calendar" } } }, repo.full_name));
  assert(!validPR({ ...pr, state: "closed" }, repo.full_name));
});

import { allowance, attempts, needsTriage } from "../automation/guard.ts";

test("Лимит не позволяет повторить команду и не зависит от посторонних комментариев", () => {
  const receipts = Array.from({ length: 5 }, (_, id) => ({
    user: { login: "github-actions[bot]" },
    body: allowance([], id).key,
  }));
  assert.equal(allowance(receipts.slice(0, 4), 4).allowed, true);
  assert.equal(allowance(receipts.slice(0, 4), 2).allowed, false);
  assert.equal(allowance(receipts, 5).allowed, false);
  assert.equal(allowance([{ ...receipts[0], user: { login: "other" } }], 0).allowed, true);
});

test("Триаж пропускает подготовленные тикеты с любой из меток готовности", () => {
  assert.ok(needsTriage([]));
  assert.ok(needsTriage([{ name: "enhancement" }]));
  for (const name of ["ready-for-agent", "ready-for-human"]) {
    assert.equal(needsTriage([{ name: "enhancement" }, { name }]), false);
  }
});

test("Лимит PR учитывает отмены и повторные попытки, отделяя обычные комментарии и другие PR", () => {
  const run = {
    display_title: "Calendar command PR 8",
    actor: { login: "owner" },
    id: 123,
    run_attempt: 2,
    conclusion: "cancelled",
  };
  const list = [
    run,
    { ...run, id: 124, run_attempt: 1 },
    { ...run, display_title: "Calendar command PR 81" },
    { ...run, display_title: "Discussion" },
    { ...run, actor: { login: "guest" } },
  ];
  assert.equal(attempts(list, 8, "124", "owner"), 3);
  assert.throws(() => attempts([], 8, "124", "owner"));
});
