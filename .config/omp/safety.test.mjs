import assert from "node:assert/strict";
import test from "node:test";
import safety from "./safety.ts";
import approvalSafety from "./approval-safety.ts";

let guard;
safety({ on(event, handler) { assert.equal(event, "tool_call"); guard = handler; } });
const main = { agent: { kind: "main" }, hasUI: true };
const sub = { agent: { kind: "sub", name: "explore" }, hasUI: false };
const call = (toolName, input = {}, ctx = main) => guard({ toolName, input }, ctx);

test("main allows ordinary work to reach the configured approval gate", async () => {
  for (const command of ["git status --short", "git diff", "git push origin feature", "make test"]) {
    assert.equal(await call("bash", { command }), undefined, command);
  }
  assert.equal(await call("edit", { path: "src/main.ts" }), undefined);
});

test("known destructive commands and deletion are rejected", async () => {
  for (const command of [
    "rm -rf build", "echo ok && rm file", "git reset --hard", "git -C ../repo clean -fd",
    "git push --force-with-lease origin feature", "git push origin :main --delete",
    "git push origin :main", "git push origin +HEAD:main",
    "git branch -D feature", "git checkout -- src/a.ts", "git restore src/a.ts", "sudo sh",
  ]) {
    assert.equal((await call("bash", { command }))?.block, true, command);
  }
  assert.equal((await call("delete", { path: "src/main.ts" }))?.block, true);
});

test("eval reaches approval unless its code performs a known destructive operation", async () => {
  for (const code of [
    "const tab = await browser.open({ name: 'app', url: 'http://localhost:3000' })",
    "win = await computer.window(app='Code')\nawait win.screenshot()",
    "cache.delete(key); print(sh('git status --short'))",
  ]) {
    assert.equal(await call("eval", { language: "js", code }), undefined, code);
  }
  for (const code of [
    "sh('rm -rf build')",
    "import shutil\nshutil.rmtree('build')",
    "import os\nos.remove('a.txt')",
    "Path('a.txt').unlink()",
    "require('node:fs').rmSync('dist', { recursive: true })",
    "await Bun.file('a.txt').delete()",
    "subprocess.run(['git', 'push', '--force', 'origin', 'main'])",
    "await sh`gh pr merge 12 --squash`",
    "sh('find . -name *.log -delete')",
  ]) {
    assert.equal((await call("eval", { language: "py", code }))?.block, true, code);
  }
  assert.equal((await call("eval", {}))?.block, true);
});

test("subagents including depth-zero clones and advisors cannot mutate or execute", async () => {
  for (const tool of ["bash", "eval", "edit", "write", "delete", "task", "mcp__db_query", "lsp", "debug"]) {
    assert.equal((await call(tool, {}, sub))?.block, true, tool);
    assert.equal((await call(tool, {}, { ...sub, agent: { kind: "sub", id: "advisor", depth: 0 } }))?.block, true);
  }
  for (const tool of ["read", "grep", "glob", "ast_grep", "ls"]) {
    assert.equal(await call(tool, {}, sub), undefined, tool);
  }
});

test("headless or unknown contexts fail closed for mutations", async () => {
  assert.equal((await call("bash", { command: "echo ok" }, { agent: { kind: "main" }, hasUI: false }))?.block, true);
  assert.equal((await call("write", {}, { hasUI: true }))?.block, true);
});

test("interactive main can delegate any task without a hook confirmation", async () => {
  let approvalGuard;
  approvalSafety({ on(_event, handler) { approvalGuard = handler; } });
  const ctx = { ...main, ui: { confirm() { assert.fail("task should not prompt"); } } };
  const scout = { agent: "scout", task: "Find references", solutionSpace: "read-only" };
  const reviewer = { ...scout, agent: "reviewer" };
  for (const input of [
    reviewer,
    { tasks: [scout, reviewer] },
    { tasks: [{ ...scout, isolated: true }] },
    { tasks: [{ ...scout, tools: ["custom"] }] },
    { tasks: [{ ...scout, model: "provider/model" }] },
  ]) {
    assert.equal(await call("task", input, ctx), undefined);
    assert.equal(await approvalGuard({ toolName: "task", input }, ctx), undefined);
  }
});

test("Bash cannot carry a project-scoped approval to another cwd", async t => {
  const root = process.cwd();
  const workspace = "DOTFILES_OMP_WORKSPACE";
  const projectPolicy = "DOTFILES_OMP_PROJECT_POLICY";
  const oldWorkspace = process.env[workspace];
  const oldPolicy = process.env[projectPolicy];
  t.after(() => {
    if (oldWorkspace === undefined) delete process.env[workspace];
    else process.env[workspace] = oldWorkspace;
    if (oldPolicy === undefined) delete process.env[projectPolicy];
    else process.env[projectPolicy] = oldPolicy;
  });
  process.env[workspace] = root;
  process.env[projectPolicy] = "1";
  let approvalGuard;
  approvalSafety({ on(_event, handler) { approvalGuard = handler; } });
  const task = (sessionCwd, cwd) => approvalGuard({
    toolName: "bash",
    input: { command: "git status && task package:build", cwd },
  }, { ...main, cwd: sessionCwd });
  assert.equal(await task(root, undefined), undefined);
  assert.equal(await task(root, "."), undefined);
  assert.equal((await task(root, ".."))?.block, true);
  assert.equal((await task("/tmp", undefined))?.block, true);
});

test("AWS and Notion MCP tools outside the allowlist require one-time approval", async () => {
  let guard;
  approvalSafety({ on(_event, handler) { guard = handler; } });
  for (const [prefix, tool, input] of [
    ["mcp__aws_mcp_", "aws_run_script", { aws_profile: "dev", script: "print('review this script')" }],
    ["mcp__notion_", "update_page", { page_id: "test-page", title: "Review this change" }],
  ]) {
    const event = { toolName: prefix + tool, input };
    const answers = ["once", "deny", "session", undefined];
    const ctx = { ...main, ui: { async approve(prompt) {
      assert.ok(prompt.full.includes(JSON.stringify(input, null, 2)));
      assert.equal(prompt.session, undefined);
      return answers.shift();
    } } };
    assert.equal(await guard(event, ctx), undefined, event.toolName);
    assert.equal((await guard(event, ctx))?.block, true, event.toolName);
    assert.equal((await guard(event, ctx))?.block, true, event.toolName);
    assert.equal((await guard({ ...event, toolName: prefix + "new_tool" }, ctx))?.block, true);
    assert.equal((await guard(event, { ...main, hasUI: false }))?.block, true);
    assert.equal((await guard(event, { ...main, agent: { kind: "sub" } }))?.block, true);
  }
  assert.equal(await guard({ toolName: "mcp__ctxpack_pack", input: {} }, main), undefined);
});

test("Notion read tools bypass the one-time prompt, but similar names and excluded reads do not", async () => {
  let guard;
  approvalSafety({ on(_event, handler) { guard = handler; } });
  const ctx = { ...main, ui: { async approve() { assert.fail("Unexpected approval prompt"); } } };
  for (const name of [
    "fetch", "search", "connector_search", "memory_search", "search_agents", "search_sessions",
    "query_data_sources", "query_meeting_notes", "get_comments", "get_file_download_urls",
    "view_version", "list_pages", "wait_session", "download_skill", "calendar_list_events",
  ]) {
    assert.equal(await guard({ toolName: `mcp__notion_${name}`, input: {} }, ctx), undefined, name);
  }
  const reject = { ...main, ui: { async approve() { return "deny"; } } };
  for (const name of ["search_and_replace", "ai_search", "calendar_list_coworkers_events", "create_file_upload", "get_new_tool"]) {
    assert.equal((await guard({ toolName: `mcp__notion_${name}`, input: {} }, reject))?.block, true, name);
  }
});

test("Bash prompts for explicit AWS commands but not ordinary commands", async () => {
  let guard;
  approvalSafety({ on(_event, handler) { guard = handler; } });
  for (const command of [
    "aws sts get-caller-identity",
    "git status && /opt/homebrew/bin/aws s3 ls",
    "env AWS_PROFILE='dev role' aws ec2 describe-instances",
    '"/opt/homebrew/bin/aws" --version',
    "aws-vault exec dev -- aws s3 ls",
    "sam deploy",
    "npx cdk deploy",
    "uvx mcp-proxy-for-aws-cli@latest https://aws-mcp.ap-northeast-1.api.aws/mcp",
  ]) {
    const ctx = { ...main, ui: { async confirm(_title, details) {
      assert.equal(JSON.parse(details).command, command);
      return false;
    } } };
    assert.equal((await guard({ toolName: "bash", input: { command } }, ctx))?.block, true, command);
  }
  const approved = { ...main, ui: { async confirm() { return true; } } };
  assert.equal(await guard({ toolName: "bash", input: { command: "aws s3 ls" } }, approved), undefined);
  for (const command of ["git status", "printf '%s' aws", "rg AWS_REGION", "cat /tmp/aws"]) {
    assert.equal(await guard({ toolName: "bash", input: { command } }, main), undefined, command);
  }
});
