import type { StarterDay } from '@/constants/StarterJourneys';

// Mark 2 to 6, each chapter read over two days: the second half of the ramp
// (Nov 27, 2026). After the four short Mark 1 days the reading climbs slowly,
// from about two minutes to about four, instead of jumping straight to whole
// chapters of five to eight minutes. Each day stops at a natural break in the
// story, and Mark's "sandwich" stories (one story wrapped inside another) are
// never cut: 3:20-35, 5:21-43 and 6:7-30 each sit inside one day.
// Whole chapters start at Mark 7. Journeys started earlier keep their editions
// (`earlierEditions` in mark.ts), with these chapters read one a day.
//
// Same rules as the other ramp days (mark-01-opening.ts): a short intro, two
// or three marks, a short wrap-up that ends on tomorrow, and an `ask`.
export const MARK_2_6_RAMP: StarterDay[] = [
  {
    theme: 'Through the Roof',
    hook: 'Four friends dig through a roof to lower a paralyzed man down to Jesus',
    bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 1, verseEnd: 12,
    intro: `Jesus is back in Capernaum, the fishing town where Simon lives, and word gets around fast. The house he’s staying in is soon so packed that nobody else can get near the door.

You’ll also meet the teachers of religious law, experts in the Scriptures. They aren’t villains. They take God seriously, which is exactly why Jesus surprises them.`,
    marks: [
      { verse: 4, phrase: 'dug a hole through the roof|made an opening in the roof|uncovered the roof', note: 'Roofs were usually flat, made of wooden beams covered with branches and packed mud, so you really could dig through one' },
      { verse: 7, phrase: 'blasphemy|blaspheming|blasphemies', note: 'Blasphemy means insulting God. To them, Jesus forgiving sins was claiming something only God can do' },
    ],
    explanation: `The religious teachers had a fair point. You can forgive someone who wrongs you, but forgiving sins against God is something only God can do. So when Jesus tells the paralyzed man his sins are forgiven, he’s either claiming God’s authority or insulting God.

That’s why he asks which is easier to say. Anyone can claim to forgive sins, because nobody can see it happen. So he does the thing everyone can see, to show he has the right to do the thing they can’t.

Tomorrow Jesus invites a man everyone despises to follow him, then goes to dinner at his house.`,
    ask: 'Why did Jesus forgive the man’s sins before healing him?',
  },
  {
    theme: 'Dinner With Outsiders',
    hook: 'Jesus calls a hated tax collector, then sits down to dinner with his friends',
    bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 13, verseEnd: 28,
    intro: `Today is three short scenes in a row, and in each one somebody objects to what Jesus or his friends are doing.

You’ll meet the Pharisees, devout Jews who tried to obey God in every part of daily life, down to what they ate, who they ate with, and how they kept the Sabbath.`,
    marks: [
      { verse: 14, phrase: 'tax collector’s booth|receipt of custom', note: 'Tax collectors worked for rulers backed by Rome and often charged extra, so most people saw them as traitors' },
      { verse: 27, phrase: 'Sabbath was made', note: 'The Sabbath was the weekly day of rest God gave Israel. Jesus says it was meant as a gift, not a burden' },
    ],
    explanation: `Each scene today raises the same question of who Jesus thinks he is. He eats with people the respectable kept away from, and says doctors are for the sick. He calls himself the groom, the one guest a wedding can’t start without. And he says he is Lord even over the Sabbath, the day God himself set apart.

Notice how his critics are changing, too. Yesterday they only grumbled to themselves; today they say it out loud, and they’re watching him closely now.

Tomorrow it’s the Sabbath again, and this time they’re waiting to see what he’ll do.`,
    ask: 'What did Jesus mean by calling himself the Son of Man?',
  },
  {
    theme: 'The Plot Begins',
    hook: 'Jesus heals a man’s hand on the Sabbath, and his enemies start planning to kill him',
    bookId: 'mark', bookName: 'Mark', chapter: 3, verseStart: 1, verseEnd: 12,
    intro: `Good to see you again. Yesterday ended with an argument about the Sabbath, and today begins with another one, in a synagogue, with Jesus’ critics watching closely.

Teachers had worked out careful rules about what counted as work on the Sabbath, including when you were allowed to heal someone.`,
    marks: [
      { verse: 5, phrase: 'angrily|in anger|with anger', note: 'Mark is honest about Jesus’ feelings. Here he’s angry and deeply sad that they care more about rules than a hurting man' },
      { verse: 6, phrase: 'supporters of Herod|Herodians', note: 'They backed Herod’s family, who ruled Galilee for Rome. The Pharisees usually had little time for them' },
    ],
    explanation: `We’re only in chapter three, and the plot to kill Jesus has already begun. It starts with a healing on the day of rest, and a question Jesus asks out loud: is this a day for doing good, or for doing evil? Nobody will answer him.

Then crowds pour in from far beyond Galilee, and once more the only ones who say who he is are the evil spirits. Once more he orders them to be quiet. The secret from chapter one is becoming a pattern.

Tomorrow Jesus chooses twelve men to be his closest friends, and his own family comes to take him home.`,
    ask: 'Why was healing on the Sabbath such a big deal?',
  },
  {
    theme: 'Out of His Mind?',
    hook: 'Jesus picks twelve friends, and his own family decides he’s lost his mind',
    bookId: 'mark', bookName: 'Mark', chapter: 3, verseStart: 13, verseEnd: 35,
    intro: `Twelve was a number with a history. Israel began as twelve tribes, descended from the twelve sons of Jacob, so a teacher choosing twelve followers would have made people think of Israel starting over.

Later today you’ll meet experts who have come all the way from Jerusalem, the capital, to look into him.`,
    marks: [
      { verse: 16, phrase: 'named Peter|name Peter|surnamed Peter', note: 'Peter means rock. It’s a surprising nickname for a man who will often be anything but steady' },
      { verse: 29, phrase: 'blasphemes the Holy Spirit|blasphemes against the Holy Spirit|blaspheme against the Holy Ghost', note: 'Many readers worry they’ve done this. It means calling God’s work evil, as these men just did, and refusing him' },
    ],
    explanation: `Almost everyone today gets Jesus wrong. His family thinks he’s out of his mind, and the experts from Jerusalem say his power comes from Satan. Jesus points out that this makes no sense: why would Satan fight against his own side?

Then notice who ends up closest to him. Not his mother and brothers, waiting outside, but the ordinary people sitting around him and listening. In a world where family meant everything, he looks at them and calls them his family.

Tomorrow he sits in a boat and teaches the crowd in stories that even his friends have to ask about.`,
    ask: 'Did Jesus really have brothers and sisters?',
  },
  {
    theme: 'Seeds and Soil',
    hook: 'Jesus tells a story about a farmer scattering seed, and his friends don’t get it',
    bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 1, verseEnd: 20,
    intro: `Today Jesus teaches by the lake, and the crowd is so large that he gets into a boat and speaks to them from the water.

He teaches mostly in parables, short stories drawn from everyday life, many of them about farming. Even Jesus’ closest followers have to ask what they mean, so don’t worry if they take a moment to land.`,
    marks: [
      { verse: 3, phrase: 'farmer went out|sower to sow', note: 'Farmers scattered seed by hand across the whole field and plowed it in afterwards, so seed landed everywhere' },
      { verse: 11, phrase: 'secret of the kingdom|mystery of the kingdom', note: 'Notice the word secret. Jesus explains things to his friends that the crowd doesn’t hear yet. It fits the pattern' },
    ],
    explanation: `If the story of the soils felt a little obvious, it helps to know what Jesus was facing. Crowds followed him everywhere, yet his own family thought he was mad and the experts said he was working for Satan. The parable is his answer to why the same message gets such different reactions: the seed is the same, but the soil isn’t.

It’s a hopeful story, too. Plenty of seed is lost, but the seed that lands well grows thirty, sixty, even a hundred times over, a harvest any farmer would have been thrilled with.

Tomorrow evening falls, Jesus falls asleep in a boat, and a storm hits the lake.`,
    ask: 'Why did Jesus teach in stories instead of saying things plainly?',
  },
  {
    theme: 'Even the Wind Obeys',
    hook: 'Jesus sleeps through a storm that terrifies his friends, then speaks to the wind',
    bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 21, verseEnd: 41,
    intro: `A few more short stories first, about a lamp, a seed that grows while the farmer sleeps, and a tiny mustard seed. Then evening comes, and Jesus’ friends take him across the lake.

The Sea of Galilee sits low among hills, and sudden storms can sweep down onto it with little warning. Several of these men were fishermen who knew that water well.`,
    marks: [
      { verse: 38, phrase: 'cushion|pillow', note: 'Small details like this cushion may come from Peter, who was probably in the boat that night' },
      { verse: 41, phrase: 'Who is this|What manner of man', note: 'This is the big question of Mark’s first half. Keep it in mind; Peter will finally answer it in chapter eight' },
    ],
    explanation: `In the storm, the detail worth noticing is when the disciples are most afraid. They’re frightened during the storm, but absolutely terrified once the sea goes still. In the Old Testament, calming the sea is something only God does, and they’ve just watched Jesus do it.

With that, you’ve finished the first part of Mark. You’ve watched him heal, forgive, argue and now command the sea, and his own friends still can’t say who he is.

Tomorrow there’s a detour to an old story about another man asleep in a storm.`,
    ask: 'What did Jesus mean by the tiny mustard seed?',
  },
  {
    theme: 'A Man Called Legion',
    hook: 'On a foreign shore, a man no chains can hold runs to meet Jesus',
    bookId: 'mark', bookName: 'Mark', chapter: 5, verseStart: 1, verseEnd: 20,
    intro: `Jonah ran the other way rather than take God’s message to foreigners. Jesus, once the storm is over, lands on the eastern shore of the lake, which was mostly Gentile country, home to people who weren’t Jewish. That’s why you’ll find a herd of pigs there, animals Jewish law counted unclean.`,
    marks: [
      { verse: 9, phrase: 'Legion', note: 'A legion was a Roman army unit of several thousand soldiers, so the name alone tells you how tormented he was' },
      { verse: 19, phrase: 'tell them', note: 'For once Jesus says go and tell. Out here among Gentiles, he seems content to let the news spread' },
    ],
    explanation: `Look at how far this man has been cut off. He lives among tombs, a place of the dead, in a foreign land, beside animals Jewish law counted unclean. No one can hold him and no one can help him, and Jesus crosses a lake and a storm to reach him.

The town’s reaction is the surprise. They find him sitting there, fully clothed and perfectly sane, and they’re so afraid that they beg Jesus to leave.

Tomorrow Jesus crosses back, and a desperate father is waiting for him on the shore.`,
    ask: 'Why did Jesus let the demons go into the pigs?',
  },
  {
    theme: 'Two Daughters',
    hook: 'A woman touches his coat in the crowd, and a girl everyone mourned gets up',
    bookId: 'mark', bookName: 'Mark', chapter: 5, verseStart: 21, verseEnd: 43,
    intro: `Jesus is back on the Jewish side of the lake, where you’ll meet Jairus, a leader of the synagogue, the meeting place in each town for prayer and reading the Scriptures. He was a respected man, the kind people listened to.

Keep an eye on the number twelve. It turns up twice today.`,
    marks: [
      { verse: 25, phrase: 'twelve years', note: 'Her bleeding made her unclean under the law, like the leper in chapter one: anyone she touched became unclean too' },
      { verse: 41, phrase: 'Talitha koum|Talitha cumi', note: 'Mark keeps the Aramaic, the everyday language Jesus spoke. The words are simple, the kind you’d use to wake a child' },
    ],
    explanation: `Mark has a storytelling habit you’ll see again. He starts one story, breaks off to tell another, then finishes the first, like a sandwich, and the two are meant to be read together.

Here Jairus and the woman mirror each other. He’s a respected man with a name; she has no name and no money left, and has been unclean for twelve years, as long as his daughter has been alive. The delay that must have been agony for him is spent on her, and Jesus calls her daughter. By the time the terrible news comes, Jairus has just watched what trusting Jesus looks like.

Tomorrow Jesus goes home, where the people who watched him grow up aren’t so sure about him.`,
    ask: 'Why did Jesus stop to find out who touched him?',
  },
  {
    theme: 'What It Cost John',
    hook: 'Jesus’ hometown turns on him, and a birthday party costs John the Baptist his life',
    bookId: 'mark', bookName: 'Mark', chapter: 6, verseStart: 1, verseEnd: 30,
    intro: `Yesterday ended with a twelve-year-old girl alive again and being given something to eat. Today Jesus goes home to Nazareth, a small hill village where everyone knew his family.

Later you’ll meet Herod, who ruled Galilee for the Romans. Back in chapter one, you may remember, John the Baptist was arrested, and Mark never said what became of him. Today he tells us.`,
    marks: [
      { verse: 14, phrase: 'Herod Antipas|King Herod', note: 'This is Herod Antipas, son of the Herod in the Christmas story. He’s the first of three Herods you’ll meet on this road' },
      { verse: 30, phrase: 'apostles', note: 'Apostle means one who is sent. Mark uses the word just as they return from being sent out' },
    ],
    explanation: `Mark uses his sandwich again. John’s death is tucked between the Twelve being sent out and their return, so the two are read together: this is what speaking for God cost John, and Jesus’ followers are now doing the same work.

Notice the wrong answers piling up, too. His hometown can only see the local carpenter, and Herod guesses that John has come back from the dead. People keep trying to say who Jesus is, and keep getting it wrong.

Tomorrow the Twelve come back worn out, and a crowd of thousands follows them into the wilderness.`,
    ask: 'Why couldn’t Jesus do many miracles in his hometown?',
  },
  {
    theme: 'Sheep Without a Shepherd',
    hook: 'Jesus feeds five thousand people, then walks across the lake in the night',
    bookId: 'mark', bookName: 'Mark', chapter: 6, verseStart: 31, verseEnd: 56,
    intro: `Yesterday you read about Herod’s birthday banquet, where the powerful ate well and a good man died. Today there’s a very different meal, out in the wilderness, with far too many people and almost nothing to eat.

For centuries Israel had pictured God as a shepherd and his people as his flock, so listen for that picture today.`,
    marks: [
      { verse: 34, phrase: 'sheep without a shepherd|sheep not having a shepherd', note: 'In the prophet Ezekiel, God scolds leaders who feed themselves, not the flock, and promises to shepherd them himself' },
      { verse: 39, phrase: 'green grass', note: 'Psalm 23 pictures God as a shepherd who lets his sheep lie down in green pastures. Here they sit on green grass' },
      { verse: 48, phrase: 'go past them|pass by them|passed by them', note: 'It sounds odd until you know God once passed by Moses and Elijah to show them his glory. Both appear in chapter nine' },
    ],
    explanation: `Mark sets two meals side by side. At Herod’s banquet a good man is killed because a ruler won’t lose face in front of his guests. In the wilderness Jesus sees a crowd like sheep with no shepherd, and at his meal everyone is fed, with baskets left over.

Then comes the night on the lake, and the surprise is the disciples. They’ve just watched him feed thousands, yet Mark says they still didn’t understand, because their hearts were too hard to take it in. Being close to Jesus isn’t the same as seeing who he is.

When we pick up again, teachers from Jerusalem want to know why his friends don’t wash before they eat.`,
    ask: 'Why were there exactly twelve baskets left over?',
  },
];
