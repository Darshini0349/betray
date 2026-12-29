# BETRAY: UI/UX improvement plan

Status on 2026-12-22: **All 7 steps done**, and the README is written. Level 2 (The Doubter) is now built too: see docs/level-2-plan.md.
Round 2 (2026-12-22, second UI/UX brief): done. Result card rebuilt (tip from your fight via src/ui/coach.js, turn strip, record beside the buttons, mask on stage), meter 80% mark + READY TO BETRAY, big result words. Before/after: docs/screens/round-2/.
(Step 1 was done on 2026-12-21. The user said "continue" without list changes, so the list stands as written. The user OK'd Steps 2, 3 and 4, and asked for Steps 6 and 7.)

Step 7 report (before → after, `docs/screens/compare/`):
1. The fight reads at a glance: a mask that shows what it counted, a meter with the 55% line, and a claw from the guessed side, instead of a circle saying "BOSS 100".
2. Every hit feels different (READ, NOT FOOLED, BETRAYED, TOO SLOW), with sound, cracks, ghost bars and a low-HP heartbeat.
3. One theatre style: velvet stage, one spotlight, two bundled fonts, every colour in `theme.js`.
4. A real flow (title → map → fight → poster), with curtains under 0.4s and Retry to the next guess in 383ms.
5. It works for everyone: pause, settings, swipe anywhere, readable contrast, keyboard focus, phone and sideways layouts.

Step 7 changes and checks:
- After screenshots in `docs/screens/after/`: the same 5 moments as before (intro, mid-fight, betrayal, win, loss) at 1440 and 390, plus title, map, pause and settings. Side-by-side sheets in `docs/screens/compare/`.
- Bug fixed: a finished fight was saved once per frame while the curtains closed (about 11 times), so the map and poster said "WON 0 OF 11" after one fight. `finish()` in `fightScreen.js` now runs once.
- Fixed: on short wide screens (a phone held sideways) the mask's top hid under the top drape. The mask now fits between the drape and the hint (`layout.js`); laptop sizes are unchanged.
- Fixed: poster lines left one word alone ("...It believed you / never."). Short sentences now stay whole and wrap between sentences; tips use balanced lines. The pause help text now fits the device ("Swipe anywhere to dodge." or "Dodge with the arrow keys or WASD.").
- Played in real time with a bot (`dev/bot.js`): full win at 1440 (25s, 17 turns) and 390, full loss at 1440 (52s, 40 turns). 60fps throughout (16.7ms frames; one 133ms warm-up frame at the start of the first run, none in later runs). Record counts were right.
- Layout audit (`dev/audit.js`) on title, map, both posters, pause and settings at 1440×900, 1024×768, 390×844, 360×640, 844×390 and 667×375: no off-screen, cut-off, overlapping or orphaned text, and nothing scrolls.
- Console: no errors in this step's loads. The production build (`npm run preview`, port 5531) plays with real clicks and keys and has no console messages.
- Dev helpers added: `D.shotFull(name)` (canvas plus page layer, fonts embedded), `dev/audit.js`, `dev/bot.js`. `docs/screens/wip/` (scratch shots) is now in `.gitignore`.
- Not checked: a real phone (only the emulator), and reduced motion in the browser (checked in code).

Step 6 changes:
- Pause: Esc or P, a ❚❚ corner button, or automatically on tab switch or window blur. Everything freezes behind a dimmed menu: RESUME (focused, Esc), RESTART, SETTINGS, MAP. After resuming there's a 0.35s beat before the game moves again. No pause during curtains or on the end card.
- `src/ui/dialog.js`: shared modal. Focus moves in, Tab stays inside, focus goes back on close, and keys pressed inside never reach the game.
- `src/ui/settings.js`: Sound, Volume (0–100%), Screen shake, Slower timer (1.5× time to dodge; the intro card then reads "ACT I · SLOW TIMER"). Saved in the save file (`muted, volume, shake, slowTimer`); old saves get the defaults. Open it from the title, the map (top-right SETTINGS) and the pause menu. The slower timer only changes the player's dodge window; the rules, damage and brain are untouched.
- Never colour alone: toggles say ON or OFF and their knob moves; low HP pulses the player icon with the heartbeat; the meter says UNSURE, SURE or READY TO BETRAY (and has a triangle at 55%, a diamond at 80%); locked masks say SOON.
- Contrast: new `muted` text colour (#a89c88) replaces `boneDim` for small text. `tests/access.test.js` checks every text colour against WCAG AA 4.5:1, plus the settings save (38 tests in all).
- Phone: swipes work anywhere (the map's page layer no longer blocks the stage, and swipes keep pointer capture). No long-press menu, no pull-to-refresh, buttons have no double-tap delay. Corner buttons clear notches. "Tap" vs "press a key" now comes from the device (`touchFirst()` in `input.js`), not from the screen shape.
- Short screens (a phone held sideways): the title mask shrinks so PLAY fits; the map uses one row of ten when that gives bigger masks; the poster and dialogs go compact. Laptop and tall-phone layouts are unchanged from Step 5.
- Checked: pause, resume, restart and map from the menu; real Tab/Enter/Esc keys from title to pause; real tab switches; 1440×900, 390×844 and 844×390 fit with no scrolling; 60fps (16.7ms frames, 0.5ms draw).
- Not checked: a real phone (only the emulator), and reduced motion in the browser (checked in code: no shake, no icon pulse, no toggle slide, curtains fade).

Step 5 changes:
- Flow: title → map → fight → result poster → Retry (fight) or Map. The page opens with the curtains parting on the title.
- `src/ui/curtain.js`: velvet DOM curtains close (0.18s) and open (0.2s) on every `app.go()`. They're driven by the game loop, fade under reduced motion, and ignore double presses. `app.go(name, params, { instant: true })` skips them (the dev driver uses this).
- `titleScreen.js`: a giant mask whose eyes follow the pointer. It narrows its eyes when you stop moving and smirks when you hover PLAY. One PLAY button; Enter or Space works too.
- `mapScreen.js`: 10 masks on a rail (laptop: 1 row; phone: 2 rows of 5). Act I is lit and watches you; the others are under cloth that swings when poked, marked "SOON". Arrows, WASD or swipe move between masks, Enter or tap plays, Esc or ‹ BACK returns to the title. Each mask is a real button. Masks you have beaten show cracks.
- `resultScreen.js`: a bone-paper poster with "IT BELIEVED / YOU" or "IT KNEW / YOU", correct wording ("once", "twice"), the best lie only if it was believed (otherwise a how-to-win tip), and a WON X OF Y footer. RETRY has focus, so Enter retries. M or Esc goes to the map.
- Retry skips the intro: 383ms from Enter to the next guess on screen.
- `tests/poster.test.js`: 4 new tests (29 in all).

Step 4 changes:
- `src/render/theatre.js`: velvet back curtain, stage boards, one soft spotlight with a floor pool, dust in the beam, the mask's shadow (fades when it breaks), front curtains and a top drape. Still parts are cached per screen size.
- Fonts bundled via npm: Cinzel 700/900 (titles, numbers) and Inter 400/600/700 (everything else), imported in `src/main.js`.
- `src/theme.js` is the only place with colours, fonts, spacing, stage sizes and timings. `alpha(color, a)` fades a theme colour. `applyThemeToCss()` feeds the same values to `style.css`, which has no colours of its own.
- Intro and end text are playbill title cards (`drawTitleCard` in `hud.js`): "ACT I / THE COUNTER", "YOU WIN / IT BELIEVED YOU".
- The result card only got the fonts and square corners; its poster redesign is Step 5.

Step 3 changes:
- real Web Audio sounds in `src/audio/audio.js` (windup clink, dash, dull hit, swat, deep betrayal boom scaled by the lie, heartbeat, tally scratch, win, lose)
- squash, stretch and a ghost trail on every move; you can move as soon as the guess shows
- READ (dull thud, grey flash), NOT FOOLED (smirk and backhand swat), BETRAYED (100–240ms freeze, shake, crack, shards, a slam-in number, scaled by the lie)
- cracks stay on the mask (`makeCrack` in `mask.js`), and the mask splits in two when you win
- health bars drop at once, with a ghost that drains after 0.35s
- under 25 HP: the room darkens, the edges pulse, and a heartbeat plays (faster as HP falls)
- turn gap measured: READ 450ms, biggest BETRAYAL 633ms (under 700)
- end lines: "IT BELIEVED YOU" (win), "IT KNEW YOU" (loss)

Step 2 changes:
- new `src/theme.js` with colours, fonts, timings and sizes
- mask with tally rows (`src/render/mask.js`)
- claw coming in from outside the guessed spot (`claw.js`)
- meter, ring and bars (`hud.js`)
- `fightView.js` replaces the old `fightRenderer.js`
- on phone, both health bars sit at the top

## Hard rules
- Do NOT change the rules, damage numbers or boss brain. All tests must keep passing (`npm test`, 25 tests).
- Don't build Level 2.
- Work one step at a time. Let the user try the game after Steps 2, 3 and 5.
- After Step 7: write a short README covering how to run it and how to add a level (still owed from the original build).

## The brief (from the user)

**STEP 1: LOOK FIRST.** Run the game in a browser. Screenshot every screen at 1440x900 and 390x844, including mid-fight, a betrayal, a win and a loss. List the 10 biggest UI/UX problems, worst first, one line each with the fix. Wait for OK.

**STEP 2: MAKE THE FIGHT CLEAR.** Within 2 seconds a new player should know: (1) where the boss thinks I'll go, (2) how sure it is, (3) how much time I have.
- The guess is the biggest thing on screen. The boss's eyes and a claw lean toward that side, and that side glows.
- Confidence is one bold meter with a mark at 55%. Below the mark it looks dull. Above it, it looks breakable.
- Time is a ring closing around my character, not a number.
- Four tally rows on the mask show what the boss remembers.
- Remove anything else not needed during a turn.

**STEP 3: MAKE EVERY ACTION FEEL GOOD.**
- The character moves within 50ms of the key press, with squash, stretch and a short trail.
- READ: a small, dull hit. NOT FOOLED: the boss smirks and swats me. BETRAYED: 100ms freeze, shake, the mask cracks, a deep sound, and the damage number slams in. Scale all of it with the size of the lie.
- Health bars drop at once, with a slower ghost bar behind them.
- Cracks stay, so the mask shows how close I am to winning.
- Under 25 HP, the room darkens and a heartbeat starts.
- Gap between turns under 700ms.

**STEP 4: ONE STRONG STYLE.**
- Dark theatre with a giant porcelain mask on stage: velvet folds, one spotlight, floating dust, a deep shadow behind the mask.
- Colours: deep oxblood, bone white, and brass only for things I must notice.
- One dramatic display font (titles and numbers) and one clean font, both bundled with the project.
- Colours, spacing, fonts and timings live in one theme file.
- Avoid purple gradients, neon glow, glass cards, emoji, rounded boxes everywhere, and plain centred text on dark.

**STEP 5: FIX THE OTHER SCREENS.**
- Title: the mask fills the screen and its eyes follow the pointer. One clear Play button.
- Level map: a row of 10 masks on a theatre wall. Level 1 is lit, the others are covered with cloth.
- Result: a poster-style card with "You lied X times. It believed you Y times." and the best lie. Retry is the main button and works with Enter.
- From losing to fighting again: one key press, under 1 second.
- Curtains open and close between screens, 400ms at most.

**STEP 6: MAKE IT WORK FOR EVERYONE.**
- Phone: swipe anywhere, big touch targets, no page scrolling, nothing important under the thumb.
- Never use colour alone. Add a shape, icon or word.
- Pause with Esc, and pause automatically on tab switch.
- Settings: sound volume, screen shake on/off, a slower timer option.
- Respect prefers-reduced-motion. Readable contrast. Buttons work with the keyboard and show focus.

**STEP 7: CHECK.** Take the same screenshots again and compare before and after. Play one full win and one full loss. Fix console errors, overlaps and cut-off text, and keep it at 60fps. Report what changed in 5 short lines.

## Step 1 result: top 10 problems (draft, waiting for the user's changes)

1. **Guess is hard to spot.** It's a small text line that overlaps the top dodge spot on laptop, and the spot is red colour only. **Fix:** eyes and claw lean to that side, the side glows, and an arrow and word sit there.
2. **"73%" means nothing.** Nothing shows 55% is where a lie works. **Fix:** a bold meter with a 55% notch, dull below and cracked above.
3. **Can't see what it learned.** The boss is a blank circle with "BOSS 100" and tiny red bars. **Fix:** a porcelain mask with 4 scratched tally rows plus arrow icons.
4. **Betrayal is messy.** A pink wash covers the whole screen, "-26" is cut off on phone, and the strike line crosses "BETRAYAL". **Fix:** freeze, shake, a lasting crack, and a slam-in number placed clear, all scaled by the lie.
5. **READ, NOT FOOLED and TOO SLOW look the same.** **Fix:** three distinct looks and sounds.
6. **Hint text overlaps controls.** It covers the "YOU" health bar on phone and the bottom spot on laptop. **Fix:** a dedicated hint slot.
7. **No title, no map, no way to leave a fight.** The intro text overlaps the boss. **Fix:** a title (eyes follow the pointer), a theatre-wall map, and curtains.
8. **Weak result card.** Plain centred text, "1 times", a 25% "best lie" that wasn't believed, and no Map button. **Fix:** a poster card, correct wording, Retry on Enter, and a Map button.
9. **Character and bars feel flat.** The dot teleports, the timer ring sits on the centre spot, the bars are thin with no ghost, and there's no low-HP warning. **Fix:** squash, stretch and trail, a ring that follows the character, ghost bars, darkening and a heartbeat.
10. **No sound, mute, settings or pause.** **Fix:** Web Audio sounds, volume, shake toggle, slower timer, pause on Esc and tab switch, focus outlines, reduced motion.

## Useful for testing
- Run: `npm run dev` gives http://localhost:5530 (phone: http://<Wi-Fi IP>:5530).
- Before screenshots: `docs/screens/before/` (1440-* and 390-*: intro, mid-fight, betrayal, win, loss). After: `docs/screens/after/`, compare sheets in `docs/screens/compare/`.
- `D.shotFull('after/name')` saves the canvas plus the page layer (poster, menus) at full size. It finishes CSS animations first, because they don't run while the pane is hidden.
- `const { audit } = await import('/dev/audit.js'); await audit(window.__betray)` checks the page-layer text on every screen at the current size.
- `const { playRealTime, frameReport } = await import('/dev/bot.js'); playRealTime(window.__betray, 'win')` plays a real-time game; read `window.__bot` and `frameReport(__bot.frames)` when `__bot.done`. It needs the pane visible (rAF).
- Browser console driver: `const { createDriver } = await import('/dev/drive.js'); const d = createDriver(window.__betray);`, then `await d.mid()`, `d.betray()`, `await d.win()`, `await d.loss()`, `d.release()`. It freezes the real clock (`__betray.hold`) and steps the game with `__betray.step(sec)`.
