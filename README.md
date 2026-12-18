# Dead Cute: Zombie Waves

A top-down 2.5D chibi zombie wave shooter for phone (portrait, one thumb) and PC.

**Play:** https://tzuchi-singapore.github.io/Chibi-shooting-game-2.5D/

- Drag anywhere to move (WASD on PC). Your hero auto-aims with a laser sight and fires. Shoot red barrels to blow up crowds.
- 4 stages: Container Yard (boss: Juggernaut), Bio Lab (boss: Abomination), Neon Street (double boss), **Mandai Zoo** (boss: The Matriarch). Elite Rammer on wave 5.
- Ranged zombies in every chapter: Brick Thrower (yard), Flask Thrower — leaves acid (lab), Bottle Thrower — leaves fire (street). They keep their distance, lob at you, and in Base Defense they bombard your towers and gate.
- **Mandai Zoo** — mutated animals: Rabid Monkey (fast leaper, throws rotten fruit), Hyena (very fast pack runner), Quill Porcupine (fires a 3-quill volley), Armored Croc (slow tank, 40% armour), elite Mutant Rhino (charges), elite Silverback (leaps and hurls boulders), boss The Matriarch (ground slam, boulder throws, summons monkeys and hyenas).
- Animals use built-in stand-in models until their Tripo GLBs are added to `assets/models/` as `z_monkey.glb`, `z_hyena.glb`, `z_porcupine.glb`, `z_croc.glb`, `z_rhino.glb`, `z_gorilla.glb`, `z_elephant.glb`; throwers use tinted existing models until `brick_thrower.glb`, `flask_thrower.glb`, `bottle_thrower.glb` exist.
- ⏩ 1x / 2x speed button in the top bar.
- Level up mid-run and pick power-ups: drones, saw blades, molotov rain, tesla coil, mines, split shot, piercing, explosive/cryo rounds…
- Supply drops after each wave swap your gun. Each hero has an ultimate (Inferno Ring, Healing Shockwave, Sentry Turret, Bullet Storm) plus a grenade (Space / E on PC).
- 🏰 NEW: Base Defense mode (Duck Survival style) — build by day, defend by night. Walk onto glowing circles to open Base Construction cards: City Walls & Spike Traps on the wall line, Sentry Guns / Tesla / Flame / Mortar towers and Barracks (recruit soldiers who fight beside you) on defence plots, Gold Mines & Survivor Camps for morning income. Upgrade everything to Lv5. Protect the command base for 8 nights — boss on the last night.
- Optional Tripo models for the base: `wv_soldier.glb` (rigged chibi), `wv_hq.glb`, `wv_goldmine.glb`, `wv_barracks.glb`, `wv_camp.glb`, `wv_mortar.glb` in `assets/models/` replace the built-in stand-ins automatically.
- Tower defence: grab build kits from supply drops (or spend run coins) and tap 🛠 BUILD to place a Sentry Gun, Flame Tower, Tesla Coil, Mine Field or Barricade. Stand next to a tower and tap ⬆ to upgrade/repair it. Zombies smash towers in their way; barricades reroute the horde.
- Every Dead Cute weapon: 17 guns in 4 rarities + 6 melee weapons (auto-swing up close). Each weapon upgrades to Lv10 (+12% damage per level).
- Difficulty: Normal → Hard → Nightmare per stage. Zombie HP grows every wave; elite zombies roll skills (Armored, Swift, Berserker, Toxic, Volatile, Shielded, Regenerator, Splitter); bosses enrage at half health; in Base Defense the gate locks while zombies are at it, so they have to smash through; Hard+ zombies are "evolved".
- Coins carry over: unlock heroes and guns, and upgrade your HQ. Progress is saved on the device.

Characters, zombies and weapons are the Tripo models from [Dead Cute: Last Stand](https://tzuchi-singapore.github.io/Shooting-Game/). Art by Higgsfield. Built with three.js — plain ES modules, no build step.

Optional 3D props: drop `wv_barrel.glb`, `wv_crate.glb`, `wv_drone.glb`, `wv_turret.glb` into `assets/models/` and the game uses them in place of the built-in stand-ins.

## Fortified base (Base Defense)
- Your base is a walled compound with ONE gate. Build turrets, mortars, barracks, gold mines and camps only inside the walls.
- The gate opens when you walk up to it and closes behind you. Go out to fight, grab supply drops and lay traps (🛠 TRAPS: spikes, mines, barricades — outside only).
- The gate has its own HP and can be upgraded (+durability) or repaired after it falls. Once broken, zombies pour in and attack the HQ and your buildings.
- Leapers vault the walls; from night 3 some zombies climb over too.
- `assets/models/wv_gate.glb` is the Tripo gate; the game splits its two door leaves from the frame and slides them open.
