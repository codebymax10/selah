# Selah App Overview

This document is the product-level source of truth for what Selah is, what it does, and the experience it is intended to provide. It describes the app from a user's perspective rather than documenting individual implementation files.

## Product Summary

Selah is a private, personalized Bible-reading and Christian faith companion for iOS and Android. It helps people read and understand Scripture, build a consistent spiritual rhythm, find biblical guidance for everyday situations, and save what matters to them.

The app combines:

- A complete Bible reader with multiple translations
- Personalized daily Scripture and recommendations
- Guided and custom reading journeys
- A Scripture-grounded AI assistant called Ask Selah
- Verse and chapter explanations
- Highlights, notes, saved insights, and a personal Library
- Prayer and devotional support based on real Bible passages
- Gentle reading streaks and local reminders

Selah is designed as a quiet, personal space rather than a social platform. It does not center on public profiles, feeds, groups, competition, or advertising.

## Intended Audience

Selah is for people at different stages of Bible familiarity, including:

- Someone opening the Bible for the first time
- Someone trying to build a regular reading habit
- Someone looking for biblical guidance in a difficult season
- Someone who wants passages explained in simpler language
- Someone who wants to go deeper through study, reflection, and prayer

The app adapts its language and recommendations based on the user's stated experience and needs.

## Main Navigation

Selah has four primary tabs:

1. **Home** — Daily Scripture, reading journey progress, emotional guidance, prayer, and streaks
2. **Bible** — The complete Bible reader, search, highlighting, notes, sharing, and explanations
3. **Ask** — Scripture-grounded questions and follow-up conversations
4. **Library** — Saved highlights, notes, Ask insights, and Bible explanations

The Account screen is opened from the avatar on Home instead of appearing as a fifth visible tab.

## Onboarding and Personalization

Before entering the main app, a new user completes a short onboarding experience. Selah asks:

- Why the person came to the app
- What kind of help they want
- What name they would like the app to use
- How familiar they are with the Bible

Example reasons include understanding the Bible, growing closer to God, building a daily habit, finding guidance, and going deeper. Example needs include simple explanations, relevant verses, reading paths, reflection questions, prayer help, and answers about faith. Custom responses are also supported.

These answers shape the experience. They influence:

- The first daily verse shown on Home
- Suggested questions in Ask Selah
- The tone and level of explanations
- Recommended reading journeys
- Custom journey ideas

The personalization reveal recommends one existing, prewritten reading plan from the user's explicit reason, needs, and Bible experience. It shows why the plan fits, today's title and preview, and two choices: **Start today's reading** or **Explore Selah instead**. It does not generate an AI plan or infer a personal struggle from free text.

Apple/Google sign-in and **Continue as guest** follow that choice. Starting opens the real first day directly; exploring opens Home with the recommendation available to start later. The choice survives interrupted authentication. Returning accounts retain their existing active journey and completed history rather than having them replaced by the recommendation. A returning-user sign-in shortcut is also available on Welcome.

The first day is optional and can be left at any time. Journey-day and focused-passage scroll positions are remembered locally, alongside the existing passage-read ticks and day completion. On first-day completion, the screen stays open with tomorrow's topic, **Continue to Home**, and an optional **Remind me tomorrow** button. Only that button requests notification permission; automatic reminder invitations are suppressed during the first-reading flow. Enabling reminders here starts the schedule no earlier than the following day.

## Home

Home is the personalized center of Selah. It greets the user by name and brings together the parts of the app that are most relevant today.

### Reading Journey Card

The main journey card changes with the user's progress:

- If no journey is active, it invites the user to choose one
- If a journey is active, it shows the current day, theme, and Scripture reference
- If today's reading is complete, it encourages the user to return tomorrow while still allowing them to read ahead
- If a journey has been completed, it recommends another journey or a custom one

### Worth Returning To

The daily Scripture card shows a verse chosen from the user's own saved highlights and curated verses connected to their onboarding needs.

As the user saves more single-verse highlights, Selah increasingly brings those verses back into rotation. Curated verses use the currently selected Bible translation, while saved highlights preserve the wording and translation in which they were saved.

The user can ask for a short devotional reflection grounded in the verse and can open the verse in the full Bible reader.

### Bring It to Scripture

This feature helps users find Scripture based on how they are feeling. Current feelings include:

- Anxious
- Afraid
- Weary
- Discouraged
- Lonely
- Tempted
- Grateful
- Angry
- Overwhelmed
- Guilty
- Doubting
- Grieving
- Restless
- Hopeless

Each feeling has a curated collection of relevant passages and a short context line. The user can view another passage, open the full Scripture, or generate a short prayer grounded in the selected passage.

## Guided Reading Journeys

Journeys are structured reading plans that guide users through Scripture one day at a time.

Current curated journeys include:

- **Getting to Know Jesus** — 7 days
- **When Worry Takes Over** — 7 days
- **Faith on Hard Days** — 7 days
- **Talk to God Honestly** — 7 days
- **Loved Before You Achieve** — 7 days
- **The Story You Belong In** — 10 days
- **Following Jesus on Monday** — 7 days

Every curated day opens with an original, beginner-friendly devotional that teaches one practical Christian lesson, grounded in a focused Bible passage. Each includes a fresh daily title, an honest preview hook, and a hand-authored reflection question. The devotional comes before the Scripture reading rows and is bundled with the app for immediate, offline access. Custom journeys use the same editorial approach when their devotionals are generated.

When a curated plan’s passages change, an untouched saved plan picks up the new edition. Plans with reading progress, reflections, or prayers keep their original edition so personal responses stay attached to the passages that prompted them. Starting the plan again uses the new edition.

Each journey day can contain:

- A theme and Bible reference
- Focused Scripture text
- A practical devotional that teaches a Christian truth and a concrete way to respond
- A personal reflection question
- A private written response
- A short response to the user's reflection
- An optional Scripture-grounded prayer
- A completion action and progress update

Users can move between days, read ahead, and open the full chapter in the Bible reader. Opening a journey passage preserves the Bible tab’s reading position. Leaving that passage’s chapter ends its Done reading action; the exit control still returns to the day. Completed journeys are kept in journey history and may be started again as a fresh reading.

Only one journey is active at a time. Starting a different journey before finishing the current one requires confirmation.

### Custom Journeys

Selah can create a personalized journey around a situation or spiritual goal described by the user, such as:

- Feeling anxious about the future
- Wanting to understand Jesus better
- Learning to forgive
- Feeling distant from God

The app creates a preview containing a title, subtitle, daily themes, and Scripture references. The user can revise the plan with natural-language feedback before starting it.

## Bible Reader

The Bible reader contains all 66 books of the Protestant Bible and supports multiple translations.

Current translations shown in the app include:

- NLT — New Living Translation
- NIV — New International Version
- WEB — World English Bible
- KJV — King James Version
- ASV — American Standard Version
- WEBBE — World English Bible, British Edition
- BBE — Bible in Basic English
- Darby
- DRA — Douay-Rheims
- OEB-US — Open English Bible, US spelling
- OEB-CW — Open English Bible, Commonwealth spelling

NLT is the default translation.

### Reading and Navigation

Users can:

- Browse books by Old and New Testament
- Choose a chapter from a chapter grid
- Move with previous and next controls
- Swipe horizontally between chapters
- Return to recently opened passages
- Open directly to a verse or verse range from another part of the app
- Leave a focused passage and continue reading the full chapter

The app remembers the user's last-read location and translation.

### Highlights, Notes, and Sharing

Users can select one or multiple verses, including noncontiguous verses, and then:

- Highlight them in one of five colors
- Remove an existing highlight
- Add or edit a note
- Share the selected Scripture through the native share sheet
- Request an explanation

Highlights and notes can cover verse ranges. Notes appear with an indicator in the reader.

### Bible Explanations

Selah can explain:

- A single verse
- A selected passage
- An entire chapter

Explanations are kept concise and grounded in the selected Scripture. Users can ask follow-up questions in the same explanation view and save the explanation and conversation to the Library.

### Bible Search

Bible search accepts topics, situations, or natural-language questions rather than requiring exact wording. Selah identifies relevant canonical references, and the app then retrieves the actual Scripture text in the current translation.

Search results include a short explanation of why each passage is relevant and can be opened directly in the Bible reader.

### Reader Appearance

The Bible reader supports:

- Light and dark reading surfaces
- Newsreader, Source Serif, and system fonts
- Adjustable font size
- Adjustable line spacing
- A live appearance preview
- Resetting to the default reading style

The Bible reader's theme is independent from the rest of the app's light visual shell.

### Offline Caching

Recently accessed Bible chapters are cached on the device. Selah also preloads adjacent chapters and journey passages to make navigation feel faster and to allow previously cached text to remain available without another request.

The app does not currently provide a manual whole-Bible offline download manager.

## Ask Selah

Ask Selah is a conversational Bible assistant for questions about Scripture, faith, and applying biblical teaching to life.

Users can ask questions such as:

- What does the Bible say about anxiety?
- How can I forgive someone who hurt me?
- Why did Jesus speak in parables?
- Where can I read about trusting God?

Suggested starting questions are personalized using the user's onboarding needs.

### Grounded Answers

Ask Selah is designed to answer from Scripture rather than relying only on general model knowledge:

1. It finds relevant Bible references
2. The app retrieves the actual text of those passages
3. The passages are supplied as grounding material
4. Selah writes a short, conversational answer based on that material

Bible references in an answer are interactive, and supporting passage cards open in the Bible reader.

If a request is unrelated to Scripture or cannot be answered responsibly within the app's purpose, Selah can decline instead of inventing an answer.

### Follow-up Conversations and Saved Insights

Users can continue with follow-up questions. Selah may find additional relevant passages while avoiding duplicates from earlier in the conversation.

The full conversation can be saved as an Insight. A saved Insight includes the original question, answer, passages, and follow-up transcript. Opening it from the Library restores the conversation so it can continue.

Recent Ask history and saved Library Insights are separate. Deleting a recent conversation does not automatically delete a deliberately saved Insight.

## Library

The Library is the user's private collection of saved content.

It contains:

- Highlights
- Notes
- Ask Insights
- Bible explanations
- Previously created reflection records where applicable

Users can:

- Search saved content and references
- Filter by content type
- Filter by Bible book
- Sort by newest, oldest, or Bible order
- Open an item in the correct part of the app
- Edit notes
- Continue saved Ask or explanation conversations
- Delete items with confirmation

Items are grouped into time periods such as Today, This Week, This Month, and Earlier.

A general Bible-reader reflection feature exists in the data model but is currently disabled in the interface. Reflections inside guided journeys remain active and stay within the journey rather than being added to the Library.

## Streaks and Reading Rhythm

Selah tracks a gentle activity streak. An active day is recorded when the user opens or returns to the app, and dates connected to saved Library activity are also included.

This is an activity-with-Selah streak rather than a strict count of completed Bible chapters.

The streak view shows:

- Current streak
- Activity over the last seven days
- Longest streak
- Total active days

For signed-in accounts, active dates can synchronize across devices.

## Notifications

Notifications are off by default. The onboarding first reading uses the optional completion-screen reminder button described above; seeing that button counts as the one-time invitation, including when the reader leaves it alone. Outside this flow, Selah offers to enable reminders once, after the first meaningful action: finishing a journey day, closing a verse or chapter explanation, leaving a viewed Ask answer (New question or switching tabs), or saving a highlight or creating a note. The invitation appears over the current screen after the action finishes; journey completion shows it over Home after the seal. Loading, synced history, and simply opening Home do not trigger it.

Users can select a morning or evening rhythm. Reminders are scheduled locally on the device and may contain:

- A prompt to continue the active journey
- A saved verse worth revisiting
- A curated daily verse
- A gentle invitation to return after time away

Journey reminders open the relevant day. Verse reminders open Home.

Selah does not currently use notifications for server-driven promotional campaigns.

## Accounts and Guest Access

Selah supports Apple sign-in, Google sign-in, and guest access.

### Guest Experience

Guests can use the main app, read Scripture, save personal content locally, follow journeys, and sample AI features. Guest personal content remains on the device.

Current guest AI allowances include:

- 3 Ask questions
- 5 Bible explanations
- 2 custom journey operations
- 14 journey-day AI readings
- 4 prayer or devotional extras
- 12 Bible searches

Guests can later upgrade to Apple or Google. Selah attempts to preserve their content and, when necessary, offers a choice to merge it with an existing account.

### Permanent Accounts

Signed-in accounts can synchronize their personal data through Supabase. This includes profile information, preferences, reading position, Library content, Ask conversations, active dates, and journey progress.

Users can sign out or permanently delete their account from Account settings.

## Account and Settings

The Account area includes:

- Identity and guest/account status
- Sync status
- Name and Bible-experience settings
- Default Bible translation
- Notification preferences
- Library and Ask history controls
- Feedback and problem reporting
- Privacy Policy and Terms of Service
- Sign-out and account-deletion controls
- App version information

Guests also see account-upgrade options and remaining AI allowances.

A developer-facing Restart Setup option is currently visible. It restarts onboarding without deleting saved Library content or history.

## Data and Synchronization

Personal app data is separated by identity so content from one account does not appear under another account.

Identity-scoped data includes:

- Onboarding profile
- Library
- Ask history and follow-ups
- Reading history
- Last-read position
- Translation and reader appearance
- Journey state and history
- Notification preferences
- Active streak dates

Bible chapter cache data is shared on the device because the Scripture text for a translation is not user-specific.

Signed-in synchronization merges saved content across devices. Deletion markers are retained so an older device cannot accidentally restore an item that was deleted elsewhere. Cloud records are protected with user-level database access policies.

## AI Behavior and Safety

AI requests are sent through a controlled server function. The mobile client does not choose the underlying model, system instructions, temperature, or response limits.

The server supports structured operations for:

- Ask Selah and follow-ups
- Semantic Bible search
- Verse, passage, and chapter explanations
- Saved passage conversations
- Devotionals and prayers
- Custom journey generation and revision
- Journey-day content

Requests are subject to authentication, input validation, size limits, per-feature quotas, short-term rate limits, and daily safety budgets.

The AI is instructed to:

- Ground answers in supplied Bible passages
- Preserve real references
- Avoid inventing verses or quotations
- Be careful with differing Christian interpretations
- Respond compassionately to grief, doubt, temptation, and personal struggles
- Decline irrelevant, abusive, or unsafe requests

User input is sent to the AI service only when the user intentionally activates an AI feature.

## Privacy

Selah is designed around private spiritual use.

Product analytics use coarse, pseudonymous events and intentionally exclude the contents of:

- Ask questions
- Notes
- Prayers
- Journey prompts and titles
- Reflection answers
- Verse-level reading activity

Production crash reporting is configured without session replay and with personally identifiable information disabled or removed.

Feedback and support messages are intentionally stored when a user submits them because their text is needed to investigate or respond.

Signed-in cloud data is stored in Supabase and protected by user-specific access rules. Guest personal content is primarily device-local.

## Design Direction

Selah should feel calm, warm, thoughtful, and premium rather than technical or gamified.

Its visual identity includes:

- Warm cream and parchment backgrounds
- Terracotta, amber, bronze, and gilt accents
- Editorial serif typography
- Large, spacious headings
- Fine dividers and subtle ornamentation
- Gentle animation and restrained haptics
- Native or glass-like navigation surfaces

The intended emotional tone is a quiet place to pause with Scripture — closer to a well-made devotional or fine-print Bible than a conventional productivity app.

## Platform and Product Boundaries

Selah is primarily a native mobile app for iOS and Android. It is portrait-oriented and does not currently target iPad as a dedicated experience.

The current product does not include:

- A social feed or public profiles
- Church, group, or friend-management features
- Competitive leaderboards
- Audio Bible playback
- Sermon hosting
- A manual full-Bible offline download manager
- Advertising
- An active subscription checkout or in-app purchase flow
- Server-driven marketing notifications

Its focus is personal Bible reading, private reflection, saved study material, guided spiritual rhythms, and Scripture-grounded assistance.

## One-Sentence Description

Selah is a personalized Bible app that combines Scripture reading, guided journeys, private study tools, daily encouragement, and carefully grounded AI assistance to help people understand the Bible and build a meaningful rhythm with it.
