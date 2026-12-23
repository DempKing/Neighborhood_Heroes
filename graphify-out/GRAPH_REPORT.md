# Graph Report - Neighborhood_Heroes  (2026-12-23)

## Corpus Check
- 153 files · ~614,147 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .csv 3, .vdf 1)

## Summary
- 1851 nodes · 7018 edges · 62 communities (57 shown, 5 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 145 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `afd1d912`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- kidModel.js
- game/school.js
- mulberry32
- shade
- portraits.js
- build.js
- Engine
- game/social.js
- sky.js
- places.js
- Web Deploy Workflow
- Game Loop & Achievements
- Build Scripts & Browser Tests
- engine.js
- game/team.js
- charstyle/hair.js
- talk.js
- figure.js
- game/league.js
- .tick
- game.js
- .loadWorld
- Kid Generator Tools
- houses.js
- world3d/hair.js
- audio.js
- sfx
- Desktop Build Workflow
- prompts.mjs
- time.js
- dev/scenes.js
- Match Simulation
- faces.js
- Match Play-by-Play
- ui/input.js
- assemble
- clamp
- npm Scripts
- steps
- Desktop Packaging Config
- state.js
- Dev Dependencies
- figureBody.js
- Character
- textures.js
- play.test.mjs
- nature.js
- Package Info & Steam
- Electron Desktop Shell
- clay.js
- e2e-sports.mjs
- logo.js
- figureShader.js
- creator.js
- @eslint/js
- .prettierrc.json
- manifest.json
- renders.js
- world.js
- Builder
- match.js
- h

## God Nodes (most connected - your core abstractions)
1. `h()` - 100 edges
2. `dayInfo()` - 80 edges
3. `$` - 75 edges
4. `shade()` - 73 edges
5. `sfx()` - 72 edges
6. `modal()` - 70 edges
7. `clamp()` - 65 edges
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

## Communities (62 total, 5 thin omitted)

### Community 0 - "kidModel.js"
Cohesion: 0.10
Nodes (23): STUFF, facePatch(), hairBulk(), STYLE_ALIASES, sculptHat(), BANDS, BLOB, cloth() (+15 more)

### Community 1 - "game/school.js"
Cohesion: 0.07
Nodes (51): GENERIC, LINES, PARENT_LINES, SNITCH_LINES, READING, SCIENCE, SOCIAL, SPELLING (+43 more)

### Community 2 - "mulberry32"
Cohesion: 0.20
Nodes (39): jobReady(), hashString(), mulberry32(), venue(), buildLocation(), specFor(), TORUS, finishArea() (+31 more)

### Community 3 - "shade"
Cohesion: 0.07
Nodes (51): shade(), SPHERE_LO, armchair(), beanbag(), bed(), bulletinBoard(), chair(), computerDesk() (+43 more)

### Community 4 - "portraits.js"
Cohesion: 0.38
Nodes (9): pal(), specForLook(), matFor(), cache, cached(), figureCanvas(), portraitCanvas(), setup() (+1 more)

### Community 5 - "build.js"
Cohesion: 0.06
Nodes (36): three, CAPSULE, clamp255(), col, CONE, CYL6, e3, GABLE (+28 more)

### Community 7 - "game/social.js"
Cohesion: 0.10
Nodes (40): mowJobs(), weatherFor(), busted(), maybeScandalOffer(), ringerCandidate(), ringerCheck(), rivalCount(), sumStats() (+32 more)

### Community 8 - "sky.js"
Cohesion: 0.14
Nodes (12): bindInput(), moveRing(), A, B, background(), clouds(), DAY, dayAt() (+4 more)

### Community 9 - "places.js"
Cohesion: 0.12
Nodes (37): CORE_SUBJECTS, JOBS, ASK_COOLDOWN, ASK_MAX, ASK_MIN, askChance(), askParents(), buy() (+29 more)

### Community 10 - "Web Deploy Workflow"
Cohesion: 0.05
Nodes (39): env, outputs, runs-on, steps, concurrency, cancel-in-progress, group, environment (+31 more)

### Community 11 - "Game Loop & Achievements"
Cohesion: 0.11
Nodes (9): saveToStorage(), exitClass(), toast(), Game, tagFor(), onDismissal(), handleSpot(), hireAdult() (+1 more)

### Community 12 - "Build Scripts & Browser Tests"
Cohesion: 0.07
Nodes (24): manifest, root, H, list, m, root, W, zip (+16 more)

### Community 13 - "engine.js"
Cohesion: 0.24
Nodes (8): sprite(), easeCut(), has(), updateAreas(), mulberry(), TAN, buildCharacter(), U

### Community 14 - "game/team.js"
Cohesion: 0.05
Nodes (110): ADULTS, DRILLS, FIELDS, GEAR, ITEMS, PLAYER_TRAIN_CAP, POSITIONS, STAFF_ROLES (+102 more)

### Community 15 - "charstyle/hair.js"
Cohesion: 0.19
Nodes (28): browsSvg(), emblemSvg(), faceSvg(), garment(), headAccessories(), mittenHand(), patternSvg(), quadAt() (+20 more)

### Community 16 - "talk.js"
Cohesion: 0.13
Nodes (41): kidName(), shortName(), jobUnlocked(), acceptRinger(), declineRinger(), sharedClasses(), addFriendship(), askWhatItTakes() (+33 more)

### Community 17 - "figure.js"
Cohesion: 0.09
Nodes (27): AVG_IN, BAND(), BAND_HEADS, BAND_SHOULDER, BUILD, DIGITS, EMBLEM_BY_LIKE, FACE_BY_PERSONALITY (+19 more)

### Community 18 - "game/league.js"
Cohesion: 0.10
Nodes (46): KID_BY_ID, KIDS_META, PRIZES, endSeason(), EXTRA_JR_TEAMS, forfeitScore(), LAST_REGULAR_WEEK, ordinal() (+38 more)

### Community 19 - ".tick"
Cohesion: 0.24
Nodes (9): autoWalkStep(), faceAndTalk(), setFocus(), updateFocus(), collide(), turnTo(), updateNPCs(), updatePlayer() (+1 more)

### Community 20 - "game.js"
Cohesion: 0.14
Nodes (38): SCHOOL_BLOCKS, advance(), finishPractice(), GAME_TIME, newSchoolYear(), nextGameInfo(), restartSeasonLeague(), skipDay() (+30 more)

### Community 22 - "Kid Generator Tools"
Cohesion: 0.13
Nodes (11): background_model(), cut(), main(), trim(), build_kid(), clamp(), letter(), main() (+3 more)

### Community 23 - "houses.js"
Cohesion: 0.11
Nodes (12): BOX, CYL, RBOX, apartment(), frontDoor(), gableRoof(), house(), sideRoof() (+4 more)

### Community 24 - "world3d/hair.js"
Cohesion: 0.22
Nodes (26): mix(), rgbOf(), colorOf(), baseHairline(), buildHair(), geomFrom(), HAIRLINE, hatLine() (+18 more)

### Community 25 - "audio.js"
Cohesion: 0.20
Nodes (20): ac(), crowdCheer(), crowdLevel(), getMusicVolume(), getVolume(), noise(), NOTE(), padNote() (+12 more)

### Community 26 - "sfx"
Cohesion: 0.13
Nodes (36): knowsName(), addPrep(), neighborsOf(), noteBusted(), passNote(), quizHints(), quizSeconds(), teacherInfo() (+28 more)

### Community 27 - "Desktop Build Workflow"
Cohesion: 0.08
Nodes (23): CSC_IDENTITY_AUTO_DISCOVERY, jobs, package, os, name, on, push, workflow_dispatch (+15 more)

### Community 28 - "prompts.mjs"
Cohesion: 0.10
Nodes (24): ADULT_CAST, adultSpec(), BUILDS, CLOTH, SKIN, accText(), ADULT_SHOES, bottomText() (+16 more)

### Community 29 - "time.js"
Cohesion: 0.21
Nodes (15): applySignup(), LATE_SIGNUP_WEEK, nextSeasonInfo(), seasonEntry(), signupOpen(), yearOf(), isRegistered(), DAY_START (+7 more)

### Community 30 - "dev/scenes.js"
Cohesion: 0.20
Nodes (9): div, eng, nk, off, q, sx, sz, tier (+1 more)

### Community 31 - "Match Simulation"
Cohesion: 0.33
Nodes (18): advanceHit(), avg(), baseball(), basketball(), byPos(), decide(), football(), ghost (+10 more)

### Community 32 - "faces.js"
Cohesion: 0.17
Nodes (19): BROW_DARK, HAIR, ARC, bell(), cache, faceFor(), features(), headAt() (+11 more)

### Community 33 - "Match Play-by-Play"
Cohesion: 0.35
Nodes (18): baseballPlay(), basketballPlay(), COURT, courtSpot(), dirOf(), footballPlay(), nidOf(), other() (+10 more)

### Community 34 - "ui/input.js"
Cohesion: 0.24
Nodes (16): applyTouchPref(), candidates(), center(), coarse(), key(), listeners, navScope(), readPref() (+8 more)

### Community 35 - "assemble"
Cohesion: 0.22
Nodes (9): merge(), Clay, smooth(), sculptBody(), torsoOf(), assemble(), packOf(), restOn() (+1 more)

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
Cohesion: 0.23
Nodes (12): KIDS, SPORT_IDS, ACHIEVEMENTS, checkAchievements(), deserialize(), newGame(), SAVE_KEY, SAVE_SLOTS (+4 more)

### Community 41 - "Dev Dependencies"
Cohesion: 0.12
Nodes (16): devDependencies, esbuild@0.24.2, eslint@9.14.0, @fontsource/fredoka@^5.3.1, @fontsource/lilita-one@^5.2.5, @fontsource/nunito@^5.2.5, http-server@14.1.1, prettier@3.4.2 (+8 more)

### Community 42 - "figureBody.js"
Cohesion: 0.21
Nodes (16): lerp(), block(), DEPTH, DEPTH_ROUND, hand(), LONG, outfit(), sculptArms() (+8 more)

### Community 44 - "textures.js"
Cohesion: 0.24
Nodes (12): block(), cache, canvas(), chainTexture(), chalkboardTexture(), courses(), finish(), netTexture() (+4 more)

### Community 45 - "play.test.mjs"
Cohesion: 0.11
Nodes (20): FIELD_SIZE, fieldScale(), fieldSizes(), scaleOf(), TUNED, eventCredits(), createLive(), m (+12 more)

### Community 46 - "nature.js"
Cohesion: 0.22
Nodes (12): PRISM, bush(), clump(), CLUMPS, CONE_SOFT, fence(), flowers(), LEAF (+4 more)

### Community 47 - "Package Info & Steam"
Cohesion: 0.14
Nodes (14): author, description, electron-builder@25.1.8, license, main, name, optionalDependencies, steamworks.js@0.4.0 (+6 more)

### Community 48 - "Electron Desktop Shell"
Cohesion: 0.17
Nodes (6): { app, BrowserWindow, ipcMain, Menu }, fs, path, { contextBridge, ipcRenderer }, electron@33.4.11, electron

### Community 49 - "clay.js"
Cohesion: 0.21
Nodes (10): AROUND, col, col2, colors, cross(), curve(), dist(), dot() (+2 more)

### Community 50 - "e2e-sports.mjs"
Cohesion: 0.45
Nodes (10): check(), errors, giveBall(), keyboard(), leave(), pad(), root, start() (+2 more)

### Community 51 - "logo.js"
Cohesion: 0.56
Nodes (8): basketball(), buildLogo(), el(), gradient(), placed(), shine(), soccerBall(), word()

### Community 52 - "figureShader.js"
Cohesion: 0.25
Nodes (7): FIGURE_COLOR, FIGURE_FRAG_HEAD, FIGURE_NORMAL, FIGURE_OUT, FIGURE_ROUGH, FIGURE_VERT, FIGURE_VERT_HEAD

### Community 54 - "creator.js"
Cohesion: 0.08
Nodes (51): PERKS, STAT_POINTS, applyKnowledge(), better(), knowledgeOn(), knowledgeSummary(), knownOf(), setKnowledgeOn() (+43 more)

### Community 60 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@9.14.0, globals@15.12.0, @eslint/js, globals

### Community 64 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 74 - "world.js"
Cohesion: 0.08
Nodes (40): classFor(), GEAR_IDS, HOOD_BY_NAME, LOCATIONS, NEIGHBORHOODS, PAIR_A, PAIR_B, parseSpot() (+32 more)

### Community 76 - "Builder"
Cohesion: 0.13
Nodes (37): addAdults(), addPickups(), buildArena(), canopy(), crowd(), lightTower(), MAXED, resample() (+29 more)

### Community 77 - "match.js"
Cohesion: 0.08
Nodes (42): announcerTier(), gameSeed(), simGame(), teamColors(), duckMusic(), $, append(), closeTopModal() (+34 more)

### Community 78 - "h"
Cohesion: 0.14
Nodes (30): lemonadeBuyChance(), lemonadeTaste(), lemonadeTraffic(), itemCount(), formatTime(), appGlyph(), BG, GLYPHS (+22 more)

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `build.js` to `kidModel.js`, `mulberry32`, `shade`, `portraits.js`, `sky.js`, `engine.js`, `game.js`, `world3d/hair.js`, `prompts.mjs`, `faces.js`, `Match Play-by-Play`, `Dev Dependencies`, `textures.js`, `nature.js`, `Package Info & Steam`, `clay.js`, `Builder`, `match.js`, `h`?**
  _High betweenness centrality (0.113) - this node is a cross-community bridge._
- **Should `kidModel.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10461538461538461 - nodes in this community are weakly interconnected._
- **Why does `clamp()` connect `clamp` to `game/school.js`, `mulberry32`, `game/social.js`, `places.js`, `h`, `game/team.js`, `talk.js`, `game/league.js`, `game.js`, `Match Simulation`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **Should `game/school.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06775956284153005 - nodes in this community are weakly interconnected._
- **Why does `Engine` connect `Engine` to `sky.js`, `engine.js`, `.tick`, `.loadWorld`, `creator.js`, `dev/scenes.js`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `shade` be split into smaller, more focused modules?**
  _Cohesion score 0.0672316384180791 - nodes in this community are weakly interconnected._
- **Should `build.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05731707317073171 - nodes in this community are weakly interconnected._