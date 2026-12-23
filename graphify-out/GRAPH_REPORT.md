# Graph Report - Neighborhood_Heroes  (2026-12-23)

## Corpus Check
- 152 files · ~613,230 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 2024 nodes · 7395 edges · 81 communities (69 shown, 12 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 219 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dc53bea0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- match.js
- phone/league.js
- Locations & Scenes
- character.js
- World Builder & Props
- Furniture & Objects
- Pix
- game/league.js
- Fields & Arenas
- places.js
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
- ramp
- 2D Projection
- audio.js
- game/school.js
- Desktop Build Workflow
- Character Art Prompts
- clamp
- 3D Materials
- Match Simulation
- h
- Match Play-by-Play
- ui/input.js
- game/team.js
- baseball.js
- npm Scripts
- steps
- Desktop Packaging Config
- league.test.mjs
- Dev Dependencies
- creator.js
- game.js
- logo.js
- Canvas Textures
- Vector Math
- Package Info & Steam
- Electron Desktop Shell
- Movement & Input Loop
- 3D Object Tree
- basketball.js
- dev/scenes.js
- Colors
- main.js
- patterns.js
- engine/world.js
- BufferAttribute
- Euler
- BufferGeometry
- @eslint/js
- settings.js
- pix.js
- InstancedMesh
- .prettierrc.json
- Quaternion
- Shape
- manifest.json
- CanvasTexture
- Raster
- football.js
- renders.js
- money.js
- state.js
- data/world.js
- jerseyPreview
- core.js
- livePlay.js
- phone/home.js
- e2e-sports.mjs
- hexRgb

## God Nodes (most connected - your core abstractions)
1. `h()` - 100 edges
2. `dayInfo()` - 80 edges
3. `$` - 75 edges
4. `sfx()` - 72 edges
5. `modal()` - 70 edges
6. `clamp()` - 65 edges
7. `toast()` - 64 edges
8. `btn()` - 51 edges
9. `mulberry32()` - 50 edges
10. `ramp()` - 49 edges

## Surprising Connections (you probably didn't know these)
- `specForLook()` --calls--> `adultSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/adults.js
- `specForLook()` --calls--> `kidSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js
- `kidDetail()` --calls--> `lookSpec()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `specForLook()` --calls--> `lookSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js
- `fieldFor()` --calls--> `fieldSizes()`  [EXTRACTED]
  tests/play.test.mjs → src/data/fieldSizes.js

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

## Communities (81 total, 12 thin omitted)

### Community 0 - "match.js"
Cohesion: 0.17
Nodes (23): announcerTier(), forfeitResult(), forfeitScore(), gameSeed(), kitBottoms(), matchSide(), playerForfeitReason(), recordResult() (+15 more)

### Community 1 - "phone/league.js"
Cohesion: 0.20
Nodes (19): KID_BY_ID, standings(), weekGames(), eventCredits(), LEADER_AWARDS, leagueLeaders(), MVP_WEIGHTS, mvpScore() (+11 more)

### Community 2 - "Locations & Scenes"
Cohesion: 0.18
Nodes (40): hashString(), mulberry32(), addAdults(), buildLocation(), specFor(), TORUS, finishArea(), makeArea() (+32 more)

### Community 3 - "character.js"
Cohesion: 0.18
Nodes (41): backpack(), braid(), buns(), c0(), cape(), curlTexture(), curlTop(), drawFrontBack() (+33 more)

### Community 4 - "World Builder & Props"
Cohesion: 0.09
Nodes (22): BOX, CAPSULE, CONE, CYL, CYL6, GABLE, HAIR_ACCENT, HALF_TORUS (+14 more)

### Community 5 - "Furniture & Objects"
Cohesion: 0.07
Nodes (44): matFor(), PRISM, shade(), armchair(), beanbag(), bulletinBoard(), chair(), computerDesk() (+36 more)

### Community 6 - "Pix"
Cohesion: 0.09
Nodes (33): fadeSides(), canSpell(), drawText(), G, glyph(), pixelSign(), textWidth(), wrap() (+25 more)

### Community 7 - "game/league.js"
Cohesion: 0.10
Nodes (58): PRIZES, advance(), GAME_TIME, nextGameInfo(), restartSeasonLeague(), skipDay(), skipToNextGame(), skipToNextYear() (+50 more)

### Community 8 - "Fields & Arenas"
Cohesion: 0.12
Nodes (36): locKind(), pickupsFor(), addPickups(), buildArena(), canopy(), crowd(), lightTower(), MAXED (+28 more)

### Community 9 - "places.js"
Cohesion: 0.10
Nodes (39): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, ITEMS, JOBS, ASK_COOLDOWN, ASK_MAX (+31 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.10
Nodes (9): checkAchievements(), markAbsent(), markTardy(), exitClass(), toast(), Game, tagFor(), playerLook() (+1 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.06
Nodes (23): ADULT_CAST, manifest, root, H, list, m, root, W (+15 more)

### Community 13 - "3D Engine & Rendering"
Cohesion: 0.21
Nodes (21): facePath(), forCells(), nameplateCanvas(), coversItem(), drawAttached(), drawBackdrop(), drawGrass(), drawMarker() (+13 more)

### Community 14 - "phone/team.js"
Cohesion: 0.12
Nodes (49): shortName(), newSchoolYear(), teamOverall(), sectionOf(), classmates(), sharedClasses(), getKid(), heightOf() (+41 more)

### Community 15 - "Engine, Camera & Characters"
Cohesion: 0.07
Nodes (4): artPixelSize(), Engine, mulberry(), buildCharacter()

### Community 16 - "game/social.js"
Cohesion: 0.11
Nodes (54): kidName(), acceptRinger(), declineRinger(), pick(), seeded(), describeSlot(), routineSlots(), resolveDare() (+46 more)

### Community 17 - "Character Style & Palette"
Cohesion: 0.08
Nodes (33): adultSpec(), BUILDS, AVG_IN, BAND(), BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS (+25 more)

### Community 18 - "seasons.js"
Cohesion: 0.31
Nodes (15): SPORTS, applySignup(), chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry(), signupOpen() (+7 more)

### Community 19 - "3D Geometry Shapes"
Cohesion: 0.06
Nodes (12): BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Geo, IcosahedronGeometry, LatheGeometry, OctahedronGeometry (+4 more)

### Community 20 - "sprites.js"
Cohesion: 0.12
Nodes (20): body(), figureHeight(), hipRow(), portraitBox(), SPR_FOOT, SPR_H, SPR_W, SPRITE_PPM (+12 more)

### Community 21 - "Character Drawing"
Cohesion: 0.19
Nodes (28): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), quadAt() (+20 more)

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "ramp"
Cohesion: 0.21
Nodes (18): apartmentFacade(), BLOOMS, cache, cached(), doorArt(), garageFacade(), GLASS, GLASS_DARK (+10 more)

### Community 24 - "2D Projection"
Cohesion: 0.15
Nodes (29): compileNode(), apply(), bboxOf(), colCache, cross(), dot(), faceColor(), finishItem() (+21 more)

### Community 25 - "audio.js"
Cohesion: 0.26
Nodes (15): ac(), crowdCheer(), crowdLevel(), duckMusic(), noise(), NOTE(), padNote(), pluck() (+7 more)

### Community 26 - "game/school.js"
Cohesion: 0.09
Nodes (52): READING, SCIENCE, SOCIAL, SPELLING, CORE_SUBJECTS, SCHOOL_BLOCKS, TEACHERS, knowsName() (+44 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "Character Art Prompts"
Cohesion: 0.14
Nodes (17): accText(), ADULT_SHOES, bottomText(), BROW, col(), COLOR, describe(), EMBLEM (+9 more)

### Community 29 - "clamp"
Cohesion: 0.15
Nodes (38): keepInBounds(), passMate(), aimOf(), assisted(), defendWith(), dist(), laneBlocked(), launch() (+30 more)

### Community 30 - "3D Materials"
Cohesion: 0.13
Nodes (13): ClampToEdgeWrapping, DoubleSide, LinearMipmapLinearFilter, Mat, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial (+5 more)

### Community 31 - "Match Simulation"
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 32 - "h"
Cohesion: 0.21
Nodes (27): sprintTime(), sfx(), showCreator(), knowledgeRow(), btn(), clear(), h(), modal() (+19 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.26
Nodes (15): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+7 more)

### Community 35 - "game/team.js"
Cohesion: 0.09
Nodes (57): DRILLS, FIELDS, GEAR, PLAYER_TRAIN_CAP, STAT_CODES, STAT_NAMES, SUBJECT_TEACHERS, UPGRADES (+49 more)

### Community 36 - "baseball.js"
Cohesion: 0.12
Nodes (47): addOut(), addRuns(), afterPlay(), angleOf(), basePos(), batterSpot(), benchSpot(), carryBall() (+39 more)

### Community 37 - "npm Scripts"
Cohesion: 0.12
Nodes (16): scripts, art, art:png, art:prompts, build, data, dev, dist (+8 more)

### Community 38 - "steps"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, GRAPHIFY_BACKEND, GRAPHIFY_FORCE, runs-on, steps, jobs (+15 more)

### Community 39 - "Desktop Packaging Config"
Cohesion: 0.13
Nodes (15): build, appId, asarUnpack, directories, files, linux, mac, productName (+7 more)

### Community 40 - "league.test.mjs"
Cohesion: 0.13
Nodes (28): KIDS, KIDS_META, SPORT_IDS, ACHIEVEMENTS, runHeadless(), step(), addLog(), newGame() (+20 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@25.1.8, esbuild@0.24.2, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, @fontsource/pixelify-sans@^5.3.1, prettier@3.4.2, electron-builder (+5 more)

### Community 42 - "creator.js"
Cohesion: 0.11
Nodes (22): EYES, NEIGHBORHOODS, PERKS, STAT_POINTS, ACCESSORIES, ADJ, BUILDS, HATS (+14 more)

### Community 43 - "game.js"
Cohesion: 0.10
Nodes (37): LOCATIONS, roomNumber(), applyPunishment(), currentPeriod(), isGroundedHome(), CURFEW, DOW_LONG, formatTime() (+29 more)

### Community 44 - "logo.js"
Cohesion: 0.15
Nodes (20): BIG, BIG_COLS, BIG_ROWS, buildLogo(), Canvas, discMask(), drawBall(), drawBurst() (+12 more)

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
Cohesion: 0.22
Nodes (12): INK, autoWalkStep(), bindInput(), faceAndTalk(), setFocus(), updateFocus(), collide(), updateNPCs() (+4 more)

### Community 50 - "3D Object Tree"
Cohesion: 0.17
Nodes (4): Custom2D, Group, Object3D, Sprite

### Community 51 - "basketball.js"
Cohesion: 0.15
Nodes (34): ai(), carrierAI(), checkOut(), defend(), endQuarter(), flight(), handleUser(), hintFor() (+26 more)

### Community 52 - "dev/scenes.js"
Cohesion: 0.20
Nodes (9): div, eng, nk, off, q, sx, sz, tier (+1 more)

### Community 54 - "main.js"
Cohesion: 0.20
Nodes (14): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), setKnowledgeOn(), loadSettings(), saveNow() (+6 more)

### Community 55 - "patterns.js"
Cohesion: 0.18
Nodes (6): cache, DEFS, PATTERNED, patternFor(), rand(), speckle()

### Community 56 - "engine/world.js"
Cohesion: 0.33
Nodes (8): GRID, push(), unionBox(), compileWorld(), IDENT, insertByDepth(), nodeMatrix(), sortItems()

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 61 - "settings.js"
Cohesion: 0.50
Nodes (7): saveToStorage(), serialize(), getMusicVolume(), getVolume(), setMusicVolume(), setVolume(), settingsTab()

### Community 62 - "pix.js"
Cohesion: 0.22
Nodes (17): blobPath(), hexMix(), LEAF, paintItem(), BLOOMS, bushArt(), cache, cached() (+9 more)

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 70 - "football.js"
Cohesion: 0.20
Nodes (33): dirOf(), go(), other(), afterScore(), ai(), backOf(), canHandOff(), canThrow() (+25 more)

### Community 72 - "money.js"
Cohesion: 0.29
Nodes (12): jobReady(), jobUnlocked(), callCheck(), hasNumber(), handle, contactsTab(), backpackApp(), bankApp() (+4 more)

### Community 73 - "state.js"
Cohesion: 0.14
Nodes (26): GEAR_IDS, PLAYER_BASE_STAT, STAT_MAX, UPGRADE_IDS, deleteSlot(), deserialize(), freeSlot(), gearBoost() (+18 more)

### Community 74 - "data/world.js"
Cohesion: 0.12
Nodes (27): ADULTS, classFor(), HOOD_BY_NAME, PAIR_A, PAIR_B, parseSpot(), PLAYER_LUNCH, POSITIONS (+19 more)

### Community 75 - "jerseyPreview"
Cohesion: 0.80
Nodes (4): jerseyPreview(), light(), shade(), shirt()

### Community 76 - "core.js"
Cohesion: 0.11
Nodes (17): FIELD_SIZE, fieldScale(), fieldSizes(), scaleOf(), TUNED, baseballRules, basketballRules, carry() (+9 more)

### Community 77 - "livePlay.js"
Cohesion: 0.15
Nodes (21): mvpOf(), resultOf(), inputMode(), SPRINT_PUSH, playLive(), end(), openHowTo(), openPause() (+13 more)

### Community 78 - "phone/home.js"
Cohesion: 0.22
Nodes (12): appGlyph(), BG, GLYPHS, iconBackground(), ALIASES, APP_BY_ID, APPS, DOCK (+4 more)

### Community 79 - "e2e-sports.mjs"
Cohesion: 0.39
Nodes (10): check(), errors, giveBall(), keyboard(), leave(), pad(), root, start() (+2 more)

### Community 80 - "hexRgb"
Cohesion: 0.32
Nodes (7): chalkCircle(), DARK, lawnTile(), LIGHT, rng(), rgb(), hexRgb()

## Knowledge Gaps
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `clamp()` connect `clamp` to `Locations & Scenes`, `game/team.js`, `baseball.js`, `football.js`, `game/league.js`, `places.js`, `core.js`, `phone/team.js`, `game/social.js`, `basketball.js`, `game/school.js`, `Match Simulation`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `World Builder & Props` be split into smaller, more focused modules?**
  _Cohesion score 0.0855614973262032 - nodes in this community are weakly interconnected._
- **Why does `esbuild` connect `Dev Dependencies` to `Build Scripts & Browser Tests`, `Package Info & Steam`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `Furniture & Objects` be split into smaller, more focused modules?**
  _Cohesion score 0.06892230576441102 - nodes in this community are weakly interconnected._
- **Why does `mulberry32()` connect `Locations & Scenes` to `match.js`, `Furniture & Objects`, `Fields & Arenas`, `creator.js`, `core.js`, `3D Engine & Rendering`, `Canvas Textures`, `game/social.js`, `ramp`, `pix.js`, `Match Simulation`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `Pix` be split into smaller, more focused modules?**
  _Cohesion score 0.08734693877551021 - nodes in this community are weakly interconnected._
- **Should `game/league.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._