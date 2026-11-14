import type { DetourContent } from '@/constants/bookJourneys/specials';

// The four detours on the road's Acts stretch (ROAD.md), keyed by stop:
// acts:8, acts:17, acts:22 and acts:27.
export const ACTS_DETOURS: Record<string, DetourContent> = {
  'acts:8:detour': {
    key: 'acts:8:detour',
    title: 'What the traveler was reading',
    hook: 'A servant is led like a lamb to the slaughter and never says a word',
    passages: [
      { bookId: 'isaiah', bookName: 'Isaiah', chapter: 52, verseStart: 13 },
      { bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 1 },
    ],
    intro: `The last chapter left us on a desert road, with an Ethiopian official reading aloud in his chariot and asking Philip whether the prophet meant himself or someone else. Today we read the passage he had open.

It comes from the book of Isaiah, written centuries before Jesus. This poem is about someone God calls his servant, who suffers terribly and is then lifted high. It begins near the end of one chapter and runs through the next.`,
    marks: [
      { chapter: 53, verse: 7, phrase: 'lamb to the slaughter', note: 'This is where the official was reading. Think of Jesus before Pilate in Mark, saying nothing at all' },
      { chapter: 53, verse: 8, phrase: 'Unjustly condemned|land of the living', note: 'Acts quotes an old Greek translation of Isaiah, so the lines the official read differ a little from these' },
      { chapter: 53, verse: 10, phrase: 'crush him|bruise him', note: 'A hard line to read. The poem calls this suffering part of God’s plan, then promises the servant life beyond it' },
      { chapter: 53, verse: 12, phrase: 'sins of many|sin of many', note: 'In Mark, Jesus said he came to give his life for many. He may well have had this line in mind' },
    ],
    explanation: `The official’s question was a good one, and readers are still asking it. Philip began with this passage and told him about Jesus, and after reading Mark you can see why: an innocent man condemned, silent before his judges, dying among criminals, his suffering somehow for the sake of others.

Jewish readers have long answered the question differently. Elsewhere Isaiah calls the people of Israel God’s servant, and many Jewish interpreters read this poem as Israel’s own story, a people who suffered exile and scorn and were never abandoned by God. It is a serious reading, held by devout people for many centuries.

Now you’ve read the whole poem the official was reading from. Acts nine returns to Saul, on his way to Damascus with letters to arrest the believers there.`,
  },
  'acts:17:detour': {
    key: 'acts:17:detour',
    title: 'Where Paul began',
    hook: 'God speaks light into the dark, makes people in his image, then rests',
    passages: [
      { bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1 },
      { bookId: 'genesis', bookName: 'Genesis', chapter: 2, verseStart: 1, verseEnd: 3 },
    ],
    intro: `In Athens, Paul spoke to people meeting the Bible for the first time, so he didn’t begin with the prophets. He began with the God who made the world and everything in it, and who made every nation from one man. He was drawing on the Bible’s opening page, so today we read it.

Many creation stories told by Israel’s neighbors were about gods at war. This one is calm and orderly, with lines that come back again and again, almost like a song.`,
    marks: [
      { chapter: 1, verse: 16, phrase: 'two great lights', note: 'Many peoples worshiped the sun and moon. Genesis doesn’t even name them here; they are simply lights God made' },
      { chapter: 1, verse: 27, phrase: 'image of God', note: 'Kings set up statues as their image in the lands they ruled. Here, every human being is God’s image' },
      { chapter: 2, verse: 3, phrase: 'blessed the seventh day', note: 'This is where the Sabbath comes from, the weekly day of rest you watched Jesus argue about in Mark' },
    ],
    explanation: `Walking through Athens, Paul had been troubled by the city’s idols, and this page helps explain why. Here the sun, moon and stars aren’t gods to be feared, and the great creatures of the sea aren’t monsters to be fought. They are simply things God made and called good. And people aren’t an afterthought or servants for hungry gods: every one of them is made in God’s image.

That was the foundation Paul laid for listeners who had no Bible. In that speech, before he came to Jesus, he told them who God is and who they are, and that every nation belongs to one human family. Only then did he speak of the man God raised from the dead.

Next, we rejoin Paul as he leaves Athens for Corinth.`,
  },
  'acts:22:detour': {
    key: 'acts:22:detour',
    title: 'The worst of them all',
    hook: 'Paul remembers hunting down believers and calls himself the worst sinner of all',
    passages: [
      { bookId: '1+timothy', bookName: '1 Timothy', chapter: 1, verseStart: 12, verseEnd: 17 },
    ],
    intro: `Yesterday Paul stood on the fortress steps and told a furious crowd how Jesus stopped him on the road to Damascus. Today we read what that turnaround came to mean to him.

These lines come from a letter to Timothy, the young helper who joined Paul in Acts sixteen. The letter carries Paul’s name, though scholars debate whether he wrote it himself or a follower wrote it later in his name.`,
    marks: [
      { chapter: 1, verse: 13, phrase: 'persecuted his people|a persecutor', note: 'He means the years after he held the coats at Stephen’s death, when he dragged believers off to prison' },
      { chapter: 1, verse: 15, phrase: 'save sinners', note: 'In Mark chapter two, Jesus said he came for sinners, not the righteous. Here Paul puts himself at the top of that list' },
      { chapter: 1, verse: 16, phrase: 'prime example|an example|a pattern', note: 'Paul sees his own life as a sample of God’s patience: if he could be forgiven, nobody is out of reach' },
    ],
    explanation: `The crowd in Jerusalem listened to Paul right up to the moment he said God had sent him far away, to people who weren’t Jewish. These lines show why he couldn’t keep quiet about that. He knew he hadn’t earned God’s mercy. He had been running the other way as hard as he could, and Jesus stopped him anyway. So when he told outsiders that God would welcome them too, he was only describing what had happened to him first.

Christians call this grace, love given to people who haven’t earned it, and it’s why Paul calls himself the worst of them all, or in the KJV, the chief. He isn’t being modest. He means that if God would take him, God would take anyone.

Back in Jerusalem, Paul faces the council, and more than forty men swear an oath to kill him.`,
  },
  'acts:27:detour': {
    key: 'acts:27:detour',
    title: 'A letter waiting in Rome',
    hook: 'The letter Paul sent ahead to Rome, long before his own ship ran aground',
    passages: [
      { bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 18 },
    ],
    intro: `We leave Paul among the survivors on the beach, still a prisoner and still bound for Rome. A few years earlier he had written a long letter to the believers there. Most of them had never met him, and he told them how much he longed to come and see them. Today we read part of what they had been reading while they waited.

We start partway through chapter eight, where Paul writes about suffering. Keep the shipwreck in mind as you read.`,
    marks: [
      { chapter: 8, verse: 18, phrase: 'what we suffer now|present sufferings|sufferings of this present time', note: 'When he wrote this, Paul had already been stoned, beaten and, he says elsewhere, shipwrecked three times' },
      { chapter: 8, verse: 28, phrase: 'for the good of those|for good to them', note: 'Often quoted alone, but it follows ten verses of groaning. It doesn’t call pain good; it says God is at work even there' },
      { chapter: 8, verse: 35, phrase: 'separate us from Christ’s love|separate us from the love of Christ', note: 'This list reads like Paul’s own life. By the time he reached Rome, he had lived through most of it' },
    ],
    explanation: `The link here is the people. The believers in Rome had probably had this letter for a few years, read aloud when they met, with its promise that nothing could separate them from God’s love. Now the man who wrote it is on his way to them, a prisoner fresh from a shipwreck that took everything but the lives on board.

So these words weren’t written by someone who had been spared trouble. Paul wrote them after he had already been battered many times, and the storm you read about yesterday didn’t prove him wrong.

The last chapter of Acts begins on the island where the ship came ashore. Before it ends, news reaches Rome that Paul has landed in Italy, and you’ll see what these readers do.`,
  },
};
