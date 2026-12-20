# AOT: WALL CITY — AUTHENTICITY AUDIT

> **Audited Commit:** `7cd9560` on `main` *(Note: Master Directive referenced earlier baseline `3780d8b`; two subsequent commits — `f5be2f1` FPS/graphics instancing pass and `7cd9560` live QA/realism fix pass — are already live on `origin/main`.)*  
> **Live QA Telemetry Baseline (`7cd9560`, headless browser):** `0` console errors · `9` Rapier physics bodies · `316–336` draw calls · `~74k` triangles · `75 FPS` @ `1.50×` DPR idle spawn / `23–29 FPS` active combat in software GPU (Auto-DPR drops to `0.85×`).  
> **Scoring Scale:** `P0` (Critical Authenticity Break / High Impact) · `P1` (Major Upgrade) · `P2` (Depth & Polish) · `P3` (Future Campaign/Content).

---

## Summary Scorecard

| System | Status | Authenticity | Priority |
|---|---|---|---|
| **1. ODM Physics, Gas & Blades** | Partially Authentic (good pendulum foundation; wrong gas/blade rules) | **5.5 / 10** | **P0** |
| **2. World, Walls, Districts & Lift Cranes** | Recognizable silhouette; wrong macro geometry & sparse street life | **5.0 / 10** | **P0** |
| **3. Pure / Abnormal / Crawler Titans** | Functional AI + Capsule rigs; glowing weak-spot box & uniform silhouettes | **4.5 / 10** | **P0** |
| **4. Shifter Roster (Nine Titans)** | 3 of 9 implemented (heights slightly off; flat bosses); 6 missing | **3.5 / 10** | **P1** |
| **5. Attack Titan Transformation & Combat** | Basic visual rig sharing `F` slash button; no Titan moveset | **2.5 / 10** | **P1** |
| **6. Scout Character, ODM Rig & Horse** | Functional humanoid + cloak; lacks emblem, crisp harness, trigger cables | **4.5 / 10** | **P1** |
| **7. Environmental Destruction** | 6 stalls flip `visible = false` with 1 puff | **2.0 / 10** | **P1** |
| **8. Audio & Adaptive Soundscape** | Solid procedural SFX; **zero 3D spatialization**, zero music, missing blade-snap SFX | **4.0 / 10** | **P1** |
| **9. Combat Mechanics (Blades / Thunder Spears / Cannons)** | Solid velocity-scaled hit zones; Thunder Spears lack two-stage wired trigger | **5.5 / 10** | **P1** |
| **10. Campaign, Story & Characters** | Arena waves + Free Roam + Colossal Raid; no story progression | **1.5 / 10** | **P2** |
| **11. Performance & Browser Scalability** | Instanced city (`9` bodies); **Titan per-limb meshes dominate 316–336 draw calls** | **6.5 / 10** | **P0** |

---

## Detailed System-by-System Audit

### 1. ODM Gear, Movement Physics & Traversal
- **Affected Files:** `src/config/gameConfig.ts`, `src/systems/movement/movementPhysics.ts`, `src/systems/movement/traversalStateMachine.ts`, `src/systems/grappling/grapplePhysics.ts`, `src/components/odm/GrappleCables.tsx`
- **Current Implementation:**
  - True pendulum rope constraint (`solveGrapplePhysics` cancels outward radial speed, elastic restoring force `tensionStiffness: 44`, `Shift` reel `reelInSpeed: 36`, `C/Ctrl` pay-out `24`, `dualHookPullBonus: 1.38`).
  - **Major Canon Break (`gameConfig.ts:54-56`, `movementPhysics.ts:143-148`):** `gasRegenGround: 28`, `gasRegenSwing: 4.2`, `gasRegenAir: 0.9` — Iceburst gas **automatically refills in mid-air and standing idle**.
  - **Major Canon Break (`gameConfig.ts:69-72`):** Blades are tracked as one abstract bar (`maxBladeDurability: 100`, `bladeCostPerSlash: 12`, `bladeCostPerHit: 18`, `spareBladePairs: 4`) instead of physical box-cutter scored snap segments & visual breakage/ejection.
  - **Visual/Feel Gap (`GrappleCables.tsx`):** Cables zip at `350 m/s` (`0.07s` max wait before tension engages), attach cleanly to every raycast surface with zero pull-out/surface reaction, and lack left/right winch recoil, dust puffs from masonry vs bark vs flesh, and high-speed spin momentum (Levi-style horizontal slash orbit around a hooked Titan).
  - **Performance Bug (`traversalStateMachine.ts:63-96, 119-182` & `movementPhysics.ts:125` & `grapplePhysics.ts:75`):** Allocates fresh `new THREE.Vector3()` objects every frame inside hot loops (`detectWallRun`, `detectLedgeVault`, `solveGasBurst`, `solveGrapplePhysics`), creating avoidable GC frame spikes during frantic swings.
- **Canon Reference:** Iceburst gas is strictly finite (supply depots/carts only); twin trigger handles; scored plug-in ultrahard steel blades; distinct material bite/failure; spinning momentum slashes around hooked Titans; zero wasted movement for veterans.
- **Difference:** Current ODM feels fun and responsive, but **infinite gas regeneration removes all tactical tension** of Supply Depots and Expedition management, and missing anchor recoil/spin-slashes keeps it closer to fast grapple swinging than authentic AoT maneuvering.
- **Recommended Improvement:**
  1. Remove free mid-air/ground gas regeneration (optional *"Arcade"* toggle inside Challenge Modifiers; **strict zero-regen canon mode default** with crisp low-gas hiss warning & Depot/cart emergency refill).
  2. Replace durability scalar with **3-segment scored snap-blade state per hand** (`4` spare pairs in hip scabbards), physical broken-tip tumble particle + metallic snap SFX, and dull-blade bounce if swinging un-reloaded.
  3. Add **Titan-Orbit Spin Slash** (holding directional steer + attack while hooked to a Titan triggers a tight centripetal spin arc with trail & high cut bonus — Levi signature!).
  4. Differentiate anchor bite puffs (stone chips, timber splinters, tree bark, Titan flesh steam) and slight cable whip/recoil on release.
  5. Eliminate all hot-loop `new THREE.Vector3()` allocations in `movementPhysics.ts`, `traversalStateMachine.ts`, and `grapplePhysics.ts`.
- **Priority:** **P0**

---

### 2. World, Walls, Districts & Wall Lift Cranes
- **Affected Files:** `src/config/gameConfig.ts`, `src/data/cityLayout.ts`, `src/components/world/WalledCity.tsx`, `src/components/world/CityDetails.tsx`, `src/components/world/CityMaterials.ts`, `src/components/world/WorldInteractiveProps.tsx`, `src/components/world/WallTitans.tsx`
- **Current Implementation:**
  - Single circular walled district (`wallRadius: 270`, `wallHeight: 50`, `wallThickness: 14`, `wallSegments: 36` instanced into `2` `InstancedMesh` calls + compound static `<RigidBody>`).
  - Central `18 m` N–S canal with 4 bridges and passable North/South open gate arches.
  - Giant Tree Forest south of the breached gate (`74–92 m` tall).
  - **Canon Break (`cityLayout.ts`):** Shiganshina/Trost are **semi-circular protruding bastion districts** attached to a vast continuous east-west **50 m Main Wall** — NOT an isolated 540 m circular arena floating inside empty terrain.
  - **Visual Gap (`WalledCity.tsx`, `CityDetails.tsx`):** Buildings still read as uniform rectangular boxes with repeated facade textures rather than **steep Bavarian half-timbered gable houses**, narrow claustrophobic alleys, stone stairs, dormers, shuttered windows, repair scaffolding, and a **Trost-style castle HQ interior/courtyard**.
  - **Broken Prop (`WorldInteractiveProps.tsx:45-48, 76-99`):** Wall Lift Cranes are bare wooden slabs floating on 2 thin pipes (`0.18 m` radius) with **no pulley gantry, hemp ropes, counterweight tower, or solid Rapier collider** — players stay aloft via `playerRuntime.pendingKnockback.set(0, 18.2, 0)` every frame!
  - **Static Horizon (`WallTitans.tsx:34`):** Background sentinel Colossal is scaled to **`78 m`** (canon is **`60 m`**).
- **Canon Reference:** Semi-circular protruding bastion framed against a **horizon-spanning Main Wall**, vaulted iron-barred **canal sluice gates with heavy chains/counterweights**, towering **wooden pulley gantry lift cranes**, narrow stepped Bavarian alleys, and abandoned outlying stone farmhouses.
- **Difference:** Current map has strong basic proportions (`50 m` height, `18 m` canal) and fast instanced rendering, but lacks the **monumental straight-wall horizon**, architectural silhouette diversity, believable gate/lift mechanics, and environmental storytelling clutter.
- **Recommended Improvement:**
  1. Add **sweeping East–West Main Wall wings** extending beyond the district flanks (instanced, zero extra physics cost beyond 2 long boxes) plus **portcullis iron gates, chains, counterweight towers, and vaulted canal sluice grates** at both North/South gates.
  2. Rebuild **Wall Lift Cranes** as proper **timber gantry pulley towers** with overhead winch beams, taut moving hemp ropes, counterweight blocks, and a **kinematic Rapier platform collider** (replacing the `pendingKnockback` hack!).
  3. Upgrade building instancing variants into **3 distinct Bavarian architectural archetypes** (narrow half-timber townhouse, wide slate-roof guild hall, buttressed stone barracks/HQ tower) with shutters, timber overhangs, awnings, and **narrow alleyways** sized for wall-running & tight ODM zips.
  4. Populate outer plains with **abandoned stone village ruins, dirt cart roads, stone pasture walls**, and stronger Giant Tree **perchable boughs**.
- **Priority:** **P0** (Gate/Gantry/Wings & building silhouettes) / **P1** (HQ courtyard & outer village)

---

### 3. Pure, Abnormal & Crawler Titans
- **Affected Files:** `src/components/titans/TitanEntity.tsx`, `src/systems/titans/titanTypes.ts`, `src/systems/titans/titanAI.ts`, `src/components/titans/TitanMaterials.ts`
- **Current Implementation:**
  - `small` (`6.2–8.6 m`), `standard` (`11.5–15.2 m`), `abnormal` (`12.5–16.5 m`), `crawler` (`7.5–10.5 m`).
  - Upgraded to `CapsuleGeometry` joints and recessed eyes (`7cd9560`), pooled materials (`getPooledPureMaterial()`).
  - **Major Canon Break (`TitanEntity.tsx:300-308`):** The **nape weak point is rendered as a glowing red arcade box** (`<boxGeometry args={[0.072, 0.09, 0.026]} />`, `color="#9C2E2A"`, `emissive="#E85A4A"`, `emissiveIntensity={0.22}`).
  - **Visual Gap (`TitanEntity.tsx:238-352`):** Pure Titans still look like **color-swapped capsules with identical facial rigging** — static rigid grin boxes, zero jaw opening/snapping, zero asymmetric eye sizing, zero hunched spines, zero hand fingers for grabs.
  - **AI Gap (`titanAI.ts`):** Pure and Abnormal share one obstacle-push box solver (`resolveTitanObstacles`); Titans **cannot grab and slowly lift the player to their mouth** in a true swallow sequence, **cannot climb walls/trees/buildings**, and **do not slow down at night** (`night` mood currently runs full daylight aggression).
  - **Performance Cost:** Every active Pure Titan draws **~22–28 separate `<mesh>` nodes**, multiplied by the shadow pass, driving the majority of the **316–336 draw calls**.
- **Canon Reference:** Uncanny grotesque Isayama proportions (tiny heads, pot bellies, hollow sockets, unhinged jaws, varied hair), **invisible flesh nape (no glowing sticker!)**, reaching/grabbing/swallowing horror, wall climbing, and **nocturnal sluggishness**.
- **Difference:** Current Titans chase aggressively and are fun targets, but look repetitive up close, telegraph weak points like an arcade game, and inflate WebGL draw calls.
- **Recommended Improvement:**
  1. **Remove glowing nape sticker** from Pure/Abnormal Titans (replace with **optional diegetic HUD lock-on diamond** when within slash/grapple arc — authentic yet readable!).
  2. Build **4 distinct uncanny silhouette presets** (Bloated Pot-Belly, Gaunt Long-Limbed, Tiny-Head Hunchback, Wide-Jaw Crawler) with **animated hinged lower jaw**, open-mouth lunge/roar animation, sculpted claw fingers, and **asymmetric unsettling faces/hairlines**.
  3. Add **nighttime dormancy modifier** (`night` mood lowers Pure Titan detection range & speed until disturbed by noise/flares/moonlight).
  4. **Merge/batch static sub-meshes per Titan limb** (e.g., merging thigh/shin or head/brow/teeth via `BufferGeometryUtils.mergeGeometries` or `InstancedMesh` limb batches) to cut active Titan draw calls **by 50–65%**.
- **Priority:** **P0** (Remove glowing nape + silhouettes + draw-call batching) / **P1** (Jaw animation, night behavior, grab-to-mouth camera)

---

### 4. The Nine Intelligent Titans (Shifter Roster)
- **Affected Files:** `src/systems/titans/titanTypes.ts`, `src/systems/titans/titanAI.ts`, `src/components/titans/ColossalModel.tsx`, `src/components/titans/ShifterModels.tsx`, `src/components/world/WallTitans.tsx`
- **Current Implementation:**
  - **Colossal Titan (`titanTypes.ts:130`):** Height is **`68 m`** (sentinel **`78 m`**) — **canon is `60 m`**. Looks much cleaner since removing the gray soap-bubble sphere (`7cd9560`), has glowing sternum core and exposed nape flag, but lacks articulated fingers, **transformation atomic blast**, **wall-kick breach sequence**, and **dynamic body-mass thinning** during sustained steam emission.
  - **Armored Titan (`titanTypes.ts:100`, `ShifterModels.tsx`):** Height is **`16 m`** — **canon is `15 m`**. Single global `armorBroken?: boolean` swaps all plates uniformly to cracked material; lacks **per-zone Thunder Spear plate shedding**, **vulnerable unarmored rear-knee joints**, and **consciousness transfer** phase.
  - **Beast Titan (`titanTypes.ts:115`, `ShifterModels.tsx`):** Height is **`18 m`** — **canon is `17 m`**. Long-range throw fires boulders, but lacks rock-crushing pickup choreography, ground scatter dust rings, and exposed close-quarters panic reaction when an ODM veteran gets behind its nape.
  - **Missing 6 of the Nine Titans:** **Female (`14 m`)**, **Jaw (`5 m`)**, **Cart (`4 m`)**, **War Hammer (`15 m`)**, **Founding (`~13 m`)** *(plus playable **Attack Titan** is audited separately below).*
- **Canon Reference:** Exact official heights (`60 m` / `17 m` / `15 m` / `14 m` / `5 m` / `4 m`) and completely distinct combat identities (no reskinned Pure AI).
- **Difference:** The 3 existing bosses work mechanically, but their scales drift from canon, plates break globally instead of per hit zone, and 5 hostile/supporting Nine Titans are completely absent.
- **Recommended Improvement:**
  1. Normalize canonical heights (`Colossal: 60 m`, `Beast: 17 m`, `Armored: 15 m`, `Attack: 15 m`).
  2. **Colossal Overhaul:** Add dramatic **atomic transformation flash + shockwave**, **muscle-mass shrinkage scale** proportional to steam vented, wide sweeping wall-top arm clears, and heavy bone/tendon hand meshes.
  3. **Armored Overhaul:** Split armor integrity into **Nape / Chest / Left Knee / Right Knee** zones — cutting rear knees drops him for a Thunder Spear window; breaking nape armor triggers **lightning consciousness transfer** climax!
  4. **Phase 2 New Shifters (distinct AI architectures):**
     - **Female Titan (`14 m`):** Selective wrist/nape crystal hardening (shatters dull blades!), martial-arts sweeping kicks, and **Titan-attraction scream** summoning nearby Pure Titans.
     - **Jaw Titan (`5 m`):** Hyper-agile wall-scaling leap AI darting between rooftops and trees with razor claw dashes.
     - **Cart Titan (`4 m`):** Quadruped logistics/artillery flanker carrying a dorsal turret & fast hit-and-run repositioning.
     - **War Hammer Titan (`15 m`):** Ground-spike hazard spawns, forged white war-hammer swings, and **underground crystal cocoon + visible flesh tether** puzzle!
- **Priority:** **P1** (Canon scale + Colossal/Armored/Beast polish) / **P2** (Female → Jaw → Cart → War Hammer rollout)

---

### 5. Attack Titan Transformation & Combat Overhaul
- **Affected Files:** `src/components/character/AttackTitanRig.tsx`, `src/components/controller/PlayerController.tsx`
- **Current Implementation:**
  - `AttackTitanRig.tsx:53`: Scaled to **`14.5`** (canon **`15 m`**). Very basic cylinder limbs + sphere hair + green `meshBasicMaterial` eye spheres.
  - **Major Gameplay Gap (`AttackTitanRig.tsx:61-63`):** Clicking `F` plays one stiff upward arm swing (`rightArmRef.rotation.x = -1.65`) — **no heavy combo, no charged punch, no ground slam, no roar AoE, no Titan-vs-Titan grapple, no hardening, no steam/stamina/regeneration loop**, and no camera pull-back shift suited to a 15 m brawler!
- **Canon Reference:** `15 m` muscular écorché-edged silhouette, long jagged dark hair, **exposed serrated cheek/jaw teeth**, glowing emerald eyes, brutal martial arts brawling (haymakers, knee drops, double-hand ground slams, ear-splitting roar, jaw-lock grapples, optional white hardened knuckles), golden **sky-to-ground transformation lightning**, and post-shift **steam/exhaustion cooldown**.
- **Difference:** Transformation currently feels like a giant reskinned mode with one swing button instead of a heavyweight playable Titan brawler.
- **Recommended Improvement:**
  1. Sculpt `AttackTitanRig.tsx` to **`15 m`** using `CapsuleGeometry` musculature, exposed rib/jaw anatomy, animated hinged roaring jaw, ragged dark hair planes, and billowing shoulder steam.
  2. Dedicated **Attack Titan Moveset:**
     - `LMB / F`: **3-hit heavy brawler combo** (left hook → right cross → uppercut) with micro-hitstop & shockwave ring.
     - `Hold LMB`: **Charged Hardened Haymaker** (white crystalline knuckle flash; cracks Armored plates!).
     - `RMB / Q`: **Seismic Ground Slam** (AoE knockback + timber/dust burst).
     - `G / R`: **Primal Roar** (stuns nearby Pure Titans + heavy camera shake + draws aggro).
     - `E`: **Titan Grapple / Throw** (grab staggered small/standard Pure Titans and hurl them into packs).
  3. Add **dedicated Titan-scale camera offset** (`18–24 m` pullback, heavy stride bob) and **stamina/regeneration gauge** causing exhaustion ejection + steam haze when depleted.
- **Priority:** **P1**

---

### 6. Scout Character, ODM Rig & Expedition Horse
- **Affected Files:** `src/components/character/ScoutCharacter.tsx`, `src/components/character/ODMRig.tsx`, `src/components/world/ScoutHorse.tsx`
- **Current Implementation:**
  - Clean decoupled humanoid (`ScoutCharacter.tsx`) with 3-panel flared cloak, scarf spring motion, knee/elbow bending, wall-run lean, and grounded hip/turbine `ODMRig.tsx` with brushed steel canisters & spool drums.
  - **Visual Gaps:** Lacks **Survey Corps "Wings of Freedom" crest** on cloak/jacket back (easily drawn procedurally onto a `CanvasTexture`!), cropped tan jacket + white shirt/leather harness strap detail, **coiled black trigger cables** from hip spools to sword handles, and visible **box-cutter hip blade scabbards** holding stacked spare blades.
- **Canon Reference:** Iconic olive green cloak with blue/white winged crest, white breeches/shirt, criss-cross dark leather chest/thigh harness straps, dual sword grips with twin triggers and snap-blade hilts, long boxy angled scabbards.
- **Recommended Improvement:**
  1. Generate a crisp original **CanvasTexture winged-shield emblem** on the cloak back & jacket shoulders (high readability from the 3rd-person camera!).
  2. Add **angled boxy blade scabbards** with visible spare blade stacks, **handgrip trigger cables**, and **crisp leather harness straps** across torso/thighs.
  3. Tune **reverse-grip spin pose** when executing the Levi-style Titan-orbit slash.
- **Priority:** **P1**

---

### 7. Environmental Destruction
- **Affected Files:** `src/components/world/WorldInteractiveProps.tsx`, `src/components/odm/VfxParticles.tsx`
- **Current Implementation:**
  - `6` wooden market stalls (`STALL_POSITIONS`) check distance to Titans and flip `grp.visible = false` with 1 spark burst + 1 steam puff (`WorldInteractiveProps.tsx:55-70`).
  - Zero building damage, zero falling roof tiles, zero flying timber splinters, zero persistent rubble/cracked walls, zero boulder craters from Beast Titan or shockwave damage from Colossal/Attack Titan.
- **Canon Reference:** Every Colossal kick, Armored bull rush, Thunder Spear detonation, and Titan tumble shatters terracotta roof tiles, bursts dusty timber beams, blasts jagged wall chunks, and leaves lingering plumes of choking grey plaster dust.
- **Difference:** Current world feels indestructible and static except for 6 disappearing boxes.
- **Recommended Improvement:**
  1. Build a **pooled rigid/ballistic Debris System** (`InstancedMesh` capped at ~180 pieces: terracotta tiles, timber beams, stone blocks) triggered by Thunder Spears, Armored rushes, Colossal slams, Beast boulders, and Attack Titan ground slams — zero GC, strict GPU budget!
  2. Add **3-stage building damage decals / rooftop breach states** on designated hero/street buildings (intact → cracked plaster/dust plume → collapsed roof corner + rubble pile) using cheap instanced damage props rather than live CSG/Rapier rebuilding.
  3. Spawn **persistent ground craters / scorch rings** beneath Beast boulders & Colossal footfalls (capped ring buffer of 16 decals).
- **Priority:** **P1**

---

### 8. Audio & Adaptive Soundscape
- **Affected Files:** `src/systems/audio/soundEngine.ts`
- **Current Implementation:**
  - `23` procedural Web Audio methods (`wind`, `gas`, `cable`, `hookLaunch`, `anchorImpact`, `hookRelease`, `bladeSlash`, `napeKill`, `titanStep`, `titanRoar`, `bellDiscovery`, etc.).
  - **Major Technical Gap:** Grep confirmed **zero `PannerNode` or `StereoPannerNode`** anywhere in `soundEngine.ts`! Every Titan roar, footstep, and anchor clink plays completely flat centered mono regardless of whether the Titan is behind you on the left or 120 m away.
  - **Missing Key SFX:** Blade **snap/shatter clink**, low-gas **sputter/valve whine**, **Thunder Spear whistle + wired two-stage detonation boom**, **collapsing timber/masonry rumble**, **signal flare hiss/pop**, **horse gallop hooves**, and **adaptive intensity music bed** (original procedural orchestral/percussive pulse).
- **Canon Reference:** Spatialized thudding footsteps & distant roars build dread *before* you see the Titan; high-pressure gas hiss & steel wire hum sell speed; silence snaps suddenly into pounding percussion when a Shifter arrives.
- **Recommended Improvement:**
  1. Add a lightweight **`StereoPannerNode` + distance-attenuation helper** (`playSpatial(pos, ...)`) tied to `playerRuntime.position` & `playerRuntime.yaw` so players immediately hear left/right/distant Titan footsteps and roars! (Avoids heavy full HRTF convolution overhead on browsers.)
  2. Synthesize missing signature SFX: **blade snap/break**, **low-gas sputter**, **Thunder Spear launch & delayed crack**, **timber/roof collapse**, **flare pop**, **horse gallop**.
  3. Build an **original adaptive tension music engine** (4 crossfaded Web Audio stems: *Peaceful City Strings/Pad* → *ODM Chase Pulse* → *Titan Combat Percussion* → *Shifter Boss Brass/Taiko*) reacting smoothly to speed, nearby threat count, and boss phase.
- **Priority:** **P1**

---

### 9. Combat Mechanics (Blades, Thunder Spears, Flares & Artillery)
- **Affected Files:** `src/components/controller/PlayerController.tsx`, `src/components/odm/TacticalProjectiles.tsx`, `src/config/loadouts.ts`, `src/components/squad/SquadManager.tsx`
- **Current Implementation:**
  - Velocity-scaled 4-zone slash (`nape`, `eyes`, `ankles`, stagger), Grab+Escape QTE, 3 loadouts (`scout`, `captain`, `spear`), 2 AI squadmates with grab rescue, Signal Flares (`G`), Thunder Spears (`V`), Wall Cannons (`E`).
  - **Canon Gaps:**
    - Thunder Spears fire as direct simple rockets without **Stage-1 stick → wire pull → Stage-2 delayed explosive trigger** (and self-blast risk!).
    - Signal Flares (`G`) emit smoke nicely (`7cd9560` soft plumes) but don't dynamically steer Squadmate formation or cycle between **Green (advance) / Red (danger) / Black (Abnormal/Shifter)**.
    - Squadmates (`SquadManager.tsx`) lack distinct tactical personalities/commands (flank/blind vs. defend/rally vs. Thunder Spear salvo).
- **Recommended Improvement:**
  1. Upgrade **Thunder Spears (`V`)** to **two-stage sticky detonators** (embed into Armored plates/nape with sparking fuse → press `V` or wait `0.9s` pull-back to detonate; brief self-blast knockback if still within `8 m`!).
  2. Make **Signal Flares (`G` cycle: Green/Red/Black)** drive real squad/enemy response (Red calls squadmates to intercept nearest Pure Titan; Black focuses fire on Shifter/Abnormal; Green advances formation).
  3. Add **wall-cannon aiming elevation preview arc** and impact rubble plume.
- **Priority:** **P1**

---

### 10. Campaign, Story & Characters
- **Affected Files:** `src/state/gameStore.ts`, `src/components/interface/StartScreen.tsx`
- **Current Implementation:** Three arcade modes (`campaign`/waves, `colossal` raid, `freeroam` ring course) with no narrative progression, briefing maps, recon phases, or canon character identities.
- **Canon Reference:** Coherent interactive arc from *Life within the Walls* → *Fall of Shiganshina* → *Battle of Trost* → *57th Expedition & Forest of Giant Trees* → *Shifter Clashes*.
- **Recommended Improvement:** Plan as **Phase 4** after core authenticity milestones (see `DEVELOPMENT_ROADMAP.md` Milestones M6–M7). Keep existing quick-play modes intact alongside Campaign!
- **Priority:** **P2**

---

### 11. Performance & Browser Scalability (RTX 4050 Laptop 6GB VRAM Target)
- **Affected Files:** `src/components/titans/TitanEntity.tsx`, `src/components/titans/ShifterModels.tsx`, `src/components/world/TelemetryCollector.tsx`, `src/config/qualityConfig.ts`
- **Current Implementation (`7cd9560`):**
  - Static city already excellently batched (`9` Rapier physics bodies, instanced walls/buildings/roofs/trees/mountains).
  - Auto-DPR dynamic resolution governor working (`1.50× → 0.85×`).
  - **Key Remaining Bottlenecks:**
    1. **Draw calls (`316–336`)** dominated by individual Titan limb `<mesh>` nodes (each Titan renders ~22–28 meshes × 2 passes with shadows).
    2. **Hot-loop `new THREE.Vector3()` allocations** in `movementPhysics.ts`, `traversalStateMachine.ts`, and `grapplePhysics.ts` causing micro-stutters.
    3. **Zero frustum/distance LOD** on distant Pure Titans or outer city props.
- **Recommended Improvement:**
  1. Pre-merge static sub-geometries per Titan rig segment (target **`≤ 180` draw calls** in full combat — nearly halving shadow + main pass overhead).
  2. Eliminate remaining per-frame allocations across movement & grapple solvers.
  3. Add **2-tier Titan LOD** (`< 95 m` full capsule + jaw/eyes/hair; `≥ 95 m` simplified silhouette proxy, shadows disabled past `120 m`).
  4. Expose explicit **Quality Presets** (`Low` / `Balanced` / `RTX 4050 Ultra`) calibrated so RTX 4050 Laptop (6GB VRAM) locks a smooth **60 FPS @ 1080p–1440p** while integrated laptops remain playable at `30–45 FPS`.
- **Priority:** **P0**
