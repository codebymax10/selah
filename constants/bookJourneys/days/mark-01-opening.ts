import type { StarterDay } from '@/constants/StarterJourneys';

// Mark 1 read as a gentle ramp: four short days (about a minute or two each)
// instead of one six-minute chapter, so Day 1 is easy to finish and every day
// still ends on a real moment and a pull into tomorrow. From Mark 2 the road
// reads a whole chapter a day. Added Nov 26, 2026; only journeys started after
// that get these days (readers already on Mark keep the whole-chapter Day 1,
// MARK_1_WHOLE in mark.ts).
//
// Each ramp day also carries `ask`: one question a curious beginner might have
// right after the reading, offered as a one-tap question for Ask.
export const MARK_1_RAMP: StarterDay[] = [
  {
    theme: 'A Voice in the Desert',
    hook: 'A wild man in the desert says someone greater is on his way',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1, verseEnd: 8,
    intro: `Welcome, I’m really glad you’re here. Over the next few weeks we’ll read the story of Jesus together, a little at a time, and if you’ve never opened a Bible before, this is a good place to start.

We begin with Mark, the shortest of the four books about Jesus’ life. Today is just eight verses, about a minute of reading, and I’ll be here before and after each one.`,
    marks: [
      { verse: 1, phrase: 'Jesus the Messiah|Jesus Christ', note: 'Christ isn’t a last name. It’s the Greek form of Messiah, the king God had promised to send' },
      { verse: 6, phrase: 'camel hair|camel’s hair', note: 'Elijah, one of Israel’s great prophets, dressed just like this. People would have noticed' },
      { verse: 8, phrase: 'Holy Spirit|Holy Ghost', note: 'To baptize means to dip in water. John says the one coming after him will fill people with God’s own Spirit' },
    ],
    explanation: `Notice what Mark leaves out. There’s no Christmas, no baby in a manger, not even a word about where Jesus grew up. Mark starts with a grown man calling out in the desert, as if there’s no time to lose.

That man is John, and his rough clothes were a clue for anyone who knew the old stories. Elijah dressed the same way, and the prophets had said God would send someone like Elijah just before the promised king arrived. So John’s message is simple: get ready, he’s nearly here.

Tomorrow the one he’s been waiting for walks into the river, and the sky tears open.`,
    ask: 'Who was John the Baptist, and why did crowds go out to him?',
  },
  {
    theme: 'The Sky Tears Open',
    hook: 'Jesus comes up out of the river, and the sky tears open',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 9, verseEnd: 20,
    intro: `Welcome back. Yesterday John promised that someone greater was coming. Today Jesus arrives from Nazareth, a small village in the north, and joins the crowds at the river.

You’ll also hear Jesus speak for the first time in Mark, and meet four fishermen, including Simon, who will become one of his closest friends.`,
    marks: [
      { verse: 10, phrase: 'heavens splitting apart|heaven being torn open|heavens opened', note: 'Mark’s word here means torn, like ripped cloth. He uses it only once more, on the day Jesus dies' },
      { verse: 15, phrase: 'kingdom of God', note: 'The Kingdom of God means God putting the world right. Jesus says that time has now arrived' },
      { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Students usually chose their own teacher. Here Jesus does the choosing, in the middle of a working day' },
    ],
    explanation: `The word Mark uses for the sky splitting is a strong one. It means torn, the way you’d rip a piece of cloth, and it appears only once more in the whole book: at the very end, when the curtain in the Temple tears from top to bottom as Jesus dies. The story opens and closes with something torn open.

Then look at the fishermen. Simon and Andrew leave their nets on the spot, and James and John leave their father sitting in the boat. Mark doesn’t explain why. He simply shows how strong the pull of Jesus was.

Tomorrow it’s the Sabbath in Capernaum, and a man in the synagogue starts shouting.`,
    ask: 'Why did Jesus need to be baptized?',
  },
  {
    theme: 'A Shout in the Synagogue',
    hook: 'In the middle of the service, a man starts shouting Jesus’ name',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 21, verseEnd: 34,
    intro: `Good to see you again. Today Jesus and his new friends walk into Capernaum, Simon’s fishing town on the lake, and on the Sabbath they go to the synagogue.

A synagogue was the town’s meeting place for prayer and reading the Scriptures, and visiting teachers were often invited to speak. Jesus is asked to teach, and it doesn’t go quietly.`,
    marks: [
      { verse: 22, phrase: 'real authority|one who had authority|one that had authority', note: 'Teachers usually backed up each point by quoting respected teachers before them. Jesus quotes no one' },
      { verse: 24, phrase: 'Holy One sent from God|Holy One of God', note: 'The first one in Mark to say who Jesus really is turns out to be an evil spirit' },
      { verse: 34, phrase: 'knew who he was|because they knew him', note: 'Jesus silences them. Keep an eye on this; the secret runs through the whole journey' },
    ],
    explanation: `The crowd’s surprise makes more sense once you know how teaching usually worked. A teacher would build his case on what earlier, respected teachers had said. Jesus doesn’t lean on anyone. He simply speaks, and then an evil spirit obeys him with a single word.

Notice who knows exactly who Jesus is. Not the crowd, and not his new friends, but the spirit, which calls him God’s Holy One. Jesus tells it to be quiet, and by evening he is silencing others the same way. It’s the first sign of a secret that runs right through this book.

Tomorrow, before dawn, he slips away to pray, and a man no one would go near comes looking for him.`,
    ask: 'Why did Jesus tell the evil spirits to be quiet?',
  },
  {
    theme: 'Don’t Tell Anyone',
    hook: 'Jesus touches a man no one would go near, then asks him to keep it quiet',
    bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 35, verseEnd: 45,
    intro: `Welcome back. After a long night of healing in Capernaum, the whole town comes looking for Jesus the next morning, but he has already gone.

Later you’ll meet a man with leprosy, a skin disease that, under the law of Moses, made a person unclean. He had to live apart from everyone, and anyone who touched him became unclean too.`,
    marks: [
      { verse: 35, phrase: 'to pray|where he prayed|there prayed', note: 'Three times in Mark, Jesus slips away alone to pray. This is the first' },
      { verse: 41, phrase: 'touched him|touched the man', note: 'Touching him should have made Jesus unclean. Instead, the healing passes the other way' },
      { verse: 44, phrase: 'Don’t tell anyone|don’t tell this to anyone|say nothing to any man', note: 'Jesus will say this many times in Mark. Keep an eye out for it; it runs through the whole journey' },
    ],
    explanation: `The moment worth slowing down on is that touch. Jesus could have healed the man with a word, as he did in the synagogue. Instead he reaches out first. The uncleanness should have passed to Jesus. Instead, the healing passes to the man.

Then Jesus asks him to keep quiet, a request you’ll hear again and again in Mark, and the book won’t explain it for a while. Notice where the chapter leaves them: the man can finally go home, and Jesus is the one stuck outside town.

That’s the whole of Mark 1. Tomorrow Jesus slips back into Capernaum, and the crowds find him there too.`,
    ask: 'What was leprosy, and why were people with it kept apart?',
  },
];
