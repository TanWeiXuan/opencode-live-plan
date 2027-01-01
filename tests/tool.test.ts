import { expect, mock, test } from "bun:test"

mock.module("@opencode/plugin", () => ({ Plugin: { define: definition => definition } }))
const { default: plugin } = await import("../src/index")

test("update_plan reads and replaces one session's plan without altering other data", async () => {
  const sessions = { a: { metadata: { keep: true } }, b: { metadata: {} } }
  let tool, hook
  let writes = 0
  await plugin.setup({
    tool: { transform: register => register({ add: t => { tool = t } }) },
    session: {
      get: ({ sessionID }) => sessions[sessionID],
      update: ({ sessionID, metadata }) => {
        sessions[sessionID] = { metadata }
        writes++
      },
      hook: (_, fn) => { hook = fn }
    }
  })
  expect(tool.name).toBe("update_plan")
  const system = []
  hook({ system, tools: {} })
  expect(system).toHaveLength(0)
  hook({ system, tools: {update_plan: tool} })
  expect(system[0].text).toContain("update_plan")
  const call = async (args, sessionID = "a") => (await tool.execute(args, {sessionID})).content
  const steps = [
    { title: "Fix retries", status: "in_progress" },
    { title: "Replay", substep: true, status: "blocked", note: "Needs signature" }
  ]
  await call({steps})
  expect(JSON.parse(await call({}))).toEqual(steps)
  expect(JSON.parse(await call({}, "b"))).toEqual([])
  expect(writes).toBe(1)
  await expect(call({steps: [steps[1]]})).rejects.toThrow()
  expect(JSON.parse(await call({}))).toEqual(steps)
  const done = [{ title: "Fix retries", status: "completed" }]
  await call({steps: done})
  expect(JSON.parse(await call({}))).toEqual(done)
  await call({steps: []})
  expect(JSON.parse(await call({}))).toEqual([])
  expect(sessions.a.metadata).toEqual({keep: true})
})
