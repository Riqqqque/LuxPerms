import { catalog, matching, names } from "../site/editor/catalog.js"
// Checks the web editor's code without a browser: node tests/site_test.mjs
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { NODES, fromEssentials } from "../site/editor/calcentials.js"
import { CHANGES, changes, duration, emptyState, inherits, node, pack, problem, put, read, removeGroup, unpack, validPattern } from "../site/editor/format.js"
import { importLuckPerms, isLuckPerms } from "../site/editor/luckperms.js"

const ID = "11111111-2222-3333-4444-555555555555"
const session = ["luxperms-session\t1", "server\t7\t0.1.0", "group\tdefault\t0\t", "+chat.use", "-chat.color", "group\tmod\t10\tModerator",
  "+kick.*", "node\tparent\tdefault\ttrue\t0\t\t0", "node\tprefix\t\t&c[Mod] \t10\t\t0", "node\tpermission\tfly\ttrue\t0\tthe_end\t0",
  "track\tstaff\tdefault,mod", `user\t${ID}\tAlex`, "node\tparent\tmod\ttrue\t0\t\t0"].join("\n")

for (const scope of ["@creative", "overworld@spectator", "pack:arena/one@adventure"]) {
  assert.equal(problem(node("permission", "fly", true, 0, scope)), "")
  assert.ok(problem(node("parent", "mod", true, 0, scope)))
}
for (const scope of ["@unknown", "@", "world@creative@survival"]) assert.ok(problem(node("permission", "fly", true, 0, scope)))
for (const key of ["r=^fly\\..+$", "r=a*b?c", "r=abc", "r=\\*"]) assert.ok(validPattern(key), key)
for (const key of ["r=", "r=^$", "r=.*+", "r=(ab)", "r=\\d", "r=a[0-9]", "r=" + "a".repeat(65)]) assert.ok(!validPattern(key), key)

const base = read(session)
const fresh = "luxperms-session\t1\nserver\t8\t0.2.0\tobserved\texample.fly\texample.fly\texample.use\t*\ngroup\tdefault\t0\t"
const observed = read(await unpack(fresh))
assert.deepEqual(read(await unpack(await pack(fresh))), observed)
assert.deepEqual(observed.catalog.keys, ["example.fly", "example.use"])
assert.equal(changes(base, { ...base, catalog: observed.catalog }).count, 0)
const choices = catalog(observed, ["example.fly", "minecraft.command.say"], names("Other.use,other.use\nother.edit"))
assert.deepEqual(matching(choices, "FLY example", "example"), [{ key: "example.fly", plugin: "example", source: "Seen on server" }])
assert.equal(matching(choices, "", "other").length, 2)
assert.equal(choices.at(-1).source, "Reference")
assert.equal(catalog(base, []).find(x => x.key === "chat.use").source, "In use")
assert.throws(() => names("bad.*"))
assert.throws(() => names("node=oops"))
assert.throws(() => read(CHANGES + "\nserver\t9\t0.2.0\tobserved\tfoo.bar", base))
// Registry owners can differ from the name prefix. A namespace can share an explicit node's name.
const registryText = fresh.replace(/observed[^\n]*/, [
  "registry", "4", "p", "flight", "0", "travel.fly", "n", "map", "5", "travel.fly",
  "n", "map", "99", "travel.home", "o", "", "", "travel.fly", "o", "", "", "travel.home.cave",
].join("\t"))
const listed = read(await unpack(await pack(registryText)))
assert.equal(listed.catalog.total, 4)
assert.equal(listed.catalog.received, 3)
assert.equal(changes(observed, listed).count, 0)
const registered = catalog(listed, ["travel.fly", "flight.example"])
assert.deepEqual(matching(registered, "flight fly", "flight"), [
  { key: "travel.fly", plugin: "flight", defaultValue: 0, source: "Registered" },
])
assert.deepEqual(matching(registered, "", "map"), [])
assert.deepEqual(matching(registered, "", "travel"), [])
assert.deepEqual(matching(listed.catalog.namespaces, "", "map").map(n => n.key), ["travel.fly", "travel.home"])
assert.deepEqual(registered.map(n => n.key), ["travel.fly", "travel.home.cave", "flight.example"])
assert.equal(registered[1].source, "Seen on server")
assert.throws(() => read(registryText.replace("registry\t4", "registry\t1")))
assert.throws(() => read(registryText.replace("travel.home.cave", "*")))
assert.throws(() => read(registryText.replace("\ttravel.home.cave", "")))
const selected = structuredClone(listed)
put(selected.groups[0].nodes, node("permission", registered[0].key, false))
const saved = changes(listed, selected)
assert.equal(saved.count, 1)
assert.doesNotMatch(saved.text, /registry|flight|travel.home/)
assert.equal(read(saved.text, listed).groups[0].nodes[0].value, "false")

const applied = structuredClone(observed)
put(applied.groups[0].nodes, node("permission", choices[0].key, false))
const patch = changes(observed, applied)
assert.equal(patch.count, 1)
assert.doesNotMatch(patch.text, /observed|example.use|other.edit/)
assert.equal(read(patch.text, observed).groups[0].nodes[0].value, "false")
assert.equal(base.revision, 7)
assert.deepEqual(base.groups.map(g => g.nodes.length), [2, 4])
assert.equal(base.users[0].nodes[0].key, "mod")
assert.equal(changes(base, structuredClone(base)).count, 0)

// Codes, links and commands all open.
const code = await pack(session)
for (const given of [code, `https://example.com/editor/#${code}`, `/lp applyedits ${code}`, session]) assert.equal(await unpack(given), session)
await assert.rejects(unpack(code.slice(0, 40)), /missing/)
await assert.rejects(unpack("hello"), /missing/)
assert.throws(() => read("luxperms-changes\t2"), /newer/)

// Applying the changes to the start gives the end.
const next = structuredClone(base)
const mod = next.groups[1]
put(mod.nodes, node("permission", "kick.*", "false"))
mod.nodes = mod.nodes.filter(n => n.kind !== "prefix")
mod.weight = 20
next.groups.push({ name: "admin", weight: 100, display: "", nodes: [node("permission", "*"), node("parent", "mod")] })
put(next.users[0].nodes, node("permission", "fly", "true", 0, "", 2000000000))
next.tracks[0].groups.push("admin")
const made = changes(base, next)
assert.equal(made.count, 9)
assert.deepEqual(read(made.text, base), next)
const gone = structuredClone(next)
removeGroup(gone, "mod")
gone.tracks = []
assert.deepEqual(read(changes(next, gone).text, next), gone)
assert.ok(changes(next, gone).text.endsWith("untrack\tstaff\ndelete\tmod"))

// Swapping a parent and its child removes the old link before it adds the new one.
const swapped = structuredClone(next)
swapped.groups[2].nodes.pop()
swapped.groups[1].nodes.push(node("parent", "admin"))
const lines = changes(next, swapped).text.split("\n")
assert.ok(lines.findIndex(l => l.startsWith("remove\tparent")) < lines.findIndex(l => l.startsWith("add\tparent")))

assert.ok(inherits(next, "admin", "mod") && !inherits(next, "default", "mod"))
assert.equal(problem(node("permission", "a b")) !== "", true)
assert.equal(problem(node("permission", "a.{b,c}")), "")
assert.deepEqual(["1d12h", "2mo", "30", "x", "5m "].map(duration), [129600, 5184000, 0, 0, 300])

// LuckPerms.
const s = emptyState()
const data = {
  groups: {
    Default: { nodes: [{ type: "permission", key: "Essentials.Home", value: true }] },
    admin: { nodes: [
      { type: "weight", key: "weight.100", value: true }, { type: "display_name", key: "displayname.The Boss", value: true },
      { type: "inheritance", key: "group.default", value: true }, { type: "prefix", key: "prefix.100.&4[A\\.B] ", value: true },
      { type: "meta", key: "meta.homes.5", value: true }, { type: "permission", key: "fly", value: false, context: { world: ["world", "world_nether"] } },
      { type: "permission", key: "a", value: true, context: { server: "survival" } }, { type: "regex_permission", key: "R=a.*", value: true },
      { type: "permission", key: "old", value: true, expiry: 5 }, { type: "inheritance", key: "group.nope", value: true },
      { type: "permission", key: "temp", value: true, expiry: 2000000000, context: { server: "global" } }] },
  },
  tracks: { staff: { groups: ["default", "admin", "nope"] } },
  users: { [ID]: { username: "Alex", nodes: [{ key: "group.admin", value: true }] }, "22222222-2222-3333-4444-555555555555": { username: "Sam", nodes: [{ key: "group.default", value: true }] } },
}
assert.ok(isLuckPerms(data) && !isLuckPerms([]))
const report = importLuckPerms(data, s, 1000)
const admin = s.groups.find(g => g.name === "admin")
assert.deepEqual([admin.weight, admin.display], [100, "The Boss"])
assert.deepEqual(admin.nodes, [node("parent", "default"), node("prefix", "", "&4[A.B] ", 100), node("meta", "homes", "5"),
  node("permission", "fly", "false", 0, "overworld"), node("permission", "fly", "false", 0, "the_nether"), node("permission", "temp", "true", 0, "", 2000000000)])
assert.equal(s.groups[0].nodes[0].key, "calcentials.home")
assert.deepEqual(s.users.map(u => u.name), ["Alex"])
assert.deepEqual(s.tracks, [{ name: "staff", groups: ["default", "admin"] }])
assert.deepEqual(report.skipped.sort(), ["1 expired settings", "1 parents that don't exist", "1 regex permissions", "1 settings limited by server"])
assert.ok(changes(emptyState(), s).text.startsWith(CHANGES))

const old = pairs => {
  const s = emptyState()
  const nodes = Object.entries(pairs).map(([key, value]) => ({ key: "essentials." + key, value }))
  const { renamed, kept } = importLuckPerms({ groups: { default: { nodes } } }, s)
  return [Object.fromEntries(s.groups[0].nodes.map(n => [n.key, n.value])), renamed, kept]
}
assert.deepEqual(old({ "warp.otherplayers": true, "kits.vip": true, "*": false, "home.*": true }),
  [{ "calcentials.warp.others": "true", "calcentials.kits.vip": "true", "calcentials.*": "false", "calcentials.home.*": "true" }, 4, 0])
assert.deepEqual(old({ nick: true, "sethome.multiple.vip": true }), [{ "essentials.nick": "true", "essentials.sethome.multiple.vip": "true" }, 0, 2])
// `tpa` decides, whatever the parts it now covers say.
assert.deepEqual(old({ tpa: false, tpaccept: true })[0], { "calcentials.tpa": "false" })
assert.deepEqual(old({ tpaccept: true, tpa: false })[0], { "calcentials.tpa": "false" })
assert.deepEqual(old({ tpa: true, tpauto: false }), [{ "calcentials.tpa": "true", "essentials.tpauto": "false" }, 1, 1])

// The plugin reads the same file without a browser, in src/luckperms.calx. Both have to agree.
const here = name => readFileSync(new URL(name, import.meta.url), "utf8")
const both = emptyState()
const { skipped } = importLuckPerms(JSON.parse(here("luckperms.json")), both, 1000)
assert.deepEqual(skipped.sort(), ["1 expired settings", "1 parents that don't exist", "1 regex permissions", "1 settings limited by gamemode", "1 settings limited by server"])
const want = { default: [], admin: [], empty: [] }
const tracks = {}
let on
for (const line of here("luckperms.txt").trimEnd().split("\n")) {
  const f = line.split("\t")
  if (f[0] === "group") on = want[f[1]]
  else if (f[0] === "user") on = want[f[1]] = [f[2]]
  else if (f[0] === "track") tracks[f[1]] = f[2]
  else if (f[0] === "update") want[f[1]].push(`${f[2]} ${f[3]}`)
  else {
    const n = /^[+-]/.test(line) ? ["permission", line.slice(1), String(line[0] === "+"), "0", "", "0"] : f.slice(1)
    const at = on.findIndex(o => Array.isArray(o) && o[0] === n[0] && o[1] === n[1] && o[4] === n[4])
    if (at < 0) on.push(n)
    else if (f[0] !== "offer") on[at] = n
  }
}
const got = {}
const fields = n => [n.kind, n.key, String(n.value), String(n.weight), n.world, String(n.expiry)]
for (const g of both.groups) got[g.name] = [...g.nodes.map(fields), ...(g.weight || g.display ? [`${g.weight} ${g.display}`] : [])]
// The editor keeps the default group where it's set. The plugin leaves it out, since everyone is in it.
for (const u of both.users) got[u.uuid] = [u.name, ...u.nodes.map(fields).filter(n => n[0] !== "parent" || n[1] !== "default")]
const sorted = o => Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, v.map(String).sort()]))
assert.deepEqual(sorted(got), sorted(want))
assert.deepEqual(Object.fromEntries(both.tracks.map(t => [t.name, t.groups.join(",")])), tracks)
const source = here("../src/luckperms.calx")
assert.equal(source.match(/CALCENTIALS: str = "([^"]*)"/)[1], NODES.join(" "))
for (const line of source.match(/COVERS: str = "([^"]*)"/)[1].split("|")) {
  const [name, olds] = line.split(": ")
  olds.split(" ").forEach((o, i) => assert.deepEqual(fromEssentials("essentials." + o), { name: "calcentials." + name, main: i === 0 || o === name }))
}
console.log("site ok")
