export const key = "live-plan.v1"
export const states = ["pending", "in_progress", "completed", "blocked", "skipped"] as const
export type Step = {
  title: string
  status: (typeof states)[number]
  substep?: boolean
  note?: string
}
export const input = {
  type: "object", additionalProperties: false, properties: {
    steps: {
      type: "array", maxItems: 24,
      description: "Entire plan in display order. Omit to read it, use [] to clear.",
      items: {
        type: "object", additionalProperties: false, required: ["title", "status"],
        properties: {
          title: { type: "string", minLength: 1, maxLength: 80 },
          status: { type: "string", enum: [...states] },
          substep: { type: "boolean", description: "Indent under the preceding main step." },
          note: { type: "string", maxLength: 100, description: "Short finding, blocker, or reason for change." }
        }
      }
    }
  }
} as const

function clean(value: unknown, limit: number) {
  if (typeof value !== "string" || value.length > limit * 2) throw Error("Invalid plan text")
  const text = value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()
  if ([...text].length > limit) throw Error("Shorten your plan labels and notes")
  return text
}

// Validate session metadata too, including sessions imported from another server.
export function normalize(value: unknown): Step[] {
  if (!Array.isArray(value) || value.length > 24) throw Error("Expected at most 24 plan items")
  return value.map((item, i) => {
    if (!item || !states.includes(item.status)) throw Error("Invalid step status")
    const title = clean(item.title, 80)
    if (!title) throw Error("Supply a title for each step")
    if (item.substep !== undefined && typeof item.substep !== "boolean") throw Error("Use a boolean for substep")
    if (!i && item.substep) throw Error("Start with a main step")
    const note = item.note === undefined ? "" : clean(item.note, 100)
    return { title, status: item.status, ...(item.substep && { substep: true }), ...(note && { note }) }
  })
}

export function summary(steps: Step[]) {
  const count = (status: Step["status"]) => steps.filter(s => s.status === status).length
  const skipped = count("skipped")
  const blocked = count("blocked")
  return [`${count("completed")}/${steps.length - skipped} done`, blocked && `${blocked} blocked`, skipped && `${skipped} skipped`].filter(Boolean).join(" · ")
}
