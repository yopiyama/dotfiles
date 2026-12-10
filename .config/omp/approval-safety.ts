import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

// 明示的なコマンド位置だけ検出する。スクリプトや変数展開は解析しない。
const AWS_COMMAND = /(?:^|[;&|(\n`])\s*(?:(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s;&|()`]+)|command|env|exec|npx|uvx)\s+)*["']?(?:[^\s"';&|()`<>]*\/)?(?:aws(?:-vault)?|sam|cdk|eksctl|mcp-proxy-for-aws(?:-cli)?)(?:@latest)?(?=["']?(?:$|[\s;&|()`<>]))/;

function sameDirectory(left: string, right: string) {
  try {
    return realpathSync(left) === realpathSync(right);
  } catch {
    return false;
  }
}

export default function approvalSafety(pi: ExtensionAPI) {
  const launchDirectory = process.env.DOTFILES_OMP_PROJECT_POLICY ? process.env.DOTFILES_OMP_WORKSPACE : undefined;
  pi.on("tool_call", async (event, ctx) => {
    // Native Bash patterns resolve against the session, not Bash's optional cwd.
    if (launchDirectory && event.toolName === "bash") {
      const cwd = event.input.cwd;
      if (!sameDirectory(ctx.cwd, launchDirectory) ||
          (typeof cwd === "string" && !sameDirectory(resolve(ctx.cwd, cwd), launchDirectory))) {
        return {
          block: true,
          reason: "Safety: with a local project policy, use the launch directory as Bash cwd. Use an explicit cd in a reviewed command for other directories.",
        };
      }
    }

    const command = event.input.command;
    const awsCommand = event.toolName === "bash" && typeof command === "string" && AWS_COMMAND.test(command);
    // サーバーのツール一覧が更新されても、新しいツールを自動承認しない。
    if (!awsCommand && !event.toolName.startsWith("mcp__aws_mcp_")) return;

    if (ctx.agent?.kind === "main" && ctx.hasUI) {
      const title = awsCommand ? "Allow AWS shell command?" : `Allow AWS MCP tool: ${event.toolName}?`;
      const details = JSON.stringify(event.input, null, 2);
      const allowed = ctx.ui.approve
        ? await ctx.ui.approve({
            full: `${title}\n${details}`,
            compact: `${title}\n${JSON.stringify(event.input)}`,
          }) === "once"
        : await ctx.ui.confirm(title, details);
      if (allowed === true) return;
    }
    return { block: true, reason: "Safety: AWS commands and AWS MCP calls require approval for each invocation." };
  });
}
