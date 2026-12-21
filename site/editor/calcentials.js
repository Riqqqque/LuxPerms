// Permission names of Calcentials, and the EssentialsX names it replaced, from its documentation:
// https://github.com/TrygveDev/calcentials/blob/main/docs/permissions.md

/** Every name, without `calcentials.`. */
export const NODES = `
home home.others sethome sethome.others delhome.others sethome.unlimited warp warp.others warpinfo setwarp
spawn spawn.others setspawn back back.others tpself tpa tpaall tptoggle.others tpr settpr tpoffline
teleport.bypass reply mail mail.sendall mail.clearall ignore msgtoggle msgtoggle.others socialspy
socialspy.others helpop helpop.receive heal heal.others feed feed.others broadcast broadcastworld afk
afk.others afk.kickexempt god god.others fly fly.others speed speed.others speed.bypass repair motd rules kit
kit.others kitreset kitreset.others createkit delkit top bottom ping seen whois playtime near getpos
getpos.others compass depth suicide lightning mute tempban kickall jail setjail jail.exempt jump balance
balance.others pay paytoggle.others baltop eco worth sell setworth import
`.trim().split(/\s+/)

/** Where the name changed: Calcentials' name, then the EssentialsX ones it covers. */
const COVERS = `
sethome: sethome delhome renamehome
sethome.others: sethome.others renamehome.others
sethome.unlimited: sethome.multiple.unlimited
warp: warp warp.list
warp.others: warp.otherplayers
setwarp: setwarp delwarp
back: back back.ondeath
tpa: tpa tpahere tpaccept tpdeny tpacancel tptoggle tpauto
reply: msg
speed: speed speed.fly speed.walk
repair: repair repair.all
kit: kit kits
tptoggle.others: tptoggle.others tpauto.others
teleport.bypass: teleport.cooldown.bypass teleport.timer.bypass
mail: mail mail.send
pay: pay paytoggle
baltop: balancetop
jail: jail togglejail jails
setjail: setjail deljail
`.trim().split("\n").map(line => line.split(": "))

const renamed = new Map(COVERS.flatMap(([name, old]) => old.split(" ").map((o, i) => [o, { name, main: i === 0 || o === name }])))

/**
 * Calcentials' name for the EssentialsX permission `key`, or null where it has none. `main` is false
 * where the old name was only one part of the new one, such as `essentials.tpaccept` of `calcentials.tpa`.
 */
export function fromEssentials(key) {
  const old = key.slice("essentials.".length)
  const same = { name: `calcentials.${old}`, main: true }
  if (old === "*" || /^(kits|warps)\../.test(old)) return same
  const found = renamed.get(old)
  if (found) return { name: `calcentials.${found.name}`, main: found.main }
  if (NODES.includes(old)) return same
  return old.endsWith(".*") && NODES.some(n => n.startsWith(old.slice(0, -1))) ? same : null
}
