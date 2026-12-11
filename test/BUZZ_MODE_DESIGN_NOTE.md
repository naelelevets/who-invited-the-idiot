# Buzz Mode — multiple-choice battle concept

Recorded: 11 December 2026. **Backlog / concept only; not implemented.**

## Core gameplay
- Buzz Mode should use **multiple-choice answers as the primary input**, **not voice recognition**.
- Before launch, audit the question bank and **every offered answer option** for factual accuracy, plausible distractors, ambiguity, duplicated answers, typos, and silly/obviously incorrect options. Do not assume the existing bank is ready for multiple-choice competitive play.
- Players earn or unlock **attacks/power-ups by answering questions correctly**, then choose to deploy them against opponents' phones.
- Example attack: **Freeze** — temporarily locks another player's answering interface or causes them to miss a turn. Exact mechanics, timing, counters, balance, fairness and limits are TBD.
- Other attacks are possibilities, not agreed features. Keep the mode distinct from voice-led Chess Countdown and Classic Countdown.
- Mode names and eventual menu placement remain provisional.

## Design goals and questions for later
- Fast, competitive, easy to play in a group, with simple UI and hidden settings/submenus.
- Prevent chain-stunning and frustrating lockouts; agree when an attack can be used, how many can be held, and whether the target has a defence.
- Server-authoritative multiplayer validation, attack state and timers; avoid trusting clients for scores or attack results.
- Keep this as a **future mode**; current priorities are Chess Countdown UI redesign, reliability, and New Year's edition.

## Further gameplay decisions — 11 December 2026
- **A ticking countdown clock remains central to Buzz Mode**, despite using multiple-choice rather than voice answers.
- Earned attacks appear as **collectible/stackable icons or counters along the top of the player's screen**. Players may **hold multiple attacks** and unleash several in succession, subject to balancing rules still to be designed.
- **Two-step targeting:** tap an available attack, then tap the opponent's name to deploy it. Provide a clear selected state and avoid accidental activation.
- Proposed attacks: **Freeze / Skip Turn** (target misses a go), and **Time Knock** (deduct **10 seconds** from the selected opponent's remaining clock).
- All players' clocks and attack effects must be server-authoritative, with protection against negative timers, race conditions and abuse. Exact award frequency, inventory caps, timing restrictions and counterplay are undecided.
- Aim for fun, tactical, chaotic multiplayer; originality is not a prerequisite. **Concept only, no implementation yet.**

## Proposed attack: Scratch Card — 11 December 2026
- **Name:** Scratch Card.
- **Effect:** The targeted player's multiple-choice answer options are concealed under a **silver or gold scratch-card coating**. They must **frantically rub/scrub the touchscreen** to reveal the answer text beneath before choosing an answer, while their countdown clock continues ticking.
- Preserve the normal answer-selection mechanic once revealed. This is a playful time-pressure attack, not a change to the underlying correct answer.
- To design later: scratch gesture detection, amount of coating to remove, accessibility fallback, touchscreen performance, accidental answer taps, duration/turn scope, and balancing. **Backlog concept only; do not implement yet.**

## Future audience option — 11 December 2026
- **Kids Mode** is a potential option specifically for Buzz Mode, to be explored later (age-appropriate question selection, presentation and attack balancing to be designed).
- **Explicitly deferred:** finish the existing Classic Countdown and Chess Countdown/multiplayer experience before developing Buzz Mode or Kids Mode. No implementation now.
