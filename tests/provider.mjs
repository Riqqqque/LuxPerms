// Run with node tests/provider.mjs <extracted plugin.wasm>. Calcite API 1.81.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const mod = new WebAssembly.Module(readFileSync(process.argv[2]))
const imports = {}
for (const { module, name } of WebAssembly.Module.imports(mod)) {
  (imports[module] ??= {})[name] = () => { throw Error("Unexpected host call: " + name) }
}
const rules = Buffer.from("+minecraft.command.gamemode\n-minecraft.command.stop\n")
const resolved = Buffer.concat([Buffer.from([10, 7, 0, 1, 119, 0, 0, 0, rules.length]), rules, Buffer.of(0)])
let input, reply, vanilla
const reads = []
function send(bytes, ptr, cap) {
  if (cap >= bytes.length) new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes)
  return bytes.length
}
Object.assign(imports.calcite_v1, {
  invocation_input: (_, ptr, cap) => send(input, ptr, cap),
  invocation_output(_, ptr, len) {
    assert.equal(len, 1)
    reply = new Uint8Array(memory.buffer)[ptr]
    return 0
  },
  data_read(_, owner, player, lifetime, ptr, len, out, cap) {
    const key = Buffer.from(memory.buffer, ptr, len).toString()
    reads.push(key)
    if (key === "VanillaRules" && vanilla) return send(vanilla, out, cap)
    return key === "Resolved" ? send(resolved, out, cap) : 0
  },
  scratch_read() { throw Error("Permission check read the plugin target table") }
})
const { memory, calcite_v1_on_call: call } = new WebAssembly.Instance(mod, imports).exports
// Older sessions lack the short record. Contextual rules and verbose mode
// must also use the full lookup, even when the short record says otherwise.
const tracing = Buffer.from(resolved)
tracing[4] = 118
tracing[9] = 45
for (vanilla of [undefined, Buffer.of(10, 0), tracing, resolved]) {
  for (const [command, expected] of [["gamemode", 1], ["stop", 0], ["time", 2]]) {
    input = Buffer.concat([Buffer.alloc(12), Buffer.from("minecraft.command." + command)])
    input.writeBigUInt64LE(1n, 4)
    reply = undefined
    reads.length = 0
    assert.equal(call(1n, 4, 1n, input.length), 0)
    assert.equal(reply, expected)
    if (vanilla === resolved) assert.deepEqual(reads, ["VanillaRules"])
    else assert.ok(reads.includes("Resolved"))
  }
}
console.log("Wasm provider passed compact, legacy, contextual and verbose checks")
