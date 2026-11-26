import type { StarterDay } from '@/constants/StarterJourneys';

// Mark 1 read as a gentle ramp: four short days instead of one six-minute
// chapter, so Day 1 is easy to finish and every day still ends on a real
// moment and a pull into tomorrow. The words around the reading are kept as
// short as possible (one note, a few sentences) and grow a little each day.
// From Mark 2 the road reads a whole chapter a day. Added Nov 26, 2026; only
// journeys started after that get these days (readers already on Mark keep
// the whole-chapter Day 1, MARK_1_WHOLE in mark.ts).
//
// Each ramp day also carries `ask`: one question a curious beginner might have
// right after the reading, offered as a one-tap question for Ask.
export const MARK_1_RAMP: StarterDay[] = [
  {
    theme: 'A Voice in the Desert',
    hook: 'A wild man in the desert says someone greater is on his way',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1, verseEnd: 8,
    intro: `Welcome, I’m glad you’re here. Today is just eight verses, about a minute, and it’s where the story of Jesus begins.`,
    marks: [
      { verse: 1, phrase: 'Jesus the Messiah|Jesus Christ', note: 'Christ isn’t a last name. It’s the Greek form of Messiah, the king God had promised to send' },
    ],
    explanation: `John’s rough clothes were a clue: the prophet Elijah dressed the same way, and the prophets said someone like Elijah would come just before God’s promised king. So John’s message is simple: get ready, he’s nearly here.

Tomorrow the one he’s been waiting for walks into the river, and the sky tears open.`,
    ask: 'Who was John the Baptist, and why did crowds go out to him?',
  },
  {
    theme: 'The Sky Tears Open',
    hook: 'Jesus comes up out of the river, and the sky tears open',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 9, verseEnd: 20,
    intro: `Welcome back. Today Jesus arrives at the river, speaks for the first time, and calls four fishermen to follow him.`,
    marks: [
      { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Students usually chose their own teacher. Here Jesus does the choosing, in the middle of a working day' },
    ],
    explanation: `Mark’s word for the sky splitting means torn, like ripped cloth, and he uses it only once more: when the Temple curtain tears as Jesus dies. The story opens and closes with something torn open. In between, people can’t stop leaving everything to follow him, starting with these fishermen.

Tomorrow it’s the Sabbath in Capernaum, and a man in the synagogue starts shouting.`,
    ask: 'Why did Jesus need to be baptized?',
  },
  {
    theme: 'A Shout in the Synagogue',
    hook: 'In the middle of the service, a man starts shouting Jesus’ name',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 21, verseEnd: 34,
    intro: `Good to see you again. Today Jesus teaches in the synagogue, the town’s meeting place for prayer, and it doesn’t go quietly.`,
    marks: [
      { verse: 22, phrase: 'real authority|one who had authority|one that had authority', note: 'Teachers usually backed up each point by quoting respected teachers before them. Jesus quotes no one' },
    ],
    explanation: `Notice who is first to say who Jesus really is. Not the crowd, and not his new friends, but an evil spirit, which calls him God’s Holy One. Jesus tells it to be quiet, the first sign of a secret that runs right through this book.

Tomorrow, before dawn, he slips away to pray, and a man no one would go near comes looking for him.`,
    ask: 'Why did Jesus tell the evil spirits to be quiet?',
  },
  {
    theme: 'Don’t Tell Anyone',
    hook: 'Jesus touches a man no one would go near, then asks him to keep it quiet',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 35, verseEnd: 45,
    intro: `Welcome back. Today you’ll meet a man with leprosy, a skin disease that, under the law of Moses, meant living apart from everyone, because anyone who touched him became unclean too.`,
    marks: [
      { verse: 35, phrase: 'to pray|where he prayed|there prayed', note: 'Three times in Mark, Jesus slips away alone to pray. This is the first' },
    ],
    explanation: `Jesus could have healed the man with a word, but he reaches out and touches him first. The uncleanness should have passed to Jesus; instead, the healing passes to the man. And notice where the chapter ends: the man can finally go home, and Jesus is the one stuck outside town.

That’s the whole of Mark 1. Tomorrow Jesus slips back into Capernaum, and the crowds find him there too.`,
    ask: 'What was leprosy, and why were people with it kept apart?',
  },
];
