# Chess Countdown — spectator / waiting-turn screen (approved design note)

Recorded: 11 December 2026. Status: **Backlog — not yet implemented**.

## Requirement
When it is **another player's turn**, a participant must **not** see that player's live question, answer choices, countdown clock, or full answering interface. Instead, show a **clear leaderboard / waiting screen** with player names, rankings and scores, and an obvious message such as **“Waiting for [player name] to finish their turn”**.

When it becomes **your turn**, switch to your own answering screen with your question and your own countdown. Make the transition and active-turn ownership immediately obvious. Do not show other players' clocks on the waiting screen.

## Reason
Seeing the other player's entire screen is confusing and distracting; the player needs a clear distinction between **MY TURN** and **WAITING / LEADERBOARD**.

## Acceptance criteria
- Only the active player sees their question, answer options and countdown.
- All non-active players see leaderboard/waiting view instead, with no other player's clock or question.
- Active player is clearly identified on both views.
- When turns change, each client automatically switches to the appropriate view.
- Verify with two actual devices, including disconnect/reconnect and game end.
- Keep production untouched until separately tested and approved.

This is a design requirement, not an instruction to alter the server or game immediately.
