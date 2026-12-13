# Sound credits

| File | Original | Source |
|---|---|---|
| ambience-dungeon-loop.mp3 | a_dungeon_ambience_loop-79423 (freesound_community) | Pixabay |
| footsteps-stone-loop.mp3 | footsteps-on-stones-loop-1270 | Mixkit |
| footsteps-boots.mp3 | footsteps-walking-boots-parquet-1-420135 (soundreality) | Pixabay |
| guardian-footstep.mp3 | giant-monster-footstep-1974 | Mixkit |
| guardian-roar.mp3 | wild-beast-roar-12 | Mixkit |
| guardian-breathing.mp3 | demon-breathing-619441 (pantoman) | Pixabay |
| breathing-heavy.mp3 | heavy-breathing-14431 (freesound_community) | Pixabay |
| woman-hurt.mp3 | ah-woman-exclamation-of-pain-2205 | Mixkit |
| hurt.mp3 | hurt-sound-531758 (cookiecheese) | Pixabay |
| sword-slash.mp3 | sword-slash-swoosh-1476 | Mixkit |
| item-pickup.mp3 | item-pickup-3-540193 (yodguard) | Pixabay |
| victory.mp3 | victory-fanfare-152480 (universfield) | Pixabay |
| game-over.mp3 | game-over-417465 (alphix) | Pixabay |

## Prop models (client/public/models/props/)

| File | Source | Generator |
|---|---|---|
| wall-torch.glb | Modelled procedurally in Blender (no photo reference) | `assets-source/props/prepare_props.py` (Blender 5.3, bpy), flame alpha texture painted procedurally |
| floor-sconce.glb | Modelled procedurally in Blender (no photo reference) | `assets-source/props/prepare_props.py` (Blender 5.3, bpy), flame alpha texture painted procedurally |

Antique photogrammetry scans (`assets-source/props/0.glb` blue canopic jar, `1.glb` Sekhmet statue, `3.glb` sand canopic jar, plus larger unidentified scans) were provided in-repo by the team; no separate reference photos exist in the repo. Their budgeted cleanup (decimation timed out beyond 900 s in Blender for the first jar) is scripted in the same `prepare_props.py` but no cleaned antique GLB is shipped yet — the procedural canopic jar / ushabti / Sekhmet builders remain the runtime antiques until that cleanup completes within budget.

## User prop scans (client/public/models/props/, prepared by `assets-source/props/prepare_one.py`, Blender 5.3)

| File | Source scan | Prepared |
|---|---|---|
| wall-torch.glb | `wall torch.glb` | 30k tris, flame cut + crossed quads |
| floor-sconce.glb | `standing brazier.glb` | 30k tris, flame cut + crossed quads |
| brazier.glb | `brazier.glb` | 35k tris (kept over the 30k target to preserve the bowl/rim detail) |
| canopic-jar-blue.glb | `0.glb` (jackal/ Duamutef) | 40k tris, 0.35 m |
| canopic-jar-sand.glb | `3.glb` | 40k tris, 0.35 m |
| canopic-jar-falcon.glb | `4.glb` (falcon-headed) | 40k tris, 0.35 m |
| canopic-jar-baboon.glb | `5.glb` (baboon-headed) | 40k tris, 0.35 m |
| canopic-jar-human.glb | `6.glb` (human-headed) | 40k tris, 0.35 m |
| sekhmet.glb | `1.glb` (seated Sekhmet) | 60k tris, 0.9 m |
| ushabti.glb | `2.glb` (ushabti) | 25k tris, 0.2 m |
| lantern.glb | `lantern.glb` (brass hurricane lantern) | 20k tris, 0.28 m; hanging body of the hand-lantern rig |

All scans were provided in-repo by the team (photogrammetry, textures resized to JPEG ≤2048 px, normal maps baked from the high-poly scans). The earlier procedural wall-torch/floor-sconce GLBs from `prepare_props.py` were replaced by the scans above.
