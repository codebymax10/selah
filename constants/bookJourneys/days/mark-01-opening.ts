import type { StarterDay } from '@/constants/StarterJourneys';

// Mark 1 read as a gentle ramp: four short days instead of one six-minute
// chapter, so Day 1 is easy to finish and every day still ends on a real
// moment and a pull into tomorrow. The words around the reading are kept as
// short as possible (one note, a few sentences) and grow a little each day.
// Mark 2 to 6 then take two days each (mark-02-06-ramp.ts), and whole chapters
// start at Mark 7. Added Nov 26, 2026; only
// journeys started after that get these days (readers already on Mark keep
// the whole-chapter Day 1, MARK_1_WHOLE in mark.ts).
//
// Each ramp day also carries `ask`: one question a curious beginner might have
// right after the reading, offered as a one-tap question for Ask.
export const MARK_1_RAMP: StarterDay[] = [
  {
    theme: 'A Voice in the Desert',
    hook: 'A man in camel hair walks out of the desert and says someone greater is coming',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1, verseEnd: 8,
    intro: `Welcome, I’m glad you’re here. Today is just eight verses, about a minute, and it’s where the story of Jesus begins. Keep an eye on the man in the desert, especially what he wears.`,
    marks: [
      { verse: 1, phrase: 'Jesus the Messiah|Jesus Christ', note: 'Christ isn’t a last name. It’s Greek for Messiah, the anointed king God had promised to send' },
    ],
    explanation: `Those clothes were a costume people would have recognised. Elijah, a famous prophet from centuries earlier, wore a hair cloak and a leather belt, and the story goes that he never died but was carried up into heaven. The last book of the Old Testament promised that God would send Elijah back before the day he came to put things right. So when John walks out of the desert dressed like Elijah, his message hardly needs words: it’s starting.

Tomorrow Jesus himself walks into that river, the sky tears open, and four fishermen leave everything to follow him.`,
    ask: 'Why were people waiting for Elijah to come back?',
  },
  {
    theme: 'The Sky Tears Open',
    hook: 'The sky tears open, a voice speaks, and four fishermen drop their nets',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 9, verseEnd: 20,
    intro: `Welcome back. Yesterday John was baptizing people in the Jordan River, dipping them in the water as a sign of a fresh start with God. Today Jesus joins the line.`,
    marks: [
      { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Students usually sought out a teacher themselves. Here Jesus does the choosing, in the middle of a working day' },
    ],
    explanation: `Mark’s word for the sky splitting means torn, like ripped cloth, and he uses it only once more. When Jesus dies, the great curtain in the Temple, which hung in front of the room set apart for God, tears from top to bottom. Near the start of the story and near its end, something is torn open between God and people.

Tomorrow it’s the Sabbath in Capernaum, and in the middle of the synagogue a man starts shouting.`,
    ask: 'Why was Jesus baptized?',
  },
  {
    theme: 'A Shout in the Synagogue',
    hook: 'In the middle of the service, a man starts shouting Jesus’ name',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 21, verseEnd: 34,
    intro: `Hello again. It’s the Sabbath, the Jewish weekly day of rest, and Jesus goes to the synagogue, the town’s meeting place for prayer and reading the Scriptures. It doesn’t stay quiet for long.`,
    marks: [
      { verse: 22, phrase: 'real authority|one who had authority|one that had authority', note: 'Teachers of the law were trained experts in Scripture. People noticed Jesus taught as if the authority were his own' },
    ],
    explanation: `Notice who in this town is first to see who Jesus really is. It isn’t the crowd or his new friends but an evil spirit, which calls him the Holy One sent from God. Jesus tells it to be quiet, the first sign of a secret that runs right through this book.

Tomorrow, before dawn, he goes off alone to pray, a man everyone keeps away from comes to beg for his help, and you’ll finish your first chapter.`,
    ask: 'Why did Jesus tell the evil spirits to be quiet?',
  },
  {
    theme: 'Don’t Tell Anyone',
    hook: 'Jesus touches a man no one would go near, then asks him to keep it quiet',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 35, verseEnd: 45,
    intro: `Today we finish Mark 1, with a quick game at the end. You’ll meet a man with leprosy, a name for several skin diseases. Under the law of Moses it made a person ritually unclean, unable to join in worship, so he had to live apart from others.`,
    marks: [
      { verse: 35, phrase: 'to pray|where he prayed|there prayed', note: 'Mark shows Jesus praying by himself three times, each at a turning point. This is the first' },
    ],
    explanation: `Jesus often heals with just a word, but here he reaches out and touches the man first. By the law, that touch should have made Jesus unclean. Instead, the man is made clean. Then the man can’t keep the secret, and look where that leaves them: the one who lived apart is back among people, and Jesus is the one who has to stay out in lonely places.

That’s your first whole chapter of the Bible. Tomorrow a house is packed so tightly that four friends dig through the roof to reach him.`,
    ask: 'Why did Jesus keep telling people not to tell anyone?',
  },
];
