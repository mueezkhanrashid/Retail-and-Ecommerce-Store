import { test } from "node:test";
import assert from "node:assert/strict";
import { TOOLS, allowedTools, getToolList } from "../src/server/agent/tools";

test("tool registry declares permission + readOnly for every tool", () => {
  const tools = getToolList();
  assert.ok(tools.length >= 8, "should have several tools");
  for (const t of tools) {
    assert.ok(typeof t.permission === "string" && t.permission.includes("."), `${t.name} needs a permission`);
    assert.equal(typeof t.readOnly, "boolean", `${t.name} needs readOnly flag`);
  }
});

test("write tools are never read-only and have a summarize()", () => {
  const writeTools = Object.values(TOOLS).filter((t) => !t.readOnly);
  assert.ok(writeTools.length >= 3, "should expose some write tools");
  for (const t of writeTools) {
    assert.equal(t.readOnly, false);
    assert.equal(typeof t.summarize, "function", `${t.name} (write) must summarize for confirmation`);
  }
});

test("allowedTools filters strictly by the user's permissions", () => {
  // A read-only dashboard user only gets the dashboard tool.
  const dashOnly = allowedTools(["dashboard.read"]);
  assert.ok(dashOnly.every((t) => t.permission === "dashboard.read"));
  assert.ok(!dashOnly.some((t) => !t.readOnly), "no write tools for a read-only user");

  // Wildcard (super admin) gets everything.
  const all = allowedTools(["*"]);
  assert.equal(all.length, Object.keys(TOOLS).length);

  // Empty permissions -> no tools at all.
  assert.equal(allowedTools([]).length, 0);
});

test("no tool is accessible without its declared permission (deny-by-default)", () => {
  for (const tool of Object.values(TOOLS)) {
    const withoutPerm = allowedTools(["some.unrelated"]);
    assert.ok(!withoutPerm.find((t) => t.name === tool.name), `${tool.name} must not leak without its permission`);
  }
});
