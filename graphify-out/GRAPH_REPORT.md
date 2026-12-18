# Graph Report - Neighborhood_Heroes  (2026-12-18)

## Corpus Check
- 148 files · ~603,897 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1958 nodes · 7168 edges · 76 communities (63 shown, 13 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 218 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `03f04028`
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
- adults.js
- 3D Materials
- Match Simulation
- h
- Match Play-by-Play
- ui/input.js
- game/team.js
- clamp
- npm Scripts
- steps
- Desktop Packaging Config
- state.js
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
- turning.js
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
- mixRgb
- InstancedMesh
- .prettierrc.json
- Quaternion
- Shape
- manifest.json
- CanvasTexture
- Raster
- props/nature.js
- renders.js
- phone/social.js
- title.js
- routines.js
- jerseyPreview

## God Nodes (most connected - your core abstractions)
1. `h()` - 95 edges
2. `dayInfo()` - 80 edges
3. `$` - 73 edges
4. `sfx()` - 72 edges
5. `modal()` - 69 edges
6. `toast()` - 64 edges
7. `clamp()` - 61 edges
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
- `sidesFor()` --calls--> `matchSide()`  [EXTRACTED]
  tests/play.test.mjs → src/game/league.js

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

## Communities (76 total, 13 thin omitted)

### Community 0 - "match.js"
Cohesion: 0.19
Nodes (23): gameSeed(), kitBottoms(), matchSide(), playerForfeitReason(), recordResult(), simGame(), simOtherGames(), teamColors() (+15 more)

### Community 1 - "phone/league.js"
Cohesion: 0.22
Nodes (19): rosterOf(), standings(), teamOverall(), weekGames(), LEADER_AWARDS, leagueLeaders(), MVP_WEIGHTS, mvpScore() (+11 more)

### Community 2 - "Locations & Scenes"
Cohesion: 0.23
Nodes (33): hashString(), mulberry32(), addAdults(), buildLocation(), specFor(), PRISM, TORUS, finishArea() (+25 more)

### Community 3 - "character.js"
Cohesion: 0.18
Nodes (42): backpack(), braid(), buns(), c0(), cape(), curlTexture(), curlTop(), drawFrontBack() (+34 more)

### Community 4 - "World Builder & Props"
Cohesion: 0.08
Nodes (20): BOX, CAPSULE, CONE, CYL, CYL6, GABLE, HAIR_ACCENT, HALF_TORUS (+12 more)

### Community 5 - "Furniture & Objects"
Cohesion: 0.09
Nodes (40): shade(), armchair(), beanbag(), bulletinBoard(), chair(), computerDesk(), _eu, fileCabinet() (+32 more)

### Community 6 - "Pix"
Cohesion: 0.09
Nodes (30): canSpell(), drawText(), G, glyph(), pixelSign(), textWidth(), wrap(), darkOf() (+22 more)

### Community 7 - "game/league.js"
Cohesion: 0.09
Nodes (53): PRIZES, advance(), GAME_TIME, newSchoolYear(), nextGameInfo(), restartSeasonLeague(), skipDay(), skipToNextGame() (+45 more)

### Community 8 - "Fields & Arenas"
Cohesion: 0.14
Nodes (34): addPickups(), buildArena(), canopy(), crowd(), lightTower(), MAXED, resample(), ribbon() (+26 more)

### Community 9 - "places.js"
Cohesion: 0.10
Nodes (29): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, JOBS, ASK_COOLDOWN, ASK_MAX, ASK_MIN (+21 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.10
Nodes (7): markAbsent(), exitClass(), toast(), Game, tagFor(), handleSpot(), openAdult()

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (20): H, list, m, root, W, zip, dev, fontCss() (+12 more)

### Community 13 - "3D Engine & Rendering"
Cohesion: 0.20
Nodes (22): facePath(), forCells(), nameplateCanvas(), coversItem(), drawAttached(), drawBackdrop(), drawGrass(), drawMarker() (+14 more)

### Community 14 - "phone/team.js"
Cohesion: 0.12
Nodes (45): KIDS_META, POSITIONS, STAT_CODES, busted(), ringerCheck(), recruitState(), getKid(), heightOf() (+37 more)

### Community 15 - "Engine, Camera & Characters"
Cohesion: 0.09
Nodes (4): Engine, mulberry(), updateAreas(), buildCharacter()

### Community 16 - "game/social.js"
Cohesion: 0.12
Nodes (50): kidName(), acceptRinger(), declineRinger(), pick(), seeded(), describeSlot(), routineSlots(), noteBusted() (+42 more)

### Community 17 - "Character Style & Palette"
Cohesion: 0.09
Nodes (24): AVG_IN, BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS, EMBLEM_BY_LIKE, FACE_BY_PERSONALITY, LOOK_BOTTOM (+16 more)

### Community 18 - "seasons.js"
Cohesion: 0.35
Nodes (12): chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry(), signupOpen(), sportsThisYear(), isRegistered() (+4 more)

### Community 19 - "3D Geometry Shapes"
Cohesion: 0.06
Nodes (12): BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Geo, IcosahedronGeometry, LatheGeometry, OctahedronGeometry (+4 more)

### Community 20 - "sprites.js"
Cohesion: 0.12
Nodes (21): body(), figureHeight(), hipRow(), portraitBox(), SPR_FOOT, SPR_H, SPR_W, SPRITE_PPM (+13 more)

### Community 21 - "Character Drawing"
Cohesion: 0.20
Nodes (27): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), renderCharacter() (+19 more)

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "ramp"
Cohesion: 0.17
Nodes (23): apartmentFacade(), BLOOMS, cache, cached(), doorArt(), garageFacade(), GLASS, GLASS_DARK (+15 more)

### Community 24 - "2D Projection"
Cohesion: 0.17
Nodes (27): compileNode(), apply(), bboxOf(), colCache, cross(), dot(), faceColor(), finishItem() (+19 more)

### Community 25 - "audio.js"
Cohesion: 0.28
Nodes (14): ac(), crowdCheer(), crowdLevel(), noise(), NOTE(), padNote(), pluck(), PROGS (+6 more)

### Community 26 - "game/school.js"
Cohesion: 0.08
Nodes (53): READING, SCIENCE, SOCIAL, SPELLING, CORE_SUBJECTS, roomNumber(), SCHOOL_BLOCKS, TEACHERS (+45 more)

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
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 32 - "h"
Cohesion: 0.16
Nodes (38): earn(), finishMowing(), lemonadeBuyChance(), lemonadeTaste(), lemonadeTraffic(), sellCup(), resultOf(), addLog() (+30 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.28
Nodes (14): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+6 more)

### Community 35 - "game/team.js"
Cohesion: 0.07
Nodes (70): ADULTS, classFor(), DRILLS, FIELDS, GEAR_IDS, HOOD_BY_NAME, ITEMS, PAIR_A (+62 more)

### Community 36 - "clamp"
Cohesion: 0.06
Nodes (136): addOut(), addRuns(), afterPlay(), angleOf(), baseballRules, basePos(), batterSpot(), benchSpot() (+128 more)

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
Cohesion: 0.10
Nodes (36): GEAR, SPORT_IDS, UPGRADE_IDS, eventCredits(), recordGameStats(), runHeadless(), step(), deleteSlot() (+28 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.15
Nodes (13): devDependencies, electron-builder@25.1.8, esbuild@0.24.2, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, @fontsource/pixelify-sans@^5.3.1, prettier@3.4.2, electron-builder (+5 more)

### Community 42 - "creator.js"
Cohesion: 0.10
Nodes (23): NEIGHBORHOODS, PERKS, PLAYER_BASE_STAT, SPORTS, STAT_MAX, STAT_POINTS, ACCESSORIES, ADJ (+15 more)

### Community 43 - "game.js"
Cohesion: 0.07
Nodes (57): LOCATIONS, checkAchievements(), weatherFor(), HILLTOP_TEAM, applyPunishment(), currentPeriod(), isGroundedHome(), CURFEW (+49 more)

### Community 44 - "logo.js"
Cohesion: 0.15
Nodes (20): BIG, BIG_COLS, BIG_ROWS, buildLogo(), Canvas, discMask(), drawBall(), drawBurst() (+12 more)

### Community 45 - "Canvas Textures"
Cohesion: 0.19
Nodes (15): classroom(), LOCKER_BLUE, SLOT, cache, canvas(), chainTexture(), chalkboardTexture(), finish() (+7 more)

### Community 47 - "Package Info & Steam"
Cohesion: 0.12
Nodes (16): author, description, eslint@9.14.0, http-server@14.1.1, license, main, name, optionalDependencies (+8 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 49 - "Movement & Input Loop"
Cohesion: 0.15
Nodes (13): artPixelSize(), INK, autoWalkStep(), bindInput(), faceAndTalk(), setFocus(), updateFocus(), collide() (+5 more)

### Community 50 - "3D Object Tree"
Cohesion: 0.17
Nodes (4): Custom2D, Group, Object3D, Sprite

### Community 52 - "dev/scenes.js"
Cohesion: 0.20
Nodes (9): div, eng, nk, off, q, sx, sz, tier (+1 more)

### Community 54 - "main.js"
Cohesion: 0.20
Nodes (15): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), saveToStorage(), loadSettings(), saveNow() (+7 more)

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
Cohesion: 0.46
Nodes (7): getMusicVolume(), getVolume(), setMusicVolume(), setVolume(), touchPref(), settingsTab(), knowledgeBox()

### Community 62 - "mixRgb"
Cohesion: 0.15
Nodes (25): blobPath(), hexMix(), LEAF, paintItem(), chalkCircle(), DARK, lawnTile(), LIGHT (+17 more)

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 70 - "props/nature.js"
Cohesion: 0.25
Nodes (3): fenceArt(), fence(), wind

### Community 72 - "phone/social.js"
Cohesion: 0.17
Nodes (28): KID_BY_ID, KIDS, shortName(), ACHIEVEMENTS, jobReady(), jobUnlocked(), knowsName(), sectionOf() (+20 more)

### Community 73 - "title.js"
Cohesion: 0.35
Nodes (13): setKnowledgeOn(), freeSlot(), listSlots(), knowledgeRow(), loadScreen(), pixelCloud(), showTitle(), slotPicker() (+5 more)

### Community 74 - "routines.js"
Cohesion: 0.35
Nodes (12): parseSpot(), atHilltop(), evening(), kidClass(), kidHood(), PUBLIC, schoolKind(), schoolLocFor() (+4 more)

### Community 75 - "jerseyPreview"
Cohesion: 0.80
Nodes (4): jerseyPreview(), light(), shade(), shirt()

## Knowledge Gaps
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `clamp()` connect `clamp` to `h`, `Locations & Scenes`, `game/team.js`, `game/league.js`, `places.js`, `phone/team.js`, `game/social.js`, `game/school.js`, `Match Simulation`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **Should `World Builder & Props` be split into smaller, more focused modules?**
  _Cohesion score 0.08143939393939394 - nodes in this community are weakly interconnected._
- **Why does `esbuild` connect `Dev Dependencies` to `Build Scripts & Browser Tests`, `Package Info & Steam`?**
  _High betweenness centrality (0.080) - this node is a cross-community bridge._
- **Should `Furniture & Objects` be split into smaller, more focused modules?**
  _Cohesion score 0.08973172987974098 - nodes in this community are weakly interconnected._
- **Why does `Engine` connect `Engine, Camera & Characters` to `World Builder & Props`, `Movement & Input Loop`, `dev/scenes.js`, `main.js`, `2D Projection`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `Pix` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `game/league.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09468147282291058 - nodes in this community are weakly interconnected._