# Graph Report - Neighborhood_Heroes  (2026-12-23)

## Corpus Check
- 147 files · ~596,226 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1789 nodes · 6805 edges · 58 communities (52 shown, 6 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 138 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3f982d95`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- kidModel.js
- time.js
- mulberry32
- shade
- portraits.js
- build.js
- Engine
- game/league.js
- sky.js
- places.js
- Web Deploy Workflow
- Game Loop & Achievements
- Build Scripts & Browser Tests
- engine.js
- h
- charstyle/hair.js
- game/social.js
- figure.js
- dayInfo
- .tick
- match.js
- .loadWorld
- Kid Generator Tools
- ._snapCamera
- world3d/hair.js
- audio.js
- game/school.js
- Desktop Build Workflow
- prompts.mjs
- seasons.js
- dev/scenes.js
- Match Simulation
- sfx
- Match Play-by-Play
- ui/input.js
- game/team.js
- clamp
- npm Scripts
- steps
- Desktop Packaging Config
- state.js
- Dev Dependencies
- world.js
- Character
- dialogue.js
- m
- Package Info & Steam
- Electron Desktop Shell
- title.js
- @eslint/js
- settings.js
- .prettierrc.json
- manifest.json
- renders.js
- routines.js
- Builder
- livePlay.js
- $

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
- `fieldFor()` --calls--> `fieldSizes()`  [EXTRACTED]
  tests/play.test.mjs → src/data/fieldSizes.js
- `specForLook()` --calls--> `adultSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/adults.js
- `specForLook()` --calls--> `kidSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/figure.js
- `kidDetail()` --calls--> `lookSpec()`  [EXTRACTED]
  src/ui/phone/team.js → art/charstyle/figure.js
- `specForLook()` --calls--> `lookSpec()`  [EXTRACTED]
  src/world3d/kidModel.js → art/charstyle/figure.js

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

## Communities (58 total, 6 thin omitted)

### Community 0 - "kidModel.js"
Cohesion: 0.06
Nodes (36): BROW_DARK, HALF_TORUS, ARC, BROWS, cache, FACE, faceFor(), HEAD (+28 more)

### Community 1 - "time.js"
Cohesion: 0.12
Nodes (29): roomNumber(), SCHOOL_BLOCKS, applyPunishment(), askPrincipal(), currentPeriod(), letterFor(), playerClass(), weeklyGradeCheck() (+21 more)

### Community 2 - "mulberry32"
Cohesion: 0.16
Nodes (45): mulberry32(), buildLocation(), TORUS, finishArea(), makeArea(), wallPicture(), BUILDERS, act() (+37 more)

### Community 3 - "shade"
Cohesion: 0.05
Nodes (64): BOX, CONE, CYL, RBOX, shade(), SPHERE_LO, armchair(), beanbag() (+56 more)

### Community 4 - "portraits.js"
Cohesion: 0.42
Nodes (8): pal(), specForLook(), cache, cached(), figureCanvas(), portraitCanvas(), setup(), shoot()

### Community 5 - "build.js"
Cohesion: 0.05
Nodes (53): three, arrays(), CAPSULE, clamp255(), col, CYL6, e3, GABLE (+45 more)

### Community 7 - "game/league.js"
Cohesion: 0.14
Nodes (27): aiRecruit(), announcerTier(), buildSchedule(), busted(), ensureSeason(), EXTRA_JR_TEAMS, finalizeSchedule(), forfeitResult() (+19 more)

### Community 8 - "sky.js"
Cohesion: 0.17
Nodes (9): A, B, background(), clouds(), DAY, dayAt(), lerpC(), ridge() (+1 more)

### Community 9 - "places.js"
Cohesion: 0.09
Nodes (53): CORE_SUBJECTS, ASK_COOLDOWN, ASK_MAX, ASK_MIN, askChance(), askParents(), buy(), CHORES (+45 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.08
Nodes (20): ACHIEVEMENTS, checkAchievements(), collectPickup(), knowsName(), markAbsent(), markTardy(), saveToStorage(), ask() (+12 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (32): H, list, m, root, W, zip, dev, fontCss() (+24 more)

### Community 13 - "engine.js"
Cohesion: 0.16
Nodes (11): nameplate(), roundRect(), sprite(), has(), updateAreas(), dropTag(), bindInput(), moveRing() (+3 more)

### Community 14 - "h"
Cohesion: 0.10
Nodes (57): KIDS_META, shortName(), DRILLS, POSITIONS, STAT_CODES, STAT_NAMES, getKid(), hasItem() (+49 more)

### Community 15 - "charstyle/hair.js"
Cohesion: 0.18
Nodes (29): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), quadAt() (+21 more)

### Community 16 - "game/social.js"
Cohesion: 0.09
Nodes (68): KID_BY_ID, kidName(), KIDS, ITEMS, acceptRinger(), declineRinger(), pick(), describeSlot() (+60 more)

### Community 17 - "figure.js"
Cohesion: 0.08
Nodes (35): ADULT_CAST, adultSpec(), BUILDS, manifest, root, AVG_IN, BAND(), BAND_HEADS (+27 more)

### Community 18 - "dayInfo"
Cohesion: 0.11
Nodes (54): advance(), GAME_TIME, newSchoolYear(), nextGameInfo(), skipDay(), skipToNextGame(), skipToNextYear(), sleep() (+46 more)

### Community 19 - ".tick"
Cohesion: 0.24
Nodes (9): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), turnTo(), updateNPCs(), updatePlayer() (+1 more)

### Community 20 - "match.js"
Cohesion: 0.18
Nodes (24): gameSeed(), kitBottoms(), playerForfeitReason(), recordResult(), simGame(), simOtherGames(), teamColors(), hashString() (+16 more)

### Community 21 - ".loadWorld"
Cohesion: 0.22
Nodes (3): disposeTree(), mulberry(), buildCharacter()

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 24 - "world3d/hair.js"
Cohesion: 0.26
Nodes (20): mix(), addHat(), baseHairline(), buildHair(), geomFrom(), gridGeom(), HAIRLINE, hatLine() (+12 more)

### Community 25 - "audio.js"
Cohesion: 0.28
Nodes (14): ac(), crowdCheer(), crowdLevel(), noise(), NOTE(), padNote(), pluck(), PROGS (+6 more)

### Community 26 - "game/school.js"
Cohesion: 0.10
Nodes (45): READING, SCIENCE, SOCIAL, SPELLING, mowJobs(), roundRobin(), randInt(), seeded() (+37 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "prompts.mjs"
Cohesion: 0.14
Nodes (17): accText(), ADULT_SHOES, bottomText(), BROW, col(), COLOR, describe(), EMBLEM (+9 more)

### Community 29 - "seasons.js"
Cohesion: 0.27
Nodes (15): SPORTS, restartSeasonLeague(), chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry(), signupOpen() (+7 more)

### Community 30 - "dev/scenes.js"
Cohesion: 0.16
Nodes (12): div, eng, nk, off, q, sx, sz, tier (+4 more)

### Community 31 - "Match Simulation"
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 32 - "sfx"
Cohesion: 0.38
Nodes (11): sfx(), runQuiz(), modal(), onDismissal(), playKidGame(), quiz(), rps(), RPS_GAMES (+3 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.30
Nodes (13): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+5 more)

### Community 35 - "game/team.js"
Cohesion: 0.11
Nodes (43): FIELDS, GEAR, UPGRADES, finishPractice(), applyPractice(), attraction(), buyGear(), buyUpgrade() (+35 more)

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

### Community 40 - "state.js"
Cohesion: 0.11
Nodes (29): SPORT_IDS, matchSide(), eventCredits(), recordGameStats(), createLive(), pickUser(), deleteSlot(), deserialize() (+21 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.12
Nodes (16): devDependencies, esbuild@0.24.2, eslint@9.14.0, @fontsource/fredoka@^5.3.1, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, http-server@14.1.1, prettier@3.4.2 (+8 more)

### Community 42 - "world.js"
Cohesion: 0.06
Nodes (37): ADULTS, GEAR_IDS, JOBS, LOCATIONS, NEIGHBORHOODS, PAIR_A, PAIR_B, PERKS (+29 more)

### Community 44 - "dialogue.js"
Cohesion: 0.40
Nodes (4): GENERIC, LINES, PARENT_LINES, SNITCH_LINES

### Community 47 - "Package Info & Steam"
Cohesion: 0.14
Nodes (14): author, description, electron-builder@25.1.8, license, main, name, optionalDependencies, steamworks.js@0.4.0 (+6 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 54 - "title.js"
Cohesion: 0.11
Nodes (39): applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), setKnowledgeOn(), HILLTOP_TEAM, freeSlot() (+31 more)

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 61 - "settings.js"
Cohesion: 0.46
Nodes (7): serialize(), getMusicVolume(), getVolume(), setMusicVolume(), setTouchPref(), touchPref(), settingsTab()

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 74 - "routines.js"
Cohesion: 0.21
Nodes (19): classFor(), HOOD_BY_NAME, parseSpot(), PLAYER_LUNCH, RECESS_ZONES, sectionSubjects(), atHilltop(), evening() (+11 more)

### Community 76 - "Builder"
Cohesion: 0.11
Nodes (45): FIELD_SIZE, fieldScale(), fieldSizes(), scaleOf(), TUNED, addPickups(), startMowing(), startPaperRoute() (+37 more)

### Community 77 - "livePlay.js"
Cohesion: 0.12
Nodes (24): mvpOf(), resultOf(), runHeadless(), step(), inputMode(), SPRINT_PUSH, playLive(), end() (+16 more)

### Community 78 - "$"
Cohesion: 0.13
Nodes (25): isGroundedHome(), appGlyph(), BG, GLYPHS, iconBackground(), exitClass(), $, append() (+17 more)

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `build.js` to `kidModel.js`, `Match Play-by-Play`, `mulberry32`, `shade`, `portraits.js`, `sky.js`, `Dev Dependencies`, `places.js`, `Game Loop & Achievements`, `Builder`, `engine.js`, `Package Info & Steam`, `match.js`, `world3d/hair.js`, `dev/scenes.js`?**
  _High betweenness centrality (0.103) - this node is a cross-community bridge._
- **Should `kidModel.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06342780026990553 - nodes in this community are weakly interconnected._
- **Why does `clamp()` connect `clamp` to `mulberry32`, `game/team.js`, `game/league.js`, `places.js`, `h`, `game/social.js`, `dayInfo`, `game/school.js`, `Match Simulation`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **Should `time.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11794871794871795 - nodes in this community are weakly interconnected._
- **Why does `mulberry32()` connect `mulberry32` to `shade`, `clamp`, `build.js`, `state.js`, `sky.js`, `world.js`, `Builder`, `match.js`, `world3d/hair.js`, `game/school.js`, `Match Simulation`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `shade` be split into smaller, more focused modules?**
  _Cohesion score 0.04677871148459384 - nodes in this community are weakly interconnected._
- **Should `build.js` be split into smaller, more focused modules?**
  _Cohesion score 0.04576271186440678 - nodes in this community are weakly interconnected._