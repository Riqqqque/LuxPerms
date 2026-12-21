// Edits a session the way the website does. live.py uses it to check that the two agree:
// reads a code on standard input, adds a group, and prints the changes as a code.
import { changes, newGroup, node, pack, put, read, unpack } from "../site/editor/format.js"

let given = ""
for await (const part of process.stdin) given += part
const base = read(await unpack(given))
const next = structuredClone(base)
next.groups.push({ ...newGroup("fromweb"), weight: 5, display: "From Web", nodes: [node("permission", "web.*"), node("prefix", "", "&a[Web é] ", 5), node("meta", "homes", "3")] })
for (const u of next.users) put(u.nodes, node("parent", "fromweb"))
process.stdout.write(await pack(changes(base, next).text))
