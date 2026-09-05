import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay, JourneyReading } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

// A single pre-authored day. Mirrors the readable fields of JourneyDay plus the
// hand-written teaching content; runtime fields (index/completed/reflection) are
// added at instantiation.
//
// `explanation` is a single flowing block of warm, faith-strengthening teaching
// (no "Meaning / Context / For today" labels), matching what the in-app teacher
// now writes for plans — only it is hand-authored, instant, and works offline.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
> & {
  explanation: string;
  /** One-line teaser for this day, shown the evening BEFORE it is read (seal
   *  ceremony, home rest card, morning notification). Curiosity, not summary:
   *  it should make tomorrow feel worth opening without giving the day away.
   *  No Bible references or quotation marks — surfaces render it bare. */
  hook: string;
  /** The day's one "sit with it" line (see JourneyDay.pause). Optional: starters
   *  without one ask the companion for a question at read time. */
  pause?: string;
  /** Extra passages behind the chapter, opened from the day's READ rows. Each
   *  note is one bare line (no quotes/refs) saying why it belongs. */
  readings?: JourneyReading[];
};

// A curated, fixed plan. Its reading path and teaching are identical for
// everyone; each day's reflection question is generated from its passage.
export type StarterJourney = {
  /** Stable key used to instantiate and to track selection. */
  key: string;
  title: string;
  /** One calm sentence describing the arc (becomes Journey.subtitle). */
  subtitle: string;
  /** Short line shown on the grid card. */
  blurb: string;
  /** Ionicons name shown on the grid card. */
  icon: string;
  days: StarterDay[];
};

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Who Is Jesus?',
    subtitle: 'Seven days with the people who watched him, in the order they saw it.',
    blurb: 'The center of the whole story.',
    icon: 'star-outline',
    // Written as ONE serial, not seven devotionals: every chapter picks up the
    // thread from yesterday, teaches one concrete thing, and ends on the gap the
    // next chapter fills. The hook is that gap, restated for the evening before.
    days: [
      {
        theme: 'The sentence that should not exist',
        hook: 'Before Bethlehem, before creation — where Jesus actually begins',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 14,
        explanation: `Every other story about Jesus starts with a birth. John starts before there was a world. In the beginning, he writes, was the Word. The Word was with God. And the Word was God. Read that last line again. The man writing it is a Jew. His people had one rule above every other: there is one God, and nothing else gets that name. Say otherwise and you get stoned. And here is John, an old man by the time he writes this, calmly putting his friend in that sentence. That is the puzzle of this whole journey. Not whether Jesus was a good teacher. Everyone agrees on that. The puzzle is how a fisherman who ate with him, saw him tired, saw him cry, ended up writing that the Word was God, and meaning it. Something happened to these people. Over the next days we walk through what they saw, in order, and you decide what to do with it. First question: if God was going to show up in person, who would he tell? You would guess kings. You would be wrong.`,
        pause: 'Before any of this, what do you actually believe about Jesus right now? Say it plainly, even if it is not much.',
        readings: [{ bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 5, note: 'The opening line John is echoing on purpose' }],
      },
      {
        theme: 'Who he told first',
        hook: 'Why God announced his Son to night-shift workers first',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 8, verseEnd: 20,
        explanation: `Shepherds. Out in a field, at night, on the job. They stank of sheep, they missed synagogue because animals do not keep the Sabbath, and their word was worth so little they could not testify in court. Luke, a doctor who checked his sources, writes that the sky filled with angels over these men. Not over the palace a few miles away. Not over the temple. Over the crew nobody would believe. Then it gets stranger. The shepherds find the baby, and then they go and tell everyone. The first people to ever announce that the Messiah had come were men whose testimony was legally worthless. Luke wants you to feel how backwards that is. God did not just let the wrong people in. He started with them. Keep that in your pocket, because it becomes a pattern. Thirty years later, Jesus grows up and walks up to some men at work. What he says to them takes about four seconds, and they drop everything.`,
        pause: 'Who in your life would you never expect God to speak to first? Sit with why.',
        readings: [{ bookId: 'micah', bookName: 'Micah', chapter: 5, verseStart: 2, verseEnd: 4, note: 'Bethlehem, named centuries before the shepherds heard it' }],
      },
      {
        theme: 'Four seconds',
        hook: 'What made four fishermen walk off the job mid-shift',
        bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 14, verseEnd: 20,
        explanation: `Come, follow me. That is the whole pitch. Simon and Andrew are throwing nets. James and John are mending theirs, with their father in the boat. Jesus walks past, says it, and Mark writes that they left at once. No sermon. No miracle yet. No time to think it over. Their father is still sitting in the boat. Why would anyone do that? Rabbis in that world did not recruit. You applied, and they took the best. Jesus flips it. He picks fishermen, not scholars, and he does the asking. To a working man that is absurd and irresistible at the same time: the teacher chose me. It is the first thing we learn about him as an adult, and it matches the shepherds exactly. He goes to people at work and picks them. Notice what he did not do. He did not ask them to believe anything yet. He asked them to walk. The believing came later, from watching. And the first thing they watch him do is climb a hill and say the strangest thing anyone had ever said about who gets to be happy.`,
        pause: 'He asked them to walk before he asked them to believe. What would walking look like for you this week?',
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 5, verseStart: 1, verseEnd: 11, note: 'The same call, with the catch of fish Luke remembers' }],
      },
      {
        theme: 'The wrong list',
        hook: 'The people Jesus calls fortunate — no one saw the list coming',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12,
        explanation: `Picture the crowd on that hill. Sick people, poor people, people who walked for days because they heard he could heal. And the first thing he says to them is a list of who is blessed. Everyone had a version of that list. The Romans: the strong. The religious: the clean. Then Jesus reads his. The poor in spirit. The ones who mourn. The meek. The hungry. The ones who get insulted for his sake. Nobody on the hill expected to hear their own name on it. That is the point. He is not describing what you have to become to get in. He is telling people who already feel disqualified that the kingdom is already theirs. Look at the pattern now: shepherds, fishermen, and now the grieving and the poor. Three days running, he starts with the people nobody starts with. So far that is his teaching. Tomorrow you see what his friends saw when the weather turned, and it is the first time they get scared of him instead of for him.`,
        pause: 'Which line on his list is closest to where you are right now?',
        readings: [{ bookId: 'isaiah', bookName: 'Isaiah', chapter: 61, verseStart: 1, verseEnd: 3, note: 'The promise the poor and the mourning had been waiting on' }],
      },
      {
        theme: 'Scared of him',
        hook: 'The question the disciples whispered when the wind went silent',
        bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41,
        explanation: `Four of these men are professional fishermen. They have seen storms. This one is bad enough that they think they are dying, and Jesus is asleep on a cushion in the back. They wake him up, furious: do you not care? He stands up and talks to the weather. Not a prayer to heaven. A command, the way you would tell a dog to sit. And the sea goes flat. Here is the detail Mark wants you to notice. During the storm they were afraid. After the calm they were terrified. The word he uses is stronger than fear. They look at the man they have been travelling with and whisper: who is this? Jews knew exactly who commands the sea. Only God does that. It is in their oldest songs. So the question in the boat is the question John answered on day one, before you were ready for it. Nobody in that boat had the answer yet. They just had a man who slept through a storm and then ended it. Next you watch the same man do the one thing that should have proved them wrong.`,
        pause: 'They went from afraid to terrified when the danger stopped. What about Jesus unsettles you more than it comforts you?',
        readings: [{ bookId: 'psalms', bookName: 'Psalms', chapter: 107, verseStart: 23, verseEnd: 31, note: 'The old song about who stills a storm' }],
      },
      {
        theme: 'The man next to him',
        hook: 'What Jesus promised the man dying next to him',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `This is where the story should end. The man who calmed the sea is nailed to a beam between two criminals, and the crowd is doing the math out loud: he saved others, let him save himself. If he is who the boat suggested, this cannot be happening. Watch what he does with the strength he has left. He prays for the men hammering the nails. Then one of the criminals, a man with hours to live and nothing to offer, asks to be remembered. And Jesus makes him a promise: today, with me, in paradise. No baptism. No good years to make up for the bad ones. No time. Just a dying man asking, and a dying man saying yes. Look back at the whole week. Shepherds, fishermen, the poor on the hill, and now a convicted criminal, the last person on earth anyone would pick. Every single time, Jesus goes first to the one with nothing. The cross is not the exception to that pattern. It is the pattern taken all the way down. And then he dies. Actually dies. Which makes what happens on Sunday morning either the biggest lie ever told or the reason all of this was written down.`,
        pause: 'The criminal had nothing to offer and asked anyway. What stops you from asking?',
        readings: [{ bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 3, verseEnd: 6, note: 'Written long before, and it reads like a report of that day' }],
      },
      {
        theme: 'He said her name',
        hook: 'She mistook him for the gardener — then he said her name',
        bookId: 'john', bookName: 'John', chapter: 20, verseStart: 1, verseEnd: 18,
        explanation: `The first witness is a woman. In that world a woman could not testify in court either, which puts Mary Magdalene in the same bracket as the shepherds. If you were inventing this story to convince people, you would not start with her. John does. She comes to the tomb while it is still dark, finds it open, and assumes the worst: someone took the body. She is crying so hard she does not recognise the man standing behind her. She thinks he is the gardener. Then he says one word. Her name. And she knows. That is how this whole journey ends: not with an argument, but with someone being known by name by a man who was dead on Friday. Now go back to the sentence that should not exist. The Word was God. The fisherman who wrote it was in the room a week later when Jesus walked through a locked door. He did not write that sentence because it made sense. He wrote it because of what he saw. So the question the boat asked is yours now. Who is this? You have watched what they watched. The pattern held all the way to the end: he goes first to the ones with nothing, and he knows them by name. That includes you.`,
        pause: 'He said her name and she knew. If he said yours right now, what would you want to say back?',
        readings: [{ bookId: 'john', bookName: 'John', chapter: 20, verseStart: 19, verseEnd: 29, note: 'A week later, the locked room' }],
      },
    ],
  },
  {
    key: 'peace-in-anxiety',
    title: 'Finding Peace in Anxiety',
    subtitle: 'A gentle path from worry toward a settled heart.',
    blurb: 'Quiet for a restless mind.',
    icon: 'leaf-outline',
    days: [
      {
        theme: 'Do not be anxious',
        hook: 'A recipe for peace, written from a prison cell',
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9,
        explanation: `Paul invites us to trade anxiety for prayer — to bring everything to God with thanksgiving and receive in return a peace that stands guard over the heart, deeper than we can explain. What makes this remarkable is that he writes it from prison, so his joy clearly doesn't depend on easy circumstances. Peace begins not by emptying your mind but by handing your worries to God, one at a time. You can start now, turning a single fear into a prayer and trusting him to keep your heart.`,
      },
      {
        theme: 'Cast your cares on him',
        hook: 'What to actually do with the weight you keep carrying',
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Peter tells us to throw our anxieties onto God because God cares for us. Humbling ourselves means trusting that he can carry what we cannot, even under real pressure. Casting a care is an act of trust: you name it honestly, then deliberately leave it with the One who loves you. Whatever weight you've been holding alone, you were never meant to carry it by yourself. He is strong enough, and he cares.`,
      },
      {
        theme: 'Come to me, you who are weary',
        hook: 'An open invitation Jesus made to the exhausted',
        bookId: 'matthew', bookName: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30,
        explanation: `To people worn out by demands and rules, Jesus offers not another task but himself, promising rest to those who come to him. His yoke is gentle, and he is humble in heart, sharing the load rather than adding to it. Rest, it turns out, is found in a Person, not a technique. You can come to him tired and still tired — you don't have to fix yourself first. He simply asks you to come, and he meets you there.`,
      },
      {
        theme: 'The Lord is my shepherd',
        hook: 'The most famous poem ever written about not being afraid',
        bookId: 'psalms', bookName: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6,
        explanation: `David pictures God as a shepherd who provides, leads to still water and rest, and walks with us even through the darkest valley. Under his care, we lack nothing we truly need. This isn't naïve optimism — David knew real danger, yet trusted the One beside him. Even in the valley you are not alone or unprovided for; the Shepherd is with you, and goodness and mercy follow close behind. You can rest, because the One leading you is good.`,
      },
      {
        theme: 'Be still and know',
        hook: 'A song written for the moment the ground gives way',
        bookId: 'psalms', bookName: 'Psalms', chapter: 46, verseStart: 1, verseEnd: 11,
        explanation: `Though the earth gives way and nations rage, God remains a refuge and a present source of strength in trouble. Into the chaos comes an invitation to be still and recognize who God is. This song was sung in times of crisis, anchoring frightened hearts in God's steadiness. Being still is not doing nothing; it's letting God be God while you stop straining to hold the world together. You can loosen your grip, because he has never loosened his.`,
      },
      {
        theme: 'Consider the lilies',
        hook: 'What birds and wildflowers know about tomorrow',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34,
        explanation: `Jesus points to birds that don't store up and flowers that don't worry, and shows how completely your Father provides. Worry adds nothing to your life; instead he tells you to put God's kingdom first and trust him with tomorrow. Anxiety shrinks when we lift our eyes from ourselves to a caring Father who knows exactly what we need. Today has enough in it, and tomorrow is already in his hands. Seek him first, and let the rest follow.`,
      },
      {
        theme: 'Peace I leave with you',
        hook: 'The parting gift Jesus gave the night before he died',
        bookId: 'john', bookName: 'John', chapter: 14, verseStart: 25, verseEnd: 27,
        explanation: `On the night before he died, Jesus gives his followers a peace unlike anything the world can offer and tells their troubled hearts not to be afraid. He promises the Holy Spirit will remain with them, so this peace would outlast even his physical absence. His peace doesn't depend on everything going right; it's a gift he deliberately leaves with those he loves. You can receive it even now, in the middle of what's unfinished, because the Giver is still with you.`,
      },
    ],
  },
  {
    key: 'hope-when-hard',
    title: 'Hope When Life Is Hard',
    subtitle: 'Comfort and hope for seasons of pain.',
    blurb: 'For grief and heavy days.',
    icon: 'sunny-outline',
    days: [
      {
        theme: 'Near to the brokenhearted',
        hook: 'Where God stands when a heart breaks',
        bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 15, verseEnd: 19,
        explanation: `The Lord's eyes and ears are turned toward those who hurt; he comes near to broken hearts and helps those whose spirits are crushed. David wrote this after his own season of fear and rescue, so he speaks from experience, not theory. Your tears are not hidden from God, and they do not push him away — nearness is his response to a broken heart. Whatever you are carrying, you can bring it to him honestly, knowing he is already close.`,
      },
      {
        theme: 'Joy comes in the morning',
        hook: 'Why weeping gets the night — but not the morning',
        bookId: 'psalms', bookName: 'Psalms', chapter: 30, verseStart: 4, verseEnd: 12,
        explanation: `Weeping may stay for the night, the psalm says, yet joy returns with the morning. God turns mourning into dancing — not by pretending the night away, but by promising a dawn beyond it. David sings this after surviving a brush with death, remembering that God's favor outlasts the hardship. If you are in the night now, the morning is still coming. Your grief is real, and so is the God who meets you on the other side of it.`,
      },
      {
        theme: 'I lift my eyes to the hills',
        hook: 'A song sung by travelers on a dangerous road',
        bookId: 'psalms', bookName: 'Psalms', chapter: 121, verseStart: 1, verseEnd: 8,
        explanation: `When help feels far off, the psalmist lifts his eyes and remembers that his help comes from the Lord, the maker of heaven and earth. This God watches over his people and never sleeps. It was a song for travelers on a hard road, a reminder that God guards every step of the journey. You don't have to keep watch alone — the One who keeps you never dozes off. He is with you in your coming and going, today and always.`,
      },
      {
        theme: 'Hope that does not disappoint',
        hook: 'What suffering can grow that ease never could',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 1, verseEnd: 5,
        explanation: `Through Jesus we have peace with God, and in his hands even suffering is not wasted: it can produce endurance, then character, then hope. This hope does not leave us ashamed, because God's love has been poured into our hearts. Your pain is not pointless when it is held within his love. He can grow something in you through the hard road that the easy one never could — and the hope it forms will not let you down.`,
      },
      {
        theme: 'Light, momentary affliction',
        hook: 'How a beaten, shipwrecked man could call his troubles light',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verseStart: 16, verseEnd: 18,
        explanation: `Paul, who suffered greatly, sees his troubles as light and temporary beside the eternal glory ahead — not because they were small, but because of what he weighs them against. He keeps his eyes fixed not on what is seen, but on what is unseen and lasting. Your struggle is real, yet it is not the whole story or the final word. When the present feels crushing, you can lift your eyes to what endures, and let eternity put today's weight in its true proportion.`,
      },
      {
        theme: 'Nothing can separate us',
        hook: 'The list of everything that cannot come between you and God',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39,
        explanation: `If God is for us, Paul says, no one and nothing can ultimately stand against us. Not trouble, danger, death, nor anything in all creation can separate us from his love in Christ. He ends a long argument with soaring confidence in God's unbreakable commitment to his people. On your worst and weakest day, God's love for you has not moved an inch. Nothing you are facing has the power to cut you off from the One who holds you.`,
      },
      {
        theme: 'He will wipe every tear',
        hook: 'A look at the very last pages of the whole story',
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 7,
        explanation: `John is shown a new heaven and a new earth where God dwells with his people and wipes away every tear — where death, mourning, and pain are no more. This vision was given to suffering Christians so they could see how the whole story ends: not in despair, but in God making everything new. The hardness you carry now has an expiration date. Let the promised ending steady you in the present and give your hope something solid to stand on.`,
      },
    ],
  },
  {
    key: 'learning-to-pray',
    title: 'Learning to Pray',
    subtitle: 'Simple steps into an honest life of prayer.',
    blurb: 'Start talking to God.',
    icon: 'moon-outline',
    days: [
      {
        theme: 'Teach us to pray',
        hook: 'The prayer Jesus gave when someone finally asked how',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15,
        explanation: `Jesus warns against showy, wordy prayer and instead gives us something simple — the Lord's Prayer. Prayer, he shows, is honest conversation with a Father who already knows what you need before you ask. It isn't a performance to get right, but a relationship to step into. So you don't need impressive words to begin. Start by addressing God as your Father, and speak to the One who is already listening like a loving parent leaning in.`,
      },
      {
        theme: 'Ask, seek, knock',
        hook: 'Why Jesus says to keep knocking on a door that seems shut',
        bookId: 'matthew', bookName: 'Matthew', chapter: 7, verseStart: 7, verseEnd: 11,
        explanation: `Jesus urges persistence — ask, seek, knock — and promises that a good Father gives good gifts to his children. If even flawed human parents know how to give their children what they need, how much more will God? Prayer is welcomed by him, not grudgingly tolerated. You are invited to keep asking, even for the things you had half given up on. He is not annoyed by your knocking; he is the kind of Father who opens the door.`,
      },
      {
        theme: 'Pour out your heart',
        hook: 'How to pray when your feelings are too messy for words',
        bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 1, verseEnd: 8,
        explanation: `The psalmist's soul waits in silence for God alone, his only rock and refuge, and out of that trust he invites us to pour our hearts out before God. David wrote this under real pressure, choosing to rest in God rather than panic. Prayer, then, can be raw and unfiltered — God is a safe enough place to empty everything you're holding. You don't have to tidy your feelings before you bring them. Pour them out; he can be trusted with all of it.`,
      },
      {
        theme: 'Pray without ceasing',
        hook: 'Praying all day without ever folding your hands',
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 16, verseEnd: 24,
        explanation: `Paul ties together continual joy, prayer, and thanksgiving. Prayer becomes less a single event and more a running conversation woven through the whole day. These are his closing instructions to a young church, picturing ordinary life soaked in God's presence. Prayer isn't only for quiet moments set apart; you can turn toward God in the middle of anything. He is always within reach, so you can always speak to him.`,
      },
      {
        theme: 'When you lack words',
        hook: 'Who is praying for you when you run out of words',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 26, verseEnd: 28,
        explanation: `When we don't even know what to pray, Paul says the Spirit helps us and intercedes beyond what words can carry. Our weakest, most wordless prayers are carried by God himself. He assures struggling believers that God is at work even in their silent longing. So you don't have to pray perfectly or find the right phrases. When words run out, the Spirit is already praying within you — and your honest groans are heard as clearly as any eloquent prayer.`,
      },
      {
        theme: 'A prayer of trust',
        hook: 'The one thing David asked for while surrounded by enemies',
        bookId: 'psalms', bookName: 'Psalms', chapter: 27, verseStart: 1, verseEnd: 8,
        explanation: `Amid real threats, the psalmist looks to the Lord as his light and salvation, and his one great desire is to dwell with God and seek his face. His fear is steadied not by escape, but by nearness to God. Prayer deepens when seeking God's face becomes the thing you most want, more than any single answer. Let your heart answer the invitation to come near, and bring even your fears into his presence.`,
      },
      {
        theme: 'Prayer with thanksgiving',
        hook: 'A last word on prayer, written by a man in chains',
        bookId: 'colossians', bookName: 'Colossians', chapter: 4, verseStart: 2, verseEnd: 6,
        explanation: `Paul calls us to steadfast, watchful, thankful prayer. Prayer stays alive through faithful attention and gratitude, not occasional bursts. Writing from chains, he even asks others to pray for him — showing how prayer knits believers together and keeps hearts awake to God. A steady, grateful habit matters more than a perfect one. Begin simply, give thanks as you go, and keep at it, and over time prayer becomes the steady rhythm of your life with God.`,
      },
    ],
  },
  {
    key: 'gods-love',
    title: "God's Love for You",
    subtitle: 'See how deeply and personally you are loved.',
    blurb: 'How God feels about you.',
    icon: 'heart-outline',
    days: [
      {
        theme: 'For God so loved the world',
        hook: 'The most famous sentence in the Bible, said quietly at night',
        bookId: 'john', bookName: 'John', chapter: 3, verseStart: 16, verseEnd: 21,
        explanation: `God so loved the world that he gave his only Son, so that whoever believes in him would not perish but have eternal life. Jesus says this quietly to a curious religious leader at night, summing up the whole gospel in a sentence — and his aim is not to condemn but to save. The whole world is wide enough to include you. God's love is not a vague feeling but a costly gift, already given; all that remains is to receive it.`,
      },
      {
        theme: 'Love beyond knowledge',
        hook: 'A love with a width, a length, a height, and a depth',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 3, verseStart: 14, verseEnd: 21,
        explanation: `Paul prays that ordinary believers would grasp the width and length and height and depth of Christ's love, which reaches beyond knowledge and fills life with God's fullness. Notice that he has to pray for it: this love is bigger than our understanding of it, something we keep discovering rather than master. However much you think you know of God's love, there is more. You can ask, as Paul did, to be rooted deeper in a love you will never reach the end of.`,
      },
      {
        theme: 'While we were still sinners',
        hook: 'Exactly when God decided you were worth dying for',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Here is the proof of God's love: Christ died for us before we cleaned ourselves up, while we were weak, ungodly, even his enemies. He made the first move toward us, at the highest cost. This means you can stop trying to earn your way into his love. He loved you at your absolute worst, with his eyes wide open, and that same love holds you now. Nothing in you is too unworthy for a love like that.`,
      },
      {
        theme: 'The Father runs to meet you',
        hook: 'The only story where God is pictured running',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24,
        explanation: `A son wastes everything and trudges home rehearsing his shame — but while he is still far off, the father sees him, runs to him, embraces him, and throws a feast. Jesus tells this to people who doubted that God welcomes sinners, and it overturns every small picture of him. However far you have wandered, the Father is watching the road for you. When you turn toward home, you'll be met with running feet and open arms, not folded ones.`,
      },
      {
        theme: 'Called children of God',
        hook: 'The name God calls you that the world does not',
        bookId: '1+john', bookName: '1 John', chapter: 3, verseStart: 1, verseEnd: 3,
        explanation: `John marvels at the Father's love in calling us his children, and that is exactly what we are, even if the world doesn't recognize it. John writes to assure believers of their secure place in God's family. You are not merely forgiven and kept at arm's length; you are adopted, brought in, named as his own. Let being God's child be the identity you live from today — more true of you than any other name you carry.`,
      },
      {
        theme: 'What love looks like',
        hook: 'The love chapter — read this time as a letter about you',
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 13, verseStart: 1, verseEnd: 13,
        explanation: `Love is patient and kind, not envious or proud; it bears, believes, hopes, and endures all things — and without it, even the greatest gifts are empty. Paul wrote this to a divided church to show that love is the heart of everything. Read it slowly, but read it first as God's posture toward you: this is exactly how he loves you — patiently, kindly, never giving up. As you receive that love, it becomes the love he forms in you for others.`,
      },
      {
        theme: 'God is love',
        hook: 'What a love with no fear left in it feels like',
        bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 9, verseEnd: 19,
        explanation: `John teaches that God's nature is love, shown by sending his Son so that we might live. Because God loved us first, we are now free to love in return, and mature love drives out fear. The whole Christian life rests on being loved by God before we ever loved him. So you don't love, forgive, or rest in order to earn his favor; you do it because you already have it. Let his perfect love begin, today, to quiet your fear.`,
      },
    ],
  },
  {
    key: 'start-at-beginning',
    title: 'Start at the Beginning',
    subtitle: 'The big story of the Bible, from creation to the risen Christ.',
    blurb: 'New here? Walk the whole arc.',
    icon: 'book-outline',
    days: [
      {
        theme: 'In the beginning, God',
        hook: 'The four words the whole Bible opens with',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 13,
        explanation: `The Bible opens not with an argument but with God already present at the beginning. He speaks, and light, sky, sea, and dry land come into being — orderly, good, and on purpose. Everything that exists begins with him, and everything he makes he calls good. Before the world had a maker's mark, it had a Maker. The same God who spoke order into formless chaos can speak into the chaos you carry, and his first word over creation is still good.`,
      },
      {
        theme: 'Made in his image',
        hook: 'The one thing in all creation stamped with God\'s own image',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31,
        explanation: `God makes human beings in his image, male and female, blesses them, and then looks over all he has made and calls it very good. People are not accidents or afterthoughts; we stand at the center of creation as image-bearers of God himself. This means your worth is not earned, measured by others, or up for debate — it is given by your Maker and stamped into who you are. You can carry yourself today as someone made on purpose, in the image of God, and called very good.`,
      },
      {
        theme: 'What went wrong',
        hook: 'The question God asks people who hide from him',
        bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13,
        explanation: `Tempted to doubt God's goodness, the first humans take what was forbidden, and shame, blame, and hiding enter the world. This is the fracture the rest of the Bible sets out to heal — sin separating us from God and from one another. We still hide and point fingers, just as they did. But notice the most hopeful detail: God comes walking into the garden and calls them out of hiding. Even in our hiding, he is the One who comes looking for us.`,
      },
      {
        theme: 'A promise to Abraham',
        hook: 'One old man\'s journey that changed every family on earth',
        bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9,
        explanation: `God calls Abram to leave everything familiar and follow him, promising that blessing will reach every family of the earth through him. Abram goes, trusting a promise he cannot yet see fulfilled. This is God's rescue plan beginning — one family through whom blessing will eventually reach the whole world in Christ. Faith often means stepping out before the whole path is clear. You can trust God's promises one step at a time, knowing the One who calls you also goes with you.`,
      },
      {
        theme: 'The Lord rescues his people',
        hook: 'Trapped between an army and the sea — then this',
        bookId: 'exodus', bookName: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 22,
        explanation: `Trapped between the sea and an advancing army, Israel is told to stand firm and watch God rescue them. Then God parts the waters and brings them through on dry ground. The Exodus became the great rescue Israel remembered forever as proof that God saves. When you are cornered and out of options, God can still make a way where there is none. Salvation is finally his work, not yours — sometimes the most faithful thing is to stand firm and watch him act.`,
      },
      {
        theme: 'A Savior promised',
        hook: 'A birth announcement written seven centuries early',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 9, verseStart: 2, verseEnd: 7,
        explanation: `Centuries before Bethlehem, Isaiah promises a child known as a wonderful counselor, mighty God, everlasting father, and prince of peace — a King whose government and peace will never end. He speaks this light into a dark and fearful time, foretelling One from David's line who would set everything right. The hope of the world was promised long before it arrived, and God kept his word across the centuries. The same God still keeps his promises to you; what he says, he will do, in his time.`,
      },
      {
        theme: 'He carried our sorrows',
        hook: 'A portrait of the cross, painted centuries before it',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 3, verseEnd: 6,
        explanation: `Isaiah describes a servant wounded because of human sin, carrying our sorrows and guilt so that healing can come through his suffering. Written long before the cross, it points ahead to how the promised Savior would rescue us — by bearing what we deserved. Your wrongs were not ignored or excused; they were carried, willingly, by another. Healing comes not from pretending you are fine, but from the One who took your guilt upon himself so you could go free.`,
      },
      {
        theme: 'The Savior is born',
        hook: 'The promise finally arrives — in a feeding trough',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 1, verseEnd: 14,
        explanation: `The long-promised Savior finally arrives — not in a palace, but wrapped in cloths and laid in a manger. Angels break into the night announcing good news and naming the child as Savior and Lord. Luke ties the whole story together, for this is the very child Isaiah foretold. Every promise from Genesis onward has been quietly moving toward this moment. God came near, exactly as he said he would — and a God who keeps a promise this large can be trusted with yours.`,
      },
      {
        theme: 'He laid down his life',
        hook: 'Where every thread of the story finally meets',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `On the cross, Jesus forgives the very people crucifying him and welcomes a dying criminal into paradise. The promised servant is now carrying our sins, just as Isaiah foretold. Here all the threads meet — the rescue begun with Abraham and pictured at the sea reaches its climax. This is where the broken world introduced in the garden begins to be put right. And the mercy poured out here leaves no one beyond its reach; like the criminal beside him, you need only turn, and you are welcomed.`,
      },
      {
        theme: 'He is risen',
        hook: 'They brought burial spices to a tomb that was empty',
        bookId: 'luke', bookName: 'Luke', chapter: 24, verseStart: 1, verseEnd: 12,
        explanation: `The women come to the tomb with spices and grief, only to meet messengers announcing that Jesus has risen. Death is defeated, and the entire story turns toward new life. The resurrection confirms that Jesus is exactly who he claimed to be and that God's long rescue plan has succeeded. The story that began with creation now opens into a new creation — and the invitation to follow the risen Jesus is yours. Wherever you need new life, his resurrection means it is possible.`,
      },
    ],
  },
  {
    key: 'living-it-out',
    title: 'Living It Out',
    subtitle: 'What following Jesus looks like in ordinary daily life.',
    blurb: 'Faith for the day after.',
    icon: 'footsteps-outline',
    days: [
      {
        theme: 'Life together',
        hook: 'What the very first believers did the day after everything changed',
        bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 42, verseEnd: 47,
        explanation: `Right after the resurrection, the very first believers settle into a simple shared rhythm: the apostles' teaching, fellowship, meals around a table, and prayer. Their faith isn't a private project — it's a life lived together, marked by glad and generous hearts, and day by day God adds to their number. From the start, following Jesus has been something people do side by side. You were never meant to carry this alone; part of God's gift to you is other people walking the same road, and a place at their table.`,
      },
      {
        theme: 'Abide in the vine',
        hook: 'Why trying harder is not how fruit grows',
        bookId: 'john', bookName: 'John', chapter: 15, verseStart: 1, verseEnd: 11,
        explanation: `On his last night, Jesus gives his friends a picture to live by: he is the vine, and they are branches. Fruit doesn't come from a branch straining harder; it comes from staying connected, because life apart from him cannot bear fruit. The Christian life, he says, is less about performing for God and more about remaining in him, the way a branch simply stays where the life is. So begin there. Stay close, keep talking to him, keep returning — and let him grow in you what you could never force.`,
      },
      {
        theme: 'Fruit the Spirit grows',
        hook: 'Nine things you cannot produce by willpower alone',
        bookId: 'galatians', bookName: 'Galatians', chapter: 5, verseStart: 22, verseEnd: 26,
        explanation: `Love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, self-control — Paul calls these the fruit of the Spirit, not the achievements of the Christian. Fruit isn't bolted onto a tree; it grows from the life inside it. God himself, by his Spirit, produces this character in people who keep in step with him — slowly, season by season. So you don't have to white-knuckle your way into becoming patient or kind. Walk with him daily, and trust the Gardener to grow in you what only he can.`,
      },
      {
        theme: 'Not neglecting to meet',
        hook: 'The quiet drift that unravels faith — and its simple remedy',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 10, verseStart: 19, verseEnd: 25,
        explanation: `Because of Jesus, we can draw near to God with confidence — and in the same breath, the writer says: hold fast, stir one another up to love, and don't neglect meeting together. Drawing near to God and drawing near to his people belong to the same life. This was written to believers tempted to drift away quietly, and the remedy given is simple: keep showing up, keep encouraging each other. Faith that lasts is rarely a solo act. Finding a church — a real gathering of ordinary believers — isn't an extra; it's how God keeps you.`,
      },
      {
        theme: 'Planted by streams of water',
        hook: 'The tree whose leaves never wither — and what it drinks',
        bookId: 'psalms', bookName: 'Psalms', chapter: 1, verseStart: 1, verseEnd: 6,
        explanation: `The Bible opens its songbook with a picture of a flourishing life: a tree planted by streams of water, leaves that don't wither, fruit in season. Its secret is simple — this person delights in God's word and returns to it day and night, the way roots keep reaching for water. Not cramming, not homework: a slow, steady habit of drinking deep. You've been doing exactly that these past days. Keep going — a few verses met honestly each day will root you more deeply than any rushed chapters ever could.`,
      },
      {
        theme: 'Salt and light',
        hook: 'What Jesus says you already are — no qualifications needed',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 13, verseEnd: 16,
        explanation: `Jesus tells his followers what they now are: salt of the earth, light of the world. Not what they might become after years of study — what they already are, by belonging to him. And the way the light shines is disarmingly ordinary: good works done where people can see them, so that others glimpse the Father behind them. You don't need a platform or perfect answers to point people to God. Your patience at work, your honesty, your quiet kindness — that is the lamp on its stand. Live it, and let it shine.`,
      },
      {
        theme: 'He who began a good work',
        hook: 'Who finishes what God starts',
        bookId: 'philippians', bookName: 'Philippians', chapter: 1, verseStart: 3, verseEnd: 6,
        explanation: `Paul looks at a young church he loves and grounds his confidence not in their discipline or progress, but in God's commitment to finish the good work he began in them. What God starts, God finishes. These days of reading are not a course you've completed; they are the early pages of a work he has begun in you and intends to see through. So keep walking — imperfectly, honestly, one day at a time — held by the One who never abandons what he starts.`,
      },
    ],
  },
];

const DEFAULT_BASIS: JourneyBasis = { reason: 'understand', experience: 'new', needs: ['reading_path'] };

/**
 * Turn a starter template into a fresh runtime Journey. `profile` (always
 * present post-onboarding) supplies the basis so a future "next journey" can
 * build on it; falls back to a beginner default if absent.
 *
 * The hand-authored teaching content rides along: `explanation` pre-fills the
 * day, while the reflection question is generated from the passage when the
 * reader opens the Reflect block.
 */
export function buildJourneyFromStarter(
  key: string,
  translation: Translation,
  profile: OnboardingProfile | null,
): Journey {
  const starter = STARTER_JOURNEYS.find(s => s.key === key);
  if (!starter) throw new Error(`Unknown starter journey: ${key}`);

  const now = Date.now();
  const days: JourneyDay[] = starter.days.map((d, index) => ({
    theme: d.theme,
    hook: d.hook,
    bookId: d.bookId,
    bookName: d.bookName,
    chapter: d.chapter,
    verseStart: d.verseStart,
    verseEnd: d.verseEnd,
    explanation: d.explanation,
    ...(d.pause ? { pause: d.pause } : {}),
    ...(d.readings ? { readings: d.readings.map(r => ({ ...r })) } : {}),
    index,
    completed: false,
  }));
  const basis: JourneyBasis = profile
    ? { reason: profile.reason, experience: profile.experience, needs: profile.needs }
    : DEFAULT_BASIS;

  return {
    id: `journey-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: starter.title,
    subtitle: starter.subtitle,
    starterKey: starter.key,
    createdAt: now,
    days,
    translation,
    basis,
  };
}

// ── What to read next ────────────────────────────────────────────────────────
// Hand-authored pastoral sequencing for the completion moment: each starter
// names, in order, the starters that most naturally follow it. The first one
// the reader hasn't already finished wins; when a list runs dry (or the
// finished journey was custom-built), the suggestion falls through to the
// custom path. Deliberately dumb — no model call, instant and offline, and the
// sequencing stays a human content decision.
const NEXT_STARTER: Record<string, string[]> = {
  'who-is-jesus': ['living-it-out', 'gods-love'],
  'start-at-beginning': ['who-is-jesus', 'living-it-out'],
  'gods-love': ['living-it-out', 'learning-to-pray'],
  'peace-in-anxiety': ['gods-love', 'learning-to-pray'],
  'hope-when-hard': ['gods-love', 'peace-in-anxiety'],
  'learning-to-pray': ['living-it-out', 'who-is-jesus'],
  'living-it-out': ['who-is-jesus'],
};
const DEFAULT_NEXT = ['living-it-out'];

export type NextJourneySuggestion =
  | { kind: 'starter'; starter: StarterJourney }
  | { kind: 'custom' };

/**
 * Pick the one journey to recommend when `finished` completes. `history` is the
 * graduated-journeys list; the just-finished journey is excluded explicitly so
 * this works whether or not it has been moved into history yet.
 */
export function suggestNextJourney(finished: Journey, history: Journey[]): NextJourneySuggestion {
  const done = new Set<string>();
  if (finished.starterKey) done.add(finished.starterKey);
  for (const j of history) {
    if (j.starterKey) done.add(j.starterKey);
  }
  const ordered = (finished.starterKey && NEXT_STARTER[finished.starterKey]) || DEFAULT_NEXT;
  for (const key of ordered) {
    if (done.has(key)) continue;
    const starter = STARTER_JOURNEYS.find(s => s.key === key);
    if (starter) return { kind: 'starter', starter };
  }
  return { kind: 'custom' };
}

// Dev-only integrity guard: runs at import time so a malformed starter is
// impossible to miss (the app red-screens with a precise message in dev).
if (__DEV__) {
  const seenKeys = new Set<string>();
  for (const s of STARTER_JOURNEYS) {
    if (seenKeys.has(s.key)) throw new Error(`StarterJourneys: duplicate key "${s.key}".`);
    seenKeys.add(s.key);
    if (s.days.length < 5) {
      throw new Error(`StarterJourneys: "${s.key}" has only ${s.days.length} days (need >= 5).`);
    }
    for (const d of s.days) {
      const book = BIBLE_BOOKS.find(b => b.id === d.bookId);
      if (!book) throw new Error(`StarterJourneys: "${s.key}" has unknown bookId "${d.bookId}".`);
      if (book.name !== d.bookName) {
        throw new Error(`StarterJourneys: "${s.key}" bookName "${d.bookName}" != canonical "${book.name}".`);
      }
      if (d.chapter < 1 || d.chapter > book.chapters) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} has no chapter ${d.chapter}.`);
      }
      if (d.verseStart < 1) throw new Error(`StarterJourneys: "${s.key}" bad verseStart in ${d.bookName} ${d.chapter}.`);
      if (d.verseEnd != null && d.verseEnd < d.verseStart) {
        throw new Error(`StarterJourneys: "${s.key}" verseEnd < verseStart in ${d.bookName} ${d.chapter}.`);
      }
      if (!d.explanation || d.explanation.trim().length < 40) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} is missing an explanation.`);
      }
      if (!d.hook || d.hook.trim().length < 10 || d.hook.length > 90 || /["“”]|\d+:\d+/.test(d.hook)) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a missing or malformed hook.`);
      }
      if (d.pause != null && (d.pause.trim().length < 10 || d.pause.length > 160 || /["“”]|\d+:\d+/.test(d.pause))) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed pause line.`);
      }
      for (const r of d.readings ?? []) {
        const rb = BIBLE_BOOKS.find(b => b.id === r.bookId);
        if (!rb || rb.name !== r.bookName || r.chapter < 1 || r.chapter > rb.chapters || r.verseStart < 1 || (r.verseEnd != null && r.verseEnd < r.verseStart)) {
          throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed reading (${r.bookId} ${r.chapter}).`);
        }
        if (r.note != null && (r.note.trim().length < 6 || r.note.length > 90 || /["“”]|\d+:\d+/.test(r.note))) {
          throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed reading note.`);
        }
      }
    }
  }
  for (const [from, nexts] of Object.entries(NEXT_STARTER)) {
    if (!seenKeys.has(from)) throw new Error(`StarterJourneys: NEXT_STARTER has unknown key "${from}".`);
    for (const to of nexts) {
      if (!seenKeys.has(to)) throw new Error(`StarterJourneys: NEXT_STARTER["${from}"] points to unknown key "${to}".`);
      if (to === from) throw new Error(`StarterJourneys: NEXT_STARTER["${from}"] suggests itself.`);
    }
  }
  for (const to of DEFAULT_NEXT) {
    if (!seenKeys.has(to)) throw new Error(`StarterJourneys: DEFAULT_NEXT points to unknown key "${to}".`);
  }
}
