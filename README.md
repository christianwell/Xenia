# Xenia

Xenia is an ancient Greek concept of hospitality and guest-friendship.
Xenia tracks Hack Club's `#welcome-to-the-club` channel: who's helping newcomers, and who's showing up to huddles?

## What it does?

**Welcome tracking**: when someone posts an intro to the welcome channel, Xenia records it, and replies to that thread count as help interactions. It also tracks whether each helper was the first to reply. On startup, Xenia paginates through the channel's available Slack history and reconstructs exact reply counts, so the leaderboard includes messages from before the bot was running and repairs events missed while it was offline.

**Huddle tracking**: When a huddle start, Xenia basically records it :D

## Commands

- `/xenia-welcome`: opens the past-30-days helper leaderboard by default, with a button to switch to the all-time leaderboard.
- `/xenia-welcome-chart`: refreshes the past-30-days and all-time helper charts in the configured chart channel. Both chart messages also refresh automatically every 24 hours.
- `/xenia-welcome-setgoal <number>`: sets a personal unique-newcomers-helped goal and sends a celebration DM when it is reached.

![welcome](<https://cdn.hackclub.com/019f65e1-03e2-7f54-8fbe-c2685be43ef2/image%20(12).png>)

- `/xenia-huddle`: opens a modal ranking members by time spent in huddles

![huddle](<https://cdn.hackclub.com/019f65e3-4bf0-7560-95e1-931f74d1584b/image%20(13).png>)

## Setup

Copy `.env.example` to `.env`, fill in the Slack values and channel IDs, invite the bot to both channels, then run `docker compose up --build`. For local development, start Postgres and run `bun run dev`; `DEV_CHANNEL` defaults to `WELCOME_CHANNEL` when omitted. Run `bun run typecheck` to generate the Prisma client and check TypeScript, and `bun test` to run the tests.

## Data model

- **User**: id, display name, bot flag
- **WelcomeThread**: one row per thread in the welcome channel
- **WelcomeReply**: one row per tracked Slack reply, keyed by its Slack timestamp
- **WelcomeInteraction**: one aggregate row per (thread, helper) pair, with reply count and first-reply flag
- **WelcomeGoal**: each member's current welcome goal and notification state
- **WelcomeChartState**: the persistent Slack message for each chart period
- **Huddle**: one row per huddle with creator and start/end time
- **HuddleParticipant**: one row per join/leave

Xenia detects huddles mainly in 2 ways:

- message event with `subtype: huddle_thread` for starting huddles
- `user_huddle_changed` event for join/leave
