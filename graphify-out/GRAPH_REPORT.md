# Graph Report - Neighborhood_Heroes  (2026-12-24)

## Corpus Check
- 153 files · ~617,531 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1868 nodes · 7122 edges · 65 communities (62 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 145 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5ff9a0e7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- kidModel.js
- game/school.js
- locations.js
- shade
- world.js
- build.js
- Engine
- game/social.js
- sky.js
- places.js
- Web Deploy Workflow
- game.js
- Build Scripts & Browser Tests
- engine.js
- game/team.js
- charstyle/hair.js
- h
- figure.js
- rivalry.js
- .tick
- dayInfo
- .loadWorld
- Kid Generator Tools
- mulberry32
- world3d/hair.js
- basketball.js
- soccer.js
- Desktop Build Workflow
- prompts.mjs
- time.js
- game/league.js
- Match Simulation
- faces.js
- Match Play-by-Play
- football.js
- assemble
- baseball.js
- npm Scripts
- steps
- Desktop Packaging Config
- league.test.mjs
- Dev Dependencies
- figureBody.js
- field.js
- textures.js
- fieldSizes
- mix
- Package Info & Steam
- Electron Desktop Shell
- match.js
- e2e-sports.mjs
- logo.js
- world.test.mjs
- .constructor
- title.js
- clamp
- e2e-jobs.mjs
- @eslint/js
- .prettierrc.json
- manifest.json
- renders.js
- routines.js
- Builder
- audio.js
- phone/home.js

## God Nodes (most connected - your core abstractions)
1. `h()` - 100 edges
2. `dayInfo()` - 80 edges
3. `$` - 75 edges
4. `shade()` - 73 edges
5. `sfx()` - 72 edges
6. `modal()` - 70 edges
7. `clamp()` - 66 edges
8. `toast()` - 64 edges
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

## Communities (65 total, 3 thin omitted)

### Community 0 - "kidModel.js"
Cohesion: 0.09
Nodes (30): hairBulk(), STYLE_ALIASES, BANDS, BLOB, Character, cloth(), dyed(), hairCache (+22 more)

### Community 1 - "game/school.js"
Cohesion: 0.10
Nodes (42): READING, SCIENCE, SOCIAL, SPELLING, TEACHERS, addPrep(), askPrincipal(), COLS (+34 more)

### Community 2 - "locations.js"
Cohesion: 0.20
Nodes (37): three, buildLocation(), pictureMaterial(), TORUS, finishArea(), makeArea(), wallPicture(), BUILDERS (+29 more)

### Community 3 - "shade"
Cohesion: 0.09
Nodes (41): shade(), armchair(), beanbag(), bed(), bulletinBoard(), chair(), computerDesk(), _eu (+33 more)

### Community 4 - "world.js"
Cohesion: 0.05
Nodes (53): GEAR_IDS, HOOD_BY_NAME, NEIGHBORHOODS, PAIR_A, PAIR_B, PERKS, PLAYER_BASE_STAT, PLAYER_LUNCH (+45 more)

### Community 5 - "build.js"
Cohesion: 0.04
Nodes (42): arrays(), BOX, CAPSULE, col, CONE, CYL, CYL6, e3 (+34 more)

### Community 7 - "game/social.js"
Cohesion: 0.08
Nodes (54): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, askParents(), collectPickup(), mowJobs(), pick() (+46 more)

### Community 8 - "sky.js"
Cohesion: 0.20
Nodes (7): A, B, clouds(), DAY, dayAt(), lerpC(), Sky

### Community 9 - "places.js"
Cohesion: 0.10
Nodes (42): JOBS, ASK_COOLDOWN, ASK_MAX, ASK_MIN, askChance(), buy(), CHORES, CHORES_PER_DAY (+34 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "game.js"
Cohesion: 0.07
Nodes (39): CORE_SUBJECTS, roomNumber(), checkAchievements(), applyPunishment(), currentPeriod(), playerClass(), formatTime(), nextClassBlock() (+31 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.08
Nodes (18): manifest, root, H, list, m, root, W, zip (+10 more)

### Community 13 - "engine.js"
Cohesion: 0.24
Nodes (8): sprite(), easeCut(), has(), updateAreas(), mulberry(), TAN, buildCharacter(), U

### Community 14 - "game/team.js"
Cohesion: 0.10
Nodes (53): DRILLS, ITEMS, PLAYER_TRAIN_CAP, STAT_NAMES, finishPractice(), matchSide(), teamOverall(), getKid() (+45 more)

### Community 15 - "charstyle/hair.js"
Cohesion: 0.18
Nodes (29): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), quadAt() (+21 more)

### Community 16 - "h"
Cohesion: 0.12
Nodes (57): KID_BY_ID, kidName(), shortName(), knowledgeOn(), knowsName(), setKnowledgeOn(), acceptRinger(), declineRinger() (+49 more)

### Community 17 - "figure.js"
Cohesion: 0.09
Nodes (27): AVG_IN, BAND(), BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS, EMBLEM_BY_LIKE, FACE_BY_PERSONALITY (+19 more)

### Community 18 - "rivalry.js"
Cohesion: 0.12
Nodes (31): rosterOf(), standings(), startPlayoffs(), weekGames(), eventCredits(), LEADER_AWARDS, leagueLeaders(), MVP_WEIGHTS (+23 more)

### Community 19 - ".tick"
Cohesion: 0.24
Nodes (9): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), turnTo(), updateNPCs(), updatePlayer() (+1 more)

### Community 20 - "dayInfo"
Cohesion: 0.27
Nodes (17): SCHOOL_BLOCKS, advance(), GAME_TIME, nextGameInfo(), skipDay(), skipToNextGame(), skipToNextYear(), upcomingEvents() (+9 more)

### Community 21 - ".loadWorld"
Cohesion: 0.25
Nodes (3): disposeTree(), dropTag(), background()

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "mulberry32"
Cohesion: 0.26
Nodes (12): hashString(), mulberry32(), addAdults(), specFor(), PRISM, adultLook(), apartment(), frontDoor() (+4 more)

### Community 24 - "world3d/hair.js"
Cohesion: 0.26
Nodes (22): colorOf(), baseHairline(), buildHair(), geomFrom(), HAIRLINE, hatLine(), hp(), ico() (+14 more)

### Community 25 - "basketball.js"
Cohesion: 0.14
Nodes (41): ai(), canCall(), carrierAI(), checkOut(), defend(), endQuarter(), flight(), handleUser() (+33 more)

### Community 26 - "soccer.js"
Cohesion: 0.13
Nodes (42): aimOf(), assisted(), go(), launch(), steerUser(), stickOf(), stop(), ai() (+34 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "prompts.mjs"
Cohesion: 0.10
Nodes (24): ADULT_CAST, adultSpec(), BUILDS, HAIR, SKIN, accText(), ADULT_SHOES, bottomText() (+16 more)

### Community 29 - "time.js"
Cohesion: 0.18
Nodes (20): restartSeasonLeague(), applySignup(), chooseNextSport(), LATE_SIGNUP_WEEK, likelyRecruits(), nextSeasonInfo(), seasonEntry(), signupOpen() (+12 more)

### Community 30 - "game/league.js"
Cohesion: 0.13
Nodes (35): KIDS_META, newSchoolYear(), sleep(), aiRecruit(), announcerTier(), buildSchedule(), busted(), endSeason() (+27 more)

### Community 31 - "Match Simulation"
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 32 - "faces.js"
Cohesion: 0.17
Nodes (19): STUFF, ARC, bell(), cache, faceFor(), facePatch(), features(), headAt() (+11 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "football.js"
Cohesion: 0.19
Nodes (35): dirOf(), nearest(), other(), afterScore(), ai(), backOf(), canCall(), canHandOff() (+27 more)

### Community 35 - "assemble"
Cohesion: 0.15
Nodes (13): AROUND, Clay, col, col2, colors, cross(), dist(), dot() (+5 more)

### Community 36 - "baseball.js"
Cohesion: 0.10
Nodes (49): addOut(), addRuns(), afterPlay(), angleOf(), baseballRules, basePos(), batterSpot(), benchSpot() (+41 more)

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
Cohesion: 0.18
Nodes (15): KIDS, SPORT_IDS, ACHIEVEMENTS, runHeadless(), step(), deserialize(), newGame(), serialize() (+7 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.12
Nodes (16): devDependencies, esbuild@0.24.2, eslint@9.14.0, @fontsource/fredoka@^5.3.1, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, http-server@14.1.1, prettier@3.4.2 (+8 more)

### Community 42 - "figureBody.js"
Cohesion: 0.18
Nodes (23): CLOTH, curve(), lerp(), smooth(), block(), DEPTH, DEPTH_ROUND, hand() (+15 more)

### Community 43 - "field.js"
Cohesion: 0.13
Nodes (34): ADULTS, FIELDS, GEAR, PRIZES, STAFF_ROLES, buyGear(), buyUpgrade(), concessionTier() (+26 more)

### Community 44 - "textures.js"
Cohesion: 0.10
Nodes (25): FIGURE_COLOR, FIGURE_FRAG_HEAD, FIGURE_NORMAL, FIGURE_OUT, FIGURE_ROUGH, FIGURE_VERT, FIGURE_VERT_HEAD, cache (+17 more)

### Community 45 - "fieldSizes"
Cohesion: 0.19
Nodes (8): FIELD_SIZE, fieldScale(), fieldSizes(), scaleOf(), TUNED, createLive(), m, fieldFor()

### Community 46 - "mix"
Cohesion: 0.15
Nodes (18): clamp255(), hexOf(), mix(), rgbOf(), ridge(), hairFor(), bush(), clump() (+10 more)

### Community 47 - "Package Info & Steam"
Cohesion: 0.14
Nodes (14): author, description, electron-builder@25.1.8, license, main, name, optionalDependencies, steamworks.js@0.4.0 (+6 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 49 - "match.js"
Cohesion: 0.20
Nodes (21): gameSeed(), kitBottoms(), playerForfeitReason(), recordResult(), simGame(), simOtherGames(), teamColors(), crestCupGame() (+13 more)

### Community 50 - "e2e-sports.mjs"
Cohesion: 0.33
Nodes (12): drawLess(), check(), errors, giveBall(), keyboard(), leave(), open(), pad() (+4 more)

### Community 51 - "logo.js"
Cohesion: 0.56
Nodes (8): basketball(), buildLogo(), el(), gradient(), placed(), shine(), soccerBall(), word()

### Community 52 - "world.test.mjs"
Cohesion: 0.37
Nodes (12): UPGRADES, finishTalk(), talkDone(), talkReady(), talkRetryDay(), TALKS, talks(), talkText() (+4 more)

### Community 53 - ".constructor"
Cohesion: 0.18
Nodes (4): bindInput(), moveRing(), store(), storedQuality()

### Community 54 - "title.js"
Cohesion: 0.13
Nodes (29): applyKnowledge(), better(), knowledgeSummary(), knownOf(), deleteSlot(), freeSlot(), listSlots(), loadFromStorage() (+21 more)

### Community 55 - "clamp"
Cohesion: 0.27
Nodes (11): swingWindow(), throwPitch(), pickups(), give(), moveActors(), stat(), lineUp(), snap() (+3 more)

### Community 56 - "e2e-jobs.mjs"
Cohesion: 0.33
Nodes (4): closeModals(), errors, g(), root

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 74 - "routines.js"
Cohesion: 0.18
Nodes (22): classFor(), LOCATIONS, parseSpot(), atHilltop(), evening(), kidClass(), kidHood(), PUBLIC (+14 more)

### Community 76 - "Builder"
Cohesion: 0.13
Nodes (36): addPickups(), startPaperRoute(), buildArena(), canopy(), crowd(), lightTower(), MAXED, resample() (+28 more)

### Community 77 - "audio.js"
Cohesion: 0.05
Nodes (67): div, eng, nk, off, q, sx, sz, tier (+59 more)

### Community 78 - "phone/home.js"
Cohesion: 0.18
Nodes (13): appGlyph(), BG, GLYPHS, iconBackground(), handle, ALIASES, APP_BY_ID, APPS (+5 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `locations.js` to `kidModel.js`, `shade`, `build.js`, `sky.js`, `places.js`, `game.js`, `engine.js`, `world3d/hair.js`, `prompts.mjs`, `faces.js`, `Match Play-by-Play`, `assemble`, `Dev Dependencies`, `textures.js`, `mix`, `Package Info & Steam`, `match.js`, `Builder`, `audio.js`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Should `kidModel.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08502024291497975 - nodes in this community are weakly interconnected._
- **Why does `clamp()` connect `clamp` to `game/school.js`, `football.js`, `baseball.js`, `game/social.js`, `places.js`, `field.js`, `game/team.js`, `h`, `dayInfo`, `mulberry32`, `basketball.js`, `soccer.js`, `game/league.js`, `Match Simulation`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Should `game/school.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10119047619047619 - nodes in this community are weakly interconnected._
- **Why does `mulberry32()` connect `mulberry32` to `kidModel.js`, `locations.js`, `shade`, `world.js`, `game/social.js`, `sky.js`, `Builder`, `fieldSizes`, `mix`, `textures.js`, `match.js`, `.loadWorld`, `world3d/hair.js`, `basketball.js`, `Match Simulation`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `shade` be split into smaller, more focused modules?**
  _Cohesion score 0.08865248226950355 - nodes in this community are weakly interconnected._
- **Should `world.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05084745762711865 - nodes in this community are weakly interconnected._