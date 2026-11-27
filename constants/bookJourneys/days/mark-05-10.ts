import type { StarterJourney } from '@/constants/StarterJourneys';

// Mark 5-10: More Than They Bargained For, and The Way Down.
// Written to the rules in constants/bookJourneys/index.ts and ROAD.md, in the
// voice of Mark Days 1-4 (constants/bookJourneys/mark.ts).
// Mark 5 picks up from the Jonah detour; Mark 9 points to the 1 Kings 19
// detour and Mark 10 picks up from it. Mark 5 teaches the "sandwich" (one
// story wrapped inside another) so later days can call back to it.
export const MARK_5_10: StarterJourney['days'] = [
  {
    theme: 'Two Daughters',
    hook: 'A woman touches his coat in the crowd, and a girl everyone mourned gets up',
    bookId: 'mark', bookName: 'Mark', chapter: 5, verseStart: 1,
    intro: `Jonah ran the other way rather than take God’s message to foreigners. Jesus, once the storm is over, lands on the eastern shore of the lake, which was mostly Gentile country, home to people who weren’t Jewish. That’s why you’ll find a herd of pigs there, animals Jewish law counted unclean.

Later he crosses back to the Jewish side, where you’ll meet a leader of the synagogue, the meeting place in each town for prayer and reading the Scriptures.`,
    marks: [
      { verse: 9, phrase: 'Legion', note: 'A legion was a Roman army unit of several thousand soldiers, so the name alone tells you how tormented he was' },
      { verse: 19, phrase: 'tell them', note: 'For once Jesus says go and tell. Out here among Gentiles, he seems content to let the news spread' },
      { verse: 25, phrase: 'twelve years', note: 'Her bleeding made her unclean under the law, like the leper in chapter one: anyone she touched became unclean too' },
      { verse: 41, phrase: 'Talitha koum|Talitha cumi', note: 'Mark keeps the Aramaic, the everyday language Jesus spoke. The words are simple, the kind you’d use to wake a child' },
    ],
    explanation: `Mark has a storytelling habit you’ll see again. He starts one story, breaks off to tell another, then finishes the first, like a sandwich, and the two are meant to be read together.

Here Jairus and the woman mirror each other. He’s a respected man with a name; she has no name and no money left, and has been unclean for twelve years, as long as his daughter has been alive. The delay that must have been agony for him is spent on her, and Jesus calls her daughter. By the time the terrible news comes, Jairus has just watched what trusting Jesus looks like.

The secret takes a twist too. On the Gentile shore the healed man is sent home to tell everyone, but in Jairus’s house Jesus asks for silence.

Next, Jesus goes home, where the people who watched him grow up aren’t so sure about him.`,
    ask: 'Why did Jesus let the demons go into the pigs?',
  },
  {
    theme: 'Sheep Without a Shepherd',
    hook: 'Herod’s birthday party costs John the Baptist his life, and Jesus feeds five thousand',
    bookId: 'mark', bookName: 'Mark', chapter: 6, verseStart: 1,
    intro: `Yesterday ended with a twelve-year-old girl alive again and being given something to eat. Today Jesus goes home to Nazareth, a small hill village where everyone knew his family.

Later in the chapter you’ll meet Herod, who ruled Galilee for the Romans. Back in chapter one, you may remember, John the Baptist was arrested, and Mark never said what became of him. This is the chapter where he tells us.`,
    marks: [
      { verse: 14, phrase: 'Herod Antipas|King Herod', note: 'This is Herod Antipas, son of the Herod in the Christmas story. He’s the first of three Herods you’ll meet on this road' },
      { verse: 30, phrase: 'apostles', note: 'Apostle means one who is sent. Mark uses the word just as they return from being sent out' },
      { verse: 34, phrase: 'sheep without a shepherd|sheep not having a shepherd', note: 'In the prophet Ezekiel, God scolds leaders who feed themselves, not the flock, and promises to shepherd them himself' },
      { verse: 39, phrase: 'green grass', note: 'Psalm 23 pictures God as a shepherd who lets his sheep lie down in green pastures. Here they sit on green grass' },
      { verse: 48, phrase: 'go past them|pass by them|passed by them', note: 'It sounds odd until you know God once passed by Moses and Elijah to show them his glory. Both appear in chapter nine' },
    ],
    explanation: `Mark uses his sandwich again. John’s death is tucked between the Twelve being sent out and their return, so the two are read together: this is what speaking for God cost John, and his followers are now doing the same work.

He also sets two meals side by side. At Herod’s birthday banquet the powerful eat well, and a good man is killed because a ruler won’t lose face in front of his guests. In the wilderness Jesus sees a crowd like sheep with no shepherd, and at his meal everyone is fed, with baskets left over.

Herod’s guess that John has come back from the dead is one more wrong answer to the question from the storm, and his hometown could only see a local carpenter.

When we pick up again, teachers from Jerusalem want to know why his friends don’t wash before they eat.`,
    ask: 'Why couldn’t Jesus do many miracles in his hometown?',
  },
  {
    theme: 'Crumbs From the Table',
    hook: 'A foreign mother argues with Jesus for her daughter’s sake, and wins',
    bookId: 'mark', bookName: 'Mark', chapter: 7, verseStart: 1,
    intro: `By now people are laying out their sick in the streets wherever Jesus goes, and the authorities have taken notice. Some Pharisees and teachers of religious law have come all the way from Jerusalem, the capital, to look into him.

Their question is about washing before meals, which wasn’t about hygiene. It was a ritual for being clean before God, handed down by earlier teachers rather than written in the law of Moses, and Mark explains it for readers who weren’t Jewish.`,
    marks: [
      { verse: 19, phrase: 'every kind of food|all foods clean|purging all meats', note: 'So no food can make anyone unclean before God. Even Peter, in Acts, will take a long time to accept it' },
      { verse: 24, phrase: 'Tyre', note: 'Tyre was a wealthy Gentile port on the coast, in what is now Lebanon. Even this far from home, he can’t stay hidden' },
      { verse: 27, phrase: 'dogs', note: 'Children here means Israel, and dogs was a word some used for outsiders. It sounds harsh, and Mark doesn’t hide that' },
      { verse: 29, phrase: 'Good answer|For such a reply|For this saying', note: 'She is the only person in Mark who wins an argument with Jesus, and he tells her so' },
      { verse: 34, phrase: 'Ephphatha', note: 'Another Aramaic word, kept by Mark just as he kept the words Jesus spoke to Jairus’s daughter' },
    ],
    explanation: `The two halves of this chapter belong together. Jesus has just said that food and unwashed hands can’t make anyone unclean before God, only what comes out of the heart. Then he walks into Gentile country, places many devout Jews avoided, and helps a Greek woman and a deaf man in the Decapolis, a region of ten Greek towns.

His reply to the woman is hard, and there’s no need to explain it away. But he says the children should eat first, and she takes him at his word: first doesn’t mean only, and even the dogs get the crumbs, so there’s enough for her too. She’s one of my favorite people in this book.

The secret is leaking faster now. The more he tells people to keep quiet, the more they talk.

Tomorrow Jesus asks his friends the question Mark has been building toward since the storm.`,
    ask: 'Why did Jesus spit and touch the deaf man’s tongue to heal him?',
  },
  {
    theme: 'Who Do You Say I Am?',
    hook: 'Jesus asks his friends who they think he is, and Peter answers',
    bookId: 'mark', bookName: 'Mark', chapter: 8, verseStart: 1,
    intro: `The crowds now say Jesus does everything well, yet his own friends still don’t understand him, and that gap runs right through today’s reading.

If the opening scene feels familiar, you’re not imagining it; Jesus himself brings up both meals later in the chapter. After that he takes the Twelve far to the north, away from the crowds, which is where today’s most important conversation happens.`,
    marks: [
      { verse: 27, phrase: 'Caesarea Philippi|Cesarea Philippi', note: 'The town had a temple to the Roman emperor and was named in his honor, a striking place to ask who Jesus is' },
      { verse: 29, phrase: 'You are the Messiah|Thou art the Christ', note: 'This is the first time one of his followers says it aloud, and it answers the question they asked in the storm' },
      { verse: 31, phrase: 'Son of Man', note: 'Son of Man is the title Jesus uses most for himself. This is the first of three times he warns them he will die' },
      { verse: 33, phrase: 'Satan', note: 'Satan means the accuser or enemy. Peter means well, but he is standing in the way of what Jesus came to do' },
      { verse: 34, phrase: 'take up your cross|take up their cross|take up his cross', note: 'Romans made condemned men carry their own cross to execution, a sight many of his listeners had probably seen' },
    ],
    explanation: `Mark places the blind man of Bethsaida right before Peter’s answer, and he’s the only person in the book who is healed in two stages. At first he sees people, but only as a blur, like trees walking about. Many readers think Mark means him as a picture of Peter, who can now see that Jesus is the Messiah, the king God promised, but can’t yet see why that king would suffer. That’s how the same man can get the answer right and be rebuked a few minutes later.

It also helps explain the secret. Many hoped the Messiah would drive the Romans out by force, so Jesus won’t let the word spread until his friends understand what kind of king he is.

Six days later, Jesus takes three of them up a high mountain, and that is where the next chapter begins.`,
    ask: 'What did Jesus mean by the yeast of the Pharisees and Herod?',
  },
  {
    theme: 'Light on the Mountain',
    hook: 'On a mountaintop, Jesus’ clothes turn dazzling white, and two men from long ago appear',
    bookId: 'mark', bookName: 'Mark', chapter: 9, verseStart: 1,
    intro: `The three who climb the mountain with Jesus today, Peter, James and John, are the same three he took into Jairus’s house.

Two great figures from Israel’s past appear there. Moses led the people out of slavery in Egypt and gave them God’s law. Elijah, whom the King James calls Elias, was the fearless prophet who stood up to a wicked king and queen, and a later prophet promised that Elijah would come back before God put the world right.`,
    marks: [
      { verse: 4, phrase: 'Elijah and Moses|Elias with Moses', note: 'Long ago both men met God on the same mountain, Sinai. Moses saw only his back, and Elijah covered his face' },
      { verse: 9, phrase: 'risen from the dead', note: 'For the first time the secret has an end date. Once he has risen, it can be told' },
      { verse: 13, phrase: 'Elijah has already come|Elijah has come|Elias is indeed come', note: 'He means John the Baptist, the Elijah who was promised, put to death by Herod back in chapter six' },
      { verse: 31, phrase: 'into the hands', note: 'This is his second warning that he will be killed. They don’t understand, and Mark says they were afraid to ask' },
      { verse: 43, phrase: 'cut it off', note: 'This is vivid exaggeration, a common way to teach then. He means deal seriously with sin, not hurt yourself' },
    ],
    explanation: `Moses and Elijah are there for a reason. Many readers think they stand for Israel’s whole Scriptures, the Law that Moses gave and the prophets who came after. They talk with Jesus, and then the voice from the cloud, the one heard at his baptism, speaks to the three disciples with a single instruction: listen to him. When they look around, only Jesus is left.

Peter offers to put up shelters, and Mark adds that he didn’t know what to say. Mark never makes Peter look better than he was, as you’ll see again before the book ends.

At the foot of the mountain, a desperate father says he believes and asks for help with his unbelief, and that is enough for Jesus.

Tomorrow we take a detour to Elijah’s worst day, when a queen wanted him dead and he fled to the same mountain where Moses had met God.`,
    ask: 'Why couldn’t the disciples drive out the spirit from the boy?',
  },
  {
    theme: 'A Ransom for Many',
    hook: 'A blind beggar shouts for Jesus by the road, and the crowd can’t hush him',
    bookId: 'mark', bookName: 'Mark', chapter: 10, verseStart: 1,
    intro: `Elijah walked forty days to reach the mountain of God. Now Jesus sets out on a long walk of his own, leaving Galilee for Judea, the region around Jerusalem, and most of this chapter happens on the road.

The first question he’s asked was a live debate among Jewish teachers of the day: when may a man divorce his wife? Some said only for unfaithfulness, others for almost any reason.`,
    marks: [
      { verse: 2, phrase: 'divorce his wife|put away his wife', note: 'These verses can hurt if your marriage has ended. Many think he is protecting wives, who could be sent off with a note' },
      { verse: 25, phrase: 'eye of a needle', note: 'Picture the biggest animal they knew and the tiniest hole. The story of a small gate called the Needle is a later legend' },
      { verse: 33, phrase: 'up to Jerusalem', note: 'Jerusalem sits high in the hills, so you always went up to it. This is his third and most detailed warning' },
      { verse: 45, phrase: 'ransom for many', note: 'A ransom was the price paid to free a captive or a slave. Jesus says his death will be that price, paid for many' },
      { verse: 47, phrase: 'Son of David', note: 'Son of David was a name for the Messiah, the king promised to come from King David’s family' },
    ],
    explanation: `Jesus asks the same question twice here. James and John want a favor, so he asks what they want him to do for them, and they ask for the places of honor beside him. Leaving Jericho, he asks a blind beggar the same thing. The two friends ask for power; the beggar asks to see, then follows him up the road.

Between them comes the line that explains why he keeps warning them he will die. He came to serve, he says, and to give his life as a ransom for many. Mark doesn’t explain how; he gives the picture of one life handed over so that many go free.

Bartimaeus also shouts who Jesus is in public, and this time it’s the crowd, not Jesus, that tells him to hush.

Chapter eleven brings them to the edge of Jerusalem, where Jesus sends two friends to fetch a colt.`,
    ask: 'Why did Jesus tell the rich man to sell everything he had?',
  },
];
