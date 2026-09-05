import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay, JourneyReading } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

// A single pre-authored day. Mirrors the readable fields of JourneyDay plus the
// hand-written teaching content; runtime fields (index/completed/reflection) are
// added at instantiation.
//
// `explanation` is the day's devotional: a few short paragraphs (blank-line
// separated) in a plain, natural voice that TEACHES the beginner one concrete
// thing about the passage — who wrote it, what a word meant, what the first
// readers would have heard — rather than re-telling the verses. Everyday
// language, no poetry, no big words; it should read like a good human
// Christian writer talking to a friend. Hand-authored, instant, offline.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
> & {
  explanation: string;
  /** One-line teaser for this day, shown the evening BEFORE it is read (seal
   *  ceremony, home rest card, morning notification). Curiosity, not summary:
   *  it should make tomorrow feel worth opening without giving the day away.
   *  No Bible references or quotation marks — surfaces render it bare. */
  hook: string;
  /** The day's one "sit with it" line (see JourneyDay.pause). Optional: starters
   *  without one ask the companion for a question at read time. */
  pause?: string;
  /** Extra passages behind the chapter, opened from the day's READ rows. Each
   *  note is one bare line (no quotes/refs) saying why it belongs. */
  readings?: JourneyReading[];
};

// A curated, fixed plan. Its reading path and teaching are identical for
// everyone; each day's reflection question is generated from its passage.
export type StarterJourney = {
  /** Stable key used to instantiate and to track selection. */
  key: string;
  title: string;
  /** One calm sentence describing the arc (becomes Journey.subtitle). */
  subtitle: string;
  /** Short line shown on the grid card. */
  blurb: string;
  /** Ionicons name shown on the grid card. */
  icon: string;
  days: StarterDay[];
};

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Who Is Jesus?',
    subtitle: 'Seven days with the people who watched him, in the order they saw it.',
    blurb: 'The center of the whole story.',
    icon: 'star-outline',
    // Written as ONE serial: every devotional picks up the thread from
    // yesterday, teaches one concrete thing, and ends on the gap the next day
    // fills. The hook is that gap, restated for the evening before.
    days: [
      {
        theme: 'The sentence that should not exist',
        hook: 'Before Bethlehem, before creation — where Jesus actually begins',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 14,
        explanation: `Most stories about Jesus start with a baby in a manger. John, one of his closest friends, starts somewhere else entirely. "In the beginning was the Word," he writes, "and the Word was with God, and the Word was God."

That word "Word" is doing a lot of work. In Greek it is logos, and it meant something like the reason behind everything, the idea that holds the world together. John says that idea is not an idea at all. It is a person. And a few lines later he says the most surprising thing in the whole chapter: "The Word became flesh and lived among us."

Here is why that matters. John was Jewish. His people had one belief above every other: there is one God, and nothing and no one else gets called God. Saying otherwise could get you killed. Yet here is John, an old man by the time he writes this, calmly saying that the friend he ate with, walked with, and watched die was God himself, and that he had been there before anything was made.

John did not start out believing that. He was a fisherman who followed a teacher. Something happened along the way that changed his mind completely. That is what this week is about. We are going to walk through what the people closest to Jesus actually saw, in the order they saw it, and let you decide what to make of it.

For now, notice one thing. If God really did become a human being, then the most important question you can ask is not "Is there a God?" It is "What is he like?" John's answer is right there in verse 14: full of grace and truth. Both at once. That is the person we are about to meet.`,
        pause: 'Before any of this, what do you actually believe about Jesus right now? Say it plainly, even if it is not much.',
        readings: [{ bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 5, note: 'The opening line John is echoing on purpose' }],
      },
      {
        theme: 'Who he told first',
        hook: 'Why God announced his Son to night-shift workers first',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 8, verseEnd: 20,
        explanation: `If you were announcing the most important birth in history, you would probably tell important people. Kings. Priests. Anyone with influence. God told shepherds.

It helps to know what shepherds were like in first-century Israel. They were near the bottom of the social ladder. They lived outside town with the animals, smelled like it, and could not keep the religious rules that required regular washing and worship. Some rabbis lumped them in with tax collectors and thieves. These were not the people you invited to things.

Yet they were the ones an angel woke up in the middle of the night. And look at what the angel said: "I bring you good news of great joy that will be for all the people." Not for the religious. Not for the respectable. For all the people, starting with the men no one else would have picked.

Then the shepherds did something simple. They went and looked. They found exactly what they had been told, a baby lying in a feeding trough, and they went home telling everyone. Luke says people were amazed, and that Mary "treasured up all these things and pondered them in her heart."

This tells us something about who Jesus is before he says a single word. He arrived at the bottom, and he was announced to the bottom. If you have ever felt like you are not the kind of person God would bother with, this story is for you. The first people to hear about Jesus were the last people anyone expected.

Tomorrow we will see what happened when he grew up and started asking people to come with him.`,
        pause: 'Who in your life would you never expect God to speak to first? Sit with why.',
        readings: [{ bookId: 'micah', bookName: 'Micah', chapter: 5, verseStart: 2, verseEnd: 4, note: 'Bethlehem, named centuries before the shepherds heard it' }],
      },
      {
        theme: 'Four seconds',
        hook: 'What made four fishermen walk off the job mid-shift',
        bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 14, verseEnd: 20,
        explanation: `When Jesus was about thirty, he walked along the Sea of Galilee and said two words to some fishermen: "Follow me." Mark says they left their nets "at once." No long conversation. No time to think it over. They just went.

That seems strange until you understand how teachers worked back then. A rabbi did not go looking for students. Students came to him and applied, and only the best were accepted. Most young men were turned down and went back to the family trade. Fishing was what you did when you were not good enough for anything else.

So when Jesus walked up to working fishermen and chose them, it turned the whole system upside down. He was saying, "I want you. I think you can become what I am." To men who had been told they were not enough, that was not a burden. It was the best news they had ever heard.

Notice also what Jesus asked for. He did not ask them to believe a list of things about him. He did not hand them a set of rules. He said, "Follow me." Come with me, watch what I do, and we will figure out the rest as we walk. Believing came later, after they had seen enough to know who he was.

That is still how it works. Following Jesus is not agreeing to a system. It is walking with a person and finding out along the way what he is like. Many people wait until they understand everything before they take a step. The first disciples did it the other way around.

Next, we will hear the first big thing Jesus taught them, and it was not what anyone expected.`,
        pause: 'He asked them to walk before he asked them to believe. What would walking look like for you this week?',
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 5, verseStart: 1, verseEnd: 11, note: 'The same call, with the catch of fish Luke remembers' }],
      },
      {
        theme: 'The wrong list',
        hook: 'The people Jesus calls fortunate — no one saw the list coming',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 1, verseEnd: 12,
        explanation: `The first long teaching we have from Jesus starts with a list. "Blessed are the poor in spirit. Blessed are those who mourn. Blessed are the meek." The word "blessed" basically means fortunate, or well off. So Jesus is saying: here are the people who have it good.

Then look at the list. The poor in spirit, people who know they are running on empty. The mourning. The meek, who never push their way to the front. The hungry, the merciful, the persecuted. It is a list of people no one envies. If you asked a crowd to name the fortunate ones, they would say the rich, the confident, the healthy, the well-connected. Jesus names the opposite.

He is not saying that suffering is good. He is saying something about how God's kingdom works. In God's kingdom the entrance requirement is not having it together. It is knowing you do not. "Theirs is the kingdom of heaven," he says of the poor in spirit. Present tense. It belongs to them now.

This is why beginners often understand Jesus better than experts. If you come to him knowing you need help, you are exactly the kind of person he says is fortunate. If you come to him thinking you are already fine, there is not much he can do for you.

The crowd that day was full of ordinary, struggling people. Jesus looked at them and said, in effect, "You are the ones God is looking for." Somewhere on that list is a line that describes where you are right now. He says that is a good place to be.

Tomorrow the disciples get a look at Jesus that frightens them more than any storm.`,
        pause: 'Which line on his list is closest to where you are right now?',
        readings: [{ bookId: 'isaiah', bookName: 'Isaiah', chapter: 61, verseStart: 1, verseEnd: 3, note: 'The promise the poor and the mourning had been waiting on' }],
      },
      {
        theme: 'Scared of him',
        hook: 'The question the disciples whispered when the wind went silent',
        bookId: 'mark', bookName: 'Mark', chapter: 4, verseStart: 35, verseEnd: 41,
        explanation: `One evening Jesus fell asleep in a boat. A storm came up fast, the way storms on the Sea of Galilee still do, and the boat began to fill with water. Several of the men on board were professional fishermen. If they were scared, it was serious.

They woke Jesus up, and he spoke to the wind and the waves like you would speak to a dog. "Quiet. Be still." Mark says there was a great calm. Then comes the detail people miss. The disciples were afraid during the storm. After the storm stopped, Mark says they were terrified.

Why would they be more afraid after the danger had passed? Because of what it meant. In Jewish thinking the sea stood for chaos, the one thing no human could control. Only God ruled the sea. Psalm 107 describes sailors crying out in a storm, and it is the Lord who "stilled the storm to a whisper." Every one of those men would have known that psalm. And they had just watched a man do what only God does.

So they asked the question that sits under this whole week: "Who is this? Even the wind and the waves obey him." They did not have the answer yet. They just knew that the person asleep in the back of their boat was more than a teacher.

It is worth being honest about this. A Jesus who only comforts is easy to keep at arm's length. The real Jesus unsettled the people who knew him best, because he kept turning out to be bigger than they thought. That is not a reason to back away. It is a reason to keep looking.

Next, we go to the worst day of all, and to a conversation that happened while Jesus was dying.`,
        pause: 'They went from afraid to terrified when the danger stopped. What about Jesus unsettles you more than it comforts you?',
        readings: [{ bookId: 'psalms', bookName: 'Psalms', chapter: 107, verseStart: 23, verseEnd: 31, note: 'The old song about who stills a storm' }],
      },
      {
        theme: 'The man next to him',
        hook: 'What Jesus promised the man dying next to him',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `Jesus was crucified between two criminals. Crucifixion was designed to be slow and public, and it was reserved for the worst offenders. Everyone watching assumed the story was over.

Luke records a conversation that happened during those hours. One of the criminals joined the crowd in mocking Jesus. The other one stopped him. "We are punished justly," he said, "but this man has done nothing wrong." Then he turned to Jesus and asked for one thing: "Remember me when you come into your kingdom."

Think about what that man did not have. He could not go to church, give money, fix his past, or live a better life. He had hours left, and he could not even move his hands. All he had was a request. And Jesus answered him immediately: "Today you will be with me in paradise."

This is the clearest picture in the Bible of how a person gets right with God. Not by earning it. By asking. The criminal did nothing except admit the truth about himself and trust that Jesus was who he said he was. That was enough.

Notice too how Jesus died. He was not a victim who lost control. He prayed for the people killing him. He made promises. His last words were "Father, into your hands I commit my spirit," which is a bedtime prayer Jewish children still say. He died the way he lived, trusting his Father, even there.

Something else was going on at that cross that the people watching could not see. Isaiah wrote about it seven hundred years earlier, and it is in today's second reading if you want to look. Tomorrow, the part of the story no one was ready for.`,
        pause: 'The criminal had nothing to offer and asked anyway. What stops you from asking?',
        readings: [{ bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 3, verseEnd: 6, note: 'Written long before, and it reads like a report of that day' }],
      },
      {
        theme: 'He said her name',
        hook: 'She mistook him for the gardener — then he said her name',
        bookId: 'john', bookName: 'John', chapter: 20, verseStart: 1, verseEnd: 18,
        explanation: `Early on Sunday morning, a woman named Mary Magdalene went to the tomb where Jesus had been buried and found it open and empty. She ran to get Peter and John. They saw the grave clothes lying there, and then they went home. Mary stayed, crying.

A man spoke to her. She assumed he was the gardener and asked where the body had been taken. Then he said one word: "Mary." And she knew.

If you were inventing a story to convince people that Jesus rose from the dead, you would not write it this way. In that culture a woman's testimony was not accepted in court. You would have Jesus appear first to Peter, or to a crowd, or to the religious leaders. Instead, all four Gospels agree that the first person to see him alive was a woman, and one with a troubled past. The writers kept that detail because it is what happened.

Here is the other thing. Mary did not recognize Jesus by his face or by an argument. She recognized him when he said her name. That is how Jesus described himself weeks earlier: the shepherd who "calls his own sheep by name." The relationship came before the explanation.

This is where the week has been going. John started by saying the Word became flesh. Now the same John tells us the Word was killed, and then was not dead, and knew his friends by name. He wrote all of it, he says, "so that you may believe that Jesus is the Messiah, the Son of God, and that by believing you may have life in his name."

So, who is Jesus? You have now seen what his friends saw. The question Mary answered with a single word, "Teacher," is the one that is now in front of you.`,
        pause: 'He said her name and she knew. If he said yours right now, what would you want to say back?',
        readings: [{ bookId: 'john', bookName: 'John', chapter: 20, verseStart: 19, verseEnd: 29, note: 'A week later, the locked room' }],
      },
    ],
  },
  {
    key: 'peace-in-anxiety',
    title: 'Finding Peace in Anxiety',
    subtitle: 'A gentle path from worry toward a settled heart.',
    blurb: 'Quiet for a restless mind.',
    icon: 'leaf-outline',
    days: [
      {
        theme: 'Do not be anxious',
        hook: 'A recipe for peace, written from a prison cell',
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9,
        explanation: `"Do not be anxious about anything." If you struggle with anxiety, a sentence like that can feel like a door slammed in your face. Easy for you to say, Paul.

Except it was not easy for him. Paul wrote this letter from prison, chained to a guard, not knowing whether he would be released or executed. He had real reasons to be afraid. So this is not a man with a calm life telling anxious people to relax. It is a man in a cell explaining what he does with fear when it shows up.

And notice that he does not just say "stop." He gives you something to do instead. "In everything, by prayer and petition, with thanksgiving, present your requests to God." Anxiety and prayer are actually similar. Both involve going over the same thing again and again. The difference is who you are talking to. Anxiety talks to yourself. Prayer takes the very same worry and turns it toward someone who can do something about it.

Then Paul makes a promise. "The peace of God, which transcends all understanding, will guard your hearts and your minds." The word "guard" is a military word. Philippi was a Roman colony full of retired soldiers, so everyone reading this pictured a sentry at a gate. Peace is not a feeling you work up. It is something God posts at the door of your mind while you keep handing things over.

Finally, Paul says to think about whatever is true, honorable, lovely, and good. Worry feeds on what you focus on. You cannot always stop a thought from arriving, but you can choose what you keep turning over.

Try it with one thing today. Take the worry that is loudest, say it to God plainly, thank him for one thing, and leave it there.`,
      },
      {
        theme: 'Cast your cares on him',
        hook: 'What to actually do with the weight you keep carrying',
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Peter wrote this letter to Christians scattered across what is now Turkey, people who were being pushed out of jobs and families because of their faith. They had a lot to worry about. His advice fits in one line: "Cast all your anxiety on him, because he cares for you."

The word "cast" means to throw. It is the same word used when the disciples threw their cloaks onto a donkey for Jesus to ride. It is not gentle. Peter is picturing you taking the thing you have been carrying and heaving it onto God's back.

What is interesting is the sentence right before it: "Humble yourselves under God's mighty hand." Why would humility come up in a passage about worry? Because a lot of anxiety is a kind of pride we do not recognize. We keep carrying things because deep down we think it all depends on us. Humbling yourself here just means admitting the truth: you are not strong enough to hold all this, and you were never meant to.

Peter knew this from experience. He was the disciple who once tried to walk on water, panicked, and sank. He was the one who swore he would never abandon Jesus and then did it three times in one night. When he says God cares for you, he is speaking as a man who failed badly and was still loved.

He is also honest that the trouble may not end right away. "After you have suffered a little while," he writes, God will "restore you and make you strong." Not instead of suffering. Through it.

So today, pick up the heaviest thing and throw it. Not because it will magically vanish, but because someone stronger than you has offered to take it, and he means it.`,
      },
      {
        theme: 'Come to me, you who are weary',
        hook: 'An open invitation Jesus made to the exhausted',
        bookId: 'matthew', bookName: 'Matthew', chapter: 11, verseStart: 28, verseEnd: 30,
        explanation: `"Come to me, all you who are weary and burdened, and I will give you rest." People love this verse, but it makes more sense when you know who Jesus was talking to.

The religious leaders of his day had turned faith into a heavy load. There were hundreds of rules about the Sabbath alone. Ordinary people were made to feel they could never do enough to be right with God. Jesus said they tied up heavy loads and put them on other people's shoulders.

Into that world he says, "Take my yoke upon you." A yoke was the wooden bar that joined two oxen so they could pull together. Rabbis also used the word for their teaching. To take a rabbi's yoke was to live by his way. So Jesus is saying: the way you have been given is crushing you. Try mine instead. "My yoke is easy and my burden is light."

Notice he does not say there is no yoke at all. Following him still means going somewhere, still means work. But a yoke is built for two. You are not pulling alone. He is in the harness beside you, and he says of himself, "I am gentle and humble in heart." That is not how most people picture God. It is how Jesus describes himself.

The invitation is also simply to come. Not to get your life sorted first. Not to feel better first. Come tired. Come exactly as you are. Rest is not a technique you master. It is a person you go to.

If you are exhausted today, do not try to fix that before you pray. Just tell him you are tired, and come.`,
      },
      {
        theme: 'The Lord is my shepherd',
        hook: 'The most famous poem ever written about not being afraid',
        bookId: 'psalms', bookName: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 6,
        explanation: `Psalm 23 is probably the most famous poem ever written, but it is easy to read it as a pretty greeting card and miss what it actually says.

David wrote it, and David had been a shepherd before he was a king. He knew what sheep are like. They cannot find their own water. They will drink from a rushing stream and get swept away, which is why the shepherd leads them to "still waters." They cannot defend themselves. If they fall on their back they cannot get up. A sheep without a shepherd does not last long.

So when David says "The Lord is my shepherd," he is not being sentimental. He is saying: I am the helpless one here, and someone competent is looking after me. "I shall not want" means I will not lack what I need, because that is his job, not mine.

Then the psalm walks into the dark. "Even though I walk through the valley of the shadow of death, I will fear no evil." Notice it does not say the shepherd keeps you out of the valley. It says he walks through it with you. Something changes in the language here too. Up to this point David talks about God: "he leads me, he restores me." In the valley he starts talking to God: "you are with me." Trouble turned his description into a conversation.

Finally there is a table set "in the presence of my enemies." Not after the enemies leave. While they are still there. God does not always remove the threat before he provides.

Anxiety usually tells us we are alone and unprovided for. This psalm says the opposite is true, and it was written by a man who had been hunted for years and knew it firsthand.`,
      },
      {
        theme: 'Be still and know',
        hook: 'A song written for the moment the ground gives way',
        bookId: 'psalms', bookName: 'Psalms', chapter: 46, verseStart: 1, verseEnd: 11,
        explanation: `"Be still, and know that I am God." You have probably seen that verse on a wall somewhere, next to a picture of a calm lake. The psalm it comes from is not calm at all.

Psalm 46 opens with the earth giving way, mountains falling into the sea, waters roaring, and nations in an uproar. It was likely sung in Jerusalem during a time when an enemy army surrounded the city. This is a song for when everything is coming apart.

And in the middle of all that, it says, "God is our refuge and strength, a very present help in trouble." A refuge is where you run when you cannot fight. "Very present" means he is right here, right now, not somewhere far away you have to reach.

Then comes the famous line, and it helps to know what "be still" really means. The Hebrew word means something closer to "let go" or "stop striving." One old translation puts it, "Cease striving, and know that I am God." It is not mainly about sitting quietly. It is about putting down the effort of trying to hold the whole world together yourself.

Anxiety is often exactly that effort. We run scenarios, plan for every outcome, brace for what might come, as if our vigilance is what keeps things from falling apart. This psalm says: you can loosen your grip. Not because nothing bad will happen, but because God has never loosened his.

The song ends with a line it repeats twice, as if to make sure you hear it: "The Lord of hosts is with us." Hosts means armies. The God who commands every power there is has taken your side and is standing next to you. You can stop straining.`,
      },
      {
        theme: 'Consider the lilies',
        hook: 'What birds and wildflowers know about tomorrow',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34,
        explanation: `Jesus once told a crowd to look at birds. "They do not sow or reap or store away in barns, and yet your heavenly Father feeds them." Then he asked a question that is worth sitting with: "Can any one of you by worrying add a single hour to your life?"

He is not being naive about money or food. Most of the people listening were poor. They genuinely did not know if there would be enough. Jesus is not saying their needs were imaginary. He is saying that worrying about them accomplishes nothing, and that they have a Father who already knows what they need.

That word "Father" is the center of the passage. Jesus uses it over and over. Worry makes sense if the universe is indifferent and you are on your own. It makes much less sense if the one running things is a good parent who is paying attention. Jesus points to birds and wildflowers as evidence. If God takes care of things that small, "will he not much more clothe you?"

Then he gives the practical instruction: "Seek first his kingdom and his righteousness, and all these things will be given to you as well." Put God's concerns first, and let him handle yours. It is a trade. You stop trying to be your own provider, and you take up the much lighter job of simply following.

The last line is one of the most useful things Jesus ever said about anxiety. "Do not worry about tomorrow, for tomorrow will worry about itself. Each day has enough trouble of its own." Grace comes one day at a time. You are not given strength today for what might happen next month. You are given enough for today. That is all you have to carry.`,
      },
      {
        theme: 'Peace I leave with you',
        hook: 'The parting gift Jesus gave the night before he died',
        bookId: 'john', bookName: 'John', chapter: 14, verseStart: 25, verseEnd: 27,
        explanation: `The night before he died, Jesus sat with his friends and told them he was leaving. They were confused and frightened. Into that moment he said, "Peace I leave with you; my peace I give you."

In Jewish culture, "peace" (shalom) was what you said when you said goodbye. It was ordinary. But Jesus made it something else. "I do not give to you as the world gives." The world's version of peace is a wish: I hope things go well for you. Jesus is not wishing. He is giving. He calls it "my peace," the same steadiness he carried through crowds, storms, and, within hours, arrest and execution. He hands them that.

He also explains how it would work when he was gone. "The Advocate, the Holy Spirit, whom the Father will send in my name, will teach you all things and will remind you of everything I have said." The word "Advocate" means someone called alongside to help. Jesus was not leaving them alone. God himself would be with them, inside them, closer than Jesus had been sitting across the table.

Then he says, "Do not let your hearts be troubled and do not be afraid." Notice that this is a command, not a description. He is not saying you will never feel troubled. He is saying you do not have to let trouble run the place. There is a difference between a feeling showing up and a feeling taking over.

This is the last day of this plan, so here is the summary. Peace is not the absence of problems. It is the presence of a person. Jesus did not leave his friends a method. He left them himself, and the same Spirit he promised them is available to you today, in the middle of whatever is still unfinished.`,
      },
    ],
  },
  {
    key: 'hope-when-hard',
    title: 'Hope When Life Is Hard',
    subtitle: 'Comfort and hope for seasons of pain.',
    blurb: 'For grief and heavy days.',
    icon: 'sunny-outline',
    days: [
      {
        theme: 'Near to the brokenhearted',
        hook: 'Where God stands when a heart breaks',
        bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 15, verseEnd: 19,
        explanation: `The heading on Psalm 34 tells you when David wrote it. He was running for his life from King Saul, fled to an enemy city, and got out alive only by pretending to be insane. Not a high point. So when he writes about God being near to the brokenhearted, he is not speaking in theory.

Here is the line: "The Lord is close to the brokenhearted and saves those who are crushed in spirit." Read it slowly. It does not say God is close to the strong, or the ones who are handling it well. It says he is close to the broken. Your pain does not push him away. It is where he moves in.

A lot of people assume the opposite. When life falls apart, they feel God must be distant, or angry, or busy with something else. David says that is backward. His eyes are on you. His ears are open to your cry. He is closer in the worst moments than in the easy ones.

David is also honest about something religious people sometimes hide. "The righteous person may have many troubles." Many. Not a few, and not none. Being loved by God has never meant being spared from hard things. It means not being alone in them, and it means they do not get the last word: "the Lord delivers him from them all."

If your heart is broken right now, you do not have to clean yourself up to pray. Brokenness is not a barrier between you and God. According to this psalm, it is the very place he has promised to be.`,
      },
      {
        theme: 'Joy comes in the morning',
        hook: 'Why weeping gets the night — but not the morning',
        bookId: 'psalms', bookName: 'Psalms', chapter: 30, verseStart: 4, verseEnd: 12,
        explanation: `"Weeping may stay for the night, but rejoicing comes in the morning." That line from Psalm 30 has gotten a lot of people through a lot of nights.

It helps to know what David meant by it. He is looking back on a time when he was seriously ill, maybe close to death, and he was honest about how he got there. Things had been going well and he had grown confident: "I said, I will never be shaken." Then the ground gave way. "You hid your face, and I was dismayed."

That is a familiar pattern. When life is good we quietly start to trust the good life instead of the God who gave it. Hard seasons have a way of showing us what we were really leaning on.

But notice what David did in the dark. He did not go quiet. He argued with God, out loud: "What is gained if I am silenced? Will the dust praise you?" That is a real prayer, and God did not scold him for it. He healed him. And David's reflection afterward is the line we started with. Weeping gets the night. It does not get the morning.

Two things are worth holding onto here. First, the night is real. The psalm does not pretend it is not. Grief is allowed to take its time. Second, the night is not permanent. God's "anger lasts only a moment, but his favor lasts a lifetime." The proportions are not equal.

David ends with mourning turned into dancing and sackcloth swapped for joy. If you are still in the night, you are not doing anything wrong. But the morning is on the way, and David wrote this so you would know it.`,
      },
      {
        theme: 'I lift my eyes to the hills',
        hook: 'A song sung by travelers on a dangerous road',
        bookId: 'psalms', bookName: 'Psalms', chapter: 121, verseStart: 1, verseEnd: 8,
        explanation: `Psalm 121 has a heading: "A song of ascents." That means it was sung by people walking uphill to Jerusalem for the yearly festivals. The roads went through rough country. There were bandits. There was heat by day and cold by night. So the opening question is a real one: "I lift up my eyes to the hills. From where does my help come?"

Hills were also where the pagan shrines were, up on the high places. So the question has an edge. Looking up at those hills, where do I actually turn for help? The answer comes right back: "My help comes from the Lord, the Maker of heaven and earth." Not from the hills. From the one who made them.

Then the psalm uses one word six times in eight verses: keep, or watch over. "He who watches over you will not slumber." "The Lord watches over you." "The Lord will keep you from all harm." It is almost repetitive on purpose, like a parent saying it again because you need to hear it again.

The most comforting line for a hard season may be the simplest one. "He who watches over Israel will neither slumber nor sleep." At night, when a traveler had to sleep out in the open, someone had to stay awake and keep watch. This psalm says God is that someone. He does not get tired. He does not doze off during your worst hour. You can sleep, because he is not going to.

It ends with "your coming and going, both now and forevermore." That covers every trip you will ever take, including the one you are on right now. You are being watched over, on the road, by someone who never closes his eyes.`,
      },
      {
        theme: 'Hope that does not disappoint',
        hook: 'What suffering can grow that ease never could',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 1, verseEnd: 5,
        explanation: `Most of us assume suffering is the opposite of hope. Paul, who suffered more than almost anyone, put them in the same sentence.

He starts with what is already true: "Since we have been justified through faith, we have peace with God." Justified is a courtroom word. It means declared right. Before anything else, before any hard thing is discussed, Paul says your standing with God is settled. You are not on trial anymore.

Then he says something surprising. "We also glory in our sufferings." Not because suffering is pleasant, but because of what it produces. And he walks through the chain: "suffering produces perseverance; perseverance, character; and character, hope."

Look at that carefully. Endurance does not come from reading about it. It comes from having to endure. Character is what you have after you have kept going when you wanted to quit. And hope, in Paul's sense, is not wishful thinking. It is confidence that has been tested. A hope that has been through something is worth more than one that has not.

The last line explains why this hope holds. "Hope does not put us to shame, because God's love has been poured out into our hearts through the Holy Spirit." The reason you can keep hoping is not that things always improve. It is that God's love has already been given, poured out, not dripped. What you are waiting for is guaranteed by what you have already received.

If you are in a hard stretch, it may not feel like anything is being built. Paul says something is. This is where endurance comes from, and endurance is the road to a hope that does not disappoint.`,
      },
      {
        theme: 'Light, momentary affliction',
        hook: 'How a beaten, shipwrecked man could call his troubles light',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 4, verseStart: 16, verseEnd: 18,
        explanation: `Paul once called his troubles "light and momentary." That sounds like something a person with a comfortable life would say. Paul's life was not comfortable. In the same letter he lists what he had been through: beaten with rods three times, whipped five times, stoned once and left for dead, shipwrecked three times, often hungry, often in danger. This is the man calling his troubles light.

He does not mean they were small. He means they were light compared to something. "Our light and momentary troubles are achieving for us an eternal glory that far outweighs them all." He is putting the trouble on one side of a scale and what God is doing on the other, and the second side wins by so much that the first side barely registers.

That only makes sense if you believe there is another side. Paul did, and it changed how he looked at everything. "We fix our eyes not on what is seen, but on what is unseen, since what is seen is temporary, but what is unseen is eternal." Your body, your circumstances, the pain you can point to: those are real, but they are not the whole picture, and they are not permanent.

He is also honest about the cost. "Outwardly we are wasting away." He does not pretend the hard things are not hard. But "inwardly we are being renewed day by day." Both are happening at once. The outside is running down and the inside is being rebuilt, and the second is what lasts.

If you are worn thin today, this passage does not ask you to pretend. It asks you to look a little further than what is in front of you, the way Paul learned to.`,
      },
      {
        theme: 'Nothing can separate us',
        hook: 'The list of everything that cannot come between you and God',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39,
        explanation: `Romans 8 ends with what sounds like a lawyer's closing argument, and that is basically what it is. Paul asks a series of questions that all have the same answer.

"If God is for us, who can be against us?" "Who will bring any charge against those whom God has chosen?" "Who is he that condemns?" It is courtroom language. Paul is picturing every accusation that could be brought against you, and then pointing out that the judge himself has already ruled in your favor, and that Jesus is standing beside you speaking on your behalf.

Then he asks the question that matters most in hard seasons: "Who shall separate us from the love of Christ?" And he does not answer it vaguely. He lists things. "Trouble or hardship or persecution or famine or nakedness or danger or sword." These were not hypotheticals for the people reading this. Some of them would die for their faith within a few years.

His answer is the most confident sentence in the letter. "I am convinced that neither death nor life, neither angels nor demons, neither the present nor the future, nor any powers, neither height nor depth, nor anything else in all creation, will be able to separate us from the love of God that is in Christ Jesus our Lord."

Read that list again and notice how complete it is. Death and life. Present and future. Anything that exists. There is no gap for your situation to fall through.

When life is hard, the fear underneath is often that we have somehow slipped out of God's care. Paul wrote this so you would know that is impossible. Not unlikely. Impossible. Whatever you are facing is on that list, and it has already lost.`,
      },
      {
        theme: 'He will wipe every tear',
        hook: 'A look at the very last pages of the whole story',
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 7,
        explanation: `The Bible ends with a picture of where everything is going. It is worth reading when you are in pain, because it tells you the pain is not the end of the story.

John, now an old man in exile on a prison island, sees "a new heaven and a new earth." Notice the direction. Most people picture the end as us going up to heaven. John sees heaven coming down. "The Holy City, the new Jerusalem, coming down out of heaven from God." The goal has never been to escape the world. It is for God to come and live in it with us, fully, the way he did in the garden at the very beginning.

Then a loud voice explains what this means. "God's dwelling place is now among the people, and he will dwell with them." And then the line people have been holding onto for two thousand years: "He will wipe every tear from their eyes. There will be no more death or mourning or crying or pain, for the old order of things has passed away."

Wiping a tear is a close, personal act. It is what a parent does. John does not say tears will simply stop. He says God will wipe them. He knows about every one of them.

The one on the throne then says, "I am making everything new." Not making new things. Making everything new. The broken thing you are grieving is included.

Finally: "It is done." Spoken in the past tense, about the future, because from God's side it is already settled. The plan ends here on purpose. Whatever season you are in, this is where the road goes. Hard days are real, but they are not the last page.`,
      },
    ],
  },
  {
    key: 'learning-to-pray',
    title: 'Learning to Pray',
    subtitle: 'Simple steps into an honest life of prayer.',
    blurb: 'Start talking to God.',
    icon: 'moon-outline',
    days: [
      {
        theme: 'Teach us to pray',
        hook: 'The prayer Jesus gave when someone finally asked how',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 15,
        explanation: `The disciples watched Jesus pray for a long time before one of them finally asked, "Teach us to pray." What he gave them was short, simple, and meant to be used.

But first he told them what prayer is not. It is not a performance. The religious people of his day liked to pray on street corners where they could be seen. Jesus said, go into your room, shut the door, and talk to your Father in secret. Prayer is not for an audience. It is a conversation. He also said not to "keep on babbling," as if God has to be worn down with enough words. "Your Father knows what you need before you ask him." You are not informing him. You are talking with someone who already knows and wants to hear from you anyway.

Then comes the prayer itself, and the first word is the most important. "Our Father." Jews in Jesus' day almost never addressed God this personally. It was too familiar. Jesus made it the starting point. Before you ask for anything, you remember who you are talking to.

The rest is a pattern more than a script. His name, his kingdom, his will: God's concerns first. Then daily bread: ordinary needs, today's, not next year's. Then forgiveness, both directions. Then protection from what would pull you away. That is the whole thing. Praise, needs, forgiveness, help.

If you do not know how to pray, you can literally use these words. Christians have for two thousand years. Or use the shape of it and fill in your own. Either way, you start with "Father," and you end up having talked to God about the things that actually matter.`,
      },
      {
        theme: 'Ask, seek, knock',
        hook: 'Why Jesus says to keep knocking on a door that seems shut',
        bookId: 'matthew', bookName: 'Matthew', chapter: 7, verseStart: 7, verseEnd: 11,
        explanation: `"Ask and it will be given to you; seek and you will find; knock and the door will be opened." It sounds almost too simple, and a lot of people have been let down when they asked and did not get. So it is worth reading carefully.

In the original language these verbs are continuous. Keep asking. Keep seeking. Keep knocking. Jesus is not describing a vending machine. He is describing a relationship where you keep coming back. Persistence is part of the point, not a sign that something has gone wrong.

Then he explains why you can keep asking with confidence. "Which of you, if your son asks for bread, will give him a stone?" Any decent parent gives good things to their kids. "If you, then, though you are evil, know how to give good gifts to your children, how much more will your Father in heaven give good gifts to those who ask him!"

That is the heart of the passage. Prayer works because of who God is. He is a Father, and a better one than any of us. That also explains the times you asked and got something different. A good father does not give a child everything they ask for. He gives what is good. Sometimes that is the thing you asked for. Sometimes it is something you would have asked for if you had known more.

So the invitation stands. Ask. Do not edit yourself or decide ahead of time what God is willing to do. Bring the real request. Then keep bringing it, not to change his mind but because that is what children do with a father who likes hearing from them. The door is not locked. It opens to people who knock.`,
      },
      {
        theme: 'Pour out your heart',
        hook: 'How to pray when your feelings are too messy for words',
        bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 1, verseEnd: 8,
        explanation: `A lot of people think prayer has to be tidy. The right words, the right attitude, feelings sorted out before you begin. David did not pray like that. In Psalm 62 he gives one instruction that changes everything: "Pour out your hearts to him."

Pouring is not neat. When you pour something out, all of it comes, the good and the bad. David is telling you to bring God the whole mess, not the edited version.

He could say that because he knew who he was pouring it out to. The psalm keeps returning to one phrase: "God alone." "Truly my soul finds rest in God alone." "Yes, my soul, find rest in God." He calls God his rock, his fortress, his refuge. A refuge is a safe place. You do not have to be composed to enter a safe place. You just have to get there.

David was under pressure when he wrote this. People were lying about him, trying to bring him down, they "take delight in lies," he says. He is not calm. But he is honest, and he is talking to the right person.

Something else worth noticing: about a third of the Psalms are laments. Complaints. People telling God that things are wrong and asking why. The Bible's own prayer book is full of raw, unpolished prayer. If the Bible includes it, you are allowed to pray it.

So today, try praying without cleaning it up first. Say what you are actually feeling. Anger, fear, confusion, disappointment with God himself. Pour it out. He is a refuge. He can take it, and David says he is the one place you will actually find rest.`,
      },
      {
        theme: 'Pray without ceasing',
        hook: 'Praying all day without ever folding your hands',
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 16, verseEnd: 24,
        explanation: `"Pray continually." That sounds impossible. You cannot spend all day with your eyes closed and hands folded. So what did Paul mean?

This is one of the earliest letters in the New Testament, written to a young church in Thessalonica that Paul had to leave in a hurry. He gives them a set of short instructions to live by, and three of them go together: "Rejoice always, pray continually, give thanks in all circumstances."

The word for "continually" was used for a persistent cough. Not something that never stops, but something that keeps coming back. That is the picture. Prayer that runs through your day like an ongoing conversation you keep returning to. A quick thank you when something goes right. A quick help when it does not. A thought sent upward on the way to work. It does not need a special room or a special time, though those help. It is more like staying in touch with someone you are close to.

Look at the other two commands with it. "Rejoice always" and "give thanks in all circumstances." Notice it says in all circumstances, not for all circumstances. Paul is not telling you to be grateful for bad things. He is saying that in every situation there is something to thank God for, and finding it changes how you carry the situation.

Then he adds, "for this is God's will for you." People often wonder what God wants them to do with their lives. Here is part of the answer, and it is available today, no matter what you are facing: stay in conversation with him, keep looking for what is good, and keep saying thank you.

Start small. Pick a normal moment in your day and turn it into a sentence to God. Then do it again tomorrow.`,
      },
      {
        theme: 'When you lack words',
        hook: 'Who is praying for you when you run out of words',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 26, verseEnd: 28,
        explanation: `There are times when you want to pray and cannot. Grief, exhaustion, confusion, or a situation so tangled you do not even know what to ask for. Paul has a word for those moments, and it is one of the most comforting things in the Bible.

"We do not know what we ought to pray for, but the Spirit himself intercedes for us through wordless groans." Read that again. The problem of not knowing what to say is not a problem you have to solve. God's own Spirit, living in you, takes what you cannot put into words and prays it for you. Your groan becomes a prayer because he carries it.

And it is a prayer that gets answered well, because "the Spirit intercedes for God's people in accordance with the will of God." You may not know what is best. He does. So your worst, most inarticulate prayer is being translated into exactly the right request.

Then Paul gives one of the most quoted lines in the Bible, and it belongs here on purpose. "We know that in all things God works for the good of those who love him." That does not mean everything that happens is good. Some of it is terrible. It means God is at work in all of it, weaving even the terrible parts toward something good for the people who are his. And "good," in the next verse, means becoming like Jesus. That is what he is building.

So if you sit down to pray today and nothing comes, that is fine. Sit there. Groan if you need to. You are not alone in the room, and someone who knows exactly what to say is already speaking on your behalf.`,
      },
      {
        theme: 'A prayer of trust',
        hook: 'The one thing David asked for while surrounded by enemies',
        bookId: 'psalms', bookName: 'Psalms', chapter: 27, verseStart: 1, verseEnd: 8,
        explanation: `David was in danger when he wrote Psalm 27. He talks about enemies, armies, war breaking out against him. And in the middle of it he says something surprising: "One thing I ask from the Lord, this only do I seek."

You would expect the one thing to be safety. Victory. Rescue. Instead it is this: "that I may dwell in the house of the Lord all the days of my life, to gaze on the beauty of the Lord and to seek him in his temple." Surrounded by threats, the one thing David wanted most was to be with God.

That tells you something about how he prayed. His prayers were full of requests. He asks for help, protection, and guidance all through this psalm. But underneath the requests was a deeper desire, not for what God could give but for God himself. And he had learned that was where the confidence came from. "The Lord is my light and my salvation, whom shall I fear?" He is not fearless because the danger is gone. He is fearless because of who is with him.

Verse 8 shows the back-and-forth of it. "My heart says of you, Seek his face! Your face, Lord, I will seek." God invites, David responds. Prayer here is not David launching words at a distant God. It is a conversation that God started.

This is a good check for your own prayers. Requests are fine. Jesus told us to ask. But if all your prayers are requests, you can end up treating God like a service rather than a person. Try what David did. Somewhere in your prayer today, ask for God himself. Just to be near him. He says that is the one thing worth seeking, and it is the one request that is always granted.`,
      },
      {
        theme: 'Prayer with thanksgiving',
        hook: 'A last word on prayer, written by a man in chains',
        bookId: 'colossians', bookName: 'Colossians', chapter: 4, verseStart: 2, verseEnd: 6,
        explanation: `Paul's last word on prayer in this plan comes from a man writing in chains. He is under arrest in Rome, and he ends his letter to the Colossians with a request: pray for us. Then he tells them what to pray, and it is not what you would expect.

He does not ask them to pray for his release. He asks them to pray "that God may open a door for our message." He wants to keep telling people about Jesus, in prison or out. His circumstances had not changed what he cared about most.

Before that, he gives the instruction the passage is known for: "Devote yourselves to prayer, being watchful and thankful." Three words to hold onto. Devoted means you keep at it, the way you keep at anything that matters. Watchful means you stay alert, paying attention to what is happening around you and what God might be doing in it. And thankful, again. Thankfulness shows up nearly every time Paul talks about prayer. It is the thing that keeps prayer from turning into a list of complaints.

Then he does something interesting. He moves straight from prayer to how you talk to people. "Be wise in the way you act toward outsiders. Let your conversation be always full of grace, seasoned with salt." Prayer and everyday speech sit in the same paragraph. The way you talk to God shapes the way you talk to people.

That is a good place to end. Prayer is not a separate compartment of life. It is meant to leak into everything, your work, your conversations, your view of the people around you. Paul in chains is the proof. His circumstances were as narrow as they could get, and his prayers were still about open doors.`,
      },
    ],
  },
  {
    key: 'gods-love',
    title: "God's Love for You",
    subtitle: 'See how deeply and personally you are loved.',
    blurb: 'How God feels about you.',
    icon: 'heart-outline',
    days: [
      {
        theme: 'For God so loved the world',
        hook: 'The most famous sentence in the Bible, said quietly at night',
        bookId: 'john', bookName: 'John', chapter: 3, verseStart: 16, verseEnd: 21,
        explanation: `John 3:16 is on signs at football games and printed on coffee cups. It is so familiar that it is easy to forget it was first said quietly, at night, to one man.

His name was Nicodemus. He was a religious leader, a member of the ruling council, a man who had spent his life keeping the rules. He came to Jesus after dark, probably so no one would see. And Jesus told him he needed to start over. "You must be born again." The most religious man in the room needed to begin from scratch.

Then Jesus explained why God was doing any of this. "For God so loved the world that he gave his one and only Son." The word "so" does not mean "so much." It means "in this way." This is how God loved the world: he gave. Love, in the Bible, is not mainly a feeling. It is something you do, usually at a cost.

And notice who it is for. "The world." Not the religious. Not the deserving. Everyone, including the man who came at night because he was ashamed to be seen.

The next verse is the one people forget. "God did not send his Son into the world to condemn the world, but to save the world through him." Many people assume God is mainly disappointed with them. Jesus says the reason he came was not to condemn. That was never the mission. The mission was rescue.

If you have ever thought of God as someone you have to hide from, like Nicodemus sneaking through the dark, this is the passage for you. He came looking for you, and the reason was love.`,
      },
      {
        theme: 'Love beyond knowledge',
        hook: 'A love with a width, a length, a height, and a depth',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 3, verseStart: 14, verseEnd: 21,
        explanation: `Paul usually prayed standing up, the way Jews did. In this passage he says, "I kneel before the Father." Something about what he was praying for brought him to his knees.

He was praying for the church in Ephesus, and his request was not that they would know more facts about God. It was that they would have "power, together with all the Lord's holy people, to grasp how wide and long and high and deep is the love of Christ." He is describing love with dimensions, like a building you could walk around and never reach the end of.

Then he says the strange thing. He prays they would "know this love that surpasses knowledge." How do you know something that is beyond knowing? Paul means there is a difference between knowing about love and knowing love. You can read a book about swimming, or you can get in the water. He is praying that they get in.

Notice too that he says "together with all the Lord's holy people." This is not something you fully grasp alone. Other people see sides of God's love that you do not, and you see sides they miss. It takes all of us to get the size of it.

He also prays that they would be "rooted and established in love." Rooted is a plant. Established is a building with a foundation. Both are pictures of something that holds when weather hits. Being loved by God is meant to be the ground under you, not a nice thought you visit now and then.

Paul ends by saying God can do "immeasurably more than all we ask or imagine." That is the size of the love. Whatever you think it is, it is bigger.`,
      },
      {
        theme: 'While we were still sinners',
        hook: 'Exactly when God decided you were worth dying for',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `When did God decide you were worth dying for? Paul answers that question with a time stamp.

"At just the right time, when we were still powerless, Christ died for the ungodly." Then, in case you missed it: "While we were still sinners, Christ died for us." Not after we improved. Not once we showed promise. While we were still in the middle of it.

Paul knows this is hard to believe, so he compares it to how people normally work. "Very rarely will anyone die for a righteous person, though for a good person someone might possibly dare to die." We can imagine sacrificing for someone who deserves it. A hero, a good friend, a child. But God "demonstrates his own love for us in this": he did it for people who were, at the time, his enemies. That is the word Paul uses in verse 10. Enemies.

This matters because a lot of people quietly believe God's love is conditional. He loves me when I am doing well. He backs off when I fail. This passage says the love was proven at the lowest possible point, before you had done a single thing right. If it started there, it is not going to be withdrawn because you had a bad week.

Paul then draws the conclusion. If God did the hard part, reconciling you while you were an enemy, "how much more" will he take care of you now that you are his friend? The hardest thing has already been done.

The passage ends with a word people do not usually associate with religion: "we also boast in God." Not in ourselves. In him. Because the love was never earned, it cannot be lost, and that is something worth being glad about out loud.`,
      },
      {
        theme: 'The Father runs to meet you',
        hook: 'The only story where God is pictured running',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24,
        explanation: `This story is often called the Prodigal Son, but the son is not the main character. The father is.

A younger son asks for his inheritance early. In that culture, that was like saying, "I wish you were dead." Shockingly, the father gives it to him. The son leaves, wastes everything, and ends up feeding pigs, which for a Jewish boy was about as low as it gets. He decides to go home, and he rehearses a speech. He will ask to be a hired servant. He assumes sonship is gone for good.

Then comes the line the whole story turns on. "While he was still a long way off, his father saw him and was filled with compassion for him; he ran to his son." Elderly men in the ancient Middle East did not run. It was undignified. You would have to hitch up your robe and show your legs. This father does not care. He runs.

The son starts his speech, and the father cuts him off. He never gets to the part about being a servant. Instead the father calls for a robe, a ring, and sandals. Each one meant something. The robe was honor. The ring was authority, the family seal. Sandals were what sons wore; servants went barefoot. Before the boy could finish apologizing, he had been fully restored.

Jesus told this story to religious leaders who were upset that he ate with sinners. His point was simple: this is what God is like. He is not waiting with folded arms for you to prove yourself. He is watching the road, and when he sees you, he runs.

If you have been rehearsing a speech about why you do not deserve to come back, you can stop. He is not going to let you finish it.`,
      },
      {
        theme: 'Called children of God',
        hook: 'The name God calls you that the world does not',
        bookId: '1+john', bookName: '1 John', chapter: 3, verseStart: 1, verseEnd: 3,
        explanation: `John was the disciple who leaned against Jesus at the last supper. By the time he wrote this letter he was very old, and he still could not get over one thing. "See what great love the Father has lavished on us, that we should be called children of God!" And then, as if he can hear someone doubting it: "And that is what we are!"

The word "lavished" is deliberate. It is not measured out. It is poured on without concern for waste.

But focus on the name. Children of God. Not servants, not followers, not members. Children. In the ancient world, being someone's child gave you an identity, an inheritance, and a place at the table that could not be revoked. John says that is now who you are. It is not a title you are working toward. It is what you are called, and what you are.

That has a cost, and John is honest about it. "The reason the world does not know us is that it did not know him." If your identity comes from God, the people around you will not always understand you. The world has other names for people. Successful, failed, attractive, ordinary. None of those are the name God uses.

Then John looks ahead. "What we will be has not yet been made known. But we know that when Christ appears, we shall be like him." You are a child of God now, and you are still becoming what that means. The story is not finished.

Finally, he says that hope changes how you live. Not out of fear, but because when you know whose you are, you start to act like it. Today, try letting God's name for you be the loudest one.`,
      },
      {
        theme: 'What love looks like',
        hook: 'The love chapter — read this time as a letter about you',
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 13, verseStart: 1, verseEnd: 13,
        explanation: `1 Corinthians 13 gets read at weddings, but it was not written for one. Paul wrote it to a church that was fighting. The Corinthians were arguing about who had the most impressive spiritual gifts, who followed the best teacher, and who deserved more honor. Into that mess Paul dropped a description of love.

"Love is patient, love is kind. It does not envy, it does not boast, it is not proud." Read the whole list and you will notice something. Every line is about how love treats other people, especially difficult ones. Patience is only needed when someone is slow. Not keeping a record of wrongs only matters when there are wrongs to record.

A useful exercise is to read the passage with "Jesus" in place of "love." Jesus is patient. Jesus is kind. Jesus does not envy or boast. Jesus keeps no record of wrongs. Jesus always protects, always trusts, always hopes, always perseveres. Every line holds. This is not just a description of an ideal. It is a description of a person, and of how that person treats you.

Then try it with your own name. Most of us do not get far before it stops being true. That is the point Paul was making to the Corinthians. Their spiritual gifts were impressive, but without love, he says, they were "a resounding gong or a clanging cymbal." Noise.

The good news is where this chapter sits in the Bible: right after a chapter about being one body. Love like this is not something you produce by trying harder. It grows in people who are being loved this way. You learn patience by being treated patiently. Read it once more, as a letter about how God treats you.`,
      },
      {
        theme: 'God is love',
        hook: 'What a love with no fear left in it feels like',
        bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 9, verseEnd: 19,
        explanation: `"God is love." Three words, and they are easy to make sentimental. John does not. He anchors them to something specific. "This is how God showed his love among us: He sent his one and only Son into the world that we might live through him."

Then he goes further. "This is love: not that we loved God, but that he loved us and sent his Son as an atoning sacrifice for our sins." An atoning sacrifice is a gift that deals with what stands between two people. John is saying that love is not first our warm feeling toward God. It is God acting first, at a cost, to remove what separated us. Everything else follows from that.

Which is why John can write the sentence this plan has been building toward: "We love because he first loved us." The order matters. You do not love God in order to be loved by him. You are loved, and love is what grows in a person who knows it.

Then John says something practical. "There is no fear in love. But perfect love drives out fear, because fear has to do with punishment." Many people relate to God with a low, constant fear. Am I doing enough? Is he disappointed? Will I be found out? John says love, once you really believe it, pushes that fear out of the room. Not because you have gotten your act together, but because the punishment you were afraid of has already been dealt with.

This is the last day, so here is where it lands. God's love is not something you have to earn, maintain, or protect. It came first, it came at a cost, and it is aimed at you. When that sinks in, fear starts to leave, and love starts to show up in how you treat everyone else.`,
      },
    ],
  },
  {
    key: 'start-at-beginning',
    title: 'Start at the Beginning',
    subtitle: 'The big story of the Bible, from creation to the risen Christ.',
    blurb: 'New here? Walk the whole arc.',
    icon: 'book-outline',
    days: [
      {
        theme: 'In the beginning, God',
        hook: 'The four words the whole Bible opens with',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 1, verseEnd: 13,
        explanation: `The Bible opens with four words: "In the beginning, God." Before there is anything else, there is him.

Notice what Genesis does not do. It does not argue that God exists. It does not explain where he came from. It just starts with him, already there, and gets to work. Other ancient peoples had creation stories too, and in most of them the world came out of a battle. Gods fought, one won, and the earth was made from the wreckage. Genesis tells a completely different kind of story. One God, unhurried, speaks, and things come to be. "Let there be light," and there was light.

That tells you what the Bible thinks about the world. It is not an accident, and it is not the leftover of a war. It was spoken into existence on purpose by someone who knew what he was doing.

Watch the pattern in these verses. First the earth is "formless and empty." Then God brings order to the chaos: light separated from dark, waters gathered, dry land appearing. And after each step, the same verdict: "God saw that it was good." Good. The physical world, the ordinary stuff you can touch, is declared good by the one who made it.

That matters more than it might seem. Some religions treat the physical world as a prison to escape. The Bible starts by calling it good. Your body, food, water, sunlight, work: none of these are beneath God's attention. He made them and liked them.

We are going to walk through the whole story in ten days. It starts here, with a God who was there before anything, who makes things on purpose, and who calls what he makes good. Hold onto that. Everything that goes wrong later goes wrong against this background.`,
      },
      {
        theme: 'Made in his image',
        hook: 'The one thing in all creation stamped with God\'s own image',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31,
        explanation: `After making light, sky, land, sea, plants, and animals, God does one more thing, and the language changes. Every other time he said, "Let there be." Now he says, "Let us make mankind in our image."

That phrase, the image of God, is one of the most important ideas in the Bible, and it helps to know what it meant to the first readers. In the ancient world, a king could not be everywhere in his empire. So he set up images of himself, statues, in distant provinces. The statue said: this territory belongs to the king, and he is represented here.

Genesis says every human being is that. Not statues of stone, but living representatives of God, placed in his world to reflect him and look after it. Be fruitful, fill the earth, rule over it. Not rule as in exploit, but rule as in care for, the way God has just been doing.

Two things follow from this. First, it applies to everyone. "Male and female he created them." Not just kings, not just one race or one gender. Every person you will meet today carries God's image, including the ones who are hard to like. That idea is the root of nearly everything the Bible says about human dignity.

Second, it means you were made for something. You are not a random arrangement of atoms that happened to become aware of itself. You were designed to reflect God and to take part in his work in the world. That is a heavy thing to carry, and a good one.

And when God looked at all of it, humans included, the verdict went up a notch: "It was very good." That is what you were, before anything went wrong. Tomorrow we find out what did.`,
      },
      {
        theme: 'What went wrong',
        hook: 'The question God asks people who hide from him',
        bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13,
        explanation: `Something is clearly wrong with the world. Genesis 3 is the Bible's explanation of what happened, and it is more subtle than most people remember.

It starts with a question. The serpent does not tell Eve to disobey. He asks, "Did God really say you must not eat from any tree in the garden?" That is not what God said. God had given them every tree but one. The serpent twists a generous command into a stingy one, and gets Eve thinking of God as someone holding out on her.

Then comes the real lie: "You will not certainly die. God knows that when you eat of it your eyes will be opened, and you will be like God." In other words, God is not good. He is keeping something from you. You would be better off deciding for yourself.

That is the root of it. Before anyone eats anything, trust has been broken. Sin in the Bible is not first about breaking rules. It is about deciding you cannot trust God's goodness and taking things into your own hands.

Look at what happens next. They hide. The first thing shame does is make you run from the one person who could help. And look at what God does. He comes looking. "Where are you?" He knew the answer. The question was for them, an invitation to come out of hiding.

The rest of the chapter is blame: the man blames the woman, the woman blames the serpent. It all sounds very familiar. But hold onto the question. The first thing God did when people broke the world was go find them. The rest of the Bible is that search, continued.`,
      },
      {
        theme: 'A promise to Abraham',
        hook: 'One old man\'s journey that changed every family on earth',
        bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9,
        explanation: `After the garden, things get worse fast. Murder, violence, a flood, a tower built out of human pride. By Genesis 12 you might wonder if God is going to give up on the whole project. Instead he speaks to one old man.

Abram was seventy-five, living in a city in what is now Iraq, with no children. God told him to leave. "Go from your country, your people and your father's household to the land I will show you." Not even a destination. Just go, and I will show you.

Then God made promises. A land. A great nation. A great name. And this one, which turns out to be the hinge of the whole Bible: "All peoples on earth will be blessed through you."

Read that again. The problem in Genesis 3 was that the whole earth got broken. God's answer starts with one family, but the goal was never just one family. Through Abram, everyone would be blessed. The rest of the Bible is this promise being kept, slowly, through his descendants, all the way to one particular descendant born in Bethlehem two thousand years later.

What did Abram do? "So Abram went, as the Lord had told him." He did not have proof. He had a promise and a voice, and he packed up his life on the strength of it. The New Testament later calls this faith and holds him up as the example: he "did not know where he was going," but he went.

Faith, in the Bible, is not believing hard enough. It is trusting someone enough to act on what he said. Abram is where that starts, and where God's rescue plan for the world gets its first foothold.`,
      },
      {
        theme: 'The Lord rescues his people',
        hook: 'Trapped between an army and the sea — then this',
        bookId: 'exodus', bookName: 'Exodus', chapter: 14, verseStart: 13, verseEnd: 22,
        explanation: `Four hundred years after Abraham, his descendants were slaves in Egypt. God sent Moses, sent plagues, and finally the people walked out free. Then they looked back and saw Pharaoh's army coming after them, and looked forward and saw the sea. There was nowhere to go.

The people panicked, which is understandable. Moses said something that has been quoted in tight spots ever since: "Do not be afraid. Stand firm and you will see the deliverance the Lord will bring you today. The Lord will fight for you; you need only to be still."

Then God did what no one expected. The sea opened, the people walked through on dry ground, and the army that followed them was gone.

This event became the center of Israel's memory. When later writers wanted to say who God is, they said: the one who brought us out of Egypt. It is the pattern of rescue the whole Bible keeps returning to. Trapped people, no way out, God makes a way.

Notice the order of things here, because it matters for everything that follows. God rescued Israel before he gave them any laws. The Ten Commandments come later, at Mount Sinai. They were not the price of admission. They were instructions for people who had already been saved. Rescue first, then a way to live. That order never changes in the Bible, all the way to Jesus.

Notice also what the people contributed to their own rescue: nothing. They stood there. "You need only to be still." There are moments in life where the most faithful thing you can do is stop striving and let God be the one who fights.`,
      },
      {
        theme: 'A Savior promised',
        hook: 'A birth announcement written seven centuries early',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 9, verseStart: 2, verseEnd: 7,
        explanation: `Seven hundred years before Jesus was born, a prophet named Isaiah lived in Jerusalem during a frightening time. The Assyrian empire was swallowing nations one by one, and the northern part of Israel, the region around Galilee, had just been crushed. It was dark, and everyone knew it.

Into that darkness Isaiah writes: "The people walking in darkness have seen a great light; on those living in the land of deep darkness a light has dawned." And he says where it will happen: the land of Zebulun and Naphtali, by the sea, Galilee of the nations. That was the worst-hit region. He says the light shows up there first.

Then comes the announcement: "For to us a child is born, to us a son is given, and the government will be on his shoulders." A birth announcement, written centuries early. The child is given four names, and each one is bigger than any human king. Wonderful Counselor. Mighty God. Everlasting Father. Prince of Peace. A child called Mighty God. Isaiah's readers would have had no idea how to make sense of that.

Then the promise that his reign would have no end, and this line: "The zeal of the Lord Almighty will accomplish this." Not human effort. God's own determination.

When Jesus began his public ministry, Matthew's Gospel says where he started: Galilee, in the land of Zebulun and Naphtali. Matthew quotes this exact passage and says, this is that. The light showed up where Isaiah said it would.

We are at the point in the story where the promise to Abraham is getting specific. A child. A name. A place. Tomorrow, Isaiah describes what that child would have to do.`,
      },
      {
        theme: 'He carried our sorrows',
        hook: 'A portrait of the cross, painted centuries before it',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 53, verseStart: 3, verseEnd: 6,
        explanation: `Isaiah 53 is one of the strangest chapters in the Old Testament, because it reads like an eyewitness account of the crucifixion, and it was written seven hundred years before it happened.

The chapter describes a servant of God who is "despised and rejected by mankind, a man of suffering, and familiar with pain." He is not impressive to look at. People turn away from him. Then comes the explanation of why he suffers, and it is not what anyone would expect from a hero. "Surely he took up our pain and bore our suffering." "He was pierced for our transgressions, he was crushed for our iniquities." "The Lord has laid on him the iniquity of us all."

That is the idea of substitution. Someone taking a punishment that belonged to someone else. And Isaiah is clear about who the someone else is: "We all, like sheep, have gone astray, each of us has turned to our own way." All of us. Everyone since Genesis 3.

Then the line that turns the whole thing: "by his wounds we are healed." His wounds. Our healing. The cost lands on him and the benefit lands on us.

This was such a puzzling chapter that Jewish readers argued for centuries about who it could mean. In the book of Acts, an official from Ethiopia is reading this very passage in his chariot and asks, "Who is the prophet talking about?" Philip, one of the early Christians, starts right there and tells him about Jesus.

We are three days from the end of this plan, and the story is about to arrive in Bethlehem. But before it does, Isaiah wanted you to know what the child was born to carry.`,
      },
      {
        theme: 'The Savior is born',
        hook: 'The promise finally arrives — in a feeding trough',
        bookId: 'luke', bookName: 'Luke', chapter: 2, verseStart: 1, verseEnd: 14,
        explanation: `Luke is careful to tell you when this happened. Caesar Augustus was emperor. Quirinius governed Syria. There was a census. This is not "once upon a time." It is a specific year, in a specific empire, and the most powerful man in the world had ordered everyone to be counted.

That census is what got Joseph and Mary to Bethlehem, ninety miles from home, with Mary about to give birth. Bethlehem was the town of David, the town the prophet Micah had named centuries earlier as the birthplace of the coming ruler. Caesar's tax policy delivered them there on schedule. God used the emperor's paperwork.

There was no room, so the baby was laid in a manger, an animal feeding trough. The child Isaiah called Mighty God arrived in a barn.

Then the angels appear, and listen to their words. "A Savior has been born to you; he is the Messiah, the Lord." Every one of those titles was one Caesar Augustus claimed for himself. Savior. Lord. Bringer of peace. The Roman empire had inscriptions calling the emperor's birthday "good news" for the world. And here is an angel using the same language about a baby in a feeding trough, and telling shepherds instead of senators.

The message is clear if you have been following the story. The real king has come. Not in Rome, in Bethlehem. Not to a palace, to a stable. Not announced to the powerful, but to workers on a night shift.

This is where the promise to Abraham, the pattern of rescue from Egypt, and the words of Isaiah all come together in one place. The child has been born. Two days from now, we see what he came to do.`,
      },
      {
        theme: 'He laid down his life',
        hook: 'Where every thread of the story finally meets',
        bookId: 'luke', bookName: 'Luke', chapter: 23, verseStart: 32, verseEnd: 46,
        explanation: `Every thread of the story we have been following meets at one place: a hill outside Jerusalem, on a Friday, with three crosses.

Read the passage slowly and watch Jesus. He is being executed by the Romans, mocked by the leaders, and taunted by the soldiers. And his first words are a prayer: "Father, forgive them, for they do not know what they are doing." The one being killed is asking forgiveness for the killers.

Then the criminal next to him, with hours to live, asks to be remembered. Jesus promises him paradise, that very day. No conditions. It is the pattern from Exodus again: rescue first, nothing earned.

Then darkness at midday, and Luke mentions one detail that is easy to skip. "The curtain of the temple was torn in two." That curtain hung in front of the Most Holy Place, the room where God's presence was said to dwell. Only one priest went in, once a year. The curtain said: keep out. When Jesus died, it tore from top to bottom. The way to God was open.

This is what Isaiah was describing. "He was pierced for our transgressions." The problem that started in the garden, broken trust and a broken world, was being dealt with here, by God himself taking the cost. Jesus was not a victim of events. His last words show it: "Father, into your hands I commit my spirit." He gave his life. It was not taken.

Hold on to the torn curtain. It is the Bible's way of saying that the distance between you and God, the hiding that began in Genesis 3, is over. Tomorrow we find out that the story did not end here either.`,
      },
      {
        theme: 'He is risen',
        hook: 'They brought burial spices to a tomb that was empty',
        bookId: 'luke', bookName: 'Luke', chapter: 24, verseStart: 1, verseEnd: 12,
        explanation: `On Sunday morning, some women went to the tomb carrying burial spices. They were going to finish preparing a body. They were not expecting anything else. Then they found the stone rolled away and the tomb empty, and two men in dazzling clothes asked them a question: "Why do you look for the living among the dead?"

That is the question the whole Bible has been leading to. The story began with a good world, broken by distrust. God went looking for the people who hid. He promised Abraham that the whole earth would be blessed through his family. He rescued his people through the sea. He announced a child through Isaiah, and the child came, in Bethlehem, and died on a cross, carrying what was ours. If the story ended there, it would be a beautiful tragedy.

It does not end there. "He is not here; he has risen!"

Luke is honest about how it was received. The disciples thought the women's report was "nonsense." Peter ran to check for himself and found only the grave clothes, and went away "wondering." Nobody in this chapter is gullible. They were as skeptical as you might be. What changed their minds was not an argument. It was meeting him, alive, over the following weeks.

Paul later wrote that if Jesus was not raised, Christianity is pointless. Everything depends on this. And this is why the first Christians could face prison and death without fear. Death had been beaten, and they had seen it.

That is the story, from beginning to here. It started with "In the beginning, God." It turns on an empty tomb. And it is still going, because the one who walked out of that tomb is alive, and the invitation to be part of what he is doing is now open to you.`,
      },
    ],
  },
  {
    key: 'living-it-out',
    title: 'Living It Out',
    subtitle: 'What following Jesus looks like in ordinary daily life.',
    blurb: 'Faith for the day after.',
    icon: 'footsteps-outline',
    days: [
      {
        theme: 'Life together',
        hook: 'What the very first believers did the day after everything changed',
        bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 42, verseEnd: 47,
        explanation: `Acts 2 describes the very first church, the week after the Holy Spirit came at Pentecost. About three thousand people had just become believers. What did they do? Luke tells us in one sentence: "They devoted themselves to the apostles' teaching and to fellowship, to the breaking of bread and to prayer."

Four things. Learning what the apostles taught about Jesus. Fellowship, which is just a churchy word for sharing life. Eating together. And praying. There is nothing complicated on the list. No buildings, no programs, no strategy. Just people who kept showing up for one another around Jesus.

The word "devoted" matters. It means they kept at it, persistently. Following Jesus was not a decision they made once. It was a way of living they returned to every day, "in the temple courts" and "in their homes."

Notice how much of it happened around tables. "They broke bread in their homes and ate together with glad and sincere hearts." A lot of the Christian life is simpler than we make it. It looks like a meal with people who also love Jesus.

Notice also what it produced. They shared what they had so that no one was in need. They had "the favor of all the people." And "the Lord added to their number daily those who were being saved." Nobody was running a campaign. The way they lived together was the message.

If you want to know what living out your faith looks like, start here. Learn. Show up. Eat with people. Pray. Do it again tomorrow. This plan will explore how the rest grows out of that, but this is the ground floor, and it has not changed.`,
      },
      {
        theme: 'Abide in the vine',
        hook: 'Why trying harder is not how fruit grows',
        bookId: 'john', bookName: 'John', chapter: 15, verseStart: 1, verseEnd: 11,
        explanation: `Most of us try to live the Christian life by trying harder. Be more patient. Be more loving. Read more, pray more, fail less. Jesus gave his disciples a completely different picture the night before he died.

"I am the vine; you are the branches. If you remain in me and I in you, you will bear much fruit; apart from me you can do nothing."

Think about how a branch works. A branch does not strain to produce grapes. It does not try. It stays attached to the vine, and the life of the vine flows through it, and fruit happens. Cut the branch off and it can try all it wants; it will produce nothing and dry out.

Jesus uses the word "remain," or "abide," eleven times in these verses. It means stay. Stay connected. Keep close. That is the whole instruction. Not "produce fruit," but "stay attached, and fruit will come."

He also mentions pruning, which is worth knowing about. "Every branch that does bear fruit he prunes so that it will be even more fruitful." Pruning is cutting back a healthy branch so it grows better. If God is trimming things out of your life, it is not because you are failing. It is because you are alive and he wants more from you.

And look at how it ends: "I have told you this so that my joy may be in you and that your joy may be complete." The point of all this is not exhaustion. It is joy.

So today, instead of asking "how do I do better," try asking "how do I stay close?" Prayer, Scripture, other believers, honesty with God. Those are not tasks. They are how a branch stays on the vine.`,
      },
      {
        theme: 'Fruit the Spirit grows',
        hook: 'Nine things you cannot produce by willpower alone',
        bookId: 'galatians', bookName: 'Galatians', chapter: 5, verseStart: 22, verseEnd: 26,
        explanation: `Paul gives a list: "love, joy, peace, forbearance, kindness, goodness, faithfulness, gentleness and self-control." Then he calls it "the fruit of the Spirit." Not fruits, plural. Fruit, singular. It is one thing with nine sides, and it grows all together in a person the Spirit is working in.

The word "fruit" is chosen carefully, and it follows yesterday's picture of the vine. Fruit is grown, not manufactured. You cannot assemble an apple. You can plant a tree, water it, keep it in the light, and wait. The same is true here. These nine qualities are not a checklist you grind through. They are what naturally shows up in someone who is staying connected to God.

That is good news, because most of us have tried to produce them by willpower and know how that goes. You can act patient for an afternoon. Producing patience from the inside is a different thing, and Paul says it is the Spirit's work, not yours.

Just before this list, Paul gives another list: the "acts of the flesh." Hatred, jealousy, fits of rage, selfish ambition, envy, and so on. Notice he calls those "acts." Things you do. The fruit is something that grows in you. That contrast is the point. Left to ourselves, we act. Connected to the Spirit, we grow.

So what is your part? Paul says it at the end: "Since we live by the Spirit, let us keep in step with the Spirit." Walk with him. Pay attention. Say yes when he prompts you and no when he warns you. That is how you stay in the light and the water.

Look at the list once more and notice which one is showing up in you lately. That is not you. That is fruit.`,
      },
      {
        theme: 'Not neglecting to meet',
        hook: 'The quiet drift that unravels faith — and its simple remedy',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 10, verseStart: 19, verseEnd: 25,
        explanation: `Hebrews was written to Christians who were tired. They had been following Jesus for a while, they were facing pressure for it, and some of them were quietly drifting back to the way things were. The writer does not scold them. He reminds them of what they have.

"We have confidence to enter the Most Holy Place by the blood of Jesus." Remember the curtain that tore when Jesus died. Under the old system, only one priest went into God's presence, once a year, with great fear. Now, the writer says, you can walk in. Anytime. Confidently. Because of Jesus, "a great priest over the house of God."

Then come three instructions, and they build on each other. "Let us draw near to God." "Let us hold unswervingly to the hope we profess." And, "Let us consider how we may spur one another on toward love and good deeds."

That third one is where the passage gets practical. "Not giving up meeting together, as some are in the habit of doing, but encouraging one another." Some of the readers had started skipping. Not dramatically walking away, just not showing up as much. The writer says that habit is more dangerous than it looks. Faith was never designed to be lived alone. You need people who will notice when you drift and pull you back, and they need you.

The word "spur" is strong. It means to provoke, to stir up. Christian community is not just comforting. It is meant to push you toward love you would not manage on your own.

If you have been drifting, the fix is not complicated. Draw near to God, who has already opened the door. And get back in the room with people who will keep you there.`,
      },
      {
        theme: 'Planted by streams of water',
        hook: 'The tree whose leaves never wither — and what it drinks',
        bookId: 'psalms', bookName: 'Psalms', chapter: 1, verseStart: 1, verseEnd: 6,
        explanation: `The book of Psalms opens with a choice between two ways to live, and a tree.

"Blessed is the one who does not walk in step with the wicked or stand in the way that sinners take or sit in the company of mockers." Notice the progression: walk, stand, sit. It starts with going along, becomes stopping there, and ends with settling in. Drift usually works like that. Nobody decides all at once.

The alternative is described positively: "whose delight is in the law of the Lord, and who meditates on his law day and night." Two words to notice. "Delight" means this person is not reading Scripture out of duty. They like it, the way you like a letter from someone you love. And "meditates" in Hebrew means to mutter, to say something quietly to yourself over and over. Not clearing your mind. Filling it.

Then the picture. "That person is like a tree planted by streams of water." The word "planted" means transplanted, deliberately put there. In dry Israel, streams were often irrigation channels, dug on purpose. This tree did not happen to grow near water. Someone put it there so its roots would always have something to drink.

The result: "which yields its fruit in season and whose leaf does not wither." Notice it says in season. Not all the time. Trees have winters. But the leaf does not wither, because the roots are in the water even when nothing is showing above ground.

That is the offer. Drift, or be planted. The difference is not effort. It is where your roots are, and what they are drinking every day. Scripture is the stream, and the person who keeps coming back to it, quietly, day and night, is the tree.`,
      },
      {
        theme: 'Salt and light',
        hook: 'What Jesus says you already are — no qualifications needed',
        bookId: 'matthew', bookName: 'Matthew', chapter: 5, verseStart: 13, verseEnd: 16,
        explanation: `Jesus told a crowd of ordinary people, "You are the salt of the earth" and "You are the light of the world." Notice the verb. Not "you should be." Not "try to become." You are. It is a statement about identity before it is a command.

Think about who was in that crowd. Fishermen, farmers, people with sicknesses, people from the wrong side of town. Not the religious elite. Jesus looks at them and says, you are the ones who bring flavor and light to the whole world.

Salt did two things in the ancient world. It preserved food from going bad, and it made food taste good. Both are pictures. Believers hold back decay in a society, and they make life better in it. But Jesus adds a warning: salt that has lost its saltiness is useless. Salt only works when it is different from the food it is in. If a Christian becomes indistinguishable from everyone around them, the point is lost.

Light is simpler. Its whole job is to be seen. "A town built on a hill cannot be hidden." You do not put a lamp under a bowl. The instruction is not to make light but to stop hiding it.

Then the reason: "that they may see your good deeds and glorify your Father in heaven." Not glorify you. The goal of a visible Christian life is not admiration. It is that people notice something and end up thinking about God.

So living it out is not about becoming impressive. It is about being what you already are, out where it can be seen. Ordinary kindness, honesty, patience, generosity, in front of people, without hiding. That is the light. You are already carrying it.`,
      },
      {
        theme: 'He who began a good work',
        hook: 'Who finishes what God starts',
        bookId: 'philippians', bookName: 'Philippians', chapter: 1, verseStart: 3, verseEnd: 6,
        explanation: `Paul started the church in Philippi with a businesswoman named Lydia, a jailer who nearly killed himself, and a slave girl he had freed from a spirit. It was an unlikely group. Years later, writing from prison, he tells them, "I thank my God every time I remember you."

Then he says the sentence this plan ends on: "He who began a good work in you will carry it on to completion until the day of Christ Jesus."

Read that carefully. Who began the work? God did. Who will finish it? God will. The Philippians were in the middle of it, just like you are, and Paul's confidence was not in their persistence. It was in God's.

This matters because seven days of thinking about living your faith out can leave you with a to-do list and a sense that it all rides on you. Paul says it does not. You are a work in progress, and the one working on you does not abandon projects. Everything this plan has covered, community, staying connected, fruit, showing up, roots, light, is God's work in you before it is your work for him.

Paul also mentions their "partnership in the gospel from the first day until now." The Philippians had sent money, sent people, and prayed for him. Living it out included supporting the mission beyond themselves. Faith that stays home stays small.

So here is where you land. Look back at the last week and notice what has started, even a little. Then hold Paul's sentence next to it. It was a good work. It was started by God. And he finishes what he starts. Your job is not to complete yourself. It is to keep walking, close to him, with his people, and let him do what he promised.`,
      },
    ],
  },
];

const DEFAULT_BASIS: JourneyBasis = { reason: 'understand', experience: 'new', needs: ['reading_path'] };

/**
 * Turn a starter template into a fresh runtime Journey. `profile` (always
 * present post-onboarding) supplies the basis so a future "next journey" can
 * build on it; falls back to a beginner default if absent.
 *
 * The hand-authored teaching content rides along: `explanation` pre-fills the
 * day, while the reflection question is generated from the passage when the
 * reader opens the Reflect block.
 */
export function buildJourneyFromStarter(
  key: string,
  translation: Translation,
  profile: OnboardingProfile | null,
): Journey {
  const starter = STARTER_JOURNEYS.find(s => s.key === key);
  if (!starter) throw new Error(`Unknown starter journey: ${key}`);

  const now = Date.now();
  const days: JourneyDay[] = starter.days.map((d, index) => ({
    theme: d.theme,
    hook: d.hook,
    bookId: d.bookId,
    bookName: d.bookName,
    chapter: d.chapter,
    verseStart: d.verseStart,
    verseEnd: d.verseEnd,
    explanation: d.explanation,
    ...(d.pause ? { pause: d.pause } : {}),
    ...(d.readings ? { readings: d.readings.map(r => ({ ...r })) } : {}),
    index,
    completed: false,
  }));
  const basis: JourneyBasis = profile
    ? { reason: profile.reason, experience: profile.experience, needs: profile.needs }
    : DEFAULT_BASIS;

  return {
    id: `journey-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: starter.title,
    subtitle: starter.subtitle,
    starterKey: starter.key,
    createdAt: now,
    days,
    translation,
    basis,
  };
}

// ── What to read next ────────────────────────────────────────────────────────
// Hand-authored pastoral sequencing for the completion moment: each starter
// names, in order, the starters that most naturally follow it. The first one
// the reader hasn't already finished wins; when a list runs dry (or the
// finished journey was custom-built), the suggestion falls through to the
// custom path. Deliberately dumb — no model call, instant and offline, and the
// sequencing stays a human content decision.
const NEXT_STARTER: Record<string, string[]> = {
  'who-is-jesus': ['living-it-out', 'gods-love'],
  'start-at-beginning': ['who-is-jesus', 'living-it-out'],
  'gods-love': ['living-it-out', 'learning-to-pray'],
  'peace-in-anxiety': ['gods-love', 'learning-to-pray'],
  'hope-when-hard': ['gods-love', 'peace-in-anxiety'],
  'learning-to-pray': ['living-it-out', 'who-is-jesus'],
  'living-it-out': ['who-is-jesus'],
};
const DEFAULT_NEXT = ['living-it-out'];

export type NextJourneySuggestion =
  | { kind: 'starter'; starter: StarterJourney }
  | { kind: 'custom' };

/**
 * Pick the one journey to recommend when `finished` completes. `history` is the
 * graduated-journeys list; the just-finished journey is excluded explicitly so
 * this works whether or not it has been moved into history yet.
 */
export function suggestNextJourney(finished: Journey, history: Journey[]): NextJourneySuggestion {
  const done = new Set<string>();
  if (finished.starterKey) done.add(finished.starterKey);
  for (const j of history) {
    if (j.starterKey) done.add(j.starterKey);
  }
  const ordered = (finished.starterKey && NEXT_STARTER[finished.starterKey]) || DEFAULT_NEXT;
  for (const key of ordered) {
    if (done.has(key)) continue;
    const starter = STARTER_JOURNEYS.find(s => s.key === key);
    if (starter) return { kind: 'starter', starter };
  }
  return { kind: 'custom' };
}

// Dev-only integrity guard: runs at import time so a malformed starter is
// impossible to miss (the app red-screens with a precise message in dev).
if (__DEV__) {
  const seenKeys = new Set<string>();
  for (const s of STARTER_JOURNEYS) {
    if (seenKeys.has(s.key)) throw new Error(`StarterJourneys: duplicate key "${s.key}".`);
    seenKeys.add(s.key);
    if (s.days.length < 5) {
      throw new Error(`StarterJourneys: "${s.key}" has only ${s.days.length} days (need >= 5).`);
    }
    for (const d of s.days) {
      const book = BIBLE_BOOKS.find(b => b.id === d.bookId);
      if (!book) throw new Error(`StarterJourneys: "${s.key}" has unknown bookId "${d.bookId}".`);
      if (book.name !== d.bookName) {
        throw new Error(`StarterJourneys: "${s.key}" bookName "${d.bookName}" != canonical "${book.name}".`);
      }
      if (d.chapter < 1 || d.chapter > book.chapters) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} has no chapter ${d.chapter}.`);
      }
      if (d.verseStart < 1) throw new Error(`StarterJourneys: "${s.key}" bad verseStart in ${d.bookName} ${d.chapter}.`);
      if (d.verseEnd != null && d.verseEnd < d.verseStart) {
        throw new Error(`StarterJourneys: "${s.key}" verseEnd < verseStart in ${d.bookName} ${d.chapter}.`);
      }
      if (!d.explanation || d.explanation.trim().length < 40) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} is missing an explanation.`);
      }
      if (!d.hook || d.hook.trim().length < 10 || d.hook.length > 90 || /["“”]|\d+:\d+/.test(d.hook)) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a missing or malformed hook.`);
      }
      if (d.pause != null && (d.pause.trim().length < 10 || d.pause.length > 160 || /["“”]|\d+:\d+/.test(d.pause))) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed pause line.`);
      }
      for (const r of d.readings ?? []) {
        const rb = BIBLE_BOOKS.find(b => b.id === r.bookId);
        if (!rb || rb.name !== r.bookName || r.chapter < 1 || r.chapter > rb.chapters || r.verseStart < 1 || (r.verseEnd != null && r.verseEnd < r.verseStart)) {
          throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed reading (${r.bookId} ${r.chapter}).`);
        }
        if (r.note != null && (r.note.trim().length < 6 || r.note.length > 90 || /["“”]|\d+:\d+/.test(r.note))) {
          throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a malformed reading note.`);
        }
      }
    }
  }
  for (const [from, nexts] of Object.entries(NEXT_STARTER)) {
    if (!seenKeys.has(from)) throw new Error(`StarterJourneys: NEXT_STARTER has unknown key "${from}".`);
    for (const to of nexts) {
      if (!seenKeys.has(to)) throw new Error(`StarterJourneys: NEXT_STARTER["${from}"] points to unknown key "${to}".`);
      if (to === from) throw new Error(`StarterJourneys: NEXT_STARTER["${from}"] suggests itself.`);
    }
  }
  for (const to of DEFAULT_NEXT) {
    if (!seenKeys.has(to)) throw new Error(`StarterJourneys: DEFAULT_NEXT points to unknown key "${to}".`);
  }
}
