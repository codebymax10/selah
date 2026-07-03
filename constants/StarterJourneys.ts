import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

// A single pre-authored day. Mirrors the readable fields of JourneyDay plus the
// hand-written teaching content; runtime fields (index/completed/reflection) are
// added at instantiation.
//
// `explanation` is a single flowing block of warm, faith-strengthening teaching
// (no "Meaning / Context / For today" labels), matching what the in-app teacher
// now writes for plans — only it is hand-authored, instant, and works offline.
// `reflect` holds four prompts in the app's noticing → God → heart → response
// flow; they become the day's reflection questions without a model call.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
> & {
  explanation: string;
  reflect: string[];
};

// A curated, fixed plan. Identical for everyone, instant, offline. The custom
// (AI) path is the personalized one — see generateJourney.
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
    subtitle: 'Meet Jesus through the eyes of those who knew him.',
    blurb: 'The center of the whole story.',
    icon: 'star-outline',
    days: [
      {
        theme: 'The Word became flesh',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 14,
        explanation: `Before there was a world to enter, there was the Word — with God, and himself God. John's breathtaking claim is that this eternal One took on flesh and lived among us, full of grace and truth, so he could be seen, touched, and known. The God who first spoke light into the darkness chose to step into ours in person. As you begin, let that nearness settle over you: the One who made everything has come close enough to be found by you.`,
        reflect: [
          `Which words or images in this passage stand out to you most?`,
          `What does it tell you about God that he would become flesh?`,
          `Where do you long for God to feel less distant and more near?`,
          `What would it look like to welcome him today?`,
        ],
      },
      {
        theme: 'Good news of great joy',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 8, verseEnd: 20,
        explanation: `When God announced his Son's birth, he sent word first not to kings but to shepherds working the night shift — and the sign was a baby lying in a feeding trough. From the very start the good news is "for all people," reaching the ordinary and the overlooked before anyone else. You don't have to climb or qualify to share in this joy; it came down to where you already are. However ordinary your life feels, this announcement is still meant for you.`,
        reflect: [
          `What do you notice about the people God chose to tell first?`,
          `What does this show you about who God draws near to?`,
          `Where do you feel overlooked or ordinary right now?`,
          `What would receiving this "good news of great joy" change today?`,
        ],
      },
      {
        theme: 'Come, follow me',
        bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 14, verseEnd: 20,
        explanation: `Jesus opens his ministry with a simple, weighty call: "Follow me." Ordinary fishermen leave their nets at once — not because they have everything figured out, but because his voice is worth answering. Following him was never about reaching some level of readiness; it is a step taken in trust. He still calls before we feel prepared, and his invitation carries the quiet promise that he will lead the way. You can begin to follow him today, just as you are.`,
        reflect: [
          `What stands out about how the fishermen respond?`,
          `What does Jesus' call reveal about the kind of leader he is?`,
          `What "nets" feel hard for you to leave behind?`,
          `What is one small way you could follow him today?`,
        ],
      },
      {
        theme: 'The life he calls blessed',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12,
        explanation: `Jesus turns our idea of a good life upside down. He calls the poor in spirit, the grieving, the gentle, and the merciful "blessed" — already held in God's favor. These opening words of the Sermon on the Mount show that God's kingdom belongs to people who know their need, not to those who have it all together. So you don't have to perform your way into his blessing. He meets you in your weakness and need, and calls you blessed right there.`,
        reflect: [
          `Which of these "blessings" surprises you most?`,
          `What do they tell you about what God values?`,
          `Where do you feel poor, weary, or hungry for what's right?`,
          `What might change if you believed God calls you blessed there?`,
        ],
      },
      {
        theme: 'Even the wind obeys him',
        bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41,
        explanation: `A storm rises until the boat is nearly swamped, and Jesus is asleep. He wakes, speaks a word, and the wind and waves fall completely still, leaving the disciples to ask, "Who then is this?" The same Jesus who commands the sea is in the boat with you. His peace is not the promise that storms will never come, but the steadier truth that he is present in them — and that nothing you face is beyond his authority.`,
        reflect: [
          `What do you notice about Jesus in the middle of the storm?`,
          `What does his power over the storm show about him?`,
          `What storm in your life feels out of your control?`,
          `What would it look like to trust him there today?`,
        ],
      },
      {
        theme: 'He laid down his life',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `On the cross, in his own agony, Jesus prays for the people killing him — "Father, forgive them" — and promises paradise to a dying criminal beside him. Even here, his mercy never runs out. This is not defeat but love freely poured out to the very end. There is no failure too far, and no person too guilty, for mercy like this. The criminal had nothing to offer but a turning heart — and with Jesus, that was enough.`,
        reflect: [
          `What stands out about how Jesus treats those around him here?`,
          `What does the cross reveal about God's love?`,
          `What in you needs to hear "you will be with me"?`,
          `What would you like to bring honestly to him today?`,
        ],
      },
      {
        theme: 'He is risen',
        bookId: 'john', bookName: 'John', chapter: 20, verseStart: 1, verseEnd: 18,
        explanation: `Mary comes to a grave and finds it empty, then meets the risen Jesus, who calls her by name. Death did not have the last word. John records the small, real details because this is the turning point of the whole story — Jesus is alive. The same Lord who spoke Mary's name knows yours, and his resurrection means your story is not fixed or finished. With him, even what feels buried can begin again.`,
        reflect: [
          `What do you notice in the moment Jesus says Mary's name?`,
          `What does the resurrection tell you about God's power?`,
          `Where do you need new life or a fresh start?`,
          `What would you say to the risen Jesus today?`,
        ],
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
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9,
        explanation: `Paul invites us to trade anxiety for prayer — to bring everything to God with thanksgiving and receive in return a peace that "guards" the heart, deeper than we can explain. What makes this remarkable is that he writes it from prison, so his joy clearly doesn't depend on easy circumstances. Peace begins not by emptying your mind but by handing your worries to God, one at a time. You can start now, turning a single fear into a prayer and trusting him to keep your heart.`,
        reflect: [
          `Which phrase here do you most need to hear today?`,
          `What does it tell you about God that he invites every worry?`,
          `What anxiety could you hand to him right now in prayer?`,
          `What might you thank him for, even in the middle of it?`,
        ],
      },
      {
        theme: 'Cast your cares on him',
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Peter tells us to throw our anxieties onto God — and gives the reason that changes everything: "because he cares for you." Humbling ourselves means trusting that he can carry what we cannot, even under real pressure. Casting a care is an act of trust: you name it honestly, then deliberately leave it with the One who loves you. Whatever weight you've been holding alone, you were never meant to carry it by yourself. He is strong enough, and he cares.`,
        reflect: [
          `What stands out in the reason given: "he cares for you"?`,
          `What does this show about how God sees your worries?`,
          `What care are you still carrying that you could cast on him?`,
          `What would humbling yourself before God look like today?`,
        ],
      },
      {
        theme: 'Come to me, you who are weary',
        bookId: 'matthew', bookName: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30,
        explanation: `To people worn out by demands and rules, Jesus offers not another task but himself: "Come to me… and I will give you rest." His yoke is gentle, and he is humble in heart, sharing the load rather than adding to it. Rest, it turns out, is found in a Person, not a technique. You can come to him tired and still tired — you don't have to fix yourself first. He simply asks you to come, and he meets you there.`,
        reflect: [
          `What do you notice about how Jesus describes himself?`,
          `What does this reveal about God's heart toward the weary?`,
          `What is making you weary right now?`,
          `What would it mean to "come to him" with it today?`,
        ],
      },
      {
        theme: 'The Lord is my shepherd',
        bookId: 'psalms', bookName: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6,
        explanation: `David pictures God as a shepherd who provides, leads to still water and rest, and walks with us even through the darkest valley. Under his care, we lack nothing we truly need. This isn't naïve optimism — David knew real danger, yet trusted the One beside him. Even in the valley you are not alone or unprovided for; the Shepherd is with you, and goodness and mercy follow close behind. You can rest, because the One leading you is good.`,
        reflect: [
          `Which image in this psalm brings you the most comfort?`,
          `What does it tell you about how God leads his people?`,
          `What "valley" are you walking through right now?`,
          `What do you need to trust the Shepherd for today?`,
        ],
      },
      {
        theme: 'Be still and know',
        bookId: 'psalms', bookName: 'Psalms', chapter: 46, verseStart: 1, verseEnd: 11,
        explanation: `Though the earth gives way and nations rage, God remains "our refuge and strength, a very present help in trouble." Into the chaos comes a startling invitation: "Be still, and know that I am God." This song was sung in times of crisis, anchoring frightened hearts in God's steadiness. Being still is not doing nothing; it's letting God be God while you stop straining to hold the world together. You can loosen your grip, because he has never loosened his.`,
        reflect: [
          `What stands out in the call to "be still"?`,
          `What does this psalm show about God when everything shakes?`,
          `What are you trying to control that you could release?`,
          `How could you make space to be still with God today?`,
        ],
      },
      {
        theme: 'Consider the lilies',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34,
        explanation: `Jesus points to birds that don't store up and flowers that don't worry, and shows how completely your Father provides. Worry adds nothing to your life; instead he invites you to "seek first the kingdom" and trust him with tomorrow. Anxiety shrinks when we lift our eyes from ourselves to a caring Father who knows exactly what we need. Today has enough in it, and tomorrow is already in his hands. Seek him first, and let the rest follow.`,
        reflect: [
          `What do you notice about how God cares for small things?`,
          `What does this reveal about your worth to him?`,
          `What worry about tomorrow tends to steal your today?`,
          `What would "seeking first the kingdom" look like for you?`,
        ],
      },
      {
        theme: 'Peace I leave with you',
        bookId: 'john', bookName: 'John', chapter: 14, verseStart: 25, verseEnd: 27,
        explanation: `On the night before he died, Jesus gives his followers peace — "not as the world gives" — and tells their troubled hearts not to be afraid. He promises the Holy Spirit will remain with them, so this peace would outlast even his physical absence. His peace doesn't depend on everything going right; it's a gift he deliberately leaves with those he loves. You can receive it even now, in the middle of what's unfinished, because the Giver is still with you.`,
        reflect: [
          `How is Jesus' peace different from the peace the world offers?`,
          `What does this gift reveal about his love for his followers?`,
          `Where is your heart troubled or afraid right now?`,
          `How might you receive his peace as a gift today?`,
        ],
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
        bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 15, verseEnd: 19,
        explanation: `The Lord's eyes and ears are turned toward those who hurt; he is "near to the brokenhearted" and "saves the crushed in spirit." David wrote this after his own season of fear and rescue, so he speaks from experience, not theory. Your tears are not hidden from God, and they do not push him away — nearness is his response to a broken heart. Whatever you are carrying, you can bring it to him honestly, knowing he is already close.`,
        reflect: [
          `Which words here feel like they were written for you?`,
          `What does this show about where God is when we hurt?`,
          `What part of your heart feels broken or crushed?`,
          `What would you like to tell God, knowing he is near?`,
        ],
      },
      {
        theme: 'Joy comes in the morning',
        bookId: 'psalms', bookName: 'Psalms', chapter: 30, verseStart: 4, verseEnd: 12,
        explanation: `Weeping may stay for the night, the psalm says, "but joy comes in the morning." God turns mourning into dancing — not by pretending the night away, but by promising a dawn beyond it. David sings this after surviving a brush with death, remembering that God's favor outlasts the hardship. If you are in the night now, the morning is still coming. Your grief is real, and so is the God who meets you on the other side of it.`,
        reflect: [
          `What stands out in the picture of mourning turned to dancing?`,
          `What does this psalm reveal about God's timing?`,
          `What "night" are you waiting through right now?`,
          `What small hope could you hold onto today?`,
        ],
      },
      {
        theme: 'I lift my eyes to the hills',
        bookId: 'psalms', bookName: 'Psalms', chapter: 121, verseStart: 1, verseEnd: 8,
        explanation: `When help feels far off, the psalmist lifts his eyes and remembers that his help comes from the Lord, "who made heaven and earth." This God watches over his people and never sleeps. It was a song for travelers on a hard road, a reminder that God guards every step of the journey. You don't have to keep watch alone — the One who keeps you never dozes off. He is with you in your coming and going, today and always.`,
        reflect: [
          `Where does the psalmist say his help comes from?`,
          `What does it mean to you that God never sleeps?`,
          `Where do you need help that feels out of reach?`,
          `What would it look like to "lift your eyes" today?`,
        ],
      },
      {
        theme: 'Hope that does not disappoint',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 1, verseEnd: 5,
        explanation: `Through Jesus we have peace with God, and in his hands even suffering is not wasted: it can produce endurance, then character, then hope. And this hope "does not put us to shame," because God's love has been poured into our hearts. Your pain is not pointless when it is held within his love. He can grow something in you through the hard road that the easy one never could — and the hope it forms will not let you down.`,
        reflect: [
          `What stands out in the path from suffering to hope?`,
          `What does this reveal about how God uses hard seasons?`,
          `Where do you long for endurance or character right now?`,
          `What would it mean to trust that God's love won't fail you?`,
        ],
      },
      {
        theme: 'Light, momentary affliction',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verseStart: 16, verseEnd: 18,
        explanation: `Paul, who suffered greatly, calls his troubles "light and momentary" — not because they were small, but because he weighs them against an eternal weight of glory. He keeps his eyes fixed not on what is seen, but on what is unseen and lasting. Your struggle is real, yet it is not the whole story or the final word. When the present feels crushing, you can lift your eyes to what endures, and let eternity put today's weight in its true proportion.`,
        reflect: [
          `What helps Paul not lose heart?`,
          `What does this passage show about God's eternal perspective?`,
          `What feels heavy and unending to you right now?`,
          `What unseen, lasting thing could you fix your eyes on?`,
        ],
      },
      {
        theme: 'Nothing can separate us',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39,
        explanation: `If God is for us, Paul says, no one and nothing can ultimately stand against us. Not trouble, danger, death, nor anything in all creation can separate us from his love in Christ. He ends a long argument with soaring confidence in God's unbreakable commitment to his people. On your worst and weakest day, God's love for you has not moved an inch. Nothing you are facing has the power to cut you off from the One who holds you.`,
        reflect: [
          `Which of the things on Paul's list speaks to your fears?`,
          `What does this reveal about the strength of God's love?`,
          `What has made you feel far from God lately?`,
          `How would living "more than a conqueror" look today?`,
        ],
      },
      {
        theme: 'He will wipe every tear',
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 7,
        explanation: `John is shown a new heaven and a new earth where God dwells with his people and wipes away every tear — where death, mourning, and pain are no more. This vision was given to suffering Christians so they could see how the whole story ends: not in despair, but in God making "all things new." The hardness you carry now has an expiration date. Let the promised ending steady you in the present and give your hope something solid to stand on.`,
        reflect: [
          `Which part of this promise stirs the most hope in you?`,
          `What does it tell you about God's final intentions?`,
          `What pain are you longing to see God heal?`,
          `How might this hope change how you face today?`,
        ],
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
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15,
        explanation: `Jesus warns against showy, wordy prayer and instead gives us something simple — the Lord's Prayer. Prayer, he shows, is honest conversation with a Father who already knows what you need before you ask. It isn't a performance to get right, but a relationship to step into. So you don't need impressive words to begin. Start where Jesus starts, with "Our Father," and speak to the One who is already listening like a loving parent leaning in.`,
        reflect: [
          `What surprises you about how Jesus teaches us to pray?`,
          `What does the word "Father" reveal about God?`,
          `What keeps prayer feeling hard or awkward for you?`,
          `What is one line of this prayer you could pray today?`,
        ],
      },
      {
        theme: 'Ask, seek, knock',
        bookId: 'matthew', bookName: 'Matthew', chapter: 7, verseStart: 7, verseEnd: 11,
        explanation: `Jesus urges persistence — ask, seek, knock — and promises that a good Father gives good gifts to his children. If even flawed human parents know how to give their children what they need, how much more will God? Prayer is welcomed by him, not grudgingly tolerated. You are invited to keep asking, even for the things you had half given up on. He is not annoyed by your knocking; he is the kind of Father who opens the door.`,
        reflect: [
          `What stands out about the way Jesus describes asking?`,
          `What does this teach about God's heart toward you?`,
          `What have you stopped asking God for?`,
          `What would you like to bring back to him today?`,
        ],
      },
      {
        theme: 'Pour out your heart',
        bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 1, verseEnd: 8,
        explanation: `The psalmist's soul waits in silence for God alone, his only rock and refuge, and out of that trust he invites us to "pour out your heart before him." David wrote this under real pressure, choosing to rest in God rather than panic. Prayer, then, can be raw and unfiltered — God is a safe enough place to empty everything you're holding. You don't have to tidy your feelings before you bring them. Pour them out; he can be trusted with all of it.`,
        reflect: [
          `What do you notice about how David waits on God?`,
          `What does it mean that God is a "refuge"?`,
          `What is on your heart that you've been holding back?`,
          `What would it look like to pour it out to him today?`,
        ],
      },
      {
        theme: 'Pray without ceasing',
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 16, verseEnd: 24,
        explanation: `Paul gathers the Christian life into a few short words: "Rejoice always, pray without ceasing, give thanks in everything." Prayer becomes less a single event and more a running conversation woven through the whole day. These are his closing instructions to a young church, picturing ordinary life soaked in God's presence. Prayer isn't only for quiet moments set apart; you can turn toward God in the middle of anything. He is always within reach, so you can always speak to him.`,
        reflect: [
          `Which of these short commands stands out to you?`,
          `What does "give thanks in everything" reveal about God?`,
          `When in your day do you forget to turn toward God?`,
          `What might "praying without ceasing" look like for you?`,
        ],
      },
      {
        theme: 'When you lack words',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 26, verseEnd: 28,
        explanation: `When we don't even know what to pray, Paul says the Spirit helps us, interceding "with groanings too deep for words." Our weakest, most wordless prayers are carried by God himself. He assures struggling believers that God is at work even in their silent longing. So you don't have to pray perfectly or find the right phrases. When words run out, the Spirit is already praying within you — and your honest groans are heard as clearly as any eloquent prayer.`,
        reflect: [
          `What comfort do you find in the Spirit helping you pray?`,
          `What does this reveal about how involved God is?`,
          `Where do you feel you "don't know what to pray"?`,
          `What would it mean to trust God with even your groans?`,
        ],
      },
      {
        theme: 'A prayer of trust',
        bookId: 'psalms', bookName: 'Psalms', chapter: 27, verseStart: 1, verseEnd: 8,
        explanation: `"The Lord is my light and my salvation; whom shall I fear?" Amid real threats, the psalmist's confidence holds, and his one great desire is to dwell with God and seek his face. His fear is steadied not by escape, but by nearness to God. Prayer deepens when seeking God's face becomes the thing you most want, more than any single answer. Let your heart simply respond to his invitation — "Come" — and bring even your fears into his presence.`,
        reflect: [
          `What stands out about David's confidence here?`,
          `What does this psalm show about what God offers the fearful?`,
          `What fear is loud in your life right now?`,
          `What would "seeking God's face" mean for you today?`,
        ],
      },
      {
        theme: 'Prayer with thanksgiving',
        bookId: 'colossians', bookName: 'Colossians', chapter: 4, verseStart: 2, verseEnd: 6,
        explanation: `Paul urges us to "continue steadfastly in prayer, being watchful in it with thanksgiving." Prayer stays alive through faithful attention and gratitude, not occasional bursts. Writing from chains, he even asks others to pray for him — showing how prayer knits believers together and keeps hearts awake to God. A steady, grateful habit matters more than a perfect one. Begin simply, give thanks as you go, and keep at it, and over time prayer becomes the steady rhythm of your life with God.`,
        reflect: [
          `What does "steadfast" prayer suggest to you?`,
          `What does it reveal about God that Paul keeps thanking him?`,
          `What makes consistency in prayer hard for you?`,
          `What is one way you could build a steadier prayer habit?`,
        ],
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
        bookId: 'john', bookName: 'John', chapter: 3, verseStart: 16, verseEnd: 21,
        explanation: `God so loved the world that he gave his only Son, so that whoever believes in him would not perish but have eternal life. Jesus says this quietly to a curious religious leader at night, summing up the whole gospel in a sentence — and his aim is not to condemn but to save. "The world" is wide enough to include you. God's love is not a vague feeling but a costly gift, already given; all that remains is to receive it.`,
        reflect: [
          `What stands out most in this familiar verse?`,
          `What does it reveal about why God gave his Son?`,
          `Where do you find it hard to believe God loves you?`,
          `What would it mean to receive this gift today?`,
        ],
      },
      {
        theme: 'Love beyond knowledge',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 3, verseStart: 14, verseEnd: 21,
        explanation: `Paul prays that ordinary believers would grasp the width and length and height and depth of Christ's love — a love that "surpasses knowledge" — and so be "filled with all the fullness of God." Notice that he has to pray for it: this love is bigger than our understanding of it, something we keep discovering rather than master. However much you think you know of God's love, there is more. You can ask, as Paul did, to be rooted deeper in a love you will never reach the end of.`,
        reflect: [
          `Which dimension of God's love do you most need to know?`,
          `What does this prayer reveal about God's generosity?`,
          `Where does your grasp of his love feel small?`,
          `What would you ask God to help you know today?`,
        ],
      },
      {
        theme: 'While we were still sinners',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Here is the proof of God's love: Christ died for us "while we were still sinners" — not after we cleaned ourselves up, but while we were weak, ungodly, even his enemies. He made the first move toward us, at the highest cost. This means you can stop trying to earn your way into his love. He loved you at your absolute worst, with his eyes wide open, and that same love holds you now. Nothing in you is too unworthy for a love like that.`,
        reflect: [
          `What stands out about the timing of God's love?`,
          `What does this reveal about the kind of love God has?`,
          `Where have you felt you must earn God's approval?`,
          `How would resting in his love change your day?`,
        ],
      },
      {
        theme: 'The Father runs to meet you',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24,
        explanation: `A son wastes everything and trudges home rehearsing his shame — but while he is still far off, the father sees him, runs to him, embraces him, and throws a feast. Jesus tells this to people who doubted that God welcomes sinners, and it overturns every small picture of him. However far you have wandered, the Father is watching the road for you. When you turn toward home, you'll be met with running feet and open arms, not folded ones.`,
        reflect: [
          `What surprises you about the father in this story?`,
          `What does it reveal about how God feels about your return?`,
          `Where do you feel distant or ashamed before God?`,
          `What would coming home to him look like today?`,
        ],
      },
      {
        theme: 'Called children of God',
        bookId: '1+john', bookName: '1 John', chapter: 3, verseStart: 1, verseEnd: 3,
        explanation: `"See what kind of love the Father has given us, that we should be called children of God" — and that is exactly what we are, even if the world doesn't recognize it. John writes to assure believers of their secure place in God's family. You are not merely forgiven and kept at arm's length; you are adopted, brought in, named as his own. Let "child of God" be the identity you live from today — more true of you than any other name you carry.`,
        reflect: [
          `What stands out in being called a child of God?`,
          `What does this reveal about the Father's love?`,
          `What other identities tend to define you instead?`,
          `How might living as God's child change today?`,
        ],
      },
      {
        theme: 'What love looks like',
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 13, verseStart: 1, verseEnd: 13,
        explanation: `Love is patient and kind, not envious or proud; it bears, believes, hopes, and endures all things — and without it, even the greatest gifts are empty. Paul wrote this to a divided church to show that love is the heart of everything. Read it slowly, but read it first as God's posture toward you: this is exactly how he loves you — patiently, kindly, never giving up. As you receive that love, it becomes the love he forms in you for others.`,
        reflect: [
          `Which description of love stands out to you most?`,
          `What does it mean that God loves you in exactly this way?`,
          `Where do you most need to receive patient, kind love?`,
          `Who might God be inviting you to love like this?`,
        ],
      },
      {
        theme: 'God is love',
        bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 9, verseEnd: 19,
        explanation: `"God is love," John writes, and he proves it by sending his Son so that we might live. Because God loved us first, we are now free to love in return — and "perfect love casts out fear." The whole Christian life rests on being loved by God before we ever loved him. So you don't love, forgive, or rest in order to earn his favor; you do it because you already have it. Let his perfect love begin, today, to quiet your fear.`,
        reflect: [
          `What stands out in "we love because he first loved us"?`,
          `What does this reveal about the source of all love?`,
          `What fear might God's perfect love begin to cast out?`,
          `How could being loved first shape how you live today?`,
        ],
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
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 13,
        explanation: `The Bible opens not with an argument but with a Person: "In the beginning, God." He speaks, and light, sky, sea, and dry land come into being — orderly, good, and on purpose. Everything that exists begins with him, and everything he makes he calls good. Before the world had a maker's mark, it had a Maker. The same God who spoke order into formless chaos can speak into the chaos you carry, and his first word over creation is still: good.`,
        reflect: [
          `What do you notice about how God creates?`,
          `What does this opening reveal about who God is?`,
          `Where do you long for order in your own life?`,
          `What would it mean to begin today with "in the beginning, God"?`,
        ],
      },
      {
        theme: 'Made in his image',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31,
        explanation: `God makes human beings "in his image," male and female, blesses them, and then looks over all he has made and calls it "very good." People are not accidents or afterthoughts; we stand at the center of creation as image-bearers of God himself. This means your worth is not earned, measured by others, or up for debate — it is given by your Maker and stamped into who you are. You can carry yourself today as someone made on purpose, in the image of God, and called very good.`,
        reflect: [
          `What stands out in being made "in God's image"?`,
          `What does this reveal about how God sees people?`,
          `Where do you struggle to believe in your own worth?`,
          `How might living as an image-bearer change today?`,
        ],
      },
      {
        theme: 'What went wrong',
        bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13,
        explanation: `Tempted to doubt God's goodness, the first humans take what was forbidden, and shame, blame, and hiding enter the world. This is the fracture the rest of the Bible sets out to heal — sin separating us from God and from one another. We still hide and point fingers, just as they did. But notice the most hopeful detail: God comes walking into the garden, calling, "Where are you?" Even in our hiding, he is the One who comes looking for us.`,
        reflect: [
          `What do you notice about how things go wrong here?`,
          `What does it reveal that God comes seeking them anyway?`,
          `Where are you tempted to hide from God?`,
          `What would it look like to answer his "Where are you?" today?`,
        ],
      },
      {
        theme: 'A promise to Abraham',
        bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9,
        explanation: `God calls Abram to leave everything familiar and follow him, promising to bless him and, through him, "all the families of the earth." Abram goes, trusting a promise he cannot yet see fulfilled. This is God's rescue plan beginning — one family through whom blessing will eventually reach the whole world in Christ. Faith often means stepping out before the whole path is clear. You can trust God's promises one step at a time, knowing the One who calls you also goes with you.`,
        reflect: [
          `What stands out about Abram's response to God?`,
          `What does this promise reveal about God's intentions for the world?`,
          `Where is God asking you to trust before you can see?`,
          `What would one step of faith look like today?`,
        ],
      },
      {
        theme: 'The Lord rescues his people',
        bookId: 'exodus', bookName: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 22,
        explanation: `Trapped between the sea and an advancing army, Israel is told, "Stand firm and see the salvation of the Lord." Then God parts the waters and brings them through on dry ground. The Exodus became the great rescue Israel remembered forever as proof that God saves. When you are cornered and out of options, God can still make a way where there is none. Salvation is finally his work, not yours — sometimes the most faithful thing is to stand firm and watch him act.`,
        reflect: [
          `What do you notice about God's rescue here?`,
          `What does this show about how God acts for his people?`,
          `Where do you feel trapped or out of options?`,
          `What would it mean to "stand firm and see" God act?`,
        ],
      },
      {
        theme: 'A Savior promised',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 9, verseStart: 2, verseEnd: 7,
        explanation: `Centuries before Bethlehem, Isaiah promises a child who will be called "Wonderful Counselor, Mighty God, Everlasting Father, Prince of Peace" — a King whose government and peace will never end. He speaks this light into a dark and fearful time, foretelling One from David's line who would set everything right. The hope of the world was promised long before it arrived, and God kept his word across the centuries. The same God still keeps his promises to you; what he says, he will do, in his time.`,
        reflect: [
          `Which of these names for the coming King stands out?`,
          `What does this promise reveal about God's plans?`,
          `Where do you need the "Prince of Peace" right now?`,
          `What would it mean to wait on God's promises today?`,
        ],
      },
      {
        theme: 'He carried our sorrows',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 3, verseEnd: 6,
        explanation: `Isaiah describes a servant "pierced for our transgressions" and "crushed for our iniquities," who carries our sorrows and our sins so that "by his wounds we are healed." Written long before the cross, it points ahead to how the promised Savior would rescue us — by bearing what we deserved. Your wrongs were not ignored or excused; they were carried, willingly, by another. Healing comes not from pretending you are fine, but from the One who took your guilt upon himself so you could go free.`,
        reflect: [
          `What stands out in how the servant suffers?`,
          `What does it reveal about the cost of God's rescue?`,
          `What burden do you need him to carry for you?`,
          `How might "by his wounds we are healed" meet you today?`,
        ],
      },
      {
        theme: 'The Savior is born',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 1, verseEnd: 14,
        explanation: `The long-promised Savior finally arrives — not in a palace, but wrapped in cloths and laid in a manger. Angels break into the night with "good news of great joy": "a Savior, who is Christ the Lord." Luke ties the whole story together, for this is the very child Isaiah foretold. Every promise from Genesis onward has been quietly moving toward this moment. God came near, exactly as he said he would — and a God who keeps a promise this large can be trusted with yours.`,
        reflect: [
          `What do you notice about how the Savior enters the world?`,
          `What does this show about the kind of God we have?`,
          `Where do you need to know God has drawn near?`,
          `How might this "good news of great joy" land for you today?`,
        ],
      },
      {
        theme: 'He laid down his life',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `On the cross, Jesus forgives the very people crucifying him and welcomes a dying criminal into paradise. The promised servant is now carrying our sins, just as Isaiah foretold. Here all the threads meet — the rescue begun with Abraham and pictured at the sea reaches its climax. This is where the broken world of Genesis 3 begins to be put right. And the mercy poured out here leaves no one beyond its reach; like the criminal beside him, you need only turn, and you are welcomed.`,
        reflect: [
          `What stands out about Jesus' words from the cross?`,
          `What does the cross reveal about God's love?`,
          `What do you need to bring to him here?`,
          `What would receiving his forgiveness mean today?`,
        ],
      },
      {
        theme: 'He is risen',
        bookId: 'luke', bookName: 'Luke', chapter: 24, verseStart: 1, verseEnd: 12,
        explanation: `The women come to the tomb with spices and grief, only to hear, "He is not here, but has risen." Death is defeated, and the entire story turns toward new life. The resurrection confirms that Jesus is exactly who he claimed to be and that God's long rescue plan has succeeded. The story that began "in the beginning" now opens into a new creation — and the invitation to follow the risen Jesus is yours. Wherever you need new life, his resurrection means it is possible.`,
        reflect: [
          `What do you notice in the angel's words at the tomb?`,
          `What does the resurrection reveal about God's power?`,
          `Where do you need resurrection hope right now?`,
          `What is your next step in following the risen Jesus?`,
        ],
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
        bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 42, verseEnd: 47,
        explanation: `Right after the resurrection, the very first believers settle into a simple shared rhythm: the apostles' teaching, fellowship, meals around a table, and prayer. Their faith isn't a private project — it's a life lived together, marked by glad and generous hearts, and day by day God adds to their number. From the start, following Jesus has been something people do side by side. You were never meant to carry this alone; part of God's gift to you is other people walking the same road, and a place at their table.`,
        reflect: [
          `What do you notice about the rhythm of these first believers' lives?`,
          `What does it reveal about God that he sets new believers in a family?`,
          `Where does your faith feel like something you carry alone?`,
          `What is one step toward community you could take this week?`,
        ],
      },
      {
        theme: 'Abide in the vine',
        bookId: 'john', bookName: 'John', chapter: 15, verseStart: 1, verseEnd: 11,
        explanation: `On his last night, Jesus gives his friends a picture to live by: he is the vine, and they are branches. Fruit doesn't come from a branch straining harder; it comes from staying connected — "apart from me you can do nothing." The Christian life, he says, is less about performing for God and more about remaining in him, the way a branch simply stays where the life is. So begin there. Stay close, keep talking to him, keep returning — and let him grow in you what you could never force.`,
        reflect: [
          `What stands out to you in the picture of the vine and branches?`,
          `What does it reveal about where God says real life comes from?`,
          `Where have you been straining instead of staying connected?`,
          `What would abiding in him look like in your ordinary day?`,
        ],
      },
      {
        theme: 'Fruit the Spirit grows',
        bookId: 'galatians', bookName: 'Galatians', chapter: 5, verseStart: 22, verseEnd: 26,
        explanation: `Love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, self-control — Paul calls these the fruit of the Spirit, not the achievements of the Christian. Fruit isn't bolted onto a tree; it grows from the life inside it. God himself, by his Spirit, produces this character in people who keep in step with him — slowly, season by season. So you don't have to white-knuckle your way into becoming patient or kind. Walk with him daily, and trust the Gardener to grow in you what only he can.`,
        reflect: [
          `Which of these qualities draws you the most as you read the list?`,
          `What does it mean that this is the Spirit's fruit, not your achievement?`,
          `Where have you been trying to change yourself by sheer effort?`,
          `What might keeping in step with the Spirit look like today?`,
        ],
      },
      {
        theme: 'Not neglecting to meet',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 10, verseStart: 19, verseEnd: 25,
        explanation: `Because of Jesus, we can draw near to God with confidence — and in the same breath, the writer says: hold fast, stir one another up to love, and don't neglect meeting together. Drawing near to God and drawing near to his people belong to the same life. This was written to believers tempted to drift away quietly, and the remedy given is simple: keep showing up, keep encouraging each other. Faith that lasts is rarely a solo act. Finding a church — a real gathering of ordinary believers — isn't an extra; it's how God keeps you.`,
        reflect: [
          `What do you notice about how drawing near to God and to people sit together here?`,
          `What does it show about God that he builds encouragement into his design?`,
          `What has kept you distant from a community of believers?`,
          `What would "not neglecting to meet" look like for you this month?`,
        ],
      },
      {
        theme: 'Planted by streams of water',
        bookId: 'psalms', bookName: 'Psalms', chapter: 1, verseStart: 1, verseEnd: 6,
        explanation: `The Bible opens its songbook with a picture of a flourishing life: a tree planted by streams of water, leaves that don't wither, fruit in season. Its secret is simple — this person delights in God's word and returns to it day and night, the way roots keep reaching for water. Not cramming, not homework: a slow, steady habit of drinking deep. You've been doing exactly that these past days. Keep going — a few verses met honestly each day will root you more deeply than any rushed chapters ever could.`,
        reflect: [
          `What do you notice about the tree in this psalm?`,
          `What does it suggest about how God nourishes a life?`,
          `What tends to crowd out time with his word in your days?`,
          `What small, steady reading rhythm could you actually keep?`,
        ],
      },
      {
        theme: 'Salt and light',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 13, verseEnd: 16,
        explanation: `Jesus tells his followers what they now are: salt of the earth, light of the world. Not what they might become after years of study — what they already are, by belonging to him. And the way the light shines is disarmingly ordinary: good works done where people can see them, so that others glimpse the Father behind them. You don't need a platform or perfect answers to point people to God. Your patience at work, your honesty, your quiet kindness — that is the lamp on its stand. Live it, and let it shine.`,
        reflect: [
          `What strikes you about Jesus saying you already are salt and light?`,
          `What does it reveal about how God chooses to be seen in the world?`,
          `Where in your everyday life could your light be shining?`,
          `What is one good, visible act you could offer someone today?`,
        ],
      },
      {
        theme: 'He who began a good work',
        bookId: 'philippians', bookName: 'Philippians', chapter: 1, verseStart: 3, verseEnd: 6,
        explanation: `Paul looks at a young church he loves and tells them the ground of his confidence — not their discipline or progress, but this: "he who began a good work in you will bring it to completion at the day of Jesus Christ." What God starts, God finishes. These days of reading are not a course you've completed; they are the early pages of a work he has begun in you and intends to see through. So keep walking — imperfectly, honestly, one day at a time — held by the One who never abandons what he starts.`,
        reflect: [
          `What stands out in where Paul places his confidence?`,
          `What does it mean to you that God finishes what he begins?`,
          `Where do you doubt that God will keep working in you?`,
          `As this journey ends, what is one rhythm you want to carry forward?`,
        ],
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
 * day (so the day screen never has to call the model for it), and `reflect`
 * becomes the day's `reflectionPrompts`.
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
    bookId: d.bookId,
    bookName: d.bookName,
    chapter: d.chapter,
    verseStart: d.verseStart,
    verseEnd: d.verseEnd,
    explanation: d.explanation,
    reflectionPrompts: d.reflect,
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
      if (!Array.isArray(d.reflect) || d.reflect.length !== 4 || d.reflect.some(q => !q || !q.trim())) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} needs exactly 4 reflect prompts.`);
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
