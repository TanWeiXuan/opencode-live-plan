# Live Plan for OpenCode

**Live Plan is an OpenCode plugin that enables AI coding agents to create, maintain and update structured task plans directly in the terminal sidebar.** Track progress in real time with nested subtasks, completion indicators, short notes and explicit blockers as your agent works through a task.

![Live Plan in OpenCode, from reproducing duplicate alerts through resolving a blocked check and passing all tests](assets/live-plan.gif)

[Why Live Plan?](#why-live-plan) · [Install](#install) · [Quick start](#quick-start) · [Agent tool](#agent-tool) · [Download v1.0.0](https://github.com/TanWeiXuan/opencode-live-plan/releases/tag/v1.0.0)

<details>
<summary>View the full terminal and still screenshots</summary>

![OpenCode investigating duplicate shipment alerts with two of six steps complete](assets/overview.png)

| Expanded | Collapsed | Finished |
| --- | --- | --- |
| ![Plan with nested tests and a missing signature](assets/detailed-plan.png) | ![Active tests and the remaining blocker](assets/collapsed.png) | ![All eight items complete with verification notes](assets/completed.png) |
| See findings and detours below each step. | Click **Plan** to keep only active and blocked work visible. | Review what the agent verified. |

</details>

The animation and screenshots show a scripted example in the real OpenCode 2.7.0 terminal UI. The plugin updates when the agent calls the tool. It cannot independently verify the agent’s claims.

## Why Live Plan?

OpenCode 2.7.0’s [Plan agent](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/plugin/plan.ts) helps you explore a codebase and decide what to do before implementation. Live Plan keeps that work visible as the agent proceeds. For example, the Build agent can add a diagnostic substep, record the cause of a failure and flag a blocked test while it works on a fix.

OpenCode also includes an experimental [Todo tool](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/tool/plugin/todo.ts) called `todowrite`. It’s [off by default in 2.7.0](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/schema/src/config/flag.ts#L11). If you enable both tools, the agent can maintain two separate lists. Ask it to use `update_plan` to keep progress in Live Plan.

| Feature | Built-in Todo | Live Plan |
| --- | :---: | :---: |
| Live sidebar | ✅ | ✅ |
| Collapsible list | ✅ | ✅ |
| Nested substeps | ❌ | ✅ |
| Dedicated notes | ❌ | ✅ |
| Explicit blocked status | ❌ | ✅ |
| Persistent progress counter | ❌ | ✅ |
| Active tasks visible when collapsed | ❌ | ✅ |
| Dedicated agent read operation | ❌ | ✅ |
| Conversation revert support | ✅ | ❌ |
| Desktop support | ✅ | ❌ |

The [built-in terminal sidebar](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/tui/src/feature-plugins/sidebar/todo.tsx) shows a remaining count when collapsed. Live Plan keeps the completed count, active steps and blockers visible. OpenCode also displays [todos on Desktop](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/desktop/features/timeline-extras/src/todos.rs).

When you revert a conversation, [OpenCode reconstructs the Todo list](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/tui/src/util/todo.ts) from the last successful `todowrite` before the revert point. Live Plan keeps the latest snapshot in session metadata. After a revert, ask the agent to read the plan and reopen any steps you undid.

## Install

Choose **one** method. Live Plan targets OpenCode 2.7.0 on Linux and Windows. The sidebar needs the full terminal UI. Desktop, Web and Mini have no Live Plan panel.

### OpenCode CLI

Run this in your terminal on either platform. OpenCode manages the global plugin entry.

```sh
opencode plugin add github:TanWeiXuan/opencode-live-plan#v1.0.0
```

### Linux

Requires Bash, curl, unzip and sha256sum.

```bash
curl -fsSL https://github.com/TanWeiXuan/opencode-live-plan/releases/latest/download/install.sh | bash
```

### Windows PowerShell

```powershell
irm https://github.com/TanWeiXuan/opencode-live-plan/releases/latest/download/install.ps1 | iex
```

These shortcuts run downloaded scripts. You can [inspect the scripts](scripts) first or save them from the [release](https://github.com/TanWeiXuan/opencode-live-plan/releases/latest). The installers check the ZIP against the release’s SHA256SUMS, locate your config with `opencode debug paths`, and install into `plugins/live-plan` without changing your settings or agent files. No administrator access is needed.

### Manual ZIP

1. Download [opencode-live-plan-v1.0.0.zip](https://github.com/TanWeiXuan/opencode-live-plan/releases/download/v1.0.0/opencode-live-plan-v1.0.0.zip) and [SHA256SUMS](https://github.com/TanWeiXuan/opencode-live-plan/releases/download/v1.0.0/SHA256SUMS).
2. Compare the ZIP's SHA-256 using `sha256sum` on Linux or `Get-FileHash` on Windows.
3. Run `opencode debug paths` and find the **config** directory. Extract the ZIP into its `plugins` folder. Check that `plugins/live-plan/index.ts` exists. Use the named ZIP above, since GitHub's automatic source archives have a different layout.

## Quick start

Reopen OpenCode in your project. Live Plan automatically guides the agent to use `update_plan` for multi-step work. Naming the tool explicitly can help the agent choose the right list, especially if you also use `todowrite`.

### Test the plugin

```text
Use update_plan to create a three-step plan for reviewing this project's structure. Mark the first step as in progress. Do not modify any files.
```

Press **Ctrl+X**, then **B** to toggle the sidebar. You can also search for **Toggle sidebar** in **Ctrl+P**. The panel appears after the first nonempty plan. Click the Plan heading to fold or expand it. The count includes substeps and excludes skipped rows.

### Real-world coding task

Use the Build agent and include the failing test name or output with this prompt.

```text
Use update_plan to track your progress while investigating the failing test. Create the plan before starting, add substeps as you discover issues, record the root cause as a note, implement the fix and rerun the test. Update the plan as you complete each step.
```

### Resume existing work

Reopen the session that contains the plan.

```text
Call update_plan with {} to read the existing plan, then continue from the first unfinished step. Preserve completed steps and existing notes.
```

## Agent tool

The agent calls `update_plan` directly. **An empty object reads the plan. An empty list clears it.**

| Arguments | Effect |
| --- | --- |
| `{}` | Return all steps, statuses and notes in this session without writing anything. |
| `{"steps":[{"title":"Run tests","status":"pending"}]}` | Replace the entire list with one item. Keep any other items you want to retain in the same call. |
| `{"steps":[]}` | Clear this session’s plan and hide the panel. |

For example, the agent can add a check under the active step.

```json
{
  "steps": [
    {"title":"Reproduce the bug","status":"completed","note":"Only on retry"},
    {"title":"Fix event handling","status":"in_progress"},
    {"title":"Check signed payloads","status":"blocked","substep":true,"note":"Missing test signature"},
    {"title":"Run tests","status":"pending"}
  ]
}
```

Use up to 24 rows. Each needs a title of up to 80 characters and a status. An optional note holds 100 characters. Set `substep` to true to indent a row under the preceding main step. The first row must be a main step.

| Symbol | Status | Meaning |
| --- | --- | --- |
| ○ | `pending` | Waiting to start |
| ▶ | `in_progress` | Active |
| ✓ | `completed` | Finished |
| ! | `blocked` | Needs attention |
| – | `skipped` | Left out of the total |

### Optional agent guidance

Live Plan already adds instructions when the tool is available. To reinforce them, add this paragraph to your AGENTS.md.

> For multi-step work, call `update_plan` before starting. When resuming, call it with `{}` to read the current steps and notes without changing them. Send the full list on every update, including completed work. Mark current work `in_progress`, add substeps for detours and short notes for blockers. Verify the final statuses before replying. Use `{"steps":[]}` only to clear the plan.

### Storage and privacy

OpenCode keeps the latest plan in the session’s `live-plan.v1` metadata. Each session has its own list. No separate service, access token or plugin settings are required. Treat titles and notes as conversation content. Keep secrets out of them. Clearing a plan or removing the plugin leaves past tool calls in history.

## Updates and removal

- **Native package** — Run `opencode plugin list` to see the configured package. Use `opencode plugin remove github:TanWeiXuan/opencode-live-plan#v1.0.0` to remove this version, then add the desired tag to upgrade.
- **Scripts** — Rerun the latest installer to update. For removal, save the installer and run `bash install.sh uninstall` or `.\install.ps1 -Action uninstall`. Scripts move the previous folder into the config directory’s `backups` folder and print the path.
- **Manual** — Move the whole live-plan folder outside the plugins directory before installing another version or switching methods.

Reopen OpenCode after changes. If a running server still has the earlier plugin list, run `opencode reload` between tasks. If the panel stays hidden, check `opencode plugin list`, confirm the model supports tools, and ask the agent to create a two-step plan. If a script reports a conflict, check for an existing package entry in your global configuration.

## Development

Run `bun test` for the tool and validation tests. Build the release ZIP, installers and checksums with `python scripts/package.py`. With OpenCode on PATH, run `python tests/install.py bash` or `python tests/install.py pwsh` for isolated installation tests.

[MIT license](LICENSE) · [Changelog](CHANGELOG.md)
