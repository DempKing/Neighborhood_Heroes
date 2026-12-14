# Graph Report - Neighborhood_Heroes  (2026-12-14)

## Corpus Check
- 137 files · ~578,639 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1756 nodes · 6302 edges · 72 communities (59 shown, 13 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 184 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7d0157e5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- match.js
- leagueStats.js
- Locations & Scenes
- character.js
- World Builder & Props
- Furniture & Objects
- ramp
- game/league.js
- Fields & Arenas
- Jobs & Economy
- Web Deploy Workflow
- Game Loop & Achievements
- Build Scripts & Browser Tests
- 3D Engine & Rendering
- phone/team.js
- Engine, Camera & Characters
- game/social.js
- Character Style & Palette
- seasons.js
- 3D Geometry Shapes
- sprites.js
- Character Drawing
- Kid Generator Tools
- facade.js
- 2D Projection
- audio.js
- game/school.js
- Desktop Build Workflow
- Character Art Prompts
- adults.js
- 3D Materials
- Match Simulation
- h
- Match Play-by-Play
- ui/input.js
- game/team.js
- Phone Home Screen
- npm Scripts
- steps
- Desktop Packaging Config
- state.js
- Dev Dependencies
- creator.js
- game.js
- Logo
- Canvas Textures
- Vector Math
- Package Info & Steam
- Electron Desktop Shell
- Movement & Input Loop
- 3D Object Tree
- locations.js
- dev/scenes.js
- Colors
- main.js
- patterns.js
- engine.js
- BufferAttribute
- Euler
- BufferGeometry
- @eslint/js
- settings.js
- Pix
- InstancedMesh
- .prettierrc.json
- Quaternion
- Shape
- manifest.json
- CanvasTexture
- Raster
- props/nature.js
- renders.js

## God Nodes (most connected - your core abstractions)
1. `h()` - 93 edges
2. `dayInfo()` - 80 edges
3. `$` - 69 edges
4. `sfx()` - 67 edges
5. `toast()` - 64 edges
6. `modal()` - 64 edges
7. `btn()` - 49 edges
8. `mulberry32()` - 48 edges
9. `ramp()` - 47 edges
10. `Engine` - 42 edges

## Surprising Connections (you probably didn't know these)
- `specForLook()` --calls--> `adultSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/adults.js
- `specForLook()` --calls--> `kidSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js
- `kidDetail()` --calls--> `lookSpec()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `specForLook()` --calls--> `lookSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js
- `finish()` --indirect_call--> `line()`  [INFERRED]
  src/ui/talk.js → src/game/sim.js

## Import Cycles
- 2-file cycle: `src/ui/game.js -> src/ui/match.js -> src/ui/game.js`
- 2-file cycle: `src/ui/game.js -> src/ui/game/schoolday.js -> src/ui/game.js`
- 2-file cycle: `src/world2d/engine.js -> src/world2d/engine/render.js -> src/world2d/engine.js`
- 2-file cycle: `src/world2d/engine.js -> src/world2d/engine/world.js -> src/world2d/engine.js`
- 4-file cycle: `src/ui/phone.js -> src/ui/phone/contacts.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 4-file cycle: `src/ui/phone.js -> src/ui/phone/team.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 4-file cycle: `src/ui/phone.js -> src/ui/phone/social.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 4-file cycle: `src/ui/phone.js -> src/ui/phone/money.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/contacts.js -> src/ui/phone/money.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/registry.js -> src/ui/phone/contacts.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/registry.js -> src/ui/phone/team.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/social.js -> src/ui/phone/team.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/training.js -> src/ui/phone/team.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/social.js -> src/ui/phone/money.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/registry.js -> src/ui/phone/social.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/settings.js -> src/ui/phone/social.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`
- 5-file cycle: `src/ui/phone.js -> src/ui/phone/registry.js -> src/ui/phone/money.js -> src/ui/talk.js -> src/ui/places.js -> src/ui/phone.js`

## Communities (72 total, 13 thin omitted)

### Community 0 - "match.js"
Cohesion: 0.19
Nodes (22): kitBottoms(), matchSide(), playerForfeitReason(), recordResult(), simGame(), simOtherGames(), teamColors(), crestCupGame() (+14 more)

### Community 1 - "leagueStats.js"
Cohesion: 0.23
Nodes (12): weekGames(), eventCredits(), LEADER_AWARDS, leagueLeaders(), MVP_WEIGHTS, mvpScore(), recordGameStats(), seasonAwards() (+4 more)

### Community 2 - "Locations & Scenes"
Cohesion: 0.24
Nodes (32): buildLocation(), PRISM, TORUS, finishArea(), makeArea(), wallPicture(), BUILDERS, act() (+24 more)

### Community 3 - "character.js"
Cohesion: 0.18
Nodes (42): backpack(), braid(), buns(), c0(), cape(), curlTexture(), curlTop(), drawFrontBack() (+34 more)

### Community 4 - "World Builder & Props"
Cohesion: 0.07
Nodes (19): BOX, CAPSULE, CONE, CYL, CYL6, HAIR_ACCENT, HALF_TORUS, matFor() (+11 more)

### Community 5 - "Furniture & Objects"
Cohesion: 0.09
Nodes (40): shade(), armchair(), beanbag(), bulletinBoard(), chair(), computerDesk(), _eu, fileCabinet() (+32 more)

### Community 6 - "ramp"
Cohesion: 0.12
Nodes (38): signMesh(), canSpell(), drawText(), G, glyph(), pixelSign(), textWidth(), wrap() (+30 more)

### Community 7 - "game/league.js"
Cohesion: 0.08
Nodes (61): PRIZES, GAME_TIME, newSchoolYear(), nextGameInfo(), skipDay(), skipToNextGame(), skipToNextYear(), sleep() (+53 more)

### Community 8 - "Fields & Arenas"
Cohesion: 0.14
Nodes (33): showCreator(), buildArena(), canopy(), crowd(), lightTower(), MAXED, resample(), ribbon() (+25 more)

### Community 9 - "Jobs & Economy"
Cohesion: 0.11
Nodes (38): CORE_SUBJECTS, JOBS, ASK_BIG_MAX, ASK_MAX, ASK_REASON_MIN, askChance(), askQuestions(), buy() (+30 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.09
Nodes (14): collectPickup(), saveToStorage(), exitClass(), ask(), closeTopModal(), modalOpen(), toast(), Game (+6 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (20): H, list, m, root, W, zip, dev, fontCss() (+12 more)

### Community 13 - "3D Engine & Rendering"
Cohesion: 0.17
Nodes (24): facePath(), forCells(), INK, nameplateCanvas(), coversItem(), drawAttached(), drawGrass(), drawMarker() (+16 more)

### Community 14 - "phone/team.js"
Cohesion: 0.13
Nodes (38): KIDS_META, STAT_CODES, gearBoost(), heightOf(), kidGrade(), statsOf(), AVG_HEIGHT(), bestPosition() (+30 more)

### Community 15 - "Engine, Camera & Characters"
Cohesion: 0.08
Nodes (5): artPixelSize(), Engine, bindInput(), mulberry(), buildCharacter()

### Community 16 - "game/social.js"
Cohesion: 0.06
Nodes (108): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, kidName(), shortName(), classFor(), parseSpot() (+100 more)

### Community 17 - "Character Style & Palette"
Cohesion: 0.09
Nodes (24): AVG_IN, BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS, EMBLEM_BY_LIKE, FACE_BY_PERSONALITY, LOOK_BOTTOM (+16 more)

### Community 18 - "seasons.js"
Cohesion: 0.23
Nodes (20): SPORTS, restartSeasonLeague(), applySignup(), chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry() (+12 more)

### Community 19 - "3D Geometry Shapes"
Cohesion: 0.06
Nodes (12): BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Geo, IcosahedronGeometry, LatheGeometry, OctahedronGeometry (+4 more)

### Community 20 - "sprites.js"
Cohesion: 0.12
Nodes (20): body(), figureHeight(), hipRow(), portraitBox(), SPR_FOOT, SPR_H, SPR_W, SPRITE_PPM (+12 more)

### Community 21 - "Character Drawing"
Cohesion: 0.20
Nodes (27): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), renderCharacter() (+19 more)

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "facade.js"
Cohesion: 0.21
Nodes (18): GABLE, apartmentFacade(), BLOOMS, cache, cached(), doorArt(), garageFacade(), GLASS (+10 more)

### Community 24 - "2D Projection"
Cohesion: 0.14
Nodes (30): compileNode(), apply(), bboxOf(), colCache, cross(), dot(), faceColor(), finishItem() (+22 more)

### Community 25 - "audio.js"
Cohesion: 0.26
Nodes (15): ac(), crowdCheer(), crowdLevel(), duckMusic(), noise(), NOTE(), padNote(), pluck() (+7 more)

### Community 26 - "game/school.js"
Cohesion: 0.09
Nodes (48): READING, SCIENCE, SOCIAL, SPELLING, roomNumber(), randInt(), addPrep(), askPrincipal() (+40 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "Character Art Prompts"
Cohesion: 0.14
Nodes (17): accText(), ADULT_SHOES, bottomText(), BROW, col(), COLOR, describe(), EMBLEM (+9 more)

### Community 29 - "adults.js"
Cohesion: 0.15
Nodes (14): ADULT_CAST, adultSpec(), BUILDS, manifest, root, BAND(), kidSpec(), lookSpec() (+6 more)

### Community 30 - "3D Materials"
Cohesion: 0.13
Nodes (13): ClampToEdgeWrapping, DoubleSide, LinearMipmapLinearFilter, Mat, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial (+5 more)

### Community 31 - "Match Simulation"
Cohesion: 0.32
Nodes (19): clamp(), advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football() (+11 more)

### Community 32 - "h"
Cohesion: 0.20
Nodes (32): signKid(), sprintTime(), sfx(), loadScreen(), showTitle(), slotPicker(), slotSummary(), stopTitleBackdrop() (+24 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.30
Nodes (13): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+5 more)

### Community 35 - "game/team.js"
Cohesion: 0.06
Nodes (71): ADULTS, DRILLS, FIELDS, GEAR, GEAR_IDS, HOOD_BY_NAME, ITEMS, PAIR_A (+63 more)

### Community 36 - "Phone Home Screen"
Cohesion: 0.20
Nodes (12): appGlyph(), BG, GLYPHS, iconBackground(), handle, ALIASES, APP_BY_ID, APPS (+4 more)

### Community 37 - "npm Scripts"
Cohesion: 0.12
Nodes (16): scripts, art, art:png, art:prompts, build, data, dev, dist (+8 more)

### Community 38 - "steps"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, GRAPHIFY_BACKEND, GRAPHIFY_FORCE, runs-on, steps, jobs (+15 more)

### Community 39 - "Desktop Packaging Config"
Cohesion: 0.13
Nodes (15): build, appId, asarUnpack, directories, files, linux, mac, productName (+7 more)

### Community 40 - "state.js"
Cohesion: 0.18
Nodes (17): KID_BY_ID, KIDS, SPORT_IDS, ACHIEVEMENTS, deleteSlot(), deserialize(), freeSlot(), listSlots() (+9 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@25.1.8, esbuild@0.24.2, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, @fontsource/pixelify-sans@^5.3.1, prettier@3.4.2, electron-builder (+5 more)

### Community 42 - "creator.js"
Cohesion: 0.11
Nodes (22): NEIGHBORHOODS, PERKS, PLAYER_BASE_STAT, STAT_MAX, STAT_POINTS, ACCESSORIES, ADJ, BUILDS (+14 more)

### Community 43 - "game.js"
Cohesion: 0.10
Nodes (38): LOCATIONS, SCHOOL_BLOCKS, checkAchievements(), advance(), upcomingEvents(), playerGameThisWeek(), applyPunishment(), currentPeriod() (+30 more)

### Community 44 - "Logo"
Cohesion: 0.35
Nodes (13): ARC, arcAngle(), arcPt(), arcText(), buildLogo(), burst(), defs(), el() (+5 more)

### Community 45 - "Canvas Textures"
Cohesion: 0.25
Nodes (11): cache, canvas(), chainTexture(), chalkboardTexture(), finish(), netTexture(), PAINTERS, softDot() (+3 more)

### Community 47 - "Package Info & Steam"
Cohesion: 0.12
Nodes (16): author, description, eslint@9.14.0, http-server@14.1.1, license, main, name, optionalDependencies (+8 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 49 - "Movement & Input Loop"
Cohesion: 0.27
Nodes (7): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), updateNPCs(), updatePlayer()

### Community 50 - "3D Object Tree"
Cohesion: 0.17
Nodes (4): Custom2D, Group, Object3D, Sprite

### Community 51 - "locations.js"
Cohesion: 0.27
Nodes (9): hashString(), mulberry32(), addAdults(), addPickups(), specFor(), adultLook(), NODE_KEYS, SIDE_FLIP (+1 more)

### Community 52 - "dev/scenes.js"
Cohesion: 0.20
Nodes (9): div, eng, nk, off, q, sx, sz, tier (+1 more)

### Community 54 - "main.js"
Cohesion: 0.18
Nodes (16): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), setKnowledgeOn(), newGame(), loadSettings() (+8 more)

### Community 55 - "patterns.js"
Cohesion: 0.18
Nodes (6): cache, DEFS, PATTERNED, patternFor(), rand(), speckle()

### Community 56 - "engine.js"
Cohesion: 0.44
Nodes (7): GRID, push(), unionBox(), compileWorld(), updateAreas(), mul(), nodeMatrix()

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 61 - "settings.js"
Cohesion: 0.46
Nodes (7): getMusicVolume(), getVolume(), setMusicVolume(), setTouchPref(), touchPref(), settingsTab(), knowledgeBox()

### Community 62 - "Pix"
Cohesion: 0.12
Nodes (21): blobPath(), hexMix(), LEAF, paintItem(), BLOOMS, bushArt(), cache, cached() (+13 more)

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

## Knowledge Gaps
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `esbuild` connect `Dev Dependencies` to `Build Scripts & Browser Tests`, `Package Info & Steam`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `World Builder & Props` be split into smaller, more focused modules?**
  _Cohesion score 0.06722689075630252 - nodes in this community are weakly interconnected._
- **Why does `Engine` connect `Engine, Camera & Characters` to `World Builder & Props`, `Movement & Input Loop`, `dev/scenes.js`, `main.js`, `engine.js`, `2D Projection`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Furniture & Objects` be split into smaller, more focused modules?**
  _Cohesion score 0.08973172987974098 - nodes in this community are weakly interconnected._
- **Why does `KIDS` connect `state.js` to `match.js`, `Phone Home Screen`, `game/league.js`, `Jobs & Economy`, `game.js`, `game/social.js`, `seasons.js`, `locations.js`, `dev/scenes.js`, `game/school.js`, `Character Art Prompts`, `adults.js`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `ramp` be split into smaller, more focused modules?**
  _Cohesion score 0.1173054587688734 - nodes in this community are weakly interconnected._
- **Should `game/league.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08412483039348712 - nodes in this community are weakly interconnected._