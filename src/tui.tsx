import { Plugin } from "@opencode/plugin/tui"
import { createMemo, createSignal, For, Show } from "solid-js"
import { key, normalize, summary, type Step } from "./plan"

const icon = { pending: "○", in_progress: "▶", completed: "✓", blocked: "!", skipped: "–" }

export default Plugin.define({
  id: "live-plan",
  setup(ctx) {
    return ctx.ui.slot({
      prepend: "sidebar.content",
      render: props => {
        const steps = createMemo(() => {
          const raw = ctx.data.session.get(props.sessionID)?.metadata?.[key]
          try { return normalize(raw ?? []) } catch { return [] }
        })
        const [folded, fold] = createSignal(false)
        const text = () => ctx.theme.text
        const color = (status: Step["status"]) => {
          const t = text()
          if (status === "completed") return t.feedback.success.base
          if (status === "blocked") return t.feedback.warning.base
          if (status === "in_progress") return t.feedback.info.base
          return t.muted
        }
        return (
          <Show when={steps().length > 0}>
            <box flexDirection="column" flexShrink={0} marginBottom={1}>
              <box onMouseDown={() => fold(v => !v)}>
                <text fg={text().base}><b>{folded() ? "▸ Plan  " : "▾ Plan  "}</b><span style={{fg:text().muted}}>{summary(steps())}</span></text>
              </box>
              <For each={folded() ? steps().filter(s => s.status === "in_progress" || s.status === "blocked") : steps()}>
                {step => (
                  <box paddingLeft={step.substep && !folded() ? 2 : 0} flexDirection="row">
                    <text fg={color(step.status)} width={2}>{icon[step.status]}</text>
                    <box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                      <text wrapMode="word" fg={step.status === "pending" ? text().base : color(step.status)}>
                        {step.status === "in_progress" ? <b>{step.title}</b> : step.title}
                      </text>
                      <Show when={step.note}>
                        <text wrapMode="word" fg={text().muted}>{step.note}</text>
                      </Show>
                    </box>
                  </box>
                )}
              </For>
            </box>
          </Show>
        )
      }
    })
  }
})
