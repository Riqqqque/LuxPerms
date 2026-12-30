// The text the editor and the plugin exchange, described in docs/format.md. Nothing here touches the
// page, so tests/site_test.mjs runs it in Node.

export const SESSION = "luxperms-session\t1"
export const CHANGES = "luxperms-changes\t1"
const KINDS = ["permission", "parent", "prefix", "suffix", "meta"]

// --- codes ---------------------------------------------------------------------------------------

async function through(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())
}

export async function pack(text) {
  const bytes = await through(new TextEncoder().encode(text), new CompressionStream("deflate"))
  let raw = ""
  for (const b of bytes) raw += String.fromCharCode(b)
  return btoa(raw).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
}

/** The text in a code, a link that ends in one, a `/lp applyedits` command or plain text. */
export async function unpack(given) {
  const text = given.trim()
  if (text.startsWith("luxperms-")) return given.trimStart()
  const code = text.split(/[\s#]/).pop().replaceAll("-", "+").replaceAll("_", "/").replace(/=+$/, "")
  try {
    const bytes = Uint8Array.from(atob(code), c => c.charCodeAt(0))
    return new TextDecoder("utf-8", { fatal: true }).decode(await through(bytes, new DecompressionStream("deflate")))
  } catch {
    throw new Error("That isn't a LuxPerms code, or part of it is missing. Copy it again.")
  }
}

// --- nodes ---------------------------------------------------------------------------------------

export function node(kind, key, value = "true", weight = 0, world = "", expiry = 0) {
  return { kind, key, value: String(value), weight, world, expiry }
}

/** Two nodes with the same slot are the same setting, as `slot_of` in src/model.calx has it. */
export function slot(n) {
  const base = [n.kind, n.key, n.world, n.expiry > 0].join("\t")
  return n.kind === "prefix" || n.kind === "suffix" ? `${base}\t${n.weight}\t${n.value}` : base
}

// Mirror the server's restricted pattern syntax without executing user input.
export function validPattern(key) {
  if (!key.startsWith("r=")) return true
  const pattern = key.slice(2)
  return pattern.length <= 64 && /^\^?(?:(?:[a-z0-9_.:/-]|\\[.*+?\\])[*+?]?)+\$?$/.test(pattern)
}

/** Why a node can't be stored, or an empty string. */
export function problem(n) {
  if (!KINDS.includes(n.kind)) return `Unknown type ${n.kind}.`
  if (n.world && !/^[a-z0-9_\-.:/]{1,100}$/.test(n.world)) {
    if (n.kind !== "permission" || !/^[a-z0-9_\-.:/]{0,100}@(survival|creative|adventure|spectator)$/.test(n.world)) {
      return "Use a world name, @creative or a combination such as overworld@creative."
    }
  }
  if (!Number.isInteger(n.weight)) return "Weights are whole numbers."
  if (!Number.isSafeInteger(n.expiry) || n.expiry < 0) return "That time isn't valid."
  if (n.kind === "parent") return validName(n.key) ? "" : "Group names use lowercase letters, numbers, _ - and ."
  if (n.kind === "permission" || n.kind === "meta") {
    if (!/^[^\s\x00-\x1f\x7f]{1,200}$/.test(n.key)) return "Permissions can't have spaces or be longer than 200 characters."
  }
  if (n.kind === "permission") return n.value === "true" || n.value === "false" ? "" : "Permissions are true or false."
  return /[\x00-\x1f\x7f]/.test(n.value) || new TextEncoder().encode(n.value).length > 200 ? "That text is too long." : ""
}

export function validName(name) {
  return /^[a-z0-9_\-.]{1,36}$/.test(name)
}

const fields = n => [n.kind, n.key, n.value, n.weight, n.world, n.expiry].join("\t")
const isShort = n => n.kind === "permission" && !n.world && !n.expiry
const addLine = n => (isShort(n) ? (n.value === "true" ? "+" : "-") + n.key : "add\t" + fields(n))

function readNode(f) {
  if (f.length !== 6) throw new Error("A setting in that code is incomplete.")
  const n = node(f[0], f[1], f[2], Number(f[3]), f[4], Number(f[5]))
  const wrong = problem(n)
  if (wrong) throw new Error(wrong)
  return n
}

export function put(nodes, n) {
  const at = nodes.findIndex(o => slot(o) === slot(n))
  if (at < 0) nodes.push(n)
  else nodes[at] = n
}

// --- state ---------------------------------------------------------------------------------------

export function emptyState() {
  return { revision: 0, plugin: "", groups: [newGroup("default")], tracks: [], users: [] }
}

export function newGroup(name) {
  return { name, weight: 0, display: "", nodes: [] }
}

/** Reads a session, or an export or other set of changes, which are applied to `onto`. */
export function read(text, onto = emptyState()) {
  const lines = text.split(/\r?\n/).filter(Boolean)
  const head = lines.shift()
  if (head !== SESSION && head !== CHANGES) throw new Error("That isn't from LuxPerms, or it's from a newer version.")
  const s = head === SESSION ? { ...emptyState(), groups: [] } : structuredClone(onto)
  let holder = null
  const group = name => s.groups.find(g => g.name === name)
  const need = value => {
    if (!value) throw new Error("A setting comes before its group or user.")
    return value
  }
  for (const line of lines) {
    if (line[0] === "+" || line[0] === "-") {
      put(need(holder).nodes, readNode(["permission", line.slice(1), String(line[0] === "+"), "0", "", "0"]))
      continue
    }
    const [op, ...f] = line.split("\t")
    if (op === "server") {
      if (head !== SESSION) throw new Error("Server metadata belongs in a session.")
      ;[s.revision, s.plugin] = [Number(f[0]), f[1]]
      if (f[2] === "registry") {
        const total = Number(f[3])
        const nodes = [], namespaces = [], keys = []
        const invalid = () => { throw new Error("Invalid permission registry. Open a fresh editor session.") }
        if (!Number.isSafeInteger(total) || total < 0 || !f[3] || f.length % 4) invalid()
        for (let i = 4; i < f.length; i += 4) {
          const [kind, plugin, value, key] = f.slice(i, i + 4)
          if (key.length > 128 || !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/.test(key)) invalid()
          if (kind === "o" && !plugin && !value) keys.push(key)
          else {
            if (!["p", "n"].includes(kind) || !plugin || !/^\d+$/.test(value)) invalid()
            const list = kind === "p" ? nodes : namespaces
            list.push({ key, plugin, defaultValue: Number(value) })
          }
        }
        const received = nodes.length + namespaces.length
        if (received > total) invalid()
        s.catalog = { total, received, nodes, namespaces, keys, source: "Seen on server" }
      } else if (f[2] === "observed" || f[2] === "registered") {
        const keys = f.slice(3).filter(k => /^[a-z0-9_][a-z0-9_.:-]{0,199}$/.test(k))
        s.catalog = { source: f[2] === "observed" ? "Seen on server" : "Registered", keys: [...new Set(keys)] }
      }
    }
    else if (op === "node" || op === "add") put(need(holder).nodes, readNode(f))
    else if (op === "remove") {
      const gone = slot(readNode(f))
      need(holder).nodes = holder.nodes.filter(n => slot(n) !== gone)
    } else if (op === "clear") need(holder).nodes = []
    else if (op === "create" || (op === "group" && f.length === 3)) {
      if (!validName(f[0])) throw new Error(`Invalid group name: ${f[0]}`)
      if (!group(f[0])) s.groups.push(newGroup(f[0]))
      holder = group(f[0])
      if (op === "group") [holder.weight, holder.display] = [Number(f[1]), f[2]]
    } else if (op === "update") Object.assign(need(group(f[0])), { weight: Number(f[1]), display: f[2] })
    else if (op === "group") holder = need(group(f[0]))
    else if (op === "delete") removeGroup(s, f[0])
    else if (op === "user") {
      holder = s.users.find(u => u.uuid === f[0])
      if (!holder) s.users.push((holder = { uuid: f[0], name: f[1], nodes: [] }))
    } else if (op === "track") {
      const groups = f[1].split(",").filter(Boolean)
      s.tracks = [...s.tracks.filter(t => t.name !== f[0]), { name: f[0], groups }]
    } else if (op === "untrack") s.tracks = s.tracks.filter(t => t.name !== f[0])
    else throw new Error(`Unknown line: ${op}`)
  }
  if (!group("default")) s.groups.push(newGroup("default"))
  return s
}

/** Deletes a group, and every parent and track entry that names it. */
export function removeGroup(s, name) {
  s.groups = s.groups.filter(g => g.name !== name)
  for (const h of [...s.groups, ...s.users]) h.nodes = h.nodes.filter(n => n.kind !== "parent" || n.key !== name)
  for (const t of s.tracks) t.groups = t.groups.filter(g => g !== name)
}

/** Whether giving `child` the parent `parent` would make a loop. */
export function inherits(s, parent, child, seen = new Set()) {
  if (parent === child) return true
  if (seen.has(parent)) return false
  seen.add(parent)
  const g = s.groups.find(g => g.name === parent)
  return !!g && g.nodes.some(n => n.kind === "parent" && inherits(s, n.key, child, seen))
}

/** The lines that turn `before` into `after`, and how many settings differ. */
export function changes(before, after) {
  const out = []
  let count = 0
  const add = (line, counts = 1) => {
    out.push(line)
    count += counts
  }
  const old = name => before.groups.find(g => g.name === name)
  for (const g of after.groups) if (!old(g.name)) add(`create\t${g.name}`)
  for (const g of after.groups) {
    const was = old(g.name) ?? newGroup(g.name)
    if (was.weight !== g.weight || was.display !== g.display) add(`update\t${g.name}\t${g.weight}\t${g.display}`)
  }
  // Everything that goes, then everything that comes, so that two groups can swap places.
  const holders = [
    ...after.groups.map(g => [`group\t${g.name}`, old(g.name)?.nodes ?? [], g.nodes]),
    ...after.users.map(u => [`user\t${u.uuid}\t${u.name}`, before.users.find(o => o.uuid === u.uuid)?.nodes ?? [], u.nodes]),
  ]
  for (const [title, was, is] of holders) {
    const kept = new Set(is.map(slot))
    const gone = was.filter(n => !kept.has(slot(n)))
    if (gone.length) add(title, 0)
    for (const n of gone) add("remove\t" + fields(n))
  }
  for (const [title, was, is] of holders) {
    const had = new Set(was.map(fields))
    const fresh = is.filter(n => !had.has(fields(n)))
    if (fresh.length) add(title, 0)
    for (const n of fresh) add(addLine(n))
  }
  for (const t of after.tracks) {
    const was = before.tracks.find(o => o.name === t.name)
    if (!was || was.groups.join() !== t.groups.join()) add(`track\t${t.name}\t${t.groups.join()}`)
  }
  for (const t of before.tracks) if (!after.tracks.some(o => o.name === t.name)) add(`untrack\t${t.name}`)
  for (const g of before.groups) if (!after.groups.some(o => o.name === g.name)) add(`delete\t${g.name}`)
  return { count, text: [CHANGES, ...out].join("\n") }
}

// --- times ---------------------------------------------------------------------------------------

const UNITS = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, mo: 2592000, y: 31536000 }

/** The seconds in a duration such as `1d12h`, or 0 where it isn't one. */
export function duration(text) {
  const parts = text.toLowerCase().replaceAll(" ", "").match(/\d+(mo|[smhdwy])/g)
  if (!parts || parts.join("") !== text.toLowerCase().replaceAll(" ", "")) return 0
  return parts.reduce((sum, p) => sum + parseInt(p) * UNITS[p.replace(/\d+/, "")], 0)
}
