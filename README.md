# ReadNspy
Football IQ game using real plays from real games

The main menu offers **QB** (coming soon), **Linebacker**, and **How it works**, with the **Dev play creator** in the corner. Game plays animate behind the menus; reduced-motion settings keep the background still.

## Play creator

Use **Move players** to drag offensive players and **Save formation** to keep custom formations (stored in the browser).

Choose **Dev play creator** from the main menu and enter `Ben`. The play settings sit beside the field; on smaller screens, scroll within the settings or player controls if needed. Set the formation and play details, then use the skill-player buttons to select a player. Press **Draw route** and click the field once for each route turn; press **Finish route** when done. Players can also be set to block or stay; blockers automatically target the nearest defender. Preview the play, then use **Save & test play** to play it in the game. Open **Saved plays** to test them again from the creator.

Custom plays are stored in the browser's local storage, not committed to the repository. Use **Download saved plays** to export a JSON backup. The password is included in the public game code, so it is only a convenience lock, not secure authentication.

Saved custom plays also join the game. Published plays are built in for everyone; a browser-saved copy of a published play is not added twice. **Realplay** picks 15 film plays without repetition until the pool is exhausted, preserving each recorded situation when known; results do not affect the next draw. **GameSim** plays four drives, each starting at the offense's 25-yard line, and selects plays using estimated run/pass tendencies and matching film situations, broadening the sample when necessary. Repeated calls are discouraged unless consecutive film records show that call repeating. Results update down, distance, and field position. On a failed third down, it punts on fourth-and-5 or longer behind its own 45, or attempts a field goal on fourth-and-4 or longer when the kick is 40 yards or less; otherwise, it plays fourth down. Touchdowns, turnovers, and fourth-down stops also end drives. These estimates are not predictions. Answers stay in a fixed left-to-right bar at the bottom: run left, run middle, run right, pass. After a play finishes, the analysis and next-play controls replace the answers, with a corner overhead showing the offense's routes. **Watch again** shows the formation and an overhead view synchronized with the original first-person replay.

For the best defensive result, react within about 0.6 seconds of the snap. Outcomes become less forgiving as reaction timing moves farther from the snap.
The drive, play number and score appear above the situation, which includes the original film-play number when known. The same game automatically uses a taller play view on phones in portrait orientation; no separate app is needed. After each GameSim play, the analysis summarizes the result and selection tendency, including the sample scope, any assumed situation, and the play's selection chance. QB-keeper counts describe the sample; the algorithm does not currently weight individual run types. Creator tests are selected directly rather than randomly. Custom plays show the formation and any coach's notes without listing every player's action.

The first-person view follows the ball in flight and keeps tracking the receiver after a catch; it does not reveal the carrier during a handoff. After possession, ball carriers continue forward if their recorded route ends early. Correct run reads send the linebacker toward the runner's projected path; on-target reads should produce a tackle unless the runner scores. Pass reads give nearby corners a chance to close on the route and break up the catch, while teammates can finish tackles when close enough to make contact. These backup tackles do not change the runner's movement. Pursuit stops at the goal line. Yard lines, hashes, sidelines, and field numbers share the same perspective as the camera.

## Deployment

Pushing changes to `main` triggers a GitHub Pages deployment. If the run requires action, the deployment can also be started manually from the Actions tab.
