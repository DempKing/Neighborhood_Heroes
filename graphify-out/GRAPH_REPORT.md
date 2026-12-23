# Graph Report - Neighborhood_Heroes  (2026-12-23)

## Corpus Check
- 147 files · ~596,131 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1787 nodes · 6797 edges · 54 communities (50 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 137 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5b015682`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- kidModel.js
- rivalry.js
- mulberry32
- shade
- three
- build.js
- Engine
- game/league.js
- sky.js
- h
- Web Deploy Workflow
- Game Loop & Achievements
- Build Scripts & Browser Tests
- engine.js
- game/team.js
- world.test.mjs
- game/social.js
- figure.js
- dayInfo
- .tick
- nature.js
- .loadWorld
- Kid Generator Tools
- ._snapCamera
- houses.js
- audio.js
- game/school.js
- Desktop Build Workflow
- Match Simulation
- Match Play-by-Play
- ui/input.js
- field.js
- clamp
- npm Scripts
- steps
- Desktop Packaging Config
- world.js
- Dev Dependencies
- creator.js
- logo.js
- Package Info & Steam
- Electron Desktop Shell
- main.js
- @eslint/js
- settings.js
- .prettierrc.json
- manifest.json
- renders.js
- phone/social.js
- title.js
- routines.js
- Builder
- livePlay.js
- phone/home.js

## God Nodes (most connected - your core abstractions)
1. `h()` - 100 edges
2. `dayInfo()` - 80 edges
3. `$` - 75 edges
4. `sfx()` - 72 edges
5. `modal()` - 70 edges
6. `clamp()` - 65 edges
7. `toast()` - 64 edges
8. `shade()` - 64 edges
9. `btn()` - 51 edges
10. `mulberry32()` - 49 edges

## Surprising Connections (you probably didn't know these)
- `specForLook()` --calls--> `adultSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/adults.js
- `specForLook()` --calls--> `kidSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/figure.js
- `kidDetail()` --calls--> `lookSpec()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `specForLook()` --calls--> `lookSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/figure.js
- `fieldFor()` --calls--> `fieldSizes()`  [EXTRACTED]
  tests/play.test.mjs → src/data/fieldSizes.js

## Import Cycles
- 2-file cycle: `src/ui/game.js -> src/ui/match.js -> src/ui/game.js`
- 2-file cycle: `src/ui/game.js -> src/ui/game/schoolday.js -> src/ui/game.js`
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

## Communities (54 total, 4 thin omitted)

### Community 0 - "kidModel.js"
Cohesion: 0.06
Nodes (58): BROW_DARK, HALF_TORUS, mix(), ARC, BROWS, cache, FACE, faceFor() (+50 more)

### Community 1 - "rivalry.js"
Cohesion: 0.15
Nodes (27): rosterOf(), standings(), teamOverall(), weekGames(), eventCredits(), LEADER_AWARDS, leagueLeaders(), MVP_WEIGHTS (+19 more)

### Community 2 - "mulberry32"
Cohesion: 0.19
Nodes (40): hashString(), mulberry32(), venue(), addAdults(), buildLocation(), specFor(), PRISM, TORUS (+32 more)

### Community 3 - "shade"
Cohesion: 0.07
Nodes (52): CONE, shade(), SPHERE_LO, armchair(), beanbag(), bed(), bulletinBoard(), chair() (+44 more)

### Community 4 - "three"
Cohesion: 0.07
Nodes (36): three, pictureMaterial(), Character, pal(), printTexture(), specForLook(), cache, cutDepth (+28 more)

### Community 5 - "build.js"
Cohesion: 0.06
Nodes (28): BOX, CAPSULE, clamp255(), col, CYL, CYL6, e3, GABLE (+20 more)

### Community 7 - "game/league.js"
Cohesion: 0.10
Nodes (50): aiRecruit(), announcerTier(), buildSchedule(), busted(), ensureSeason(), EXTRA_JR_TEAMS, finalizeSchedule(), forfeitResult() (+42 more)

### Community 8 - "sky.js"
Cohesion: 0.17
Nodes (9): A, B, background(), clouds(), DAY, dayAt(), lerpC(), ridge() (+1 more)

### Community 9 - "h"
Cohesion: 0.09
Nodes (65): JOBS, ASK_COOLDOWN, ASK_MAX, ASK_MIN, buy(), CHORES, CHORES_PER_DAY, choresLeft() (+57 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.07
Nodes (28): roomNumber(), checkAchievements(), applyPunishment(), currentPeriod(), markAbsent(), markTardy(), playerClass(), teacherInfo() (+20 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (32): H, list, m, root, W, zip, dev, fontCss() (+24 more)

### Community 13 - "engine.js"
Cohesion: 0.16
Nodes (11): nameplate(), roundRect(), sprite(), has(), updateAreas(), dropTag(), bindInput(), moveRing() (+3 more)

### Community 14 - "game/team.js"
Cohesion: 0.08
Nodes (69): DRILLS, PLAYER_TRAIN_CAP, STAT_CODES, STAT_NAMES, UPGRADES, kitBottoms(), getKid(), hasItem() (+61 more)

### Community 15 - "world.test.mjs"
Cohesion: 0.36
Nodes (13): addLog(), finishTalk(), talkDone(), talkReady(), talkRetryDay(), TALKS, talks(), talkText() (+5 more)

### Community 16 - "game/social.js"
Cohesion: 0.11
Nodes (54): ITEMS, askParents(), mowJobs(), acceptRinger(), declineRinger(), pick(), seeded(), describeSlot() (+46 more)

### Community 17 - "figure.js"
Cohesion: 0.05
Nodes (81): ADULT_CAST, adultSpec(), BUILDS, manifest, root, AVG_IN, BAND(), BAND_HEADS (+73 more)

### Community 18 - "dayInfo"
Cohesion: 0.11
Nodes (44): SPORTS, advance(), GAME_TIME, newSchoolYear(), nextGameInfo(), restartSeasonLeague(), skipDay(), skipToNextGame() (+36 more)

### Community 19 - ".tick"
Cohesion: 0.24
Nodes (9): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), turnTo(), updateNPCs(), updatePlayer() (+1 more)

### Community 20 - "nature.js"
Cohesion: 0.22
Nodes (12): bush(), clump(), CLUMPS, CONE_SOFT, fence(), flowers(), LEAF, PETALS (+4 more)

### Community 21 - ".loadWorld"
Cohesion: 0.22
Nodes (3): disposeTree(), mulberry(), buildCharacter()

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 24 - "houses.js"
Cohesion: 0.52
Nodes (6): apartment(), frontDoor(), gableRoof(), house(), sideRoof(), windowOn()

### Community 25 - "audio.js"
Cohesion: 0.28
Nodes (14): ac(), crowdCheer(), crowdLevel(), noise(), NOTE(), padNote(), pluck(), PROGS (+6 more)

### Community 26 - "game/school.js"
Cohesion: 0.07
Nodes (54): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, READING, SCIENCE, SOCIAL, SPELLING (+46 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 31 - "Match Simulation"
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.30
Nodes (13): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+5 more)

### Community 35 - "field.js"
Cohesion: 0.17
Nodes (27): buyGear(), concessionTier(), demand(), facilityScore(), fieldPreview(), fieldUnlocked(), gearBoostText(), gearName() (+19 more)

### Community 36 - "clamp"
Cohesion: 0.05
Nodes (160): addOut(), addRuns(), afterPlay(), angleOf(), baseballRules, basePos(), batterSpot(), benchSpot() (+152 more)

### Community 37 - "npm Scripts"
Cohesion: 0.12
Nodes (16): scripts, art, art:png, art:prompts, build, data, dev, dist (+8 more)

### Community 38 - "steps"
Cohesion: 0.08
Nodes (23): concurrency, cancel-in-progress, group, GRAPHIFY_BACKEND, GRAPHIFY_FORCE, runs-on, steps, jobs (+15 more)

### Community 39 - "Desktop Packaging Config"
Cohesion: 0.13
Nodes (15): build, appId, asarUnpack, directories, files, linux, mac, productName (+7 more)

### Community 40 - "world.js"
Cohesion: 0.08
Nodes (38): ADULTS, FIELDS, GEAR, GEAR_IDS, PAIR_A, PAIR_B, PLAYER_LUNCH, POSITIONS (+30 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.12
Nodes (16): devDependencies, esbuild@0.24.2, eslint@9.14.0, @fontsource/fredoka@^5.3.1, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, http-server@14.1.1, prettier@3.4.2 (+8 more)

### Community 42 - "creator.js"
Cohesion: 0.10
Nodes (23): NEIGHBORHOODS, PERKS, PLAYER_BASE_STAT, STAT_MAX, STAT_POINTS, ACCESSORIES, ADJ, BUILDS (+15 more)

### Community 44 - "logo.js"
Cohesion: 0.56
Nodes (8): basketball(), buildLogo(), el(), gradient(), placed(), shine(), soccerBall(), word()

### Community 47 - "Package Info & Steam"
Cohesion: 0.14
Nodes (14): author, description, electron-builder@25.1.8, license, main, name, optionalDependencies, steamworks.js@0.4.0 (+6 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 54 - "main.js"
Cohesion: 0.21
Nodes (14): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), loadSlot(), saveToStorage(), slotKey() (+6 more)

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 61 - "settings.js"
Cohesion: 0.42
Nodes (8): getMusicVolume(), getVolume(), setMusicVolume(), setVolume(), setTouchPref(), touchPref(), settingsTab(), knowledgeBox()

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 72 - "phone/social.js"
Cohesion: 0.17
Nodes (27): KID_BY_ID, kidName(), KIDS, KIDS_META, shortName(), ACHIEVEMENTS, jobReady(), jobUnlocked() (+19 more)

### Community 73 - "title.js"
Cohesion: 0.32
Nodes (15): setKnowledgeOn(), deleteSlot(), freeSlot(), listSlots(), loadFromStorage(), knowledgeRow(), loadScreen(), showTitle() (+7 more)

### Community 74 - "routines.js"
Cohesion: 0.15
Nodes (25): classFor(), HOOD_BY_NAME, LOCATIONS, parseSpot(), sectionSubjects(), atHilltop(), evening(), kidClass() (+17 more)

### Community 76 - "Builder"
Cohesion: 0.10
Nodes (42): FIELD_SIZE, fieldScale(), fieldSizes(), scaleOf(), TUNED, addPickups(), buildArena(), canopy() (+34 more)

### Community 77 - "livePlay.js"
Cohesion: 0.06
Nodes (39): div, eng, nk, off, q, sx, sz, tier (+31 more)

### Community 78 - "phone/home.js"
Cohesion: 0.21
Nodes (11): appGlyph(), BG, GLYPHS, iconBackground(), ALIASES, APP_BY_ID, APPS, DOCK (+3 more)

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `three` to `kidModel.js`, `Match Play-by-Play`, `mulberry32`, `shade`, `build.js`, `game/league.js`, `sky.js`, `Dev Dependencies`, `h`, `Game Loop & Achievements`, `Builder`, `livePlay.js`, `engine.js`, `Package Info & Steam`, `nature.js`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Should `kidModel.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06398730830248546 - nodes in this community are weakly interconnected._
- **Why does `clamp()` connect `clamp` to `mulberry32`, `field.js`, `game/league.js`, `h`, `game/team.js`, `game/social.js`, `dayInfo`, `game/school.js`, `Match Simulation`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Should `shade` be split into smaller, more focused modules?**
  _Cohesion score 0.06557377049180328 - nodes in this community are weakly interconnected._
- **Why does `mulberry32()` connect `mulberry32` to `kidModel.js`, `shade`, `clamp`, `three`, `game/league.js`, `sky.js`, `creator.js`, `Builder`, `livePlay.js`, `game/social.js`, `nature.js`, `houses.js`, `Match Simulation`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `three` be split into smaller, more focused modules?**
  _Cohesion score 0.06775510204081632 - nodes in this community are weakly interconnected._
- **Should `build.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05731707317073171 - nodes in this community are weakly interconnected._