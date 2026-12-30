// Catalog entries are suggestions. They never become grants until the administrator selects them.
export function names(text) {
  const keys = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean)
  if (keys.length > 4096 || keys.some(k => !/^[a-z0-9_][a-z0-9_.:-]{0,199}$/.test(k))) {
    throw new Error("Paste up to 4,096 plain permission names, one per line, without values or wildcards.")
  }
  return [...new Set(keys)]
}

export function catalog(state, builtins, extra = []) {
  const entries = new Map()
  for (const row of state.catalog?.nodes ?? []) entries.set(row.key, { ...row, source: "Registered" })
  function add(key, source) {
    if (!entries.has(key)) entries.set(key, { key, source, plugin: state.catalog?.nodes ? "" : key.split(".")[0] })
  }
  for (const key of state.catalog?.keys ?? []) add(key, state.catalog.source)
  for (const key of extra) add(key, "Pasted")
  for (const holder of [...state.groups, ...state.users]) {
    for (const n of holder.nodes) {
      if (n.kind === "permission" && !n.key.startsWith("r=") && !n.key.includes("{")) add(n.key, "In use")
    }
  }
  for (const key of builtins) add(key, "Reference")
  return [...entries.values()]
}

export function matching(entries, query, plugin) {
  const terms = query.trim().toLowerCase().split(/\s+/)
  return entries.filter(row => (!plugin || row.plugin === plugin) && terms.every(t => row.key.toLowerCase().includes(t) || row.plugin.toLowerCase().includes(t)))
}
