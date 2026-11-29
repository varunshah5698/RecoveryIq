// Generated from pixelfx 0.3.1 (MIT, patch-gg/pixelfx). One lazy loader per effect.
// Regenerate with: node scripts/gen-pixel-effects.mjs
import type { PixelFxModule } from "pixelfx";

export type PixelEffectId =
  | "arcane/arcane-beam"
  | "arcane/arcane-missiles"
  | "arcane/arcane-orb"
  | "arcane/blink-in"
  | "arcane/blink-out"
  | "arcane/magic-circle-cast"
  | "arcane/mana-burst"
  | "arcane/portal"
  | "arcane/rune-circle"
  | "arcane/spell-charge"
  | "arcane/star-fall"
  | "arcane/time-stop"
  | "critters/bat"
  | "critters/bird"
  | "critters/butterfly"
  | "critters/eyeball"
  | "critters/fish-school"
  | "critters/flying-skull"
  | "critters/frog"
  | "critters/ghost"
  | "critters/jellyfish"
  | "critters/slime"
  | "critters/snake"
  | "critters/wisp"
  | "explosions/barrel-explosion"
  | "explosions/big-explosion"
  | "explosions/cartoon-pow"
  | "explosions/dirt-explosion"
  | "explosions/firework-burst"
  | "explosions/firework-rocket"
  | "explosions/grenade"
  | "explosions/implosion"
  | "explosions/nuke"
  | "explosions/plasma-explosion"
  | "explosions/small-explosion"
  | "explosions/smoke-bomb"
  | "fire/brazier"
  | "fire/campfire"
  | "fire/candle"
  | "fire/fire-breath"
  | "fire/fire-ring"
  | "fire/fire-tornado"
  | "fire/fireball"
  | "fire/flame-pillar"
  | "fire/flamethrower"
  | "fire/meteor"
  | "fire/spirit-flame"
  | "fire/torch"
  | "holy/blessing"
  | "holy/divine-shield"
  | "holy/feather-burst"
  | "holy/halo"
  | "holy/heal"
  | "holy/heal-aoe"
  | "holy/holy-pillar"
  | "holy/resurrection"
  | "holy/smite"
  | "holy/sunburst"
  | "ice/blizzard-vortex"
  | "ice/freeze"
  | "ice/frost-breath"
  | "ice/frost-nova"
  | "ice/ice-crystal"
  | "ice/ice-lance"
  | "ice/ice-shatter"
  | "ice/ice-spikes"
  | "ice/icicle-fall"
  | "ice/snowflake-burst"
  | "impacts/blunt-hit"
  | "impacts/bullet-impact"
  | "impacts/crit-hit"
  | "impacts/ground-slam"
  | "impacts/heavy-landing"
  | "impacts/hit-flash"
  | "impacts/hit-spark"
  | "impacts/impact-frame"
  | "impacts/parry"
  | "impacts/ricochet"
  | "impacts/shield-block"
  | "lightning/ball-lightning"
  | "lightning/chain-lightning"
  | "lightning/charge-up"
  | "lightning/electrified"
  | "lightning/lightning-strike"
  | "lightning/plasma-ball"
  | "lightning/spark-arc"
  | "lightning/storm-cloud"
  | "lightning/tesla-coil"
  | "lightning/thunderclap"
  | "lightning/zap-hit"
  | "melee/claw-swipe"
  | "melee/dagger-flurry"
  | "melee/double-slash"
  | "melee/hammer-smash"
  | "melee/heavy-cleave"
  | "melee/scythe-reap"
  | "melee/spear-sweep"
  | "melee/spin-slash"
  | "melee/sword-slash"
  | "melee/thrust"
  | "melee/uppercut"
  | "melee/whip-crack"
  | "moves/arrow-shot"
  | "moves/dash-strike"
  | "moves/earth-stomp"
  | "moves/fireball-throw"
  | "moves/ground-pound"
  | "moves/holy-smite"
  | "moves/ice-lance-throw"
  | "moves/lightning-call"
  | "moves/meteor-call"
  | "moves/pistol-shots"
  | "moves/rocket-launcher"
  | "moves/sword-combo"
  | "nature/acid-splash"
  | "nature/boulder"
  | "nature/earth-spike"
  | "nature/healing-bloom"
  | "nature/leaf-storm"
  | "nature/poison-cloud"
  | "nature/quake"
  | "nature/root-snare"
  | "nature/spore-burst"
  | "nature/thorns"
  | "nature/tornado"
  | "nature/toxic-puddle"
  | "nature/vine-whip"
  | "pickups/chest-open"
  | "pickups/coin-spin"
  | "pickups/collect-burst"
  | "pickups/crystal-shard"
  | "pickups/gem-spin"
  | "pickups/heart-pickup"
  | "pickups/key-glint"
  | "pickups/loot-beam"
  | "pickups/potion"
  | "pickups/power-star"
  | "pickups/xp-orb"
  | "projectiles/arrow"
  | "projectiles/bullet-tracer"
  | "projectiles/cannonball"
  | "projectiles/energy-disc"
  | "projectiles/flare"
  | "projectiles/homing-missile"
  | "projectiles/laser-bolt"
  | "projectiles/magic-missile"
  | "projectiles/muzzle-pistol"
  | "projectiles/muzzle-shotgun"
  | "projectiles/muzzle-smg"
  | "projectiles/plasma-shot"
  | "projectiles/rocket"
  | "scifi/emp-blast"
  | "scifi/energy-core"
  | "scifi/force-field"
  | "scifi/glitch"
  | "scifi/hologram"
  | "scifi/jetpack"
  | "scifi/laser-grid"
  | "scifi/scanner"
  | "scifi/teleporter-pad"
  | "scifi/tractor-beam"
  | "scifi/warp-in"
  | "scifi/warp-out"
  | "shadow/black-hole"
  | "shadow/curse"
  | "shadow/dark-explosion"
  | "shadow/eclipse"
  | "shadow/grasping-hands"
  | "shadow/hex-sigil"
  | "shadow/life-steal"
  | "shadow/necro-skulls"
  | "shadow/shadow-flames"
  | "shadow/shadow-tendrils"
  | "shadow/soul-drain"
  | "shadow/void-orb"
  | "spawn/coin-drop"
  | "spawn/disintegrate"
  | "spawn/dissolve-burn"
  | "spawn/egg-hatch"
  | "spawn/poof"
  | "spawn/respawn-beam"
  | "spawn/shatter-death"
  | "spawn/soul-rise"
  | "spawn/spawn-portal"
  | "spawn/summon-rise"
  | "status/bleeding"
  | "status/burning"
  | "status/charmed"
  | "status/confused"
  | "status/cursed"
  | "status/frozen"
  | "status/haste"
  | "status/petrified"
  | "status/poisoned"
  | "status/rage"
  | "status/sleep"
  | "status/slowed"
  | "status/stunned"
  | "transitions/blinds"
  | "transitions/burn-away"
  | "transitions/crt-off"
  | "transitions/diamond-wipe"
  | "transitions/glitch-wipe"
  | "transitions/iris"
  | "transitions/pixel-dissolve"
  | "transitions/shatter-wipe"
  | "transitions/slash-wipe"
  | "transitions/star-iris"
  | "ui/achievement"
  | "ui/coin-collect"
  | "ui/combo-counter"
  | "ui/confetti"
  | "ui/countdown"
  | "ui/crit-number"
  | "ui/damage-number"
  | "ui/exclamation"
  | "ui/health-bar-hit"
  | "ui/heart-lost"
  | "ui/level-up"
  | "ui/quest-complete"
  | "water/bubbles"
  | "water/drip"
  | "water/fountain"
  | "water/geyser"
  | "water/rain-splash"
  | "water/ripples"
  | "water/splash"
  | "water/water-jet"
  | "water/water-orb"
  | "water/waterfall"
  | "water/wave-crash"
  | "water/whirlpool"
  | "weather/aurora"
  | "weather/blizzard"
  | "weather/cherry-blossoms"
  | "weather/clouds"
  | "weather/falling-leaves"
  | "weather/fireflies"
  | "weather/fog"
  | "weather/god-rays"
  | "weather/rain"
  | "weather/shooting-stars"
  | "weather/snow"
  | "weather/storm";

export const PIXEL_EFFECT_IDS: PixelEffectId[] = [
  "arcane/arcane-beam",
  "arcane/arcane-missiles",
  "arcane/arcane-orb",
  "arcane/blink-in",
  "arcane/blink-out",
  "arcane/magic-circle-cast",
  "arcane/mana-burst",
  "arcane/portal",
  "arcane/rune-circle",
  "arcane/spell-charge",
  "arcane/star-fall",
  "arcane/time-stop",
  "critters/bat",
  "critters/bird",
  "critters/butterfly",
  "critters/eyeball",
  "critters/fish-school",
  "critters/flying-skull",
  "critters/frog",
  "critters/ghost",
  "critters/jellyfish",
  "critters/slime",
  "critters/snake",
  "critters/wisp",
  "explosions/barrel-explosion",
  "explosions/big-explosion",
  "explosions/cartoon-pow",
  "explosions/dirt-explosion",
  "explosions/firework-burst",
  "explosions/firework-rocket",
  "explosions/grenade",
  "explosions/implosion",
  "explosions/nuke",
  "explosions/plasma-explosion",
  "explosions/small-explosion",
  "explosions/smoke-bomb",
  "fire/brazier",
  "fire/campfire",
  "fire/candle",
  "fire/fire-breath",
  "fire/fire-ring",
  "fire/fire-tornado",
  "fire/fireball",
  "fire/flame-pillar",
  "fire/flamethrower",
  "fire/meteor",
  "fire/spirit-flame",
  "fire/torch",
  "holy/blessing",
  "holy/divine-shield",
  "holy/feather-burst",
  "holy/halo",
  "holy/heal",
  "holy/heal-aoe",
  "holy/holy-pillar",
  "holy/resurrection",
  "holy/smite",
  "holy/sunburst",
  "ice/blizzard-vortex",
  "ice/freeze",
  "ice/frost-breath",
  "ice/frost-nova",
  "ice/ice-crystal",
  "ice/ice-lance",
  "ice/ice-shatter",
  "ice/ice-spikes",
  "ice/icicle-fall",
  "ice/snowflake-burst",
  "impacts/blunt-hit",
  "impacts/bullet-impact",
  "impacts/crit-hit",
  "impacts/ground-slam",
  "impacts/heavy-landing",
  "impacts/hit-flash",
  "impacts/hit-spark",
  "impacts/impact-frame",
  "impacts/parry",
  "impacts/ricochet",
  "impacts/shield-block",
  "lightning/ball-lightning",
  "lightning/chain-lightning",
  "lightning/charge-up",
  "lightning/electrified",
  "lightning/lightning-strike",
  "lightning/plasma-ball",
  "lightning/spark-arc",
  "lightning/storm-cloud",
  "lightning/tesla-coil",
  "lightning/thunderclap",
  "lightning/zap-hit",
  "melee/claw-swipe",
  "melee/dagger-flurry",
  "melee/double-slash",
  "melee/hammer-smash",
  "melee/heavy-cleave",
  "melee/scythe-reap",
  "melee/spear-sweep",
  "melee/spin-slash",
  "melee/sword-slash",
  "melee/thrust",
  "melee/uppercut",
  "melee/whip-crack",
  "moves/arrow-shot",
  "moves/dash-strike",
  "moves/earth-stomp",
  "moves/fireball-throw",
  "moves/ground-pound",
  "moves/holy-smite",
  "moves/ice-lance-throw",
  "moves/lightning-call",
  "moves/meteor-call",
  "moves/pistol-shots",
  "moves/rocket-launcher",
  "moves/sword-combo",
  "nature/acid-splash",
  "nature/boulder",
  "nature/earth-spike",
  "nature/healing-bloom",
  "nature/leaf-storm",
  "nature/poison-cloud",
  "nature/quake",
  "nature/root-snare",
  "nature/spore-burst",
  "nature/thorns",
  "nature/tornado",
  "nature/toxic-puddle",
  "nature/vine-whip",
  "pickups/chest-open",
  "pickups/coin-spin",
  "pickups/collect-burst",
  "pickups/crystal-shard",
  "pickups/gem-spin",
  "pickups/heart-pickup",
  "pickups/key-glint",
  "pickups/loot-beam",
  "pickups/potion",
  "pickups/power-star",
  "pickups/xp-orb",
  "projectiles/arrow",
  "projectiles/bullet-tracer",
  "projectiles/cannonball",
  "projectiles/energy-disc",
  "projectiles/flare",
  "projectiles/homing-missile",
  "projectiles/laser-bolt",
  "projectiles/magic-missile",
  "projectiles/muzzle-pistol",
  "projectiles/muzzle-shotgun",
  "projectiles/muzzle-smg",
  "projectiles/plasma-shot",
  "projectiles/rocket",
  "scifi/emp-blast",
  "scifi/energy-core",
  "scifi/force-field",
  "scifi/glitch",
  "scifi/hologram",
  "scifi/jetpack",
  "scifi/laser-grid",
  "scifi/scanner",
  "scifi/teleporter-pad",
  "scifi/tractor-beam",
  "scifi/warp-in",
  "scifi/warp-out",
  "shadow/black-hole",
  "shadow/curse",
  "shadow/dark-explosion",
  "shadow/eclipse",
  "shadow/grasping-hands",
  "shadow/hex-sigil",
  "shadow/life-steal",
  "shadow/necro-skulls",
  "shadow/shadow-flames",
  "shadow/shadow-tendrils",
  "shadow/soul-drain",
  "shadow/void-orb",
  "spawn/coin-drop",
  "spawn/disintegrate",
  "spawn/dissolve-burn",
  "spawn/egg-hatch",
  "spawn/poof",
  "spawn/respawn-beam",
  "spawn/shatter-death",
  "spawn/soul-rise",
  "spawn/spawn-portal",
  "spawn/summon-rise",
  "status/bleeding",
  "status/burning",
  "status/charmed",
  "status/confused",
  "status/cursed",
  "status/frozen",
  "status/haste",
  "status/petrified",
  "status/poisoned",
  "status/rage",
  "status/sleep",
  "status/slowed",
  "status/stunned",
  "transitions/blinds",
  "transitions/burn-away",
  "transitions/crt-off",
  "transitions/diamond-wipe",
  "transitions/glitch-wipe",
  "transitions/iris",
  "transitions/pixel-dissolve",
  "transitions/shatter-wipe",
  "transitions/slash-wipe",
  "transitions/star-iris",
  "ui/achievement",
  "ui/coin-collect",
  "ui/combo-counter",
  "ui/confetti",
  "ui/countdown",
  "ui/crit-number",
  "ui/damage-number",
  "ui/exclamation",
  "ui/health-bar-hit",
  "ui/heart-lost",
  "ui/level-up",
  "ui/quest-complete",
  "water/bubbles",
  "water/drip",
  "water/fountain",
  "water/geyser",
  "water/rain-splash",
  "water/ripples",
  "water/splash",
  "water/water-jet",
  "water/water-orb",
  "water/waterfall",
  "water/wave-crash",
  "water/whirlpool",
  "weather/aurora",
  "weather/blizzard",
  "weather/cherry-blossoms",
  "weather/clouds",
  "weather/falling-leaves",
  "weather/fireflies",
  "weather/fog",
  "weather/god-rays",
  "weather/rain",
  "weather/shooting-stars",
  "weather/snow",
  "weather/storm",
];

export const PIXEL_EFFECT_LOADERS: Record<PixelEffectId, () => Promise<PixelFxModule>> = {
  "arcane/arcane-beam": () => import("pixelfx/fx/arcane/arcane-beam"),
  "arcane/arcane-missiles": () => import("pixelfx/fx/arcane/arcane-missiles"),
  "arcane/arcane-orb": () => import("pixelfx/fx/arcane/arcane-orb"),
  "arcane/blink-in": () => import("pixelfx/fx/arcane/blink-in"),
  "arcane/blink-out": () => import("pixelfx/fx/arcane/blink-out"),
  "arcane/magic-circle-cast": () => import("pixelfx/fx/arcane/magic-circle-cast"),
  "arcane/mana-burst": () => import("pixelfx/fx/arcane/mana-burst"),
  "arcane/portal": () => import("pixelfx/fx/arcane/portal"),
  "arcane/rune-circle": () => import("pixelfx/fx/arcane/rune-circle"),
  "arcane/spell-charge": () => import("pixelfx/fx/arcane/spell-charge"),
  "arcane/star-fall": () => import("pixelfx/fx/arcane/star-fall"),
  "arcane/time-stop": () => import("pixelfx/fx/arcane/time-stop"),
  "critters/bat": () => import("pixelfx/fx/critters/bat"),
  "critters/bird": () => import("pixelfx/fx/critters/bird"),
  "critters/butterfly": () => import("pixelfx/fx/critters/butterfly"),
  "critters/eyeball": () => import("pixelfx/fx/critters/eyeball"),
  "critters/fish-school": () => import("pixelfx/fx/critters/fish-school"),
  "critters/flying-skull": () => import("pixelfx/fx/critters/flying-skull"),
  "critters/frog": () => import("pixelfx/fx/critters/frog"),
  "critters/ghost": () => import("pixelfx/fx/critters/ghost"),
  "critters/jellyfish": () => import("pixelfx/fx/critters/jellyfish"),
  "critters/slime": () => import("pixelfx/fx/critters/slime"),
  "critters/snake": () => import("pixelfx/fx/critters/snake"),
  "critters/wisp": () => import("pixelfx/fx/critters/wisp"),
  "explosions/barrel-explosion": () => import("pixelfx/fx/explosions/barrel-explosion"),
  "explosions/big-explosion": () => import("pixelfx/fx/explosions/big-explosion"),
  "explosions/cartoon-pow": () => import("pixelfx/fx/explosions/cartoon-pow"),
  "explosions/dirt-explosion": () => import("pixelfx/fx/explosions/dirt-explosion"),
  "explosions/firework-burst": () => import("pixelfx/fx/explosions/firework-burst"),
  "explosions/firework-rocket": () => import("pixelfx/fx/explosions/firework-rocket"),
  "explosions/grenade": () => import("pixelfx/fx/explosions/grenade"),
  "explosions/implosion": () => import("pixelfx/fx/explosions/implosion"),
  "explosions/nuke": () => import("pixelfx/fx/explosions/nuke"),
  "explosions/plasma-explosion": () => import("pixelfx/fx/explosions/plasma-explosion"),
  "explosions/small-explosion": () => import("pixelfx/fx/explosions/small-explosion"),
  "explosions/smoke-bomb": () => import("pixelfx/fx/explosions/smoke-bomb"),
  "fire/brazier": () => import("pixelfx/fx/fire/brazier"),
  "fire/campfire": () => import("pixelfx/fx/fire/campfire"),
  "fire/candle": () => import("pixelfx/fx/fire/candle"),
  "fire/fire-breath": () => import("pixelfx/fx/fire/fire-breath"),
  "fire/fire-ring": () => import("pixelfx/fx/fire/fire-ring"),
  "fire/fire-tornado": () => import("pixelfx/fx/fire/fire-tornado"),
  "fire/fireball": () => import("pixelfx/fx/fire/fireball"),
  "fire/flame-pillar": () => import("pixelfx/fx/fire/flame-pillar"),
  "fire/flamethrower": () => import("pixelfx/fx/fire/flamethrower"),
  "fire/meteor": () => import("pixelfx/fx/fire/meteor"),
  "fire/spirit-flame": () => import("pixelfx/fx/fire/spirit-flame"),
  "fire/torch": () => import("pixelfx/fx/fire/torch"),
  "holy/blessing": () => import("pixelfx/fx/holy/blessing"),
  "holy/divine-shield": () => import("pixelfx/fx/holy/divine-shield"),
  "holy/feather-burst": () => import("pixelfx/fx/holy/feather-burst"),
  "holy/halo": () => import("pixelfx/fx/holy/halo"),
  "holy/heal": () => import("pixelfx/fx/holy/heal"),
  "holy/heal-aoe": () => import("pixelfx/fx/holy/heal-aoe"),
  "holy/holy-pillar": () => import("pixelfx/fx/holy/holy-pillar"),
  "holy/resurrection": () => import("pixelfx/fx/holy/resurrection"),
  "holy/smite": () => import("pixelfx/fx/holy/smite"),
  "holy/sunburst": () => import("pixelfx/fx/holy/sunburst"),
  "ice/blizzard-vortex": () => import("pixelfx/fx/ice/blizzard-vortex"),
  "ice/freeze": () => import("pixelfx/fx/ice/freeze"),
  "ice/frost-breath": () => import("pixelfx/fx/ice/frost-breath"),
  "ice/frost-nova": () => import("pixelfx/fx/ice/frost-nova"),
  "ice/ice-crystal": () => import("pixelfx/fx/ice/ice-crystal"),
  "ice/ice-lance": () => import("pixelfx/fx/ice/ice-lance"),
  "ice/ice-shatter": () => import("pixelfx/fx/ice/ice-shatter"),
  "ice/ice-spikes": () => import("pixelfx/fx/ice/ice-spikes"),
  "ice/icicle-fall": () => import("pixelfx/fx/ice/icicle-fall"),
  "ice/snowflake-burst": () => import("pixelfx/fx/ice/snowflake-burst"),
  "impacts/blunt-hit": () => import("pixelfx/fx/impacts/blunt-hit"),
  "impacts/bullet-impact": () => import("pixelfx/fx/impacts/bullet-impact"),
  "impacts/crit-hit": () => import("pixelfx/fx/impacts/crit-hit"),
  "impacts/ground-slam": () => import("pixelfx/fx/impacts/ground-slam"),
  "impacts/heavy-landing": () => import("pixelfx/fx/impacts/heavy-landing"),
  "impacts/hit-flash": () => import("pixelfx/fx/impacts/hit-flash"),
  "impacts/hit-spark": () => import("pixelfx/fx/impacts/hit-spark"),
  "impacts/impact-frame": () => import("pixelfx/fx/impacts/impact-frame"),
  "impacts/parry": () => import("pixelfx/fx/impacts/parry"),
  "impacts/ricochet": () => import("pixelfx/fx/impacts/ricochet"),
  "impacts/shield-block": () => import("pixelfx/fx/impacts/shield-block"),
  "lightning/ball-lightning": () => import("pixelfx/fx/lightning/ball-lightning"),
  "lightning/chain-lightning": () => import("pixelfx/fx/lightning/chain-lightning"),
  "lightning/charge-up": () => import("pixelfx/fx/lightning/charge-up"),
  "lightning/electrified": () => import("pixelfx/fx/lightning/electrified"),
  "lightning/lightning-strike": () => import("pixelfx/fx/lightning/lightning-strike"),
  "lightning/plasma-ball": () => import("pixelfx/fx/lightning/plasma-ball"),
  "lightning/spark-arc": () => import("pixelfx/fx/lightning/spark-arc"),
  "lightning/storm-cloud": () => import("pixelfx/fx/lightning/storm-cloud"),
  "lightning/tesla-coil": () => import("pixelfx/fx/lightning/tesla-coil"),
  "lightning/thunderclap": () => import("pixelfx/fx/lightning/thunderclap"),
  "lightning/zap-hit": () => import("pixelfx/fx/lightning/zap-hit"),
  "melee/claw-swipe": () => import("pixelfx/fx/melee/claw-swipe"),
  "melee/dagger-flurry": () => import("pixelfx/fx/melee/dagger-flurry"),
  "melee/double-slash": () => import("pixelfx/fx/melee/double-slash"),
  "melee/hammer-smash": () => import("pixelfx/fx/melee/hammer-smash"),
  "melee/heavy-cleave": () => import("pixelfx/fx/melee/heavy-cleave"),
  "melee/scythe-reap": () => import("pixelfx/fx/melee/scythe-reap"),
  "melee/spear-sweep": () => import("pixelfx/fx/melee/spear-sweep"),
  "melee/spin-slash": () => import("pixelfx/fx/melee/spin-slash"),
  "melee/sword-slash": () => import("pixelfx/fx/melee/sword-slash"),
  "melee/thrust": () => import("pixelfx/fx/melee/thrust"),
  "melee/uppercut": () => import("pixelfx/fx/melee/uppercut"),
  "melee/whip-crack": () => import("pixelfx/fx/melee/whip-crack"),
  "moves/arrow-shot": () => import("pixelfx/fx/moves/arrow-shot"),
  "moves/dash-strike": () => import("pixelfx/fx/moves/dash-strike"),
  "moves/earth-stomp": () => import("pixelfx/fx/moves/earth-stomp"),
  "moves/fireball-throw": () => import("pixelfx/fx/moves/fireball-throw"),
  "moves/ground-pound": () => import("pixelfx/fx/moves/ground-pound"),
  "moves/holy-smite": () => import("pixelfx/fx/moves/holy-smite"),
  "moves/ice-lance-throw": () => import("pixelfx/fx/moves/ice-lance-throw"),
  "moves/lightning-call": () => import("pixelfx/fx/moves/lightning-call"),
  "moves/meteor-call": () => import("pixelfx/fx/moves/meteor-call"),
  "moves/pistol-shots": () => import("pixelfx/fx/moves/pistol-shots"),
  "moves/rocket-launcher": () => import("pixelfx/fx/moves/rocket-launcher"),
  "moves/sword-combo": () => import("pixelfx/fx/moves/sword-combo"),
  "nature/acid-splash": () => import("pixelfx/fx/nature/acid-splash"),
  "nature/boulder": () => import("pixelfx/fx/nature/boulder"),
  "nature/earth-spike": () => import("pixelfx/fx/nature/earth-spike"),
  "nature/healing-bloom": () => import("pixelfx/fx/nature/healing-bloom"),
  "nature/leaf-storm": () => import("pixelfx/fx/nature/leaf-storm"),
  "nature/poison-cloud": () => import("pixelfx/fx/nature/poison-cloud"),
  "nature/quake": () => import("pixelfx/fx/nature/quake"),
  "nature/root-snare": () => import("pixelfx/fx/nature/root-snare"),
  "nature/spore-burst": () => import("pixelfx/fx/nature/spore-burst"),
  "nature/thorns": () => import("pixelfx/fx/nature/thorns"),
  "nature/tornado": () => import("pixelfx/fx/nature/tornado"),
  "nature/toxic-puddle": () => import("pixelfx/fx/nature/toxic-puddle"),
  "nature/vine-whip": () => import("pixelfx/fx/nature/vine-whip"),
  "pickups/chest-open": () => import("pixelfx/fx/pickups/chest-open"),
  "pickups/coin-spin": () => import("pixelfx/fx/pickups/coin-spin"),
  "pickups/collect-burst": () => import("pixelfx/fx/pickups/collect-burst"),
  "pickups/crystal-shard": () => import("pixelfx/fx/pickups/crystal-shard"),
  "pickups/gem-spin": () => import("pixelfx/fx/pickups/gem-spin"),
  "pickups/heart-pickup": () => import("pixelfx/fx/pickups/heart-pickup"),
  "pickups/key-glint": () => import("pixelfx/fx/pickups/key-glint"),
  "pickups/loot-beam": () => import("pixelfx/fx/pickups/loot-beam"),
  "pickups/potion": () => import("pixelfx/fx/pickups/potion"),
  "pickups/power-star": () => import("pixelfx/fx/pickups/power-star"),
  "pickups/xp-orb": () => import("pixelfx/fx/pickups/xp-orb"),
  "projectiles/arrow": () => import("pixelfx/fx/projectiles/arrow"),
  "projectiles/bullet-tracer": () => import("pixelfx/fx/projectiles/bullet-tracer"),
  "projectiles/cannonball": () => import("pixelfx/fx/projectiles/cannonball"),
  "projectiles/energy-disc": () => import("pixelfx/fx/projectiles/energy-disc"),
  "projectiles/flare": () => import("pixelfx/fx/projectiles/flare"),
  "projectiles/homing-missile": () => import("pixelfx/fx/projectiles/homing-missile"),
  "projectiles/laser-bolt": () => import("pixelfx/fx/projectiles/laser-bolt"),
  "projectiles/magic-missile": () => import("pixelfx/fx/projectiles/magic-missile"),
  "projectiles/muzzle-pistol": () => import("pixelfx/fx/projectiles/muzzle-pistol"),
  "projectiles/muzzle-shotgun": () => import("pixelfx/fx/projectiles/muzzle-shotgun"),
  "projectiles/muzzle-smg": () => import("pixelfx/fx/projectiles/muzzle-smg"),
  "projectiles/plasma-shot": () => import("pixelfx/fx/projectiles/plasma-shot"),
  "projectiles/rocket": () => import("pixelfx/fx/projectiles/rocket"),
  "scifi/emp-blast": () => import("pixelfx/fx/scifi/emp-blast"),
  "scifi/energy-core": () => import("pixelfx/fx/scifi/energy-core"),
  "scifi/force-field": () => import("pixelfx/fx/scifi/force-field"),
  "scifi/glitch": () => import("pixelfx/fx/scifi/glitch"),
  "scifi/hologram": () => import("pixelfx/fx/scifi/hologram"),
  "scifi/jetpack": () => import("pixelfx/fx/scifi/jetpack"),
  "scifi/laser-grid": () => import("pixelfx/fx/scifi/laser-grid"),
  "scifi/scanner": () => import("pixelfx/fx/scifi/scanner"),
  "scifi/teleporter-pad": () => import("pixelfx/fx/scifi/teleporter-pad"),
  "scifi/tractor-beam": () => import("pixelfx/fx/scifi/tractor-beam"),
  "scifi/warp-in": () => import("pixelfx/fx/scifi/warp-in"),
  "scifi/warp-out": () => import("pixelfx/fx/scifi/warp-out"),
  "shadow/black-hole": () => import("pixelfx/fx/shadow/black-hole"),
  "shadow/curse": () => import("pixelfx/fx/shadow/curse"),
  "shadow/dark-explosion": () => import("pixelfx/fx/shadow/dark-explosion"),
  "shadow/eclipse": () => import("pixelfx/fx/shadow/eclipse"),
  "shadow/grasping-hands": () => import("pixelfx/fx/shadow/grasping-hands"),
  "shadow/hex-sigil": () => import("pixelfx/fx/shadow/hex-sigil"),
  "shadow/life-steal": () => import("pixelfx/fx/shadow/life-steal"),
  "shadow/necro-skulls": () => import("pixelfx/fx/shadow/necro-skulls"),
  "shadow/shadow-flames": () => import("pixelfx/fx/shadow/shadow-flames"),
  "shadow/shadow-tendrils": () => import("pixelfx/fx/shadow/shadow-tendrils"),
  "shadow/soul-drain": () => import("pixelfx/fx/shadow/soul-drain"),
  "shadow/void-orb": () => import("pixelfx/fx/shadow/void-orb"),
  "spawn/coin-drop": () => import("pixelfx/fx/spawn/coin-drop"),
  "spawn/disintegrate": () => import("pixelfx/fx/spawn/disintegrate"),
  "spawn/dissolve-burn": () => import("pixelfx/fx/spawn/dissolve-burn"),
  "spawn/egg-hatch": () => import("pixelfx/fx/spawn/egg-hatch"),
  "spawn/poof": () => import("pixelfx/fx/spawn/poof"),
  "spawn/respawn-beam": () => import("pixelfx/fx/spawn/respawn-beam"),
  "spawn/shatter-death": () => import("pixelfx/fx/spawn/shatter-death"),
  "spawn/soul-rise": () => import("pixelfx/fx/spawn/soul-rise"),
  "spawn/spawn-portal": () => import("pixelfx/fx/spawn/spawn-portal"),
  "spawn/summon-rise": () => import("pixelfx/fx/spawn/summon-rise"),
  "status/bleeding": () => import("pixelfx/fx/status/bleeding"),
  "status/burning": () => import("pixelfx/fx/status/burning"),
  "status/charmed": () => import("pixelfx/fx/status/charmed"),
  "status/confused": () => import("pixelfx/fx/status/confused"),
  "status/cursed": () => import("pixelfx/fx/status/cursed"),
  "status/frozen": () => import("pixelfx/fx/status/frozen"),
  "status/haste": () => import("pixelfx/fx/status/haste"),
  "status/petrified": () => import("pixelfx/fx/status/petrified"),
  "status/poisoned": () => import("pixelfx/fx/status/poisoned"),
  "status/rage": () => import("pixelfx/fx/status/rage"),
  "status/sleep": () => import("pixelfx/fx/status/sleep"),
  "status/slowed": () => import("pixelfx/fx/status/slowed"),
  "status/stunned": () => import("pixelfx/fx/status/stunned"),
  "transitions/blinds": () => import("pixelfx/fx/transitions/blinds"),
  "transitions/burn-away": () => import("pixelfx/fx/transitions/burn-away"),
  "transitions/crt-off": () => import("pixelfx/fx/transitions/crt-off"),
  "transitions/diamond-wipe": () => import("pixelfx/fx/transitions/diamond-wipe"),
  "transitions/glitch-wipe": () => import("pixelfx/fx/transitions/glitch-wipe"),
  "transitions/iris": () => import("pixelfx/fx/transitions/iris"),
  "transitions/pixel-dissolve": () => import("pixelfx/fx/transitions/pixel-dissolve"),
  "transitions/shatter-wipe": () => import("pixelfx/fx/transitions/shatter-wipe"),
  "transitions/slash-wipe": () => import("pixelfx/fx/transitions/slash-wipe"),
  "transitions/star-iris": () => import("pixelfx/fx/transitions/star-iris"),
  "ui/achievement": () => import("pixelfx/fx/ui/achievement"),
  "ui/coin-collect": () => import("pixelfx/fx/ui/coin-collect"),
  "ui/combo-counter": () => import("pixelfx/fx/ui/combo-counter"),
  "ui/confetti": () => import("pixelfx/fx/ui/confetti"),
  "ui/countdown": () => import("pixelfx/fx/ui/countdown"),
  "ui/crit-number": () => import("pixelfx/fx/ui/crit-number"),
  "ui/damage-number": () => import("pixelfx/fx/ui/damage-number"),
  "ui/exclamation": () => import("pixelfx/fx/ui/exclamation"),
  "ui/health-bar-hit": () => import("pixelfx/fx/ui/health-bar-hit"),
  "ui/heart-lost": () => import("pixelfx/fx/ui/heart-lost"),
  "ui/level-up": () => import("pixelfx/fx/ui/level-up"),
  "ui/quest-complete": () => import("pixelfx/fx/ui/quest-complete"),
  "water/bubbles": () => import("pixelfx/fx/water/bubbles"),
  "water/drip": () => import("pixelfx/fx/water/drip"),
  "water/fountain": () => import("pixelfx/fx/water/fountain"),
  "water/geyser": () => import("pixelfx/fx/water/geyser"),
  "water/rain-splash": () => import("pixelfx/fx/water/rain-splash"),
  "water/ripples": () => import("pixelfx/fx/water/ripples"),
  "water/splash": () => import("pixelfx/fx/water/splash"),
  "water/water-jet": () => import("pixelfx/fx/water/water-jet"),
  "water/water-orb": () => import("pixelfx/fx/water/water-orb"),
  "water/waterfall": () => import("pixelfx/fx/water/waterfall"),
  "water/wave-crash": () => import("pixelfx/fx/water/wave-crash"),
  "water/whirlpool": () => import("pixelfx/fx/water/whirlpool"),
  "weather/aurora": () => import("pixelfx/fx/weather/aurora"),
  "weather/blizzard": () => import("pixelfx/fx/weather/blizzard"),
  "weather/cherry-blossoms": () => import("pixelfx/fx/weather/cherry-blossoms"),
  "weather/clouds": () => import("pixelfx/fx/weather/clouds"),
  "weather/falling-leaves": () => import("pixelfx/fx/weather/falling-leaves"),
  "weather/fireflies": () => import("pixelfx/fx/weather/fireflies"),
  "weather/fog": () => import("pixelfx/fx/weather/fog"),
  "weather/god-rays": () => import("pixelfx/fx/weather/god-rays"),
  "weather/rain": () => import("pixelfx/fx/weather/rain"),
  "weather/shooting-stars": () => import("pixelfx/fx/weather/shooting-stars"),
  "weather/snow": () => import("pixelfx/fx/weather/snow"),
  "weather/storm": () => import("pixelfx/fx/weather/storm"),
};

export const PIXEL_CATEGORIES = [
  "arcane",
  "critters",
  "explosions",
  "fire",
  "holy",
  "ice",
  "impacts",
  "lightning",
  "melee",
  "moves",
  "nature",
  "pickups",
  "projectiles",
  "scifi",
  "shadow",
  "spawn",
  "status",
  "transitions",
  "ui",
  "water",
  "weather",
] as const;

export type PixelCategory = (typeof PIXEL_CATEGORIES)[number];
