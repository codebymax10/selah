import type { StarterJourney } from '@/constants/StarterJourneys';
import { MARK_5_10 } from '@/constants/bookJourneys/days/mark-05-10';
import { MARK_11_16 } from '@/constants/bookJourneys/days/mark-11-16';
import { MARK_1_RAMP } from '@/constants/bookJourneys/days/mark-01-opening';
import { MARK_2_6_RAMP } from '@/constants/bookJourneys/days/mark-02-06-ramp';
import type { StarterDay } from '@/constants/StarterJourneys';

// The Gospel of Mark, one chapter a day after a gentle start (Mark 1 is four
// short days and Mark 2 to 6 two days each, see days/mark-01-opening.ts and
// days/mark-02-06-ramp.ts): the first book of the road (see
// ROAD.md). Each day: the guide's intro (from Day 2 it picks up yesterday), the
// chapter's READ row (the reader shows a few marks on it), then the guide's
// wrap-up in `explanation`. The wrap-up never retells the chapter: it adds the
// one thing a reader would miss, follows the thread, and points to tomorrow.
// See constants/bookJourneys/index.ts for the voice rules.

// Mark 1 as one six-minute day: Day 1 for every journey started before the
// ramp (Nov 26, 2026). Kept so those plans still get text fixes.
const MARK_1_WHOLE: StarterDay = {
  theme: 'Don’t Tell Anyone',
  hook: 'Jesus touches a man no one would go near, then asks him to keep it quiet',
  bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1,
  intro: `Welcome, I’m really glad you’re here. Over the next few weeks we’ll read the story of Jesus together, one chapter a day, and if you’ve never opened a Bible before, this is a good place to start.

We begin with Mark, the shortest of the four books about Jesus’ life. Early Christians said Mark wrote down what he heard from Peter, one of Jesus’ closest friends. You’ll meet Peter today, though he’s still called Simon. I’ll give you a little background before each chapter, and we’ll talk afterwards.`,
  marks: [
    { verse: 1, phrase: 'Jesus the Messiah|Jesus Christ', note: 'Christ isn’t a last name. It’s the Greek form of Messiah, the king God had promised to send' },
    { verse: 8, phrase: 'Holy Spirit|Holy Ghost', note: 'To baptize means to dip in water. John says the one coming after him will fill people with God’s own Spirit' },
    { verse: 15, phrase: 'kingdom of God', note: 'The Kingdom of God means God putting the world right. Jesus says that time has now arrived' },
    { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Students usually chose their own teacher. Here Jesus does the choosing, in the middle of a working day' },
    { verse: 44, phrase: 'Don’t tell anyone|don’t tell this to anyone|say nothing to any man', note: 'Jesus will say this many times in Mark. Keep an eye out for it; it runs through the whole journey' },
  ],
  explanation: `The moment worth slowing down on is the man with leprosy. Under the law his disease made him unclean, and anyone who touched him would become unclean too, which is why he lived apart and nobody came near him. So when Jesus reaches out and touches him before saying a word, it’s more than kindness. The uncleanness should have passed to Jesus. Instead, the healing passes to the man.

Then Jesus asks him to keep quiet, a request you’ll hear again and again in Mark, and the book won’t explain it for a while. Notice where the chapter leaves them: the man can finally go home, and Jesus is the one stuck outside town.

Tomorrow Jesus slips back into Capernaum, and the crowds find him there too.`,
};

// Mark 2 to 4 read one chapter a day: the earlier editions' days. (Mark 5
// and 6 whole are the first two days of MARK_5_10.)
const MARK_2_WHOLE: StarterDay = {
  theme: 'Who Can Forgive Sins?',
  hook: 'Four men dig through a roof to bring a paralyzed man to Jesus',
  bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 1,
  intro: `Welcome back. Jesus has returned to Capernaum, the fishing town where Simon lives, and the house he’s in is soon packed.

Today you’ll meet two groups who appear often in Mark: the teachers of religious law, who were experts in the Scriptures, and the Pharisees, devout Jews who tried to obey God in every part of daily life. They aren’t villains. They take God seriously, which is exactly why Jesus surprises them.`,
  marks: [
    { verse: 4, phrase: 'dug a hole through the roof|made an opening in the roof|uncovered the roof', note: 'Roofs were usually flat, made of wooden beams covered with branches and packed mud, so you really could dig through one' },
    { verse: 7, phrase: 'blasphemy|blaspheming|blasphemies', note: 'Blasphemy means insulting God. To them, Jesus forgiving sins was claiming something only God can do' },
    { verse: 14, phrase: 'tax collector’s booth|receipt of custom', note: 'Tax collectors worked for rulers backed by Rome and often charged extra, so most people saw them as traitors' },
    { verse: 27, phrase: 'Sabbath was made', note: 'The Sabbath was the weekly day of rest God gave Israel. Jesus says it was meant as a gift, not a burden' },
  ],
  explanation: `The religious teachers had a fair point. You can forgive someone who wrongs you, but forgiving sins against God is something only God can do. So when Jesus tells the paralyzed man his sins are forgiven, he’s either claiming God’s authority or insulting God. That’s why he asks which is easier to say. Anyone can claim to forgive sins, because nobody can see it happen. So he does the thing everyone can see, to show he has the right to do the thing they can’t.

Every scene after that raises the same question of who he thinks he is, and his critics grow bolder each time, moving from silent doubts to open challenges.

Tomorrow it’s the Sabbath again, and this time they’re watching to see what he’ll do.`,
  ask: 'What did Jesus mean by calling himself the Son of Man?',
};

const MARK_3_WHOLE: StarterDay = {
  theme: 'Out of His Mind?',
  hook: 'Jesus heals a man’s hand on the Sabbath, and his enemies start planning to kill him',
  bookId: 'mark', bookName: 'Mark', chapter: 3, verseStart: 1,
  intro: `Good to see you again. Yesterday ended with an argument about the Sabbath, and today begins with another one, in a synagogue, with Jesus’ critics watching closely.

Teachers had worked out careful rules about what counted as work on the Sabbath, including when you were allowed to heal someone. Later in the chapter Jesus chooses twelve men to be his closest followers, and you’ll hear what his own family thinks of him.`,
  marks: [
    { verse: 5, phrase: 'angrily|in anger|with anger', note: 'Mark is honest about Jesus’ feelings. Here he’s angry and deeply sad that they care more about rules than a hurting man' },
    { verse: 16, phrase: 'named Peter|name Peter|surnamed Peter', note: 'Peter means rock. It’s a surprising nickname for a man who will often be anything but steady' },
    { verse: 29, phrase: 'blasphemes the Holy Spirit|blasphemes against the Holy Spirit|blaspheme against the Holy Ghost', note: 'Many readers worry they’ve done this. It means calling God’s work evil, as these men just did, and refusing him' },
    { verse: 35, phrase: 'does God’s will|do the will of God', note: 'Family meant everything in that world, so calling his followers his family was a startling thing to say' },
  ],
  explanation: `Notice who teams up in verse six. The Pharisees and Herod’s supporters normally had little time for each other, but they agree on one thing: Jesus has to go. We’re only in chapter three, and the plot to kill him has already begun.

The rest of the chapter is full of people getting Jesus wrong. His family thinks he’s out of his mind, and the experts from Jerusalem say his power comes from the devil. The only ones who name him correctly are the evil spirits, and once again he orders them to keep quiet. The secret from chapter one is becoming a pattern.

Tomorrow he sits in a boat and teaches the crowd in stories, and that evening a storm hits the lake.`,
  ask: 'Did Jesus really have brothers and sisters?',
};

const MARK_4_WHOLE: StarterDay = {
  theme: 'Even the Wind Obeys',
  hook: 'Jesus sleeps through a storm that terrifies his followers, then speaks to the wind',
  bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 1,
  intro: `Today Jesus teaches by the lake, and the crowd is so large that he gets into a boat and speaks to them from the water.

He teaches mostly in parables, short stories drawn from everyday life, many of them about farming. Even Jesus’ closest followers have to ask what they mean, so don’t worry if they take a moment to land. The chapter ends that evening, out on the lake.`,
  marks: [
    { verse: 3, phrase: 'farmer went out|sower to sow', note: 'Farmers scattered seed by hand across the whole field and plowed it in afterwards, so seed landed everywhere' },
    { verse: 11, phrase: 'secret of the kingdom|mystery of the kingdom', note: 'Notice the word secret. Jesus explains things to his friends that the crowd doesn’t hear yet. It fits the pattern' },
    { verse: 38, phrase: 'cushion|pillow', note: 'Small details like this cushion may come from Peter, who was probably in the boat that night' },
    { verse: 41, phrase: 'Who is this|What manner of man', note: 'This is the big question of Mark’s first half. Keep it in mind; Peter will finally answer it in chapter eight' },
  ],
  explanation: `If the parable of the soils felt a little obvious, it helps to know what Jesus was facing. Crowds followed him everywhere, yet his own family thought he was mad and the experts said he was working for the devil. The parable is his answer to why the same message gets such different reactions: the seed is the same, but the soil isn’t.

In the storm, the detail worth noticing is when the disciples are most afraid. They’re frightened during the storm, but terrified once the sea goes still. In the Old Testament, calming the sea is something only God does, and they’ve just watched Jesus do it.

Tomorrow there’s a detour to an old story about another man asleep in a storm.`,
  ask: 'Why did Jesus teach in stories instead of saying things plainly?',
};

const [MARK_5_WHOLE, MARK_6_WHOLE, ...MARK_7_10] = MARK_5_10;

export const MARK_JOURNEY: StarterJourney = {
  key: 'book-mark',
  format: 'book',
  title: 'The Gospel of Mark',
  subtitle: 'The whole story of Jesus, start to finish, one chapter a day.',
  blurb: 'Jesus’ story at full speed.',
  icon: 'book-outline',
  finishedLine: 'You read Mark',
  days: [
    ...MARK_1_RAMP,
    ...MARK_2_6_RAMP,
    ...MARK_7_10,
    ...MARK_11_16,
  ],
};

// The earlier edition, so plans under way keep their days: Mark 1 as one day
// and a chapter a day after it (journeys started before Nov 26, 2026).
// (The first ramp, Mark 1 as four days then whole chapters, was never
// released, so it gets no edition of its own.)
MARK_JOURNEY.earlierEditions = [
  [MARK_1_WHOLE, MARK_2_WHOLE, MARK_3_WHOLE, MARK_4_WHOLE, MARK_5_WHOLE, MARK_6_WHOLE, ...MARK_7_10, ...MARK_11_16],
];
