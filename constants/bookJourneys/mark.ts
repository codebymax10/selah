import type { StarterJourney } from '@/constants/StarterJourneys';

// The Gospel of Mark, one chapter a day. Each day: a recap of yesterday (from
// Day 2), the guide's intro, the chapter's READ row (the reader shows a few
// marks on it), then the guide's wrap-up in `explanation`, which ends where the
// story leaves off. See constants/bookJourneys/index.ts for the voice rules.
export const MARK_JOURNEY: StarterJourney = {
  key: 'book-mark',
  format: 'book',
  title: 'The Gospel of Mark',
  subtitle: 'The whole story of Jesus, start to finish, one chapter a day.',
  blurb: 'Jesus’ story at full speed.',
  icon: 'book-outline',
  finishedLine: 'You read Mark',
  days: [
    {
      theme: 'Right Away',
      hook: 'Why Mark skips the Christmas story and starts at a sprint',
      bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1,
      intro: `Mark is the shortest of the four accounts of Jesus’ life, and probably the first one written. Early Christian writers said Mark wrote down what Peter remembered, and Peter is one of the fishermen you’re about to meet.

It moves fast. No Christmas story, no family tree. Watch for Mark’s favorite word, the Greek for immediately. He uses it more than forty times, and your translation might say at once, right away or instantly.`,
      marks: [
        { verse: 10, phrase: 'splitting apart|torn open|opened', note: 'Mark’s word is torn. He uses it once more, near the end of the book' },
        { verse: 17, phrase: 'fish for people|fishers of men', note: 'They had nets in their hands. He calls them in the language of the job they already had' },
        { verse: 41, phrase: 'touched him|touched the man', note: 'Touching a leper made you unclean too. Here it works the other way round' },
        { verse: 45, phrase: 'couldn’t publicly enter|could no longer enter|could no more openly enter', note: 'Now Jesus is the one kept outside town, where the leper used to live' },
      ],
      explanation: `That was the first few weeks of Jesus’ work, and Mark tells it in a rush. A wild man in the desert. A voice from heaven. Four fishermen walking off the job. Then one long day in Capernaum, where Jesus teaches without quoting anyone, gives orders to an evil spirit, and has the whole town at the door by sunset.

Look at the last scene again. A man with leprosy had to live outside town and shout a warning so nobody came near him. Jesus touches him anyway, and he’s clean. But by the end of the chapter the crowds are so big that Jesus can’t walk into a town anymore. The man gets his life back, and Jesus ends up in the lonely places where the man used to be. Mark doesn’t explain it. He just lets you notice the swap. It won’t be the last one.

So far everyone wants something from Jesus, and he keeps giving it. What you haven’t met yet is anyone who’s angry about it. That changes tomorrow, in a crowded house in Capernaum, when four friends dig through a roof.`,
    },
    {
      theme: 'Who Does He Think He Is?',
      hook: 'The four arguments that turned the religious leaders against Jesus',
      bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 1,
      recap: 'Yesterday, Jesus touched a man with leprosy and got so famous he couldn’t walk into a town.',
      intro: `So far everybody loves him. Today the religious teachers turn up, and over four short scenes they go from uneasy to openly hostile.

Each scene is an argument, and in each one Jesus says something about himself that no ordinary teacher would dare to say. Keep an eye on who asks the questions, and on who ends up eating dinner with him.`,
      marks: [
        { verse: 4, phrase: 'dug a hole through the roof|made an opening in the roof|uncovered the roof', note: 'Roofs were beams, branches and packed mud. They really did dig through it while he was talking' },
        { verse: 7, phrase: 'Only God can forgive sins|forgive sins but God', note: 'They’re right about that. Which is exactly why what Jesus just said is so shocking' },
        { verse: 14, phrase: 'tax collector’s booth|receipt of custom', note: 'Levi collected tolls for Herod’s government. To his neighbors he was a collaborator and a cheat' },
        { verse: 27, phrase: 'Sabbath was made', note: 'The day of rest was meant as a gift. It had become a way to measure who was good enough' },
      ],
      explanation: `The teachers in that house weren’t being petty. They knew their Bible. If someone wrongs you, you can forgive them. But only God can forgive a person’s sins against God. So when Jesus looks at a paralyzed stranger and says your sins are forgiven, they hear one of two things. Either he’s claiming to be God, or he’s insulting God. Mark wants you to feel that choice too. Then Jesus heals the man, so they can see he has the authority he claimed.

He calls himself the Son of Man. It’s his favorite name for himself, and he takes it from the prophet Daniel, who saw a figure that God hands all authority to. It sounds modest. It isn’t.

Then he eats with tax collectors, lets his friends skip a religious fast, and lets them pick grain on the day of rest. Every time, he’s doing what only God should be able to do: deciding what God’s rules are for.

If you’ve ever assumed you’d have to clean up before Jesus would want you at his table, notice who was already sitting there.

Tomorrow it’s the day of rest again. There’s a man with a crippled hand in the synagogue, and Jesus’ critics are watching to see what he’ll do.`,
    },
  ],
};
