# Snapsight
Football IQ game using real plays from real games

## Play creator

Choose **Dev play creator** from the main menu and enter `Ben`. Select a formation, play type, direction, ball carrier or receiver, down and distance, field position, designed gain, and weather. Choose each skill player to draw their route or assign them to block or stay in place. Preview the play, then use **Save & test play** to play it in the game. Saved plays can be tested again from the creator.

Custom plays are stored in the browser's local storage, not committed to the repository. Use **Download saved plays** to export a JSON backup. The password is included in the public game code, so it is only a convenience lock, not secure authentication.

Saved custom plays also join the standard game. Calls are weighted by down, distance, and yards to goal, and the saved plays contribute to the offense's run/pass tendencies for similar situations. The original linebacker-perspective graphics stretch across the top of the game screen; answers stay in a fixed left-to-right bar at the bottom: run left, run middle, run right, pass. After a play finishes, the answers are replaced by the play analysis and next-play controls.

## Deployment

Pushing changes to `main` automatically deploys the game to GitHub Pages.
