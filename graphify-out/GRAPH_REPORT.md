# Graph Report - Neighborhood_Heroes  (2026-12-06)

## Corpus Check
- 130 files · ~549,852 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1602 nodes · 5730 edges · 68 communities (58 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 117 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c8f33d5a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- match.js
- rivalry.js
- Locations & Scenes
- $
- World Builder & Props
- Furniture & Objects
- phone/social.js
- game/league.js
- Fields & Arenas
- Jobs & Economy
- Web Deploy Workflow
- Game Loop & Achievements
- Build Scripts & Browser Tests
- 3D Engine & Rendering
- Clock, Days & Season
- Engine, Camera & Characters
- Friendships & Dialogue
- Character Style & Palette
- seasons.js
- 3D Geometry Shapes
- Character Sprites
- Character Drawing
- Kid Generator Tools
- league.test.mjs
- 2D Projection
- audio.js
- Classroom & Notes
- Desktop Build Workflow
- Character Art Prompts
- Daily Routines
- 3D Materials
- Match Simulation
- sfx
- Match Play-by-Play
- game/school.js
- game/team.js
- Phone Home Screen
- npm Scripts
- steps
- Desktop Packaging Config
- state.js
- Dev Dependencies
- creator.js
- time.js
- Logo
- Canvas Textures
- Vector Math
- Package Info & Steam
- Electron Desktop Shell
- Movement & Input Loop
- 3D Object Tree
- turning.js
- game.js
- Colors
- main.js
- Surface Patterns
- engine.js
- BufferAttribute
- Euler
- BufferGeometry
- @eslint/js
- paint.js
- InstancedMesh
- .prettierrc.json
- Quaternion
- Shape
- manifest.json
- CanvasTexture

## God Nodes (most connected - your core abstractions)
1. `h()` - 93 edges
2. `dayInfo()` - 80 edges
3. `$` - 69 edges
4. `sfx()` - 67 edges
5. `toast()` - 64 edges
6. `modal()` - 64 edges
7. `btn()` - 49 edges
8. `mulberry32()` - 41 edges
9. `Game` - 41 edges
10. `Engine` - 41 edges

## Surprising Connections (you probably didn't know these)
- `kidDetail()` --calls--> `lookSpec()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `kidDetail()` --calls--> `renderCharacter()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `frameImage()` --calls--> `renderCharacter()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js
- `specForLook()` --calls--> `adultSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/adults.js
- `specForLook()` --calls--> `kidSpec()`  [EXTRACTED]
  src/world2d/sprites.js → art/charstyle/figure.js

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

## Communities (68 total, 10 thin omitted)

### Community 0 - "match.js"
Cohesion: 0.20
Nodes (23): kitBottoms(), matchSide(), playerForfeitReason(), recordResult(), simCrestCup(), simGame(), simOtherGames(), teamColors() (+15 more)

### Community 1 - "rivalry.js"
Cohesion: 0.13
Nodes (30): PRIZES, rosterOf(), standings(), teamOverall(), weekGames(), eventCredits(), LEADER_AWARDS, leagueLeaders() (+22 more)

### Community 2 - "Locations & Scenes"
Cohesion: 0.21
Nodes (38): hashString(), mulberry32(), addAdults(), buildLocation(), specFor(), TORUS, finishArea(), makeArea() (+30 more)

### Community 3 - "$"
Cohesion: 0.27
Nodes (8): exitClass(), $, append(), ask(), clear(), closeAllModals(), modalStack, closeTalk()

### Community 4 - "World Builder & Props"
Cohesion: 0.06
Nodes (23): BOX, CAPSULE, CYL, CYL6, GABLE, HAIR_ACCENT, HALF_TORUS, RBOX (+15 more)

### Community 5 - "Furniture & Objects"
Cohesion: 0.07
Nodes (46): CONE, matFor(), PRISM, shade(), SPHERE_LO, armchair(), beanbag(), bulletinBoard() (+38 more)

### Community 6 - "phone/social.js"
Cohesion: 0.29
Nodes (15): KID_BY_ID, JOBS, describeSlot(), sharedClasses(), callCheck(), friendshipLabel(), hasNumber(), contactsTab() (+7 more)

### Community 7 - "game/league.js"
Cohesion: 0.13
Nodes (22): KIDS_META, aiRecruit(), announcerTier(), buildSchedule(), endSeason(), ensureSeason(), EXTRA_JR_TEAMS, finalizeSchedule() (+14 more)

### Community 8 - "Fields & Arenas"
Cohesion: 0.13
Nodes (35): addPickups(), startMowing(), startPaperRoute(), buildArena(), canopy(), crowd(), lightTower(), MAXED (+27 more)

### Community 9 - "Jobs & Economy"
Cohesion: 0.09
Nodes (50): FIELDS, ASK_BIG_MAX, ASK_MAX, ASK_REASON_MIN, askChance(), askQuestions(), buy(), CHORES (+42 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.09
Nodes (5): closeTopModal(), Game, tagFor(), Hud, inputMode()

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (20): H, list, m, root, W, zip, dev, fontCss() (+12 more)

### Community 13 - "3D Engine & Rendering"
Cohesion: 0.18
Nodes (22): facePath(), forCells(), INK, nameplateCanvas(), coversItem(), drawAttached(), drawGrass(), drawMarker() (+14 more)

### Community 14 - "Clock, Days & Season"
Cohesion: 0.32
Nodes (17): advance(), newSchoolYear(), nextGameInfo(), skipDay(), skipToNextGame(), skipToNextYear(), sleep(), upcomingEvents() (+9 more)

### Community 15 - "Engine, Camera & Characters"
Cohesion: 0.08
Nodes (4): Engine, bindInput(), mulberry(), buildCharacter()

### Community 16 - "Friendships & Dialogue"
Cohesion: 0.08
Nodes (60): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, kidName(), ITEMS, askParents(), mowJobs() (+52 more)

### Community 17 - "Character Style & Palette"
Cohesion: 0.09
Nodes (27): BUILDS, AVG_IN, BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS, EMBLEM_BY_LIKE, FACE_BY_PERSONALITY (+19 more)

### Community 18 - "seasons.js"
Cohesion: 0.29
Nodes (16): SPORTS, restartSeasonLeague(), applySignup(), chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry() (+8 more)

### Community 19 - "3D Geometry Shapes"
Cohesion: 0.06
Nodes (12): BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Geo, IcosahedronGeometry, LatheGeometry, OctahedronGeometry (+4 more)

### Community 20 - "Character Sprites"
Cohesion: 0.10
Nodes (22): ADULT_CAST, adultSpec(), manifest, root, BAND(), kidSpec(), lookSpec(), pick() (+14 more)

### Community 21 - "Character Drawing"
Cohesion: 0.19
Nodes (28): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), renderCharacter() (+20 more)

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "league.test.mjs"
Cohesion: 0.36
Nodes (6): SPORT_IDS, finishPractice(), newGame(), serialize(), applyPractice(), opts()

### Community 24 - "2D Projection"
Cohesion: 0.14
Nodes (28): apply(), bboxOf(), colCache, cross(), dot(), faceColor(), finishItem(), geoMatrix() (+20 more)

### Community 25 - "audio.js"
Cohesion: 0.12
Nodes (35): ac(), crowdCheer(), crowdLevel(), duckMusic(), getMusicVolume(), getVolume(), noise(), NOTE() (+27 more)

### Community 26 - "Classroom & Notes"
Cohesion: 0.14
Nodes (32): TEACHERS, knowsName(), roundRobin(), seeded(), shuffle(), addPrep(), COLS, dareOffer() (+24 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "Character Art Prompts"
Cohesion: 0.14
Nodes (17): accText(), ADULT_SHOES, bottomText(), BROW, col(), COLOR, describe(), EMBLEM (+9 more)

### Community 29 - "Daily Routines"
Cohesion: 0.11
Nodes (31): ADULTS, classFor(), GEAR_IDS, HOOD_BY_NAME, PAIR_A, PAIR_B, parseSpot(), PLAYER_LUNCH (+23 more)

### Community 30 - "3D Materials"
Cohesion: 0.13
Nodes (13): ClampToEdgeWrapping, DoubleSide, LinearMipmapLinearFilter, Mat, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial (+5 more)

### Community 31 - "Match Simulation"
Cohesion: 0.32
Nodes (19): clamp(), advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football() (+11 more)

### Community 32 - "sfx"
Cohesion: 0.20
Nodes (19): quizHints(), quizSeconds(), minigameResult(), parseHook(), sfx(), runQuiz(), modal(), handle (+11 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "game/school.js"
Cohesion: 0.12
Nodes (30): READING, SCIENCE, SOCIAL, SPELLING, CORE_SUBJECTS, roomNumber(), applyPunishment(), askPrincipal() (+22 more)

### Community 35 - "game/team.js"
Cohesion: 0.06
Nodes (107): shortName(), DRILLS, GEAR, PLAYER_TRAIN_CAP, POSITIONS, STAT_CODES, STAT_NAMES, UPGRADES (+99 more)

### Community 36 - "Phone Home Screen"
Cohesion: 0.22
Nodes (12): appGlyph(), BG, GLYPHS, iconBackground(), ALIASES, APP_BY_ID, APPS, DOCK (+4 more)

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
Nodes (21): PLAYER_BASE_STAT, STAT_MAX, deleteSlot(), deserialize(), freeSlot(), gearBoost(), listSlots(), loadFromStorage() (+13 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.13
Nodes (15): devDependencies, electron-builder@25.1.8, esbuild@0.24.2, eslint@9.14.0, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, http-server@14.1.1, prettier@3.4.2 (+7 more)

### Community 42 - "creator.js"
Cohesion: 0.12
Nodes (19): NEIGHBORHOODS, PERKS, STAT_POINTS, ACCESSORIES, ADJ, BUILDS, HATS, NOUN (+11 more)

### Community 43 - "time.js"
Cohesion: 0.13
Nodes (22): LOCATIONS, SCHOOL_BLOCKS, isGroundedHome(), CURFEW, DAY_START, DOW_LONG, formatTime(), MONTHS (+14 more)

### Community 44 - "Logo"
Cohesion: 0.35
Nodes (13): ARC, arcAngle(), arcPt(), arcText(), buildLogo(), burst(), defs(), el() (+5 more)

### Community 45 - "Canvas Textures"
Cohesion: 0.27
Nodes (10): cache, canvas(), chainTexture(), finish(), netTexture(), PAINTERS, softDot(), subjectPoster() (+2 more)

### Community 47 - "Package Info & Steam"
Cohesion: 0.17
Nodes (12): author, description, license, main, name, optionalDependencies, steamworks.js@0.4.0, private (+4 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 49 - "Movement & Input Loop"
Cohesion: 0.27
Nodes (7): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), updateNPCs(), updatePlayer()

### Community 50 - "3D Object Tree"
Cohesion: 0.17
Nodes (4): Custom2D, Group, Object3D, Sprite

### Community 51 - "turning.js"
Cohesion: 0.50
Nodes (3): NODE_KEYS, SIDE_FLIP, turnAround()

### Community 52 - "game.js"
Cohesion: 0.13
Nodes (15): KIDS, div, eng, nk, off, q, sx, sz (+7 more)

### Community 54 - "main.js"
Cohesion: 0.19
Nodes (17): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), setKnowledgeOn(), saveToStorage(), loadSettings() (+9 more)

### Community 55 - "Surface Patterns"
Cohesion: 0.33
Nodes (4): cache, DEFS, PATTERNED, patternFor()

### Community 56 - "engine.js"
Cohesion: 0.33
Nodes (10): compileNode(), GRID, push(), unionBox(), compileWorld(), updateAreas(), insertByDepth(), mul() (+2 more)

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 62 - "paint.js"
Cohesion: 0.60
Nodes (4): blobPath(), hexMix(), LEAF, paintItem()

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

## Knowledge Gaps
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `esbuild` connect `Dev Dependencies` to `Build Scripts & Browser Tests`, `Package Info & Steam`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `rivalry.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1319073083778966 - nodes in this community are weakly interconnected._
- **Why does `Engine` connect `Engine, Camera & Characters` to `Movement & Input Loop`, `game.js`, `main.js`, `engine.js`, `2D Projection`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `World Builder & Props` be split into smaller, more focused modules?**
  _Cohesion score 0.06448202959830866 - nodes in this community are weakly interconnected._
- **Why does `KIDS` connect `game.js` to `match.js`, `rivalry.js`, `game/school.js`, `Locations & Scenes`, `Phone Home Screen`, `phone/social.js`, `game/league.js`, `state.js`, `Jobs & Economy`, `Friendships & Dialogue`, `seasons.js`, `Character Sprites`, `league.test.mjs`, `Character Art Prompts`, `Daily Routines`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `Furniture & Objects` be split into smaller, more focused modules?**
  _Cohesion score 0.06545879602571596 - nodes in this community are weakly interconnected._
- **Should `game/league.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13405797101449277 - nodes in this community are weakly interconnected._