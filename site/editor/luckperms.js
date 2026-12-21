// Reads what `/lp export` writes on a server with LuckPerms, as JSON, into the editor's state.
// It all happens in the browser.
import { fromEssentials } from "./calcentials.js"
import { newGroup, node, problem, put, slot, validName } from "./format.js"

const WORLDS = { world: "overworld", world_nether: "the_nether", world_the_end: "the_end" }

/** Splits a key on its first dots, leaving escaped ones. */
function cut(key, parts) {
  const out = [""]
  for (let i = 0; i < key.length; i++) {
    if (key[i] === "\\" && i + 1 < key.length) out[out.length - 1] += key[++i]
    else if (key[i] === "." && out.length < parts) out.push("")
    else out[out.length - 1] += key[i]
  }
  return out
}

export function isLuckPerms(data) {
  return !!data && typeof data === "object" && (data.groups || data.users || data.tracks) && !Array.isArray(data)
}

/** Adds everything in `data` to `s`. Gives how much was read and what LuxPerms has no match for. */
export function importLuckPerms(data, s, now = Date.now() / 1000) {
  const skipped = new Map()
  const skip = why => skipped.set(why, (skipped.get(why) ?? 0) + 1)
  let settings = 0
  let renamed = 0
  let kept = 0

  function fill(holder, nodes) {
    for (const raw of nodes ?? []) {
      const key = String(raw.key ?? raw.permission ?? "")
      const on = raw.value !== false
      const expiry = Number(raw.expiry ?? 0)
      if (expiry > 0 && expiry <= now) { skip("expired settings"); continue }
      const context = { ...raw.context }
      const worlds = [context.world ?? ""].flat().map(w => WORLDS[w.toLowerCase()] ?? w.toLowerCase().replace(/^minecraft:/, ""))
      delete context.world
      if (context.server !== undefined && [context.server].flat().every(v => v === "global")) delete context.server
      const [type, a, b] = cut(key, 3)
      if (Object.keys(context).length) { skip(`settings limited by ${Object.keys(context).sort().join(" and ")}`); continue }
      if (type === "weight" && a !== undefined && "weight" in holder) { holder.weight = parseInt(a) || 0; continue }
      if (type === "displayname" && a !== undefined && "display" in holder) { holder.display = cut(key, 2)[1]; continue }
      if (key.toLowerCase().startsWith("r=")) { skip("regex permissions"); continue }
      let made
      if (type === "group" && a !== undefined) made = on && ["parent", cut(key, 2)[1].toLowerCase()]
      else if ((type === "prefix" || type === "suffix") && b !== undefined && /^-?\d+$/.test(a)) made = on && [type, "", b, parseInt(a)]
      else if (type === "meta" && b !== undefined) made = on && ["meta", a.toLowerCase(), b]
      else made = ["permission", key.toLowerCase(), String(on)]
      let part = false
      if (made && made[0] === "permission" && made[1].startsWith("essentials.")) {
        const now = fromEssentials(made[1])
        // Turning one part off mustn't turn off everything the new name covers.
        if (now && (now.main || on)) {
          made[1] = now.name
          part = !now.main
          renamed++
        } else kept++
      }
      if (!made) { skip("groups, prefixes or meta set to false"); continue }
      for (const world of worlds) {
        const n = node(made[0], made[1], made[2], made[3], world, expiry)
        if (problem(n)) { skip("settings with names or text LuxPerms can't store"); continue }
        if (part && holder.nodes.some(o => slot(o) === slot(n))) continue
        put(holder.nodes, n)
        settings++
      }
    }
  }

  const groups = Object.entries(data.groups ?? {})
  for (const [given, g] of groups) {
    const name = given.toLowerCase()
    if (!validName(name)) { skip("groups with names LuxPerms can't use"); continue }
    let holder = s.groups.find(o => o.name === name)
    if (!holder) s.groups.push((holder = newGroup(name)))
    fill(holder, g.nodes)
  }
  let users = 0
  for (const [uuid, u] of Object.entries(data.users ?? {})) {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uuid)) { skip("users without a UUID"); continue }
    const id = uuid.toLowerCase()
    const found = s.users.find(o => o.uuid === id)
    const holder = found ?? { uuid: id, name: u.username ?? "", nodes: [] }
    fill(holder, u.nodes)
    // Everyone is in the default group anyway.
    if (holder.nodes.length === 1 && holder.nodes[0].kind === "parent" && holder.nodes[0].key === "default") holder.nodes = []
    if (!holder.nodes.length) continue
    if (!found) s.users.push(holder)
    users++
  }
  const known = new Set(s.groups.map(g => g.name))
  for (const h of [...s.groups, ...s.users]) {
    const kept = h.nodes.filter(n => n.kind !== "parent" || known.has(n.key))
    for (let i = kept.length; i < h.nodes.length; i++) skip("parents that don't exist")
    h.nodes = kept
  }
  let tracks = 0
  for (const [given, t] of Object.entries(data.tracks ?? {})) {
    const name = given.toLowerCase()
    if (!validName(name)) { skip("tracks with names LuxPerms can't use"); continue }
    const list = (t.groups ?? []).map(g => g.toLowerCase()).filter(g => known.has(g))
    s.tracks = [...s.tracks.filter(o => o.name !== name), { name, groups: list }]
    tracks++
  }
  return { groups: groups.length, users, tracks, settings, renamed, kept, skipped: [...skipped].map(([why, n]) => `${n} ${why}`) }
}
