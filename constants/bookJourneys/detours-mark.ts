import type { DetourContent } from '@/constants/bookJourneys/specials';

// The five detours on the road's Mark stretch (ROAD.md), keyed by stop:
// mark:4, mark:9, mark:11, mark:13 and mark:15.
export const MARK_DETOURS: Record<string, DetourContent> = {
  'mark:4:detour': {
    key: 'mark:4:detour',
    title: 'The other sleeper in a storm',
    hook: 'A prophet running from God sleeps below deck while the sailors fight a storm',
    passages: [
      { bookId: 'jonah', bookName: 'Jonah', chapter: 1, verseStart: 1 },
      { bookId: 'jonah', bookName: 'Jonah', chapter: 2, verseStart: 1 },
    ],
    intro: `Here is the old story I mentioned, and Mark’s first readers probably knew it well. Jonah was a prophet, someone sent to speak for God, who lived around eight hundred years before Jesus.

God sends him to Nineveh, a great city of Assyria, the empire Israel feared most. The whole book of Jonah is just four short chapters, and we’ll read the first two today.`,
    marks: [
      { chapter: 1, verse: 3, phrase: 'Joppa', note: 'Nineveh lay far to the east, and Jonah sails west from this port. Remember Joppa; it comes back in Acts' },
      { chapter: 1, verse: 5, phrase: 'sound asleep|deep sleep|fast asleep', note: 'Like Jesus in the boat, Jonah sleeps through the storm while the crew fights for their lives' },
      { chapter: 1, verse: 10, phrase: 'terrified|exceedingly afraid', note: 'Mark describes the disciples’ fear in the same Greek words as the old Greek translation of this verse' },
      { chapter: 2, verse: 1, phrase: 'prayed to the LORD|prayed unto the LORD', note: 'The fish is a rescue, not a punishment. Jonah was drowning, and his prayer thanks God for saving him' },
    ],
    explanation: `Set the two storms side by side and the link becomes clear. Jonah sleeps while he’s running from God, and the sea only goes still once he’s thrown overboard. Jesus sleeps too, but the sea goes still when he speaks to it. Jonah had told the sailors that his God made the sea, and once it was calm they were left in awe of the LORD. For readers who knew this story, the disciples’ question of who Jesus is already points toward its answer, though Mark won’t say it out loud for a while.

If you’re wondering why Jonah ran, the book keeps that for its last chapter. He knew God was merciful and might spare the city, and he didn’t want that mercy reaching his enemies in Nineveh.

Next we’re back in Mark, on the far side of the lake, where a troubled man comes running.`,
  },

  'mark:9:detour': {
    key: 'mark:9:detour',
    title: 'Elijah’s worst day',
    hook: 'A worn-out prophet runs for his life, and an angel wakes him with bread',
    passages: [
      { bookId: '1+kings', bookName: '1 Kings', chapter: 19, verseStart: 1, verseEnd: 18 },
    ],
    intro: `Yesterday Elijah stood beside Jesus on the mountain. Today we go back nearly nine hundred years, to the lowest point of his life.

King Ahab and Queen Jezebel had turned Israel toward Baal, a storm god of the peoples around them. In the chapter before this one, Elijah defeated Baal’s prophets in a contest on Mount Carmel and had them killed. That’s where our reading picks up.`,
    marks: [
      { chapter: 19, verse: 4, phrase: 'I have had enough|It is enough', note: 'One of Israel’s greatest prophets is so worn out and afraid that he asks to die. The Bible doesn’t hide it' },
      { chapter: 19, verse: 8, phrase: 'Mount Sinai|Horeb', note: 'Horeb is another name for Mount Sinai, where God met Moses centuries before and gave him the law' },
      { chapter: 19, verse: 12, phrase: 'gentle whisper|still small voice', note: 'The Hebrew is unusual, something like the sound of a thin silence, and each translation words it differently' },
      { chapter: 19, verse: 18, phrase: 'seven thousand|7,000', note: 'Elijah thought he was the only faithful one left. God tells him thousands of others have stayed true' },
    ],
    explanation: `Here is another reason the two men may have stood with Jesus. Moses once hid in a crack in the rock on this same mountain while God passed by, and here Elijah stands at the mouth of a cave as God passes by again. It’s probably no accident that the two who met God on that mountain meet Jesus on another one.

I love what God does first for a man who wants to give up. There’s no scolding, only sleep, food and a gentle touch, twice over, and after that a quiet voice.

There’s one more link. When Jesus said Elijah had already come, he meant John the Baptist, and some readers think he had this chapter in mind: a king, and a queen who wanted the prophet dead, much like Herod and his wife in chapter six.

In Mark ten, Jesus and his friends set out toward Jerusalem.`,
  },

  'mark:11:detour': {
    key: 'mark:11:detour',
    title: 'The prayer he taught them',
    hook: 'Jesus warns against showy prayers, then teaches his friends a short one',
    passages: [
      { bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15 },
    ],
    intro: `Beside the withered fig tree, Jesus told his friends to forgive whenever they stand to pray, so that their Father in heaven will forgive them too. Those words sound very like a prayer that Mark never writes down.

Matthew, another of the four books about Jesus’ life, does include it, and today we read it there. Many people know it as the Lord’s Prayer, and just before it Jesus talks about how not to pray.`,
    marks: [
      { chapter: 6, verse: 5, phrase: 'hypocrites', note: 'Hypocrite first meant an actor on a stage. Jesus means people who pray mainly in order to be watched' },
      { chapter: 6, verse: 9, phrase: 'Our Father', note: 'Jesus spoke Aramaic, and many think he called God Abba, a warm family word for father. You’ll hear it in Mark fourteen' },
      { chapter: 6, verse: 13, phrase: 'temptation', note: 'The ending many churches say, for thine is the kingdom, was added in later copies. The King James still prints it' },
      { chapter: 6, verse: 14, phrase: 'heavenly Father', note: 'Almost the same words Jesus spoke by the fig tree in Mark eleven. He probably said this more than once' },
    ],
    explanation: `Because so many people know this prayer by heart, it’s easy to miss what Jesus does as soon as he finishes it. Of everything in it, he comes back to one line only, forgiving others, the very thing he told his friends beside the fig tree. Mark gives us that saying without the prayer around it, but anyone who had learned the prayer would have recognized it.

It can sound like a hard bargain, as if God’s forgiveness has to be earned. Many readers hear it differently. Someone who knows how much they’ve been forgiven can’t hold on to a grudge for long, and Jesus treats the two as belonging together.

Back on the road, chapter twelve finds Jesus in the courts of the Temple, Jerusalem’s great house of worship, where one group after another comes to him with a hard question.`,
  },

  'mark:13:detour': {
    key: 'mark:13:detour',
    title: 'The night of the lamb',
    hook: 'Families brush lamb’s blood on their doorframes and wait inside until morning',
    passages: [
      { bookId: 'exodus', bookName: 'Exodus', chapter: 12, verseStart: 21, verseEnd: 32 },
    ],
    intro: `Mark’s next chapter takes place at Passover, the spring festival when Jews remember how God brought their people out of slavery in Egypt. In Jesus’ day, thousands of lambs were sacrificed at the Temple for it.

Before we go there, we’re reading the night it all began. Israel had been slaves in Egypt for generations, and Pharaoh, Egypt’s king, had held out through nine plagues, disasters that struck his whole country. The chapter opens with rules for the meal, so we start where the story does.`,
    marks: [
      { chapter: 12, verse: 22, phrase: 'hyssop', note: 'A small, leafy plant that soaks up liquid well, so it made a good brush for marking the doorframe' },
      { chapter: 12, verse: 23, phrase: 'pass over', note: 'This is where the name Passover comes from. Jews still keep this night every spring' },
      { chapter: 12, verse: 26, phrase: 'your children', note: 'At the Passover meal to this day, a child asks why this night is different, and the story is told again' },
      { chapter: 12, verse: 29, phrase: 'firstborn', note: 'This is hard to read. The story tells it as judgment on a nation that enslaved Israel and ordered its baby boys drowned' },
    ],
    explanation: `The detail to carry into Mark is that this night was never meant to be forgotten. God told Israel to keep it every year, so when Jesus eats the Passover meal with his friends, everyone at the table knows about the lamb, the blood on the door and the people spared. Paul, whom you’ll meet in Acts, later calls Jesus our Passover lamb.

It’s right to find the death of the firstborn hard, and the story doesn’t hide the wailing that followed. Many Jewish families feel it too. At the meal they take a drop of wine from their cups for each plague, which is often explained as joy made less full by the suffering of others.

Mark fourteen opens two days before the festival, with Jesus’ enemies looking for a quiet way to arrest him.`,
  },

  'mark:15:detour': {
    key: 'mark:15:detour',
    title: 'Saturday',
    hook: 'A man mocked by a crowd cries out to God, and ends up praising him in public',
    passages: [
      { bookId: 'psalms', bookName: 'Psalms', chapter: 22, verseStart: 1 },
    ],
    intro: `Mark says nothing about this day. Jesus died on Friday afternoon, and Saturday was the Sabbath, the weekly day of rest, so his body lay in the tomb and the women who saw where he was laid had to wait.

Today we read the prayer he cried out from the cross. It comes from the Psalms, Israel’s book of songs and prayers, and its heading names David, Israel’s great king, about a thousand years before Jesus. It’s a long psalm, but do read it to the end.`,
    marks: [
      { chapter: 22, verse: 1, phrase: 'My God, my God', note: 'This is the line Jesus cried from the cross. Even feeling abandoned, the one praying still calls him my God' },
      { chapter: 22, verse: 7, phrase: 'shake their heads|shaking their heads|shake the head', note: 'Mark says the people passing the cross shook their heads at Jesus, the same picture as here' },
      { chapter: 22, verse: 18, phrase: 'throw dice|cast lots', note: 'Casting lots was like rolling dice. Mark says the soldiers did this with Jesus’ clothes' },
      { chapter: 22, verse: 31, phrase: 'he has done|he hath done', note: 'A prayer that began feeling abandoned ends with God’s rescue being told to people not yet born' },
    ],
    explanation: `Mark tells the crucifixion with this psalm running underneath it. The soldiers gamble for the clothes, the passers-by shake their heads, and then Jesus himself speaks its opening line. Some standing nearby thought he was calling for Elijah, but anyone who knew the psalm would have known where that first line leads.

The cry is real anguish, and the psalm doesn’t hurry past pain like that. It stays in the dark for a long time. But it turns, and by the end the whole earth is turning back to God. Many think that in praying its first line, Jesus was holding on to the whole prayer, ending and all.

That is where Saturday leaves us. Next comes Mark’s last chapter, and very early on Sunday three women set out for the tomb.`,
  },
};
