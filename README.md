# Forge · Strength coach

A strength-training coach built to the same design as GPFitness. It runs on one phone, needs no account, and installs to the home screen. There's no build step and no dependencies.

## Features

- **Onboarding**: experience, goal, equipment, current lifts (weight × reps), lifting days, session length, optional test/meet date, injuries.
- **Programme generator**: splits chosen by days per week (full body, upper/lower, PPL), Foundation → Build → Peak phases, a deload every 4th week, and an optional peak + test week. It picks exercises from your equipment and steers around injured joints.
- **Auto-regulating loads**: targets come from your estimated 1RM. They update from every set you log, and weight goes up when you hit the top of the rep range.
- **Your dumbbells**: set the weights each dumbbell can make and Forge only suggests those, building reps before moving up.
- **Workout logger**: weight/reps per set, previous performance, a rest timer with sound/vibration, add/remove sets, swap or add exercises, screen kept awake, and resume after closing.
- **Paste workout**: paste a workout as text (`Lateral raise: 5kg x12, 7kg x12`) from Home. Pasting the same name and date again updates it, and it can tick off a planned session.
- **Running**: plans 1–4 runs a week around your lifting days, from run/walk up to a 90-minute long run. Runs get longer only when you've managed the last length, and shorten in deload weeks. Log runs by hand (time, distance, feel) or paste them (`Run: 5.2km in 31:20`), with weekly time, easy pace and bests. Forge doesn't track GPS.
- **Bike rides**: log time, optional distance and feel by hand, or paste them (`Ride: 10km in 25:00`). Rides count towards your streak and calendar and have their own Progress tab. They don't change your running plan.
- **Session summary**: volume, sets, reps, PRs, muscles worked, insights and an e1RM chart per lift.
- **Analytics**: strength trend per lift, weekly/monthly volume, sets per muscle, completion, consistency, a calendar heatmap, strength levels vs bodyweight and a PR list.
- **Library**: 14 ready-made workouts and 64 exercises with cues and alternatives, filterable by muscle, equipment and difficulty.
- **Coach**: a built-in coach that uses your own data and can take actions; it can optionally use Claude with your own API key.
- **Tools & test day**: countdown, opener/second/third attempts with warm-up ramps, peaking block, checklist, 1RM calculator with % table, and a plate calculator.
- **Profile**: bodyweight log, units (kg/lb), Strong/Hevy CSV import, notifications, backup/restore, reset.

All data is stored on the device. Forge asks the browser to protect it and reminds you on Home when a backup is due (**Profile → Export backup**).

## Tests

`node --test tests/*.test.mjs`

## Install on iPhone

Enable GitHub Pages (Settings → Pages → Deploy from a branch → `main`, root). Then open the site in Safari, tap Share and choose Add to Home Screen.
