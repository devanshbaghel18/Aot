# AOT: WALL CITY — DEVELOPMENT ROADMAP

> **Baseline:** Commit `7cd9560` (`main`, pushed to `origin/main`)  
> **Reference Docs:** [`AOT_RESEARCH_BIBLE.md`](file:///c:/port/AOT_RESEARCH_BIBLE.md) · [`AOT_AUTHENTICITY_AUDIT.md`](file:///c:/port/AOT_AUTHENTICITY_AUDIT.md)  
> **Target Hardware:** **RTX 4050 Laptop GPU (6 GB VRAM) / 24 GB RAM** → locked **60 FPS @ 1080p+** in browser, with Auto-DPR & quality tiers keeping weaker GPUs smooth.  
> **Core Rule:** Authenticity and feel beat feature count. Every milestone ends with `npm.cmd run typecheck`, `npm.cmd run build`, live browser verification, and a clean playable commit.

---

## Top 5 Most Important Improvements (Immediate Maximum Impact)

These 5 upgrades transform the game fastest from *"fun anime grapple arena"* into *"unmistakably Attack on Titan"*:

### 1. Authentic Finite-Gas ODM, Scored Snap-Blades & Levi Spin Slash (`P0`)
- **Gameplay Improvement:** Removing passive mid-air/ground gas regeneration (kept only as an optional *Arcade* modifier) restores genuine *Attack on Titan* tension — every boost matters, and Supply Depots become vital tactical anchors. Scored 3-segment snap-blades create crunchy rhythm between fierce kills and mid-air scabbard reloads. Adding a **Titan-Orbit Spin Slash** rewards skilled circular approaches.
- **Visual Improvement:** Visible broken blade stubs tumbling away, crisp surface-specific hook impact puffs (stone chips, bark splinters, flesh steam), taut cable whip recoil, and reverse-grip spin posture.
- **Technical Improvement:** Zero hot-loop `new THREE.Vector3()` allocations in `movementPhysics.ts`, `traversalStateMachine.ts`, and `grapplePhysics.ts`, eliminating GC frame hitches during rapid dual-hook chains.

### 2. Real Titan Silhouettes, Hidden Flesh Nape & Draw-Call Batching (`P0`)
- **Gameplay Improvement:** Removing the glowing red arcade box on Pure Titans forces genuine spatial reading of nape angles (assisted cleanly by a toggleable **diegetic HUD lock-on reticle**). Nighttime missions gain authentic eerie stealth/dormancy behavior, and animated jaw lunges raise grab dread.
- **Visual Improvement:** **4 distinct uncanny Isayama body presets** (Pot-Belly, Gaunt Long-Limb, Hunchback, Wide-Jaw Crawler) with hinged jaws, teeth, varied hair, and asymmetric faces eliminate the "same capsule repeated" look.
- **Technical Improvement:** Merging static per-limb geometries + 2-tier distance LOD (`< 95 m` full / `≥ 95 m` proxy) cuts active scene draw calls from **`316–336` → `≤ 180`**, unlocking huge FPS headroom for destruction & Shifter VFX.

### 3. Protruding Bastion Walls, Gate Machinery & Real Pulley Lift Cranes (`P0`)
- **Gameplay Improvement:** Replacing floating lift slabs (`pendingKnockback` hack) with real **kinematic Rapier pulley gantry platforms** fixes elevator physics completely. Narrow Bavarian alleys and vaulted canal sluice gates open authentic vertical ambush routes and flank lines.
- **Visual Improvement:** Sweeping **East–West Main Wall wings** behind the semi-circular district create the iconic *Wall Maria / Rose* horizon silhouette; portcullis iron gates, chains, counterweights, and 3 distinct Bavarian house archetypes (gable half-timber, guild hall, stone barracks/HQ) make standing on a rooftop genuinely breathtaking.
- **Technical Improvement:** Main Wall wings and building archetype variants reuse `InstancedMesh` batches — virtually zero extra physics bodies (`≤ 14` total) and minimal VRAM cost.

### 4. Spatial 3D Audio, Blade-Snap SFX & Adaptive Tension Music (`P1`)
- **Gameplay Improvement:** Directional `StereoPannerNode` + distance attenuation lets players **hear a Titan's footsteps or an Abnormal's shriek coming from the left alley before turning** — massive situational awareness and dread gain! Missing SFX (blade snap, low-gas sputter, Thunder Spear two-stage crack, collapsing timber, horse gallop) close key tactile feedback loops.
- **Visual/Atmospheric Improvement:** Original procedural adaptive tension stems (*Calm Walls* → *ODM Chase* → *Combat Percussion* → *Shifter Brass*) synchronize seamlessly with gameplay intensity without violating music copyrights.
- **Technical Improvement:** Lightweight Web Audio `StereoPannerNode` routing runs purely on a single AudioContext node graph with zero heavy HRTF convolution CPU spikes.

### 5. Attack Titan Moveset Overhaul & Destructible Debris System (`P1`)
- **Gameplay Improvement:** Turning `[T]` transformation into a **true 15 m brawler** (3-hit combo, charged hardened haymaker, seismic ground slam, primal roar AoE, Titan-vs-Titan grab/throw, dedicated pullback camera, stamina/steam exhaustion) makes shifting feel like a climactic event rather than a reskinned `F` swing. Two-stage **wired Thunder Spears** + pooled debris give Shifter fights devastating weight.
- **Visual Improvement:** Pooled `InstancedMesh` roof tiles, timber beams, and masonry chunks burst from Armored rushes, Colossal slams, Beast boulders, and Thunder Spears; persistent crater/scorch decals scar the streets.
- **Technical Improvement:** Pre-allocated `InstancedMesh` debris pool (~180 instances max) + 16-slot crater ring buffer guarantees zero runtime GC and fixed GPU cost on 6 GB VRAM.

---

## Prioritized Milestone Roadmap

### Milestone M1 — Authentic ODM Core & Zero-GC Movement *(P0 · Est. 1–2 sessions)*
- **Scope:**
  - Strict finite Iceburst gas default (`gasRegen = 0`), low-gas sputter warning, *Unlimited Gas* toggle in Settings/Modifiers, reliable Depot/cart refill triggers.
  - 3-segment scored snap-blade state, dull-blade bounce, physical ejection debris, twin hip scabbard reloads (`R`).
  - **Titan-Orbit Spin Slash** (reverse-grip high-momentum circular cut while hooked to a Titan).
  - Surface-specific anchor puffs (masonry, wood, bark, flesh) + subtle recoil & miss-grapple drop risk.
  - Refactor `movementPhysics.ts`, `traversalStateMachine.ts`, `grapplePhysics.ts` to eliminate hot-loop `Vector3` allocations.
- **Dependencies:** None (existing Rapier/ODM architecture is clean).
- **Risks:** Finite gas may feel punishing if Depot sightlines aren't clear → add subtle golden gas-cart waypoint markers and start with `100%` gas + emergency spare flask.
- **Testing:** Dual-hook alley slalom, gas depletion → Depot refill loop, snap-blade dull/reload test, spin-slash nape kill test, Chrome DevTools GC/allocation check.

### Milestone M2 — Uncanny Titans, Draw-Call Optimization & Canon Scales *(P0 · Est. 2 sessions)*
- **Scope:**
  - Remove glowing red nape box stickers from Pure/Abnormal Titans; add clean **diegetic HUD lock-on reticle** (toggleable for hardcore realism).
  - 4 distinct uncanny silhouette presets + hinged animated jaw, asymmetric eyes, varied hair, fingered grab hands.
  - Nighttime Titan dormancy/aggression tuning (`night` mood slows Pure Titans & shortens sightlines).
  - Normalize Shifter scales to official canon (`Colossal: 60 m`, `Sentinel: 60 m`, `Beast: 17 m`, `Armored: 15 m`, `Attack: 15 m`).
  - **Merge static sub-geometries per Titan rig + 2-tier distance LOD (`< 95 m` / `≥ 95 m`)** to cut draw calls to `≤ 180`.
- **Dependencies:** None.
- **Risks:** Geometry merging must preserve clean joint pivots for legs/arms/jaw so animations don't detach.
- **Testing:** Compare before/after draw calls & FPS in headless + RTX 4050 browser; verify hitboxes (`napeWorld`, `eyesWorld`, `anklesWorld`) still align identically across all 4 silhouettes and night mood.

### Milestone M3 — Bastion Horizon, Bavarian Streets & Real Lift Cranes *(P0 · Est. 2 sessions)*
- **Scope:**
  - Instanced **East–West Main Wall wings** extending beyond the district flanks for unmistakable Shiganshina/Trost horizon scale.
  - Vaulted **iron-barred canal sluice grates**, heavy gate portcullis chains, counterweight towers, and repair scaffolds.
  - Rebuild **Wall Lift Cranes** into full **timber pulley-gantry towers** with animated hemp ropes, counterweight blocks, and **kinematic Rapier deck colliders** (delete `pendingKnockback` lift hack).
  - 3 distinct Bavarian building archetypes (half-timber gable house, slate guild hall, stone barracks/HQ tower) + **Survey Corps Wings of Freedom** `CanvasTexture` crest, boxy angled blade scabbards, and handgrip trigger cables on `ScoutCharacter.tsx` / `ODMRig.tsx`.
  - Outlying dirt cart road + abandoned stone village cluster north/south of the walls.
- **Dependencies:** Keep `cityLayout.ts` obstacle array synchronized with any adjusted building widths.
- **Risks:** Narrowing alleys too tightly can trap Titan pathing → validate `titanObstacles` clearances (`≥ 1.6×` Titan radius) on main avenues while reserving tight alleys for vertical Scout traversal.
- **Testing:** Ride Lift Crane up/down without gas (no jitter/tunneling); traverse East/West horizon vista from wall top; confirm Titan navigation & Giant Forest sightlines in live browser QA.

### Milestone M4 — Spatial Audio, Destruction Pool & Tactical Arsenal *(P1 · Est. 2 sessions)*
- **Scope:**
  - Upgrade `soundEngine.ts` with **`StereoPannerNode` + distance attenuation** spatial routing for all world SFX.
  - Add blade-snap, low-gas sputter, Thunder Spear launch/crack, timber collapse, flare pop, and horse gallop SFX.
  - Add **4-stem original adaptive tension music engine** (toggleable independently of SFX volume).
  - Pooled **`InstancedMesh` debris system** (roof tiles, timber, stone blocks; capped ~180 pieces) + 16-slot crater/scorch ring buffer + 3-stage damage visuals on hero street buildings.
  - **Two-stage wired Thunder Spears (`V`)** (stick → fuse/pull → detonate with self-blast risk) & **color-coded tactical Signal Flares (`G`: Green / Red / Black)** commanding squadmates.
- **Dependencies:** Benefits from M2 draw-call headroom.
- **Risks:** Too many simultaneous Web Audio nodes can distort on mobile → cap concurrent one-shot voices (`max 16`) with priority ducking.
- **Testing:** Stereo panning verification (left/right Titan steps), Thunder Spear stick-and-pull against Armored Titan, debris stress test FPS check.

### Milestone M5 — Attack Titan Overhaul & Existing Boss Depth *(P1 · Est. 2 sessions)*
- **Scope:**
  - Rebuild `AttackTitanRig.tsx` (`15 m` muscular silhouette, jagged hair, hinged roaring jaw, exposed cheek teeth, billowing shoulder steam).
  - Full playable moveset: **3-hit combo (`LMB/F`)**, **charged hardened haymaker (`Hold LMB`)**, **seismic ground slam (`Q/RMB`)**, **primal roar AoE (`R`)**, **Titan grapple/throw (`E`)**, dedicated `18–24 m` pullback camera, stamina/exhaustion ejection + golden sky-to-ground lightning blast.
  - **Colossal Boss (`60 m`)**: atomic transformation blast + **dynamic body-mass thinning** during steam emission + articulated hands.
  - **Armored Boss (`15 m`)**: per-zone armor plates (**Chest / Nape / Left Knee / Right Knee**), rear-knee cripple window, consciousness-transfer climax phase.
  - **Beast Boss (`17 m`)**: boulder-crush pickup telegraph + shotgun scatter dust impact zones + close-quarters vulnerability panic.
- **Dependencies:** M2 (canon scales & Titan LOD) + M4 (debris pool & spatial audio).
- **Risks:** Player camera inside narrow streets when `15 m` tall → add automatic camera occlusion zoom + smooth ground-clear clamp.
- **Testing:** Full boss fights for Colossal, Armored, and Beast; Attack Titan combo/roar/slam/throw/exhaustion cycle in browser.

### Milestone M6 — Expanding the Nine Titans *(P2 · Est. 2–3 sessions)*
- **Scope (distinct AI architectures, NOT reskins):**
  1. **Female Titan (`14 m`):** Selective wrist/nape crystal hardening (breaks dull blades!), martial-arts sweeps/kicks, **Titan-attraction scream**.
  2. **Jaw Titan (`5 m`):** Hyper-agile wall/tree-scaling leaper with claw-dash blitzes & low fragile HP.
  3. **Cart Titan (`4 m`):** Quadruped long-endurance artillery/supply support flanker with mounted dorsal turret.
  4. **War Hammer Titan (`15 m`):** Rising white hardening spikes, forged war-hammer sweep, **remote underground crystal cocoon + visible flesh tether**.
- **Dependencies:** M2 (rig batching), M4 (debris/spears), M5 (hardening material shaders & boss UI).
- **Testing:** Individual arena duel mode check for each Shifter verifying unique counterplay works cleanly.

### Milestone M7 — 4-Chapter Canonical Campaign & Character Perspectives *(P2–P3 · Est. 3+ sessions)*
- **Scope** *(keeps Arcade / Colossal Raid / Free Roam intact!)*:
  - **Chapter 1 — Life Within the Walls & Fall of Shiganshina:** Peaceful rooftop patrol & wall lift tutorial → sudden sky-lightning **60 m Colossal gate breach** → evacuating canal barges while Pure Titans pour in → **15 m Armored Inner Gate charge**.
  - **Chapter 2 — The Battle of Trost:** Supply HQ siege under low-gas pressure → cannon/squad coordination → playable **Attack Titan awakening** & sealing-boulder escort climax.
  - **Chapter 3 — 57th Expedition & Forest of Giant Trees:** Mounted cavalry formation using **Green/Red/Black flares** across outer plains → ambush inside the 85 m Giant Forest against the **Female Titan** (capturing/blinding mechanics & trap rigs).
  - **Chapter 4 — Return to Shiganshina & The Nine Titans:** Coordinated dusk-to-dawn battle uniting **Beast boulder barrage**, **Armored Thunder Spear takedown**, **Colossal steam endurance duel**, and **War Hammer/Jaw/Cart** endgame encounters.
  - **Selectable Soldier Presets (original inspired archetypes honoring Eren / Mikasa / Levi playstyles):** *Aggressive Vanguard* (high boost impulse), *Fluid Acrobat* (extended arc efficiency & momentum retention), *Veteran Whirlwind* (enhanced spin-slash radius & reload speed).
- **Dependencies:** M1–M6 complete & verified stable.
- **Risks:** Scope creep — build **Chapter 1** completely vertical-slice polished before authoring Chapters 2–4.

---

## Performance Budget & Browser Targets

| Metric | Current (`7cd9560`, headless SW GPU) | Target (`RTX 4050 Laptop 6GB`, 1080p) | Fallback (`Low` Preset / Integrated GPU) |
|---|---|---|---|
| **Frame Rate** | `75 FPS` idle / `23–29 FPS` combat (SW) | **Locked `60 FPS` (`≤ 16.6 ms`)** | `35–45 FPS` @ `0.75–1.0×` DPR |
| **Draw Calls** | `316–336` | **`≤ 180`** (combat peak `≤ 220`) | `≤ 120` (shadows off + aggro LOD) |
| **Triangles** | `~74k` | **`≤ 180k`** | `≤ 90k` |
| **Physics Bodies** | `9` | **`≤ 16`** (compound static + lift decks) | `≤ 16` |
| **VRAM Footprint** | Low (procedural canvas PBR) | **`≤ 1.2 GB`** (well inside 6 GB) | **`≤ 512 MB`** |
| **Debris Pool** | None | `180` instanced max | `60` instanced max |

### Quality Presets to Expose in Settings (`qualityConfig.ts`)
- **Performance (Browser Safe):** No dynamic shadows (contact discs only), `0.75–1.0×` DPR, `60` debris max, simplified far Titan LOD (`65 m`).
- **Balanced (Default):** `1024²` tight player-following shadow map, Auto-DPR `0.85–1.25×`, `120` debris max, `95 m` Titan LOD.
- **High (RTX 4050 Target):** `2048²` shadow map + crisp sky IBL, locked `1.0–1.5×` DPR, `180` debris max, `130 m` Titan LOD.

---

## Verification Protocol (Every Milestone)
1. `npm.cmd run typecheck` — **0 TypeScript errors**.
2. `npm.cmd run build` — **clean Vite production bundle**.
3. Live browser playtest via dev server (screenshots + console error check = `0` + telemetry readout check).
4. Compare visually & mechanically against [`AOT_RESEARCH_BIBLE.md`](file:///c:/port/AOT_RESEARCH_BIBLE.md).
5. Commit cleanly on `main` with clear summary and keep game 100% playable after every milestone.
