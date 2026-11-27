import type { StarterJourney } from '@/constants/StarterJourneys';

// Philippians 1-4: the last book of the journey.
// Written to the rules in constants/bookJourneys/index.ts and ROAD.md, in the
// voice of Mark Days 1-4 (constants/bookJourneys/mark.ts).
export const PHILIPPIANS_1_4: StarterJourney['days'] = [
  {
    theme: 'Good News in Chains',
    hook: 'A prisoner writes to old friends that even his guards have heard about Jesus',
    bookId: 'philippians', bookName: 'Philippians', chapter: 1, verseStart: 1,
    intro: `Acts left Paul under house arrest in Rome, and he is still a prisoner as he writes this letter. Many think it comes from those Roman years, though where he was held is debated.

He’s writing to the church in Philippi, which began in Acts sixteen with Lydia by the river and a jailer at midnight. A letter has no plot, and this one was read aloud to the whole church, perhaps in Lydia’s house, so it reads best as they heard it: an old friend talking.`,
    marks: [
      { verse: 1, phrase: 'Timothy|Timotheus', note: 'Paul’s young helper. He joined the team just before their first visit to Philippi, so the church knew him well' },
      { verse: 13, phrase: 'palace', note: 'Soldiers guarded Paul, probably in shifts, so one after another they heard why he was in chains' },
      { verse: 14, phrase: 'without fear', note: 'His arrest was meant to silence him. Instead it made the believers around him bolder' },
      { verse: 21, phrase: 'dying is even better|to die is gain', note: 'Paul was awaiting a verdict that could end in his execution, so he wrote this with death very close' },
    ],
    explanation: `To the church in Philippi, Paul was the man who sang hymns at midnight with his feet locked in the stocks. Now he writes to them in chains again, and the voice hasn’t changed. Joy runs through this whole letter, and it comes from a man who doesn’t yet know whether he will live or die.

What he says about his arrest is a small picture of the whole road. Jesus once told people to keep quiet, and later his friends were ordered to stop speaking, yet the news kept getting out. Now Paul is under guard, which should have ended his talking, and the soldiers guarding him are the ones hearing it.

Chapter two holds what may be one of the earliest songs the first Christians sang about Jesus.`,
    ask: 'Why didn’t Paul mind people preaching about Jesus for selfish reasons?',
  },
  {
    theme: 'A Song About Jesus',
    hook: 'Paul quotes a song about Jesus stepping down from heaven all the way to a cross',
    bookId: 'philippians', bookName: 'Philippians', chapter: 2, verseStart: 1,
    intro: `Paul ended the last chapter by asking the Philippians to stand together, and today he shows them what that looks like.

You may remember from Acts that Philippi was a Roman colony, a little piece of Rome far from Rome. Rank mattered there, as it did across the empire, and that makes the middle of this chapter all the more startling. Many scholars think Paul is quoting a poem or song the first Christians already knew. Near the end you’ll meet two of his helpers.`,
    marks: [
      { verse: 6, phrase: 'equality with God|equal with God', note: 'In Mark, the critics said only God can forgive sins. This song says Jesus shared God’s own nature from the start' },
      { verse: 10, phrase: 'every knee should bow', note: 'In Isaiah, God says every knee will bow to him alone. This song gives those same words to Jesus' },
      { verse: 12, phrase: 'results of your salvation|work out your salvation|work out your own salvation', note: 'This isn’t about earning salvation. Paul is writing to believers, and the next verse says God is at work in them' },
      { verse: 25, phrase: 'Epaphroditus', note: 'The church sent him to Paul with a gift. He fell so ill that he nearly died, and news of it reached them' },
    ],
    explanation: `The song is easy to read too quickly, so here is what made it so striking. In a world where emperors were honored as gods and everyone tried to climb, this is about someone who began at the very top and went all the way down, first to a servant’s place, then to crucifixion, the death Rome kept for slaves and rebels. And it was probably being sung within about thirty years of the cross.

It also answers the question the disciples asked in the boat back in Mark, when they wondered who this was that even the wind obeyed. Words Isaiah used of God alone are now sung about Jesus. The one who kept asking people to say nothing is the one, the song says, whom every tongue will one day call Lord.

The next chapter turns personal, as Paul tells what he gave up.`,
    ask: 'What did it mean for Jesus to make himself nothing?',
  },
  {
    theme: 'What Paul Gave Up',
    hook: 'Paul lists all he was once proud of and counts it as loss next to knowing Jesus',
    bookId: 'philippians', bookName: 'Philippians', chapter: 3, verseStart: 1,
    intro: `Paul’s tone turns sharp near the start of this chapter, because of an argument he had fought before.

Some teachers, probably believers in Jesus themselves, were telling non-Jewish believers that they had to be circumcised to belong to God’s people. Circumcision, removing the foreskin, was the sign God gave Abraham’s family, and Jewish baby boys received it. It’s the same argument you saw in Acts fifteen. Paul was Jewish and circumcised himself, and here he tells you exactly what he once was.`,
    marks: [
      { verse: 2, phrase: 'dogs', note: 'Dogs was an insult sometimes thrown at non-Jews. Paul turns it back on the teachers who wanted non-Jews circumcised' },
      { verse: 5, phrase: 'tribe of Benjamin', note: 'Israel’s first king, Saul, came from this tribe. That’s probably where Paul got his Hebrew name' },
      { verse: 8, phrase: 'garbage|dung', note: 'Paul’s word here is far blunter than polite speech, closer to dung, which is how the KJV translates it' },
      { verse: 20, phrase: 'citizens of heaven|citizenship is in heaven|conversation is in heaven', note: 'People in Philippi were proud to be citizens of Rome, far from Rome. Paul says believers belong to another city' },
    ],
    explanation: `These are some of the harshest words Paul ever wrote, so it matters who they were for. He wasn’t attacking Jewish people or Jewish faith, and he names his own Jewish roots without embarrassment. His quarrel was with a teaching that said Jesus wasn’t enough, and that outsiders had to add circumcision and the law of Moses before God would fully accept them. To Paul, that turned God’s free gift back into something earned, and it left non-Jewish believers forever second-class.

He knew what earning looked like, because he had once been very good at it. The young man who held the coats while Stephen was stoned had every credential a devout Jew could want, and he gladly lets go of all of it for Jesus.

The last chapter is partly a thank-you note, and it’s where Paul tells them the secret he has learned.`,
    ask: 'What prize was Paul straining toward like a runner in a race?',
  },
  {
    theme: 'The Secret Paul Learned',
    hook: 'A prisoner thanks his friends for their gift and tells them the secret he has learned',
    bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 1,
    intro: `This is the last chapter of the letter, and the last day of the road we began together back in Mark.

The Philippians had sent Paul a gift, probably money, carried by Epaphroditus, the friend who fell ill and nearly died on that errand. Prisoners in those days often depended on friends for food and care, so the gift mattered a great deal. Part of this chapter is Paul’s thank-you note, and he writes it with real tact.`,
    marks: [
      { verse: 6, phrase: 'Don’t worry about anything|Do not be anxious about anything|Be careful for nothing', note: 'In older English, careful meant full of cares. Paul wrote this with his own trial still ahead of him' },
      { verse: 12, phrase: 'learned the secret|I am instructed', note: 'Paul’s word was used for being let in on a secret, like someone admitted to a private circle. The KJV says instructed' },
      { verse: 13, phrase: 'do everything through Christ|do all this through him|do all things through Christ', note: 'The KJV says all things and the NLT everything. The NIV says all this, meaning the hunger and plenty just described' },
      { verse: 22, phrase: 'Caesar’s household', note: 'Caesar is the emperor. His household meant his servants and officials, and some of them now followed Jesus' },
    ],
    explanation: `The famous line about doing all things through Christ makes most sense in its place. Paul is thanking friends for their gift while gently making clear he wasn’t desperate. He has been hungry and he has been full, and he has learned to be content either way, because Christ gives him strength for both. It was never a promise that we can win at whatever we try.

So the road ends with a secret Paul is glad to give away. It began with Jesus telling a healed man not to tell anyone, and Mark ended with frightened women saying nothing. Yet the news traveled from that empty tomb to Jerusalem, to a jail in Philippi, into the emperor’s household, and all the way to you.

That is the whole road, from the first chapter of Mark to the last greeting of this letter. Thank you for reading it with me.`,
    ask: 'How did Paul find peace while chained in prison?',
  },
];
