import { test, expect } from "bun:test"
import { normalize, summary } from "../src/plan"

test("nested work, progress and comments", () => {
  const plan = normalize([
    { title: "Read", status: "completed" },
    { title: "Fix", status: "in_progress" },
    { title: "Try option", status: "skipped", substep: true },
    { title: "Check", status: "blocked", note: "Needs\n access", substep: true },
    { title: "Report", status: "pending" }
  ])
  expect(summary(plan)).toBe("1/4 done · 1 blocked · 1 skipped")
  expect(plan[3].note).toBe("Needs access")
  expect(plan[3].substep).toBe(true)
  expect(normalize([])).toEqual([])
})
test("reject unsafe or malformed snapshots", () => {
  const step = { title: "Check", status: "pending" }
  for (const bad of [null, [null], [{...step, title:"  "}], [{...step, status:"other"}],
    [{...step, substep:true}], [{...step, note:"a".repeat(101)}], Array(25).fill(step)]) {
    expect(() => normalize(bad)).toThrow()
  }
})
