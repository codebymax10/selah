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
      theme: 'The Heavens Torn Open',
      hook: 'The sky tears open over the Jordan, and Jesus touches a man no one would go near',
      bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1,
      intro: `Mark is the shortest account of Jesus’ life, and probably the first one written. The early church said Mark set down what Peter preached, and you meet Peter here, still called Simon, casting a net into the Sea of Galilee.

There is no birth story. Mark opens with Isaiah’s promise of a voice in the wilderness, clearing a road for the Lord. In Isaiah the one on that road is God himself, coming home to his people, and Mark puts Jesus on it.`,
      marks: [
        { verse: 6, phrase: 'leather belt|girdle of a skin', note: 'Elijah the prophet dressed like this, and the Old Testament ends with God’s promise to send Elijah back' },
        { verse: 10, phrase: 'splitting apart|torn open|opened', note: 'Mark uses this word only once more, when the temple curtain rips in two as Jesus dies' },
        { verse: 15, phrase: 'Kingdom of God', note: 'The kingdom of God means God himself ruling as king. The prophets promised it, and Jesus says it is near' },
        { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Students usually asked to follow a rabbi, but Jesus picks these men himself, in the middle of a working day' },
        { verse: 32, phrase: 'after sunset|when the sun did set', note: 'The Sabbath ended at sunset. Carrying the sick counted as work, so the town waited until it was over' },
      ],
      explanation: `Centuries earlier, Isaiah had prayed that God would tear open the heavens and come down. Matthew and Luke say the sky opened at Jesus’ baptism, but Mark’s word means torn, the same picture as that old prayer. God has come down, and the voice from heaven calls Jesus his dearly loved Son.

In the last scene a man with leprosy kneels in front of him. The law made people like him live outside town and shout a warning so nobody came near. He has no doubt that Jesus can heal him, only whether Jesus wants to, and plenty of people feel that way about God. Jesus answers with his hand before his words, and the touch that should have made Jesus unclean makes the man clean.

Jesus told the man to keep quiet, but he spreads the news everywhere, and Jesus can no longer go openly into a town, so he stays out in the countryside where the leper used to live. Mark shows a trade like this again at the end, when the prisoner Barabbas goes free and Jesus is led out to be crucified.

When Jesus comes back to Capernaum, the house fills to the door and four men dig through the roof to reach him. For the first time, someone in the room is offended by what he says.`,
    },
    {
      theme: 'Who Can Forgive Sins?',
      hook: 'A man is lowered through a roof, and Jesus forgives his sins before he heals him',
      bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 1,
      recap: 'Yesterday Jesus touched a man with leprosy, and the crowds grew so large he had to stay out in the countryside.',
      intro: `Jesus is back home in Capernaum, probably in Peter’s house. This time teachers of the law are in the crowd (the King James calls them scribes). They were the Scripture experts of their day, and many were Pharisees, a devout movement that tried to keep God’s law in every part of life.

In each of the chapter’s four scenes somebody objects to what Jesus or his followers are doing, and each time Jesus answers by saying who he is.`,
      marks: [
        { verse: 4, phrase: 'dug a hole through the roof|made an opening in the roof|uncovered the roof', note: 'Roofs were wooden beams covered with branches and packed mud. They dug through while Jesus was still teaching below' },
        { verse: 7, phrase: 'blasphemy|blaspheming|blasphemies', note: 'Blasphemy meant insulting God, and the law punished it by death. It is the charge that condemns Jesus at his trial' },
        { verse: 14, phrase: 'tax collector’s booth|receipt of custom', note: 'Levi collected tolls for Herod Antipas, who ruled Galilee for Rome. Most Jews saw men like him as traitors and cheats' },
        { verse: 23, phrase: 'heads of grain|ears of corn', note: 'Moses’ law let anyone pick grain by hand from a neighbor’s field. On the Sabbath it counted as harvesting' },
      ],
      explanation: `The teachers had a point. You can forgive someone who wrongs you, but sin is a wrong against God, and only God can forgive it. When Jesus tells a paralyzed stranger his sins are forgiven, he is either speaking with God’s authority or insulting God, and they assume it’s an insult. Anyone can say sins are forgiven, since nobody can check, so Jesus does something they can check. The man picks up his mat and walks out.

Jesus calls himself the Son of Man. It can mean simply a human being, but the prophet Daniel saw one like a son of man receive authority over every nation. Daniel saw it in heaven, and Jesus claims that authority on earth.

At Levi’s house he eats with tax collectors and known sinners, and sharing a meal meant accepting someone. He tells his critics that doctors are for the sick, and he came to call sinners.

Asked about fasting, he calls himself the bridegroom, and in the prophets Israel’s bridegroom is God. A day will come, he says, when the groom is taken away, the first hint in Mark that he will die. And after reminding them the Sabbath was made for people, he says the Son of Man is Lord even of the Sabbath, the day God called his own.

Chapter three opens on another Sabbath, in a synagogue where a man has a shriveled hand, and before that day is over the Pharisees are plotting with Herod’s supporters to kill Jesus.`,
    },
  ],
};
