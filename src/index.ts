import { Plugin } from "@opencode/plugin"
import { key, input, normalize, summary } from "./plan"

const guidance = `For multi-step tasks, use update_plan before starting work. Call update_plan with {} to read all steps, statuses and notes without changing them. Read first after resuming or when unsure of the current plan. To create or revise the plan, send {"steps":[...]} with the entire list. Only send {"steps":[]} to clear it. Use short action titles. Mark the current step in_progress. Add substeps for discoveries or detours. Update the sidebar immediately when a step finishes, the plan changes or work gets blocked. Keep completed items, add brief notes for findings, and reopen unfinished work. Leave a parent open while its substeps are unfinished. Never put secrets in a plan. Before replying, reconcile the plan with actual results. Never claim unverified completion. Replace the plan for a new task. Skip planning for simple questions or single actions.`

export default Plugin.define({
  id: "live-plan",
  async setup(ctx) {
    await ctx.tool.transform(editor => {
      editor.add({
        name: "update_plan",
        description: "Read the current session plan with {}. Pass steps to replace the full list, including completed items. An empty steps array clears it.",
        input,
        options: { codemode: false },
        async execute(args, { sessionID }) {
          const { steps } = args as { steps?: unknown }
          const { metadata } = await ctx.session.get({ sessionID })
          if (steps === undefined) return { content: JSON.stringify(normalize(metadata?.[key] ?? [])) }
          const plan = normalize(steps)
          const next = { ...metadata }
          if (plan.length) next[key] = plan
          else delete next[key]
          await ctx.session.update({ sessionID, metadata: next })
          return { content: plan.length ? "Plan updated · " + summary(plan) : "Plan cleared" }
        }
      })
    })
    await ctx.session.hook("context", event => {
      if (event.tools.update_plan) event.system.push({ type: "text", text: guidance })
    })
  }
})
