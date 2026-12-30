// Choose a registered permission by owner and return just the requested edits.
import assert from "node:assert/strict"
import { catalog, matching } from "../site/editor/catalog.js"
import { changes, newGroup, node, pack, read, unpack } from "../site/editor/format.js"

let code = ""
for await (const chunk of process.stdin) code += chunk
const state = read(await unpack(code))
const rows = matching(catalog(state, []), "heal", "calcentials")
const heal = rows.find(row => row.key === "calcentials.heal")
assert.equal(heal.source, "Registered")
const next = structuredClone(state)
next.groups.push({ ...newGroup("vip"), weight: 10, nodes: [node("permission", heal.key)] })
const patch = changes(state, next)
assert.doesNotMatch(patch.text, /registry|home\.others/)
process.stdout.write(await pack(patch.text))
