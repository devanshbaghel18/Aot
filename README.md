# AOT: WALL CITY

A browser-based 3D **Attack on Titan** action game built with **React Three Fiber**, **Three.js**, **Rapier 3D Physics**, **TypeScript**, and **Tailwind CSS**.

## Features
- **50m Walled District & Forest of Giant Trees**: Expanded 540m Shiganshina-inspired district with passable North/South breached gates, animated GLSL canal & 4 stone bridges, 3 Supply Depots, rideable 50m Wall Lift Cranes, player-fired Wall-Top Cannons, destructible stalls, and a 74–92m tall grappleable Giant Tree Forest.
- **Physics-Based ODM Gear**: Dual independent grapple hooks (`LMB` / `RMB`) that attach to buildings, giant trees, AND moving Titans, plus wall running, ledge vaulting, `Shift`/`C` reel-in/out, directional gas bursts, and **Hook Drive**.
- **Titan Roster & Shifter Bosses**:
  - **Small, Standard, Abnormal & Crawler** Titans with obstacle-avoiding chase AI, 4-zone dismemberment (`nape`, `eyes`, `ankles`, `stagger`), and **Grab + Escape QTE**.
  - **Armored Titan (`16m`)**: Hardened bronze-ivory plates deflect front blades; shatter them with Thunder Spears (`V`)!
  - **Beast Titan (`18m`)**: Hurls 3-boulder shotgun volleys across the plain & forest.
  - **Colossal Titan (`68m`)**: Écorché striated PBR muscle rig with thermal steam defense blast (blows hooks off & knocks you back) and an `exposed` cooling takedown window.
- **Loadouts, Squadmates & Modes**:
  - **3 ODM Loadouts**: *Scout Classic*, *Captain Spin*, and *Spear Corps*.
  - **Modes**: *Hunt Mode* (escalating waves + bosses), *Colossal Raid* (Breach Sunset boss rush), and *Free Roam* (**14-ring aerial ODM time-trial**).
  - **2 AI Scout Wingmen (`B`)**: Blind the nearest Titan or rescue you mid-grab.
  - **Scout Horse (`H`)**, **Attack Titan Transformation (`T`)**, **Signal Flares (`G`)**, **Photo Mode (`P`)**, **Challenge Modifiers**, **Gamepad Support**, **3 Lighting Moods** (Day / Sunset / Night), and **`D → SS` Rank Grading**.

## Controls
| Input | Action |
|---|---|
| `WASD` / Arrows / Left Stick | Move / aerial steering / horse gallop |
| Mouse / Drag / Right Stick | Aim & camera look (scroll to zoom) |
| `LMB` / `RMB` / `LT` / `RT` | Fire left / right ODM grapple hooks |
| `Shift` / `C` (`Ctrl`) | Reel in / Reel out cable slack |
| `Space` / `A` | Jump / gas burst / Hook Drive / Escape grab |
| `F` / `X` | Dual-blade slash (`nape`, `eyes`, `ankles`) |
| `V` / `B (pad)` | Fire explosive Thunder Spear |
| `Q` / `Y` | Reload spare steel blades |
| `B` | AI Squad Buddy Action / Grab Rescue |
| `G` | Fire Signal Flare (Red / Green / Black) |
| `H` | Mount / Dismount Survey Corps Horse |
| `T` | Transform into Attack Titan (at 100% Rage) |
| `E` | Hold to Refill at Supply Depot / Fire 50m Wall Cannon |
| `P` | Photo Mode (freeze frame & orbit) |
| `ESC` / `R` / `F3` | Pause & Settings / Respawn / Telemetry |

## Local Development
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # Type-check & production build
```
