import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

// 明示的なコマンド位置だけ検出する。スクリプトや変数展開は解析しない。
const AWS_COMMAND = /(?:^|[;&|(\n`])\s*(?:(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s;&|()`]+)|command|env|exec|npx|uvx)\s+)*["']?(?:[^\s"';&|()`<>]*\/)?(?:aws(?:-vault)?|sam|cdk|eksctl|mcp-proxy-for-aws(?:-cli)?)(?:@latest)?(?=["']?(?:$|[\s;&|()`<>]))/;

// 状態を変えない読み取り系だけを列挙する。他人の予定詳細を読む
// calendar_list_coworkers_events は意図的に外し、都度確認に残す。
const NOTION_READ_TOOLS: Record<string, true> = {
  mcp__notion_fetch: true,
  mcp__notion_search: true,
  mcp__notion_connector_search: true,
  mcp__notion_memory_search: true,
  mcp__notion_search_agents: true,
  mcp__notion_search_sessions: true,
  mcp__notion_query_data_sources: true,
  mcp__notion_query_meeting_notes: true,
  mcp__notion_query_sessions: true,
  mcp__notion_get_async_task: true,
  mcp__notion_get_comments: true,
  mcp__notion_get_context: true,
  mcp__notion_get_enabled_skills: true,
  mcp__notion_get_file_content: true,
  mcp__notion_get_file_download_urls: true,
  mcp__notion_get_groups: true,
  mcp__notion_get_self: true,
  mcp__notion_get_session_status: true,
  mcp__notion_get_setup_guide: true,
  mcp__notion_get_sidebar_tabs: true,
  mcp__notion_get_suggested_edit: true,
  mcp__notion_get_teams: true,
  mcp__notion_get_tool_access: true,
  mcp__notion_get_users: true,
  mcp__notion_get_version_changes: true,
  mcp__notion_view_version: true,
  mcp__notion_list_pages: true,
  mcp__notion_list_page_backlinks: true,
  mcp__notion_list_session_events: true,
  mcp__notion_read_session_event: true,
  mcp__notion_wait_session: true,
  mcp__notion_download_attachment: true,
  mcp__notion_download_skill: true,
  mcp__notion_calendar_list_calendars: true,
  mcp__notion_calendar_list_events: true,
  mcp__notion_calendar_list_contacts: true,
  mcp__notion_calendar_list_calendar_resources: true,
};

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
    // 読み取り系は通常の承認ポリシー（write モードでは自動承認）に委ねる。
    if (Object.hasOwn(NOTION_READ_TOOLS, event.toolName)) return;
    // サーバーのツール一覧が更新されても、新しいツールを自動承認しない。
    const service = awsCommand || event.toolName.startsWith("mcp__aws_mcp_") ? "AWS"
      : event.toolName.startsWith("mcp__notion_") ? "Notion"
      : undefined;
    if (!service) return;

    if (ctx.agent?.kind === "main" && ctx.hasUI) {
      const title = awsCommand ? "Allow AWS shell command?" : `Allow ${service} MCP tool: ${event.toolName}?`;
      const details = JSON.stringify(event.input, null, 2);
      const allowed = ctx.ui.approve
        ? await ctx.ui.approve({
            full: `${title}\n${details}`,
            compact: `${title}\n${JSON.stringify(event.input)}`,
          }) === "once"
        : await ctx.ui.confirm(title, details);
      if (allowed === true) return;
    }
    return { block: true, reason: `Safety: ${awsCommand ? "AWS commands" : `${service} MCP calls`} require approval for each invocation.` };
  });
}
