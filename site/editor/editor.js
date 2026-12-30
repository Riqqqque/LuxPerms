import { catalog, matching, names } from "./catalog.js"
import { NODES as CALCENTIALS } from "./calcentials.js"
import { changes, duration, emptyState, inherits, newGroup, node, pack, problem, put, read, removeGroup, slot, unpack, validName, validPattern } from "./format.js"
import { importLuckPerms, isLuckPerms } from "./luckperms.js"

/** What the game's chat box holds, and what the Paste Changes box in game does. */
const CHAT = 256
const PASTE = 32000
/** What the plugin unpacks from a code. */
const UNPACKED = 100000
/** `max_settings` in the plugin's config, unless the owner has raised it. */
const MOST = 1500
const ROWS = 200

const DEMO = `luxperms-session\t1
server\t0\tdemo\tregistry\t6\tp\tveinminer\t0\tveinminer.use\tp\tveinminer\t4\tveinminer.admin\tp\tcalcentials\t0\tcalcentials.home\tp\tcalcentials\t0\tcalcentials.sethome\tp\tcalcentials\t4\tcalcentials.heal\tn\tcalcentials\t5\tcalcentials.warps
group\tdefault\t0\t
+homes.use
+homes.limit.2
+tpa.use
-homes.limit.5
node\tprefix\t\t&7\t0\t\t0
group\tvip\t10\tVIP
node\tparent\tdefault\ttrue\t0\t\t0
node\tprefix\t\t&b[VIP] \t10\t\t0
+homes.limit.5
+chat.color
group\tmod\t50\tModerator
node\tparent\tvip\ttrue\t0\t\t0
node\tprefix\t\t&a[Mod] \t50\t\t0
+minecraft.command.kick
+minecraft.command.teleport
node\tpermission\tminecraft.command.gamemode\ttrue\t0\tthe_end\t0
-minecraft.command.ban
group\tadmin\t100\tAdmin
node\tparent\tmod\ttrue\t0\t\t0
node\tprefix\t\t&c[Admin] \t100\t\t0
+minecraft.command.*
+luxperms.*
-minecraft.command.stop
track\tstaff\tdefault,vip,mod,admin
user\t00000000-0000-4000-8000-000000000001\tExampleAdmin
node\tparent\tadmin\ttrue\t0\t\t0
user\t00000000-0000-4000-8000-000000000002\tExampleBuilder
node\tparent\tvip\ttrue\t0\t\t0
+minecraft.command.gamemode.creative`

const COMMANDS = ["advancement", "ban", "clear", "clone", "damage", "data", "deop", "difficulty", "effect", "enchant", "execute", "experience", "fill", "forceload", "function", "gamemode", "gamemode.creative", "gamemode.spectator", "gamerule", "give", "item", "kick", "kill", "list", "locate", "loot", "me", "msg", "op", "pardon", "particle", "place", "playsound", "random", "ride", "save-all", "say", "schedule", "scoreboard", "seed", "setblock", "setworldspawn", "spawnpoint", "spectate", "spreadplayers", "stop", "summon", "tag", "team", "teleport", "tellraw", "tick", "time", "title", "transfer", "weather", "whitelist", "worldborder"]

const $ = id => document.getElementById(id)
let base = null
let now = null
let past = []
let future = []
let picked = { type: "group", id: "default" }
let filter = ""
let shown = ROWS
let demo = false
let extra = []

/** An element with properties, listeners as `onclick`, and children. Text is never read as HTML. */
function el(tag, props = {}, ...children) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k === "style") Object.assign(e.style, v)
    else if (k in e) e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...children.flat(2).filter(c => c !== null && c !== undefined && c !== false))
  return e
}

// --- state ---------------------------------------------------------------------------------------

function edit(change) {
  const before = structuredClone(now)
  change(now)
  if (JSON.stringify(before) === JSON.stringify(now)) return render()
  past.push(before)
  if (past.length > 200) past.shift()
  future = []
  render()
}

function travel(from, to) {
  if (!from.length) return
  to.push(now)
  now = from.pop()
  render()
}

function open(session, title = "") {
  if (now && !demo && changes(base, now).count && !confirm("Replace this session and discard unsaved changes?")) return
  extra = []
  $("search").value = filter = ""
  $("paste").value = ""
  shown = ROWS
  base = session
  now = structuredClone(session)
  past = []
  future = []
  picked = { type: "group", id: "default" }
  demo = title === "demo"
  history.replaceState(null, "", location.pathname)
  show(true)
}

function show(editing) {
  $("start").hidden = editing
  document.querySelector(".tools").hidden = !editing
  $("state").hidden = !editing
  $("editor").hidden = !editing
  $("back").hidden = !now
  $("problem").textContent = ""
  render()
}

async function openText(text) {
  const plain = await unpack(text)
  if (plain.startsWith("luxperms-session")) return open(read(plain))
  // An export or someone else's changes go on top of what's open.
  const start = now ?? emptyState()
  const next = read(plain, start)
  if (!now) open(emptyState())
  edit(s => Object.assign(s, next))
  show(true)
}

async function openFile(file) {
  let stream = file.stream()
  if (file.name.endsWith(".gz")) stream = stream.pipeThrough(new DecompressionStream("gzip"))
  const text = await new Response(stream).text()
  if (!text.trimStart().startsWith("{")) return openText(text)
  const data = JSON.parse(text)
  if (!isLuckPerms(data)) throw new Error("That file isn't an export from LuckPerms or LuxPerms.")
  if (!now) open(emptyState())
  let report
  edit(s => (report = importLuckPerms(data, s)))
  show(true)
  dialog("LuckPerms Import", [
    el("p", {}, `Read ${report.groups} groups, ${report.tracks} tracks and ${report.users} users with ${report.settings} settings.`),
    report.skipped.length > 0 && el("p", {}, "LuxPerms has no match for these, so they were left out:"),
    report.skipped.length > 0 && el("ul", {}, report.skipped.map(s => el("li", {}, s))),
    report.renamed > 0 && el("p", {}, `Changed ${report.renamed} EssentialsX permissions to the names Calcentials uses.`),
    report.kept > 0 && el("p", {}, `${report.kept} more have no match in Calcentials and kept their old names. Search for essentials to find them.`),
    el("p", {}, "Look it over, then press Save."),
  ], [["Close", null, true]])
}

const attempt = work => async (...args) => {
  try {
    await work(...args)
  } catch (e) {
    if ($("start").hidden) toast(e.message)
    else $("problem").textContent = e.message
  }
}

// --- page ----------------------------------------------------------------------------------------

function render() {
  const n = now && base ? changes(base, now).count : 0
  $("undo").disabled = !past.length
  $("redo").disabled = !future.length
  $("save").disabled = !n
  $("save").textContent = n ? `Save changes (${n})` : "Save changes"
  $("state").textContent = !now ? "" : (demo ? "Demo. " : "") + (n ? `${n} unsaved ${n === 1 ? "change" : "changes"}` : "No changes")
  if (!now || $("editor").hidden) return
  if (!current()) picked = { type: "group", id: "default" }
  renderList()
  renderView()
}

function current() {
  const { type, id } = picked
  if (type === "group") return now.groups.find(g => g.name === id)
  if (type === "track") return now.tracks.find(t => t.name === id)
  return now.users.find(u => u.uuid === id)
}

function pick(type, id) {
  picked = { type, id }
  filter = ""
  shown = ROWS
  render()
  $("view").scrollTop = 0
  if (matchMedia("(max-width: 950px)").matches) $("view").scrollIntoView()
}

function renderList() {
  const words = $("search").value.trim().toLowerCase()
  const part = (title, type, items, add) => [
    el("h2", {}, `${title} · ${items.length}`, el("button", { type: "button", onclick: add, "aria-label": `Add to ${title.toLowerCase()}` }, "+ Add")),
    el("ul", {}, items.filter(([id, name]) => `${id} ${name}`.toLowerCase().includes(words)).slice(0, 300).map(([id, name, note]) => {
      const b = el("button", { type: "button", onclick: () => pick(type, id) }, el("span", {}, name || id), el("small", {}, note))
      if (picked.type === type && picked.id === id) b.setAttribute("aria-current", "true")
      return el("li", {}, b)
    })),
    !items.length && el("p", {}, "None yet"),
  ]
  const groups = [...now.groups].sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
  const users = [...now.users].sort((a, b) => (a.name || a.uuid).localeCompare(b.name || b.uuid))
  $("list").replaceChildren(...[
    ...part("Groups", "group", groups.map(g => [g.name, g.name, g.weight]), addGroup),
    ...part("Tracks", "track", now.tracks.map(t => [t.name, t.name, t.groups.length]), addTrack),
    ...part("Users", "user", users.map(u => [u.uuid, u.name, main(u)]), addUser),
  ].filter(Boolean))
}

/** The group a user is shown under: the heaviest they're in. */
function main(u) {
  const mine = now.groups.filter(g => u.nodes.some(n => n.kind === "parent" && n.key === g.name))
  return mine.sort((a, b) => b.weight - a.weight)[0]?.name ?? "default"
}

function renderView() {
  const item = current()
  const focus = document.activeElement?.id
  $("view").replaceChildren(...(picked.type === "track" ? trackView(item) : holderView(item)).filter(Boolean))
  if (focus && $("view").querySelector(`#${CSS.escape(focus)}`)) $(focus).focus()
}

function field(id, label, value, change, props = {}) {
  const input = el("input", { id, value, onchange: () => change(input.value), autocomplete: "off", ...props })
  return el("div", {}, el("label", { htmlFor: id }, label), input)
}

function holderView(h) {
  const isGroup = picked.type === "group"
  const at = s => (isGroup ? s.groups.find(g => g.name === h.name) : s.users.find(u => u.uuid === h.uuid))
  const title = isGroup ? h.display || h.name : h.name || "Unknown name"
  const removable = isGroup ? h.name !== "default" : true
  return [
    el("div", { className: "head" },
      el("h1", {}, el("span", {className:"eyebrow"}, isGroup ? "Group" : "Player"), title, (!isGroup || h.display) && el("small", {}, isGroup ? h.name : h.uuid)),
      removable && el("button", { type: "button", className: "danger", onclick: () => dialog(isGroup ? "Delete this group?" : "Clear this player?", [el("p", {}, isGroup ? `Remove ${title} from all groups, players and tracks?` : `Remove all direct settings from ${title}?`)], [["Cancel", null], [isGroup ? "Delete group" : "Clear player", () => edit(s => (isGroup ? removeGroup(s, h.name) : (at(s).nodes = [])))]]) }, isGroup ? "Delete Group" : "Clear User")),
    el("div", { className: "fields" },
      isGroup && field("weight", "Weight", h.weight, v => edit(s => (at(s).weight = Math.trunc(Number(v)) || 0)), { type: "number" }),
      isGroup && field("display", "Display Name", h.display, v => edit(s => (at(s).display = v.trim().slice(0, 100)))),
      affix(h, at, "prefix"), affix(h, at, "suffix")),
    parents(h, at, isGroup),
    permissions(h, at),
    meta(h, at),
  ]
}

/** The heaviest prefix or suffix. Changing it keeps its weight. */
function affix(h, at, kind) {
  const all = h.nodes.filter(n => n.kind === kind).sort((a, b) => b.weight - a.weight)
  const top = all[0]
  const more = all.length > 1 ? ` (${all.length - 1} more)` : ""
  const made = field(kind, (kind === "prefix" ? "Prefix" : "Suffix") + more, top?.value ?? "", v => edit(s => {
    const mine = at(s)
    if (top) mine.nodes = mine.nodes.filter(n => slot(n) !== slot(top))
    const made = node(kind, "", v, top?.weight ?? mine.weight ?? 100, top?.world ?? "", top?.expiry ?? 0)
    if (v && accept(made)) put(mine.nodes, made)
    else if (v && top) mine.nodes.push(top)
  }), { placeholder: kind === "prefix" ? "&a[Name] " : "" })
  if (top) made.append(preview(kind === "prefix" ? top.value + (h.display || h.name) : (h.display || h.name) + top.value))
  return made
}

const COLORS = ["#000000", "#0000aa", "#00aa00", "#00aaaa", "#aa0000", "#aa00aa", "#ffaa00", "#aaaaaa", "#555555", "#5555ff", "#55ff55", "#55ffff", "#ff5555", "#ff55ff", "#ffff55", "#ffffff"]

/** Text as chat shows it, with `&` color codes and `&#rrggbb`. */
function preview(text) {
  const out = []
  let style = {}
  for (const part of text.split(/(&#[0-9a-f]{6}|[&§][0-9a-fk-or])/i)) {
    if (/^&#[0-9a-f]{6}$/i.test(part)) style = { color: part.slice(1) }
    else if (/^[&§][0-9a-fk-or]$/i.test(part)) {
      const c = part[1].toLowerCase()
      if (c === "l") style = { ...style, fontWeight: "700" }
      else if (c === "o") style = { ...style, fontStyle: "italic" }
      else if (c === "n") style = { ...style, textDecoration: "underline" }
      else if (c === "m") style = { ...style, textDecoration: "line-through" }
      else if (c === "r") style = {}
      else if (c !== "k") style = { color: COLORS[parseInt(c, 16)] }
    } else if (part) out.push(el("span", { style }, part))
  }
  return el("div", { className: "preview" }, out)
}

function accept(n) {
  const wrong = n.kind === "permission" && !validPattern(n.key)
    ? "Use an r= pattern up to 64 bytes with literals, dot, *, + or ?. Enable regex_permissions on the server."
    : problem(n)
  if (wrong) toast(wrong)
  return !wrong
}

function parents(h, at, isGroup) {
  const mine = h.nodes.filter(n => n.kind === "parent")
  const free = now.groups.filter(g => !mine.some(n => n.key === g.name && !n.world && !n.expiry) && !(isGroup && inherits(now, g.name, h.name)))
  const select = el("select", { id: "parent", "aria-label": "Add a group", onchange: () => edit(s => put(at(s).nodes, node("parent", select.value))) },
    el("option", { value: "" }, "Add Group"), free.map(g => el("option", { value: g.name }, g.name)))
  const limits = n => [n.world && `in ${n.world}`, n.expiry && `until ${when(n.expiry)}`].filter(Boolean).join(", ")
  return el("div", { className: "block" }, el("h2", {}, isGroup ? "Inherits From" : "Groups"),
    el("div", { className: "chips" },
      mine.map(n => el("span", { className: "chip" },
        el("button", { type: "button", onclick: () => pick("group", n.key) }, n.key), limits(n) && el("small", {}, limits(n)),
        el("button", { type: "button", "aria-label": `Remove ${n.key}`, onclick: () => edit(s => drop(at(s), n)) }, "×"))),
      !isGroup && !mine.some(n => !n.world && !n.expiry) && el("span", {}, "default"),
      isGroup && !mine.length && !free.length && el("span", {}, "Nothing. Every other group already inherits from this one."),
      free.length > 0 && select))
}

function drop(holder, n) {
  holder.nodes = holder.nodes.filter(o => slot(o) !== slot(n))
}

const when = expiry => new Date(expiry * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })

function browse(at, initial) {
  const selected = new Set()
  const existing = new Map(at(now).nodes.filter(n => n.kind === "permission" && !n.world && !n.expiry)
    .map(n => [n.key, n.value === "true" ? "Allowed" : "Denied"]))
  const query = el("input", { type: "search", placeholder: "Search permissions", "aria-label": "Search permissions", value: initial })
  const registry = now.catalog?.nodes ? now.catalog : null
  const plugin = el("select", { "aria-label": registry ? "Registered by plugin" : "Plugin namespace" })
  const namespaces = el("details", { className: "namespaces" })
  const defaults = ["everyone", "OP 1+", "OP 2+", "OP 3+", "OP 4", "nobody", "non-operators"]
  const declaration = row => row.plugin + " · Default " + (defaults[row.defaultValue] ?? "unknown")
  const serverOnly = el("input", { type: "checkbox" })
  const results = el("div", { className: "results" })
  const status = el("p", { role: "status", className: "summary" })
  const paste = el("textarea", { rows: 3, placeholder: "example.use\nexample.build", "aria-label": "Plugin permission list" })
  const error = el("p", { role: "alert", className: "problem" })
  const more = el("details", {}, el("summary", {}, "Paste a plugin’s permission list"),
    paste, error, el("button", { type: "button", onclick: () => {
      try {
        const keys = names(paste.value)
        if (!keys.length) throw new Error("Enter at least one permission.")
        extra = names([...new Set([...extra, ...keys])].join("\n"))
        paste.value = error.textContent = query.value = ""
        more.open = false
        refresh()
        query.focus()
      } catch (err) { error.textContent = err.message }
    } }, "Add suggestions"))
  let entries, limit, count
  function update() {
    status.textContent = count + " matching · " + selected.size + " selected"
    for (const button of $("dialogButtons").querySelectorAll("button[data-apply]")) button.disabled = !selected.size
  }
  function list(reset = true) {
    if (reset) { limit = 80; results.scrollTop = 0 }
    const visible = serverOnly.checked ? entries.filter(row => row.source === "Registered" || row.source === now.catalog.source) : entries
    const rows = matching(visible, query.value, plugin.value)
    const spaces = matching(registry?.namespaces ?? [], query.value, plugin.value)
    namespaces.hidden = !spaces.length
    namespaces.replaceChildren(el("summary", {}, "Namespaces · " + spaces.length),
      el("p", {}, "These describe defaults for child permissions. Select individual permissions above."),
      ...spaces.map(row => el("div", {}, el("code", {}, row.key), el("small", {}, declaration(row)))))
    count = rows.length
    results.replaceChildren(...rows.slice(0, limit).map(row => {
      const {key, source} = row
      const check = el("input", { type: "checkbox", checked: selected.has(key), onchange: () => {
        if (check.checked) selected.add(key)
        else selected.delete(key)
        update()
      } })
      return el("label", {}, check, el("code", {}, key),
        el("small", {}, [existing.get(key), key.includes("*") && "Wildcard", row.defaultValue === undefined ? source : declaration(row)].filter(Boolean).join(" · ")))
    }))
    if (!count) results.append(el("p", { className: "empty" }, "No matching permissions. Try another filter or paste a list."))
    if (count > limit) results.append(el("button", { type: "button", onclick: () => { limit += 80; list(false) } }, "Show more"))
    update()
  }
  function refresh() {
    entries = catalog(now, builtins, extra)
    const groups = [...new Set([...entries, ...(registry?.namespaces ?? [])].map(row => row.plugin).filter(Boolean))].sort()
    $("nodes").replaceChildren(...entries.map(({key}) => el("option", { value: key })))
    plugin.replaceChildren(el("option", { value: "" }, registry ? "All plugins" : "All namespaces"), ...groups.map(key => el("option", { value: key }, key)))
    list()
  }
  function apply(value) {
    const nodes = [...selected].map(key => node("permission", key, value))
    if (!nodes.length || !nodes.every(accept)) return false
    filter = ""
    edit(s => nodes.forEach(n => put(at(s).nodes, n)))
  }
  query.oninput = plugin.onchange = serverOnly.onchange = () => list()
  dialog("Browse permissions", [
    el("p", {}, registry ? (demo ? "Sample registry. " : "") + "Filter by the plugin that registered a permission. Defaults describe the plugin’s rules before overrides." :
      demo ? "Sample permissions from the demo. Reference entries are examples." :
      "Seen on server means a plugin checked this permission. Reference entries are examples and may not be installed."),
    el("div", { className: "filters" }, query, plugin),
    registry && registry.received < registry.total && el("p", { className: "problem" },
      "This session includes " + registry.received + " of " + registry.total + " registrations. You can still type a missing permission."),
    registry || now.catalog?.keys.length
      ? el("label", { className: "server-only" }, serverOnly, demo ? "Only sample plugin permissions" : "Only permissions reported by this server")
      : el("p", {}, "No plugin checks in this session. Try a plugin command, then run /lp editor again."),
    more, status, results, namespaces,
    el("p", {className:"scope"}, "Selections apply in all worlds without expiry. Existing global values will be replaced.")
  ], [["Allow selected", () => apply("true")], ["Deny selected", () => apply("false")], ["Cancel", null]])
  $("dialog").classList.add("catalog")
  const [allow, deny] = $("dialogButtons").children
  allow.className = "main"
  deny.className = "danger"
  allow.dataset.apply = deny.dataset.apply = ""
  refresh()
  query.focus()
}



function permissions(h, at) {
  const all = h.nodes.filter(n => n.kind === "permission").sort((a, b) => a.key.localeCompare(b.key) || a.world.localeCompare(b.world))
  const found = all.filter(n => n.key.includes(filter.toLowerCase()))
  const input = el("input", { id: "add", placeholder: "Add a permission, or paste a list", "aria-label": "Permission", autocomplete: "off", spellcheck: false })
  input.setAttribute("list", "nodes")
  const options = catalog(now, builtins, extra)
  const suggestions = el("datalist", {id:"nodes"}, options.map(({key}) => el("option", {value:key})))
  const value = el("select", { id: "addValue", "aria-label": "Value" }, el("option", {value:"true"}, "Allow"), el("option", {value:"false"}, "Deny"))
  const add = text => {
    const made = text.split(/[\s,]+(?![^{]*})/).filter(Boolean).map(w => node("permission", w.replace(/^[+-]/, "").toLowerCase(), w[0] === "-" ? "false" : w[0] === "+" ? "true" : value.value))
    if (made.length && made.every(accept)) {
      edit(s => made.forEach(n => put(at(s).nodes, n)))
      $("add")?.focus()
    }
  }
  input.onpaste = e => {
    const text = e.clipboardData.getData("text")
    if (!/\s/.test(text.trim())) return
    e.preventDefault()
    input.setRangeText(text.replace(/\s+/g, " "), input.selectionStart, input.selectionEnd, "end")
  }
  const form = el("form", { className: "add", onsubmit: e => { e.preventDefault(); add(input.value) } }, input, value, el("button", {className:"main"}, "Add"))
  const search = el("input", { id: "filter", type: "search", className: "filter", placeholder: "Filter", "aria-label": "Filter permissions", value: filter, oninput: () => {
    filter = search.value
    shown = ROWS
    const caret = search.selectionStart
    renderView()
    $("filter").setSelectionRange(caret, caret)
  } })
  return el("div", { className: "block" },
    el("div", { className: "between" }, el("h2", {}, `Permissions · ${all.length}`),
      el("button", {type:"button", className:"browse", id:"browse", onclick: () => browse(at, input.value)}, "Browse permissions ↗")),
    suggestions, form, (all.length > 8 || filter) && search,
    el("div", { className: "nodes" },
      all.length > 0 && el("div", { className: "line names" }, el("span", {}, "Permission"), el("span", {}, "Value"), el("span", {}, "World / Mode"), el("span", {}, "Expires"), el("span")),
      found.slice(0, shown).map((n, i) => line(n, at, i)),
      !found.length && el("p", { className: "empty" }, all.length ? "Nothing matches that filter." : "No permissions yet. Add one above.")),
    found.length > shown && el("button", { type: "button", onclick: () => { shown += 500; renderView() } }, `Show ${found.length - shown} More`))
}

function line(n, at, i) {
  const swap = fields => {
    const made = { ...n, ...fields }
    if (!accept(made)) return renderView()
    edit(s => { drop(at(s), n); put(at(s).nodes, made) })
  }
  const world = el("input", { id: `world${i}`, value: n.world, placeholder: "All", title: "World, @creative, or both (overworld@creative). Blank means all.", "aria-label": `World and game mode for ${n.key}`, onchange: () => swap({ world: world.value.trim().toLowerCase().replace(/^minecraft:/, "") }) })
  world.setAttribute("list", "worlds")
  const time = el("input", { id: `time${i}`, value: n.expiry ? when(n.expiry) : "", placeholder: "Never", title: "A length of time such as 7d or 1d12h. Empty is never.", "aria-label": `Expiry for ${n.key}`, onfocus: () => time.select(), onchange: () => {
    const seconds = duration(time.value)
    if (time.value.trim() && !seconds) {
      toast("Use a length of time, such as 7d or 1d12h.")
      return renderView()
    }
    swap({ expiry: seconds ? Math.floor(Date.now() / 1000) + seconds : 0 })
  } })
  return el("div", { className: "line" }, el("code", {}, n.key),
    el("button", { type: "button", id: `value${i}`, className: `toggle ${n.value}`, "aria-label": `${n.key} is ${n.value}. Switch it.`, onclick: () => swap({ value: n.value === "true" ? "false" : "true" }) }, n.value === "true" ? "Allow" : "Deny"),
    world, time, el("button", { type: "button", className: "drop", "aria-label": `Remove ${n.key}`, onclick: () => edit(s => drop(at(s), n)) }, "×"))
}

function meta(h, at) {
  const all = h.nodes.filter(n => n.kind === "meta").sort((a, b) => a.key.localeCompare(b.key))
  const key = el("input", { id: "metaKey", placeholder: "Key", "aria-label": "Meta key", autocomplete: "off" })
  const value = el("input", { id: "metaValue", placeholder: "Value", "aria-label": "Meta value", autocomplete: "off" })
  return el("details", { className: "block", open: all.length > 0 }, el("summary", {}, `Meta (${all.length})`),
    el("form", { className: "add", onsubmit: e => {
      e.preventDefault()
      const made = node("meta", key.value.trim().toLowerCase(), value.value)
      if (accept(made)) edit(s => put(at(s).nodes, made))
    } }, key, value, el("button", {}, "Add")),
    el("div", { className: "chips" }, all.map(n => el("span", { className: "chip" }, el("code", {}, `${n.key} = ${n.value}`),
      el("button", { type: "button", "aria-label": `Remove ${n.key}`, onclick: () => edit(s => drop(at(s), n)) }, "×")))))
}

function trackView(t) {
  const at = s => s.tracks.find(o => o.name === t.name)
  const move = (i, by) => edit(s => { const g = at(s).groups; [g[i], g[i + by]] = [g[i + by], g[i]] })
  const free = now.groups.filter(g => !t.groups.includes(g.name))
  const select = el("select", { id: "trackGroup", "aria-label": "Add a group", onchange: () => edit(s => at(s).groups.push(select.value)) },
    el("option", { value: "" }, "Add Group"), free.map(g => el("option", { value: g.name }, g.name)))
  return [
    el("div", { className: "head" }, el("h1", {}, t.name, el("small", {}, "track")),
      el("button", { type: "button", className: "danger", onclick: () => edit(s => (s.tracks = s.tracks.filter(o => o.name !== t.name))) }, "Delete Track")),
    el("p", {}, "Promoting moves a player down this list, one group at a time. Demoting moves them up."),
    el("ol", { className: "steps" }, t.groups.map((g, i) => el("li", {}, el("b", {}, i + 1), el("span", {}, g),
      el("button", { type: "button", disabled: i === 0, "aria-label": `Move ${g} up`, onclick: () => move(i, -1) }, "↑"),
      el("button", { type: "button", disabled: i === t.groups.length - 1, "aria-label": `Move ${g} down`, onclick: () => move(i, 1) }, "↓"),
      el("button", { type: "button", "aria-label": `Remove ${g}`, onclick: () => edit(s => at(s).groups.splice(i, 1)) }, "×")))),
    free.length > 0 && el("div", { className: "chips" }, select),
  ]
}

// --- dialogs -------------------------------------------------------------------------------------

/** Buttons are `[label, action, main]`. An action that gives false keeps the dialog open. */
function dialog(title, body, buttons) {
  const d = $("dialog")
  d.querySelector("form").onsubmit = e => e.preventDefault()
  d.classList.remove("catalog")
  $("dialogTitle").textContent = title
  $("dialogBody").replaceChildren(...body.filter(Boolean))
  $("dialogButtons").replaceChildren(...buttons.map(([label, action, isMain]) => el("button", { type: isMain ? "submit" : "button", className: isMain ? "main" : "", onclick: async e => {
    e.preventDefault()
    if (!action || (await action()) !== false) d.close()
  } }, label)))
  if (!d.open) d.showModal()
}

function ask(title, fields, done) {
  const inputs = fields.map(([id, label, placeholder]) => el("input", { id, placeholder: placeholder ?? "", autocomplete: "off", spellcheck: false, "aria-label": label }))
  const wrong = el("p", { className: "problem", role: "alert" })
  dialog(title, [...inputs.flatMap((input, i) => [el("label", { htmlFor: input.id }, fields[i][1]), input]), wrong], [["Add", () => {
    const message = done(...inputs.map(i => i.value.trim()))
    wrong.textContent = message ?? ""
    return !message
  }, true], ["Cancel", null]])
  inputs[0].focus()
}

function addGroup() {
  ask("New Group", [["newName", "Name", "builder"], ["newWeight", "Weight", "0"]], (given, weight) => {
    const name = given.toLowerCase()
    if (!validName(name)) return "Names use lowercase letters, numbers, _ - and ."
    if (now.groups.some(g => g.name === name)) return "There's already a group with that name."
    picked = { type: "group", id: name }
    edit(s => s.groups.push({ ...newGroup(name), weight: Math.trunc(Number(weight)) || 0 }))
  })
}

function addTrack() {
  ask("New Track", [["newName", "Name", "staff"]], given => {
    const name = given.toLowerCase()
    if (!validName(name)) return "Names use lowercase letters, numbers, _ - and ."
    if (now.tracks.some(t => t.name === name)) return "There's already a track with that name."
    picked = { type: "track", id: name }
    edit(s => s.tracks.push({ name, groups: [] }))
  })
}

function addUser() {
  ask("New User", [["newUuid", "UUID", "00000000-0000-0000-0000-000000000000"], ["newName", "Name", ""]], (given, name) => {
    const plain = given.toLowerCase().replaceAll("-", "")
    if (!/^[0-9a-f]{32}$/.test(plain)) return "That isn't a UUID. In game, /lp user <name> info shows it."
    if (name && !/^[\w.*-]{1,32}$/.test(name)) return "That isn't a player name."
    const uuid = plain.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5")
    picked = { type: "user", id: uuid }
    edit(s => s.users.some(u => u.uuid === uuid) || s.users.push({ uuid, name, nodes: [] }))
  })
}

let toastTimer
function toast(text) {
  $("toast").textContent = text
  $("toast").classList.add("on")
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $("toast").classList.remove("on"), 4000)
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast("Copied")
  } catch {
    $("result")?.select()
    toast("Press Ctrl+C to copy")
  }
  return false
}

function download(text) {
  const url = URL.createObjectURL(new Blob([text + "\n"], { type: "text/plain" }))
  el("a", { href: url, download: "changes.txt" }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return false
}

async function save() {
  const { count, text } = changes(base, now)
  if (!count) return
  const code = await pack(text)
  const command = `/lp applyedits ${code}`
  const held = now.groups.reduce((sum, g) => sum + g.nodes.length, 0)
  const body = [
    demo && el("p", {}, "This is the demo, so there's nothing to apply it to. With your own server, you'd do this next:"),
    held > MOST && el("p", { className: "problem" }, `Your groups hold ${held} settings. The plugin takes ${MOST} until you raise max_settings, which its documentation explains.`),
  ]
  const kept = ["Mark As Saved", () => { base = structuredClone(now); render() }]
  const file = ["Download File", () => download(text)]
  if (code.length > PASTE || new TextEncoder().encode(text).length > UNPACKED) {
    body.push(el("p", {}, "This is too much to paste. Download it, put it in plugins/luxperms/files on your server, then run this:"), el("p", {}, el("code", {}, "/lp import changes.txt")))
    return dialog(`Save ${count} Changes`, body, [["Download File", () => download(text), true], kept, ["Close", null]])
  }
  const short = command.length <= CHAT
  const given = short ? command : code
  body.push(el("p", {}, short ? "Copy this command and run it in game." : "Copy this code. In game, click Paste Changes under /lp editor, paste it and press Apply."),
    el("textarea", { id: "result", readOnly: true, rows: 5, value: given, "aria-label": "What to paste in game" }))
  dialog(`Save ${count} ${count === 1 ? "Change" : "Changes"}`, body, [["Copy", () => copy(given), true], file, kept, ["Close", null]])
}

// --- start ---------------------------------------------------------------------------------------

const builtins = ["*", "minecraft.command.*", ...COMMANDS.map(c => `minecraft.command.${c}`), "luxperms.*", ...["use", "info", "verbose", "bulkupdate", "editor", "applyedits", "import", "export", "log", "search", "user.*", "group.*", "track.*", "user.parent.*", "user.permission.*"].map(n => `luxperms.${n}`), "calcentials.*", ...CALCENTIALS.map(n => `calcentials.${n}`)]
$("search").oninput = renderList
$("undo").onclick = () => travel(past, future)
$("redo").onclick = () => travel(future, past)
$("open").onclick = () => show(false)
$("back").onclick = () => show(true)
$("save").onclick = attempt(save)
$("demo").onclick = () => open(read(DEMO), "demo")
$("openPaste").onclick = attempt(() => openText($("paste").value))
$("openFile").onclick = () => $("file").click()
$("file").onchange = attempt(async () => {
  const [file] = $("file").files
  $("file").value = ""
  if (file) await openFile(file)
})
addEventListener("keydown", e => {
  if (!(e.ctrlKey || e.metaKey) || !now || $("editor").hidden || $("dialog").open || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return
  const key = e.key.toLowerCase()
  if (key === "z" || key === "y") {
    e.preventDefault()
    if (key === "y" || e.shiftKey) travel(future, past)
    else travel(past, future)
  }
})
addEventListener("beforeunload", e => {
  if (now && base && !demo && changes(base, now).count) e.preventDefault()
})
const start = attempt(async () => {
  const hash = location.hash.slice(1)
  if (hash === "demo") return open(read(DEMO), "demo")
  show(false)
  if (hash) await openText(hash)
})
addEventListener("hashchange", start)
start()
