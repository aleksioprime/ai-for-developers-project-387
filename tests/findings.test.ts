import assert from "node:assert/strict";
import test from "node:test";
import { marker, newFindings } from "../automation/findings.ts";

test("Повтор одной находки пропускается, другой экран сохраняется", () => {
  const item = {
    key: "axe|heading-order|/#booking|h3",
    page: "/#booking",
    rule: "heading-order",
    selector: "h3",
    impact: "moderate",
    help: "Check heading levels",
  };
  const other = { ...item, key: item.key.replace("booking", "owner"), page: "/#owner" };
  const existing = { body: marker(item.key) };
  assert.deepEqual(newFindings([item, item, other], [existing]), [other]);
  assert.deepEqual(newFindings([item, item], [{ body: null }, { ...existing, pull_request: {} }]), [
    item,
  ]);
  assert.deepEqual(newFindings([], []), []);
});
