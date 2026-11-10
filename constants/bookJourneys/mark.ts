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
      theme: 'Where It All Begins',
      hook: 'Day one of Mark: Jesus calls his first friends and heals a man no one would touch',
      bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 1,
      intro: `Welcome! I’m really glad you’re here. For the next sixteen days we’re going to read the Gospel of Mark together, one chapter a day.

Mark is one of the four books in the Bible that tell the story of Jesus’ life. It’s the shortest of the four, and probably the first one written, which makes it a great place to start. The early church said Mark wrote down the stories he heard from Peter, one of Jesus’ closest friends.

Before each chapter I’ll give you a little background, and afterwards we’ll talk about what happened. Today Jesus starts his work, and things move fast.`,
      marks: [
        { verse: 6, phrase: 'leather belt|girdle of a skin', note: 'He dressed like Elijah, a famous prophet from long ago. God had promised Elijah would come back one day' },
        { verse: 10, phrase: 'splitting apart|torn open|opened', note: 'Mark’s word here means ripped, like fabric. He uses it one more time, on the day Jesus dies' },
        { verse: 15, phrase: 'Kingdom of God', note: 'The Kingdom of God means God in charge, setting things right. Jesus says it’s arriving with him' },
        { verse: 17, phrase: 'Come, follow me|Come ye after me', note: 'Back then students picked their teacher. Here Jesus picks them, right in the middle of their workday' },
        { verse: 32, phrase: 'after sunset|when the sun did set', note: 'The Sabbath, the weekly day of rest, ended at sunset. People waited until then to carry their sick to Jesus' },
      ],
      explanation: `How was that? If it felt like a lot happened, you’re right. In one chapter Jesus is baptized, calls his first followers, teaches, drives out an evil spirit, and heals a whole town’s worth of sick people. Mark tells it fast on purpose. He wants you to see right away that Jesus is different from anyone else.

The part I love most is near the end. A man with leprosy comes to Jesus. Back then, that disease meant you had to live outside town, away from your family, and nobody would come near you. He may not have felt a human touch in years. He says, “If you are willing, you can make me clean.” He knows Jesus can. He isn’t sure Jesus wants to.

Jesus touches him. He didn’t have to. He could have healed him with a word. But he reached out first. If you’ve ever wondered whether God actually wants you close, that moment is worth holding onto.

Tomorrow Jesus heads back home to Capernaum, and for the first time, not everyone is happy about what he’s doing. See you then.`,
    },
    {
      theme: 'Who Can Forgive Sins?',
      hook: 'Four men dig through a roof to get their friend to Jesus',
      bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 1,
      recap: 'Yesterday Jesus healed a man with leprosy, and word spread so fast he couldn’t go into towns anymore.',
      intro: `Welcome back. Today Jesus is home in Capernaum, a fishing town by a big lake, and the house he’s in is packed.

You’ll meet some new people in this chapter: religious teachers and Pharisees. They were serious, devout men who knew the Scriptures well and tried hard to obey God in every detail. So when Jesus starts doing things they don’t expect, they push back, and over four short scenes they grow more and more uneasy with him.`,
      marks: [
        { verse: 4, phrase: 'dug a hole through the roof|made an opening in the roof|uncovered the roof', note: 'Roofs back then were made of wood, branches and dried mud. These men dug right through it while Jesus was talking' },
        { verse: 7, phrase: 'blasphemy|blaspheming|blasphemies', note: 'Blasphemy means insulting God. It was a very serious charge, and it’s the one used against Jesus at his trial' },
        { verse: 14, phrase: 'tax collector’s booth|receipt of custom', note: 'Tax collectors worked for the rulers Rome put in charge, and many took extra. People saw them as traitors' },
        { verse: 23, phrase: 'heads of grain|ears of corn', note: 'God’s law let you pick a little grain from a field as you walked. Doing it on the Sabbath counted as work' },
      ],
      explanation: `That first scene is one of my favorites in the whole Bible. Four men want to get a paralyzed man to Jesus so badly that they dig through someone’s roof. And the first thing Jesus says to him isn’t “get up.” It’s “your sins are forgiven.”

The religious teachers were shocked, and honestly, they had a point. You can forgive someone who hurts you, but forgiving someone’s sins against God is something only God can do. So either Jesus was claiming God’s authority, or he was insulting God. Then he heals the man right in front of them, to show he has the right to forgive too.

The rest of the chapter keeps coming back to that question of who Jesus thinks he is. He eats dinner with tax collectors, people everyone else avoided, and says he came for people like them, the way a doctor comes for the sick. He says his friends don’t need to fast while he’s with them. He even says he’s Lord of the Sabbath.

I find that dinner really comforting. Jesus didn’t wait for those people to get their lives together before he sat down with them.

Tomorrow it’s the Sabbath again, and his critics are watching him closely.`,
    },
  ],
};
