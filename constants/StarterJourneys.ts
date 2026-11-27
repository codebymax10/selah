import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay, JourneyMark, JourneyReading } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';
import { BOOK_JOURNEYS } from '@/constants/bookJourneys/index';

// Bump whenever authored starter content changes; saved plans are checked once per version.
export const STARTER_CONTENT_VERSION = 9;

// A single pre-authored day. Mirrors the readable fields of JourneyDay plus the
// hand-written teaching content; runtime fields (index/completed/reflection) are
// added at instantiation.
//
// `explanation` is the day's devotional: a few short paragraphs (blank-line
// separated) in a plain, natural voice that TEACHES the beginner one concrete
// truth about following Jesus and helps them respond in ordinary life.
// Scripture grounds the lesson throughout; this is not a passage recap. Everyday
// language, no poetry, no big words; it should read like a good human
// Christian writer talking to a friend. Hand-authored, instant, offline.
export type StarterDay = Pick<
  JourneyDay,
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd' | 'recap' | 'intro'
> & {
  explanation: string;
  /** One-line teaser for this day, shown the evening BEFORE it is read (seal
   *  ceremony, home rest card, morning notification). An honest invitation:
   *  name a real question or need the devotional addresses, without clickbait.
   *  No Bible references or quotation marks — surfaces render it bare. */
  hook?: string;
  /** The plan's marks on the day's own passage: one lit phrase + one short
   *  line per mark, only where the devotional points (see JourneyMark). */
  marks?: JourneyMark[];
  /** Extra passages behind the chapter, opened from the day's READ rows. Each
   *  note is one bare line (no quotes/refs) saying why it belongs. */
  readings?: JourneyReading[];
  /** One question a curious beginner might have after the reading, offered
   *  under the wrap-up as a one-tap question for Ask. No references. */
  ask?: string;
};

// A curated, fixed plan. Its reading path and teaching are identical for
// everyone, including a hand-authored reflection question for every day.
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
  /** 'book' = a whole book of the Bible read in order, one chapter a day: the
   *  guide's intro, the chapter's READ row (the reader, with the marks on it),
   *  then the guide's wrap-up (see constants/bookJourneys). Absent = topical. */
  format?: 'book';
  /** Book journeys: the seal's line on the day that finishes the book. */
  finishedLine?: string;
  days: StarterDay[];
  /** Older day lists this starter was built with. A plan already under way on
   *  one keeps its days (and its progress) and is refreshed against it, never
   *  switched to the current `days`. Mark's whole-chapter Day 1, before the
   *  Nov 26, 2026 ramp, is the one so far. */
  earlierEditions?: StarterDay[][];
};

// The short topical plans (formerly the whole catalogue): 5-10 days, a
// devotional per day with its passages behind it.
const TOPICAL_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Getting to Know Jesus',
    subtitle: 'Discover the person at the center of Christianity and what it means to trust him.',
    blurb: 'Start with a person worth knowing.',
    icon: 'star-outline',
    days: [
      {
        theme: 'You Can Start Here',
        hook: 'Why John could still tell you the exact hour, sixty years later',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 35, verseEnd: 42,
        explanation: `It was about four in the afternoon. John remembered that detail sixty years later, when he was an old man writing it all down. You don't forget the hour your life changed.

Here's what happened. Two young men had been hanging around John the Baptist, and one day he pointed at Jesus walking past and said, "Look, the Lamb of God." So they started following him. Literally. Walking behind him down the road, not sure what they were doing.

Jesus turned around. And the first thing he says in John's whole Gospel is a question: "What do you want?"

They didn't have an answer. They asked where he was staying. He said, "Come and you will see." And they went, and they spent the rest of the day with him. John was one of the two. That's why he knew the time.

Notice what didn't happen. Nobody handed them a list of things to believe. Nobody checked whether they were ready. Jesus just said come and see, and belief grew out of an afternoon in his company. That's still the order. Christianity has beliefs, and they matter, but they're conclusions people came to after they got to know him.

Andrew went straight from that afternoon to find his brother Simon. He didn't have a theology. He had one sentence: "We have found the Messiah." That was enough to start.

You don't have to know what you believe yet either. Just do what those two did this week. Read what Jesus said and did, and let him ask you the thing he asked them. What do you actually want?`,
        marks: [{ verse: 38, phrase: 'What do you want', note: 'The first thing Jesus says in this whole Gospel is a question' }, { verse: 39, phrase: 'in the afternoon', note: 'Most likely John himself was one of the two, which is why he remembered the hour' }, { verse: 41, phrase: 'We have found the Messiah', note: 'Messiah means the king Israel had waited centuries for. Andrew had no theology, just this' }],
      },
      {
        theme: 'A Seat at the Table',
        hook: 'Why Jesus went to dinner with the one man no one in town would sit beside',
        bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 13, verseEnd: 17,
        explanation: `Most of us have a quiet plan: get your life a bit more together, then come to God. Kick the habit, calm the temper, sort out the mess, and then you'll be the kind of person who can pray without feeling like a fraud.

Jesus met a man who was nowhere near that point. Levi collected taxes for the Romans and kept a cut for himself. To his neighbors he was a traitor and a thief. Religious teachers lumped tax collectors in with robbers and murderers. A tax collector couldn't even give evidence in a Jewish court. He was the last person you'd expect God to be interested in.

Jesus walked up to his booth and said, "Follow me." Then he went to Levi's house for dinner with, as Mark puts it, "many tax collectors and sinners." Eating with someone back then meant you accepted them. You didn't share a table with people you were ashamed of. So the religious leaders asked the obvious question: why is he eating with people like that?

Jesus' answer is a picture. "It is not the healthy who need a doctor, but the sick. I have not come to call the righteous, but sinners." A doctor doesn't wait for you to get better before he'll see you. Being sick is the reason you get the appointment.

Levi, by the way, had another name: Matthew. The tax collector who got invited to dinner went on to write the first book of the New Testament.

So scrap the plan. Whatever you were going to fix before you came to Jesus, he already knows about it. It's the reason he came.`,
        marks: [{ verse: 14, phrase: 'Follow me', note: 'Students chose their rabbi, not the other way round. Jesus walked up and picked one' }, { verse: 15, phrase: 'tax collectors', note: 'Sharing a table meant accepting the people at it. This was a scandal' }, { verse: 17, phrase: 'doctor', note: 'A doctor doesn’t wait for you to get better. Being sick is why you get the appointment' }],
      },
      {
        theme: 'What God Is Like',
        hook: 'What Jesus said when a friend asked him to just show them God',
        bookId: 'john', bookName: 'John', chapter: 14, verseStart: 5, verseEnd: 11,
        explanation: `Where did your picture of God come from?

Be honest. For most of us it came from a parent, a church, a bad experience, or a movie. God as a distant judge. God as a disappointed dad. God as a vague niceness that doesn't ask much of anyone. We didn't choose the picture. We inherited it.

On the last night before he died, Jesus was sitting with his closest friends, and Philip asked for something pretty reasonable: "Lord, show us the Father and that will be enough for us." Just let us see God. That would settle everything.

Jesus' answer is the most important claim in this plan. "Anyone who has seen me has seen the Father." If you want to know what God is like, you don't have to guess, and you don't have to trust the picture you were handed. You look at Jesus.

So look. He touched lepers when everyone else kept their distance. He let kids climb all over him while the disciples tried to shoo them off. He cried at a friend's grave. He was blunt with religious hypocrites and gentle with a woman the crowd wanted to stone. He cooked breakfast for the friend who'd denied him three times. According to Jesus, that's what God is like. All of it.

He also said, "I am the way and the truth and the life. No one comes to the Father except through me." That sounds narrow until you see what it means. The way to God isn't a set of rules you have to get right. It's a person who's already come looking for you.

Today, take one assumption about God you've been carrying, hold it up next to something Jesus actually did, and see if it survives.`,
        marks: [{ verse: 6, phrase: 'I am the way', note: 'Not a set of rules to get right. A person who came looking for you' }, { verse: 8, phrase: 'show us the Father', note: 'Philip asks the reasonable thing: just let us see God and that will settle it' }, { verse: 9, phrase: 'has seen the Father', note: 'If you want to know what God is like, this is where Jesus says to look' }],
        readings: [{ bookId: 'mark', bookName: 'Mark', chapter: 1, verseStart: 40, verseEnd: 42, note: 'He touched the leper', marks: [{ verse: 41, phrase: 'touched', note: 'Lepers were untouchable by law. Everyone kept their distance. Jesus didn’t' }] }, { bookId: 'john', bookName: 'John', chapter: 8, verseStart: 3, verseEnd: 11, note: 'The woman the crowd wanted to stone', marks: [{ verse: 11, phrase: 'Neither do I', note: 'Gentle with her, blunt with the crowd holding the stones. That is what God is like' }] }],
      },
      {
        theme: 'Help My Unbelief',
        hook: 'The prayer that admits it only half believes, and why it worked',
        bookId: 'mark', bookName: 'Mark', chapter: 9, verseStart: 14, verseEnd: 27,
        explanation: `You believe, mostly. Then a bad week comes, or a question you can't answer, and you wonder if you ever really did. And because you think faith means being sure, you stop praying until you feel sure again. Which can take a while.

There's a man in Mark's Gospel who felt exactly that. His son had suffered from seizures since he was little, the kind that threw him into fires and into water. He'd already tried the disciples, and they'd failed. By the time Jesus arrived he was out of hope and nearly out of faith.

Listen to how he asks. "If you can do anything, take pity on us and help us." Jesus catches the "if." "'If you can'? Everything is possible for one who believes." And the father answers with one of the most honest sentences in the Bible: "I do believe; help me overcome my unbelief!"

Both at once. He believes and he doesn't, and he says so straight to Jesus' face. And Jesus heals his son.

Jesus didn't send him home to come back when he was certain. This dad had maybe half a faith, and he brought it. Faith isn't measured by how much of it you've got. It's measured by where you point it. A small trust aimed at Jesus was enough.

One more thing. The earliest church writers say Mark's Gospel is built on Peter's memories. Peter was standing there that day. He's also the man who swore he'd never abandon Jesus and then did it three times in one night. He kept this story in because he knew what half a faith felt like.

So here's your prayer for the bad weeks, word for word: I believe. Help my unbelief.`,
        marks: [{ verse: 22, phrase: 'if you can', note: 'He isn’t sure Jesus can help, and he asks anyway' }, { verse: 24, phrase: 'help me overcome my unbelief', note: 'Belief and doubt in one breath, and Jesus healed his son anyway' }],
      },
      {
        theme: 'Why the Cross Matters',
        hook: 'Why the first Christians built everything around the most shameful death in Rome',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `Christianity is built around an execution. That should be stranger to us than it is.

Crucifixion was the most shameful death Rome had. They saved it for slaves and rebels. The Roman writer Cicero said the word "cross" shouldn't even be spoken in polite company. And within a few years of Jesus' death, his followers had put it at the center of everything they believed. Why would anyone build a faith around their leader being killed?

Paul's answer starts with timing. "At just the right time, when we were still powerless, Christ died for the ungodly." Then he says it again so you can't miss it: "While we were still sinners, Christ died for us." Not after we'd improved. Not once we'd shown some promise. While we were still in the middle of it.

He knows how odd that sounds. "Very rarely will anyone die for a righteous person, though for a good person someone might possibly dare to die." We can picture dying for someone who deserves it. God did it for people who were, in Paul's own word, his enemies.

And Paul wasn't speaking in theory. Before he wrote this he'd hunted Christians and stood approving while a man named Stephen was stoned to death. Jesus met him on the road, back when he still went by Saul, while he was on his way to arrest more of them. The man who wrote "while we were still sinners" had been one of the worst.

So the cross isn't a sad ending to an inspiring life. It's the price of putting things right between you and God, paid in full before you ever asked. Paul's word for it is "reconciled." A broken relationship, mended from the other side.`,
        marks: [{ verse: 7, phrase: 'die for', note: 'We can imagine dying for someone who deserves it. God didn’t wait for that' }, { verse: 8, phrase: 'while we were still sinners', note: 'The timing is the whole point. Not after we improved, but in the middle of it' }, { verse: 10, phrase: 'enemies', note: 'Paul’s own word for what we were before God acted, and he was one of them' }],
        readings: [{ bookId: 'acts', bookName: 'Acts', chapter: 9, verseStart: 1, verseEnd: 6, note: 'The road where Jesus met the man who wrote this', marks: [{ verse: 4, phrase: 'why are you persecuting me|why do you persecute me', note: 'This is Saul, later called Paul, the man who wrote today’s passage' }] }],
      },
      {
        theme: 'More Than a Memory',
        hook: 'What Jesus did about the one disciple who wanted proof',
        bookId: 'john', bookName: 'John', chapter: 20, verseStart: 19, verseEnd: 29,
        explanation: `The doors were locked. It was the evening of the first Easter, and the disciples were hiding in a room in Jerusalem. The man they'd followed had been executed three days earlier, and they assumed they were next.

Then Jesus was standing there among them, showing them his hands and his side.

Thomas wasn't in the room. When the others told him, he said he'd need to see the nail marks and touch them himself. He's been called "Doubting Thomas" ever since, which honestly isn't fair. He asked for exactly the same evidence the other ten had already gotten.

A week later Jesus came back, through the same locked doors, and went straight to Thomas. "Put your finger here; see my hands. Reach out your hand and put it into my side." He gave the doubter precisely what he'd asked for. And Thomas said the biggest thing anybody says in the Gospels: "My Lord and my God!"

Here's why this matters for you. Plenty of people admire Jesus as a great teacher from history. But if he's alive, he isn't a memory. He's someone you can talk to. When Christians pray, they're not keeping a dead man's ideas going. They're speaking to someone who hears.

And something has to explain what happened to these men. Frightened people behind a locked door turned into people who stood up in public a few weeks later and said he was alive, and by every early account many of them died for saying it. Fear like that doesn't turn into courage like that because of a rumor.

Jesus' last line in the story was aimed past Thomas, at everyone who'd come later. It was aimed at you. "Blessed are those who have not seen and yet have believed."`,
        marks: [{ verse: 19, phrase: 'locked', note: 'They were hiding. They assumed they were next' }, { verse: 27, phrase: 'Put your finger here', note: 'Exactly the evidence Thomas asked for, offered without a lecture' }, { verse: 28, phrase: 'My Lord and my God', note: 'The biggest thing anyone says in the Gospels, and it comes from the doubter' }, { verse: 29, phrase: 'Blessed are those', note: 'Thomas needed to see. Jesus blesses everyone who won’t get to, including you' }],
        readings: [{ bookId: 'acts', bookName: 'Acts', chapter: 4, verseStart: 13, verseEnd: 20, note: 'The same frightened men, a few weeks later, in public', marks: [{ verse: 13, phrase: 'ordinary men', note: 'The same men who hid behind a locked door, a few weeks later, in public' }] }],
      },
      {
        theme: 'Stay Close',
        hook: 'What Jesus told his friends to do on the Tuesday after the feeling fades',
        bookId: 'john', bookName: 'John', chapter: 15, verseStart: 1, verseEnd: 12,
        explanation: `The hard part of any plan isn't day one. It's the Tuesday after it ends. You finish, you feel something, and then normal life comes back and you miss a morning, and then three, and you wonder if any of it counted.

Jesus knew that would happen. On his last night he gave his friends a picture to hold onto for exactly those Tuesdays. "I am the vine; you are the branches."

The vine was Israel's national symbol. There was a huge golden vine over the temple entrance, and it was stamped on their coins. So when Jesus said "I am the true vine," he was saying the life God's people had always been looking for is found in him.

Then the instruction, which he repeats eleven times in these few verses: remain. Stay. "If you remain in me and I in you, you will bear much fruit; apart from me you can do nothing."

Think about how a branch works. It doesn't strain to produce grapes. It just stays attached, the life of the vine flows through it, and fruit happens. Cut it off and it can try as hard as it wants. Nothing grows. Following Jesus isn't mainly about effort. It's about staying connected to the person you've spent this week getting to know.

Staying connected has a shape. Read a little of what he said, most days. Talk to him honestly, doubts included. Find some people who follow him too, because branches grow in a vineyard, not alone. Do the one thing you already understand. And when you miss a week, come back. Branches don't get thrown out for a bad week.

He even tells you why he said all this: "so that my joy may be in you and that your joy may be complete."`,
        marks: [{ verse: 4, phrase: 'Remain in me', note: 'He says remain eleven times in these few verses' }, { verse: 5, phrase: 'apart from me you can do nothing', note: 'Not less. Nothing. A branch grows nothing on its own, however hard it tries' }, { verse: 11, phrase: 'joy', note: 'Why he said all of it. Not to make them work harder, but so they would have his joy' }],
      },
    ],
  },
  {
    key: 'peace-in-anxiety',
    title: 'When Worry Takes Over',
    subtitle: 'Learn to bring worry to God and take the next step without needing every answer.',
    blurb: 'Faith for a mind that will not settle.',
    icon: 'leaf-outline',
    days: [
      {
        theme: 'You Do Not Have to Hide It',
        hook: 'What David wrote the night after he faked madness to stay alive',
        bookId: 'psalms', bookName: 'Psalms', chapter: 56, verseStart: 1, verseEnd: 4,
        explanation: `Worry has a second layer for a lot of Christians. You're anxious about the thing, and then you're anxious about being anxious, because surely if you really trusted God you'd be calm by now. So you hide the fear, from God most of all.

David didn't. Psalm 56 has a heading most people skip: "When the Philistines had seized him in Gath." He was running from King Saul, who wanted him dead, and he'd fled to Gath, a Philistine city. Gath was Goliath's hometown, and David was the man who'd killed Goliath. He got recognized fast. To get out alive he pretended to be insane, scratching at the city gate and letting spit run into his beard. That's the man writing this psalm. Not a calm guy on a hillside. A hunted man who's just humiliated himself to survive.

And here's what he wrote: "When I am afraid, I put my trust in you." Look at the first word. Not if. When. David isn't claiming he's beaten fear. He expects it. He's telling you what he does with it when it shows up.

Later in the same psalm he gets even more tender. One translation puts it, "You have collected all my tears in your bottle." God isn't annoyed by the fear. He's keeping track of it.

So the Bible's great hero of trust was also a man who got so scared he faked madness. Fear didn't disqualify him. It was the thing he kept bringing to God.

Start this week where David started. Tell God the actual fear, with the "when" and not the "if." You don't have to feel calm to pray. You just have to be honest.`,
        marks: [{ verse: 3, phrase: 'When I am afraid', note: 'It says when, not if. David expected fear and planned what to do with it' }, { verse: 4, phrase: 'mere mortals', note: 'Written by a man surrounded by them, inside an enemy city' }],
        readings: [{ bookId: '1+samuel', bookName: '1 Samuel', chapter: 21, verseStart: 10, verseEnd: 15, note: 'The day in Gath the heading is about', marks: [{ verse: 13, phrase: 'beard', note: 'This is the day the psalm heading is about. Faith and fear in the same man' }] }, { bookId: 'psalms', bookName: 'Psalms', chapter: 56, verseStart: 8, verseEnd: 11, note: 'Every tear, kept in a bottle', marks: [{ verse: 8, phrase: 'tears', note: 'God isn’t annoyed by the fear. He keeps count of it' }] }],
      },
      {
        theme: 'Today Is Enough to Carry',
        hook: 'Why the bread in the desert went bad if you saved any for tomorrow',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34,
        explanation: `When Israel was in the desert, bread showed up on the ground every morning. One day's worth. Anyone who tried to stockpile it found it rotten by sunrise. They had to trust God again every single day, and after a while they learned that was the point. He wasn't going to give them a warehouse. He was going to give them breakfast.

Jesus is teaching the same thing in this passage, and he's teaching it to poor people who honestly didn't know if there'd be enough to eat. He doesn't tell them their needs are imaginary. He tells them who's paying attention. "Look at the birds of the air; they do not sow or reap or store away in barns, and yet your heavenly Father feeds them." He uses the word "Father" twelve times in this one chapter. Worry makes sense if the universe is indifferent. It makes a lot less sense if the one running things is a good parent who knows what you need.

Then the question worth sitting with: "Can any one of you by worrying add a single hour to your life?"

And then the instruction that's easy to skim past. "Do not worry about tomorrow, for tomorrow will worry about itself. Each day has enough trouble of its own."

That's the desert bread again. Grace isn't issued in advance. You get today's strength today, and tomorrow's tomorrow. Which is why worry is so exhausting: it's trying to live several days at once on one day's supply.

Take the thing you're worried about and pull out the piece that belongs to today. Do that piece. Leave the rest. Tomorrow's bread hasn't been delivered yet, and it will be.`,
        marks: [{ verse: 26, phrase: 'birds', note: 'Not a pep talk. Said to poor people who didn’t know if there’d be food' }, { verse: 27, phrase: 'single', note: 'An honest question. Worry costs the worrier and buys nothing' }, { verse: 34, phrase: 'tomorrow', note: 'Strength comes one day at a time, like the desert bread. Today’s is here' }],
        readings: [{ bookId: 'exodus', bookName: 'Exodus', chapter: 16, verseStart: 13, verseEnd: 21, note: 'The desert bread, delivered one day at a time', marks: [{ verse: 20, phrase: 'maggots', note: 'Saving tomorrow’s share was the one thing that didn’t work' }] }],
      },
      {
        theme: 'Make It a Request',
        hook: 'How a man in chains, mid church fight, wrote the calmest line in the Bible',
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 2, verseEnd: 9,
        explanation: `"Do not be anxious about anything." If anxiety is something you live with, that line can feel like a door slammed in your face. Easy for you to say, Paul.

Except it wasn't easy. Paul wrote it from prison, chained to a Roman guard, waiting to find out whether he'd be released or executed. And he wrote it right after asking two women in the church, Euodia and Syntyche, to please stop fighting. So this is a man in a cell, sorting out a church argument by mail, telling people to rejoice. He had real reasons to worry. He's telling you what he does with them.

And it isn't a scolding. It's a swap. "In every situation, by prayer and petition, with thanksgiving, present your requests to God." Worry and prayer are close cousins. Both go over the same thing again and again. The only difference is who you're talking to. Worry talks to yourself. Prayer takes the very same sentence and turns it toward someone who can do something about it.

Then a promise. "The peace of God, which transcends all understanding, will guard your hearts and your minds." "Guard" is a soldier's word. Philippi was a Roman colony full of retired legionaries, so everyone reading this pictured a sentry at a gate. Peace isn't a mood you work yourself into. It's something God posts at the door of your mind while you keep handing things over.

Try it with one worry today. Say it to God as a request, add one thing you're thankful for, and stop. The situation may not change tonight. The guard at the door will already be on duty.`,
        marks: [{ verse: 2, phrase: 'Euodia', note: 'A real fight between two women in the church, handled by letter from a cell' }, { verse: 6, phrase: 'pray about everything|by prayer', note: 'Worry and prayer go over the same thing. Only the listener changes' }, { verse: 7, phrase: 'guard', note: 'A soldier’s word. Philippi was full of retired legionaries picturing a sentry' }],
        readings: [{ bookId: 'philippians', bookName: 'Philippians', chapter: 1, verseStart: 12, verseEnd: 14, note: 'Where Paul was when he wrote this', marks: [{ verse: 13, phrase: 'chains', note: 'This is where the calm advice in today’s passage was written' }] }],
      },
      {
        theme: 'Being Limited Is Human',
        hook: 'What a king who ran a country said he refused to worry about',
        bookId: 'psalms', bookName: 'Psalms', chapter: 131, verseStart: 1, verseEnd: 3,
        explanation: `Whose job is it to make sure nothing goes wrong?

If you're honest, a lot of your anxiety comes from having quietly taken that job yourself. Keep everyone safe. Never let anyone down. See every problem coming. Nobody can do that job, and we blame ourselves anyway when we can't keep up.

Psalm 131 is three verses long, and David wrote it. That's surprising, because David was a king, and kings are supposed to handle the big matters. Here's what he says instead: "I do not concern myself with great matters or things too wonderful for me."

Then one of the gentlest pictures in the Bible. "I have calmed and quieted myself, I am like a weaned child with its mother."

That word "weaned" is the key. A nursing baby with its mother isn't calm at all. It's frantic, rooting around, demanding. A weaned child is different. It's stopped needing something from its mother every minute. It can just sit in her lap, happy to be close. David says that's what his soul has learned to do with God.

This psalm was sung by pilgrims walking uphill to Jerusalem for the festivals. Picture a crowd of ordinary people on a long dusty road, singing "I do not concern myself with great matters." They had farms and debts and sick relatives. They were practicing, out loud, the art of being small.

The man who ran an entire country found some things too big for him, handed them up, and sat down. That's not giving up. That's finding out whose job it actually was.`,
      marks: [{ verse: 1, phrase: 'concern myself', note: 'A king, saying some things are above his pay grade' }, { verse: 2, phrase: 'weaned child', note: 'A weaned child has stopped demanding. It’s content just to be near its mother' }],
      },
      {
        theme: 'Let Someone Know',
        hook: 'Why Paul says one of your burdens is yours and the other one isn\'t',
        bookId: 'galatians', bookName: 'Galatians', chapter: 6, verseStart: 1, verseEnd: 5,
        explanation: `Tell one person. This week, pick someone you trust, say one true thing about what you're carrying, and ask for one specific kind of help. Not everything. One thing.

If that feels like weakness, Paul would like a word. He gives two instructions in this passage that sound like they contradict each other. First: "Carry each other's burdens." Then, three verses later: "Each one should carry their own load."

The contradiction disappears when you see he's using two different words. "Burdens" means a crushing weight, more than one person can lift. "Load" was the word for a soldier's pack, the kit every man was expected to carry himself. So Paul's saying: everyone has a backpack, and yours is yours. But when a boulder lands on somebody, you don't let them lift it alone.

Most of us get this backwards. We treat every boulder like a backpack. Grief, a diagnosis, a marriage coming apart, a fear we can't shake. We carry it in silence because asking for help feels like admitting we're not enough. Paul says that silence isn't strength. It's refusing to let the church be what it's for.

And look at what he calls it. Carrying each other's burdens is how "you will fulfill the law of Christ." Jesus' one command was to love one another. This is what that looks like in real life: someone else's boulder on your shoulders for a while, and yours on theirs when it's your turn.

So letting someone carry yours isn't a failure of faith. It's obedience. That's why the instruction came first today.`,
      marks: [{ verse: 2, phrase: 'burdens', note: 'This word means a crushing weight, too heavy for one person' }, { verse: 5, phrase: 'own', note: 'A different word here: a soldier’s pack. That one is yours to carry' }],
      },
      {
        theme: 'When Nothing Changes Yet',
        hook: 'What a prophet did when God\'s answer was worse than the problem',
        bookId: 'habakkuk', bookName: 'Habakkuk', chapter: 3, verseStart: 17, verseEnd: 19,
        explanation: `The prophet had been arguing with God for two chapters. Habakkuk lived in Judah about six hundred years before Jesus, and his book opens with a complaint: "How long, Lord, must I call for help, but you do not listen?" He looked around at a country full of violence and injustice and asked God why he wasn't doing anything.

God answered, and the answer was worse than the problem. He was sending the Babylonians. The most brutal empire on earth was about to invade. Habakkuk argued back some more. And then he stopped arguing and wrote what might be the bravest paragraph in the Old Testament.

"Though the fig tree does not bud and there are no grapes on the vines, though the olive crop fails and the fields produce no food, though there are no sheep in the pen and no cattle in the stalls, yet I will rejoice in the Lord."

Look at that list. Figs, grapes, olives, grain, sheep, cattle. That's the entire economy of ancient Judah. He's imagining total loss, everything gone, and saying: even then. He hasn't been told it'll work out. He's been told it's going to get worse. His trust has nothing left to stand on except God himself.

The last line of the book is a note to the choir director: "On my stringed instruments." Habakkuk set his fear to music so his people could sing it while the army was on its way.

You can do the same with a situation that has no ending in sight. You don't have to pretend it'll be fine. You can say what he said. I don't know what's coming, and I'm still turning to you. That's not weak faith. It's the strongest kind there is.`,
        marks: [{ verse: 17, phrase: 'fig', note: 'Figs, grapes, olives, grain, sheep, cattle. The whole economy, imagined gone' }, { verse: 18, phrase: 'yet', note: 'The entire book turns on this one word' }, { verse: 19, phrase: 'deer', note: 'It ends with a note for the choir. He set his fear to music' }],
        readings: [{ bookId: 'habakkuk', bookName: 'Habakkuk', chapter: 1, verseStart: 1, verseEnd: 6, note: 'Where the argument starts, and the answer that made it worse', marks: [{ verse: 2, phrase: 'How long', note: 'The book opens as a complaint, and God lets him make it' }, { verse: 6, phrase: 'Babylonians', note: 'God’s answer: things are about to get much worse' }] }],
      },
      {
        theme: 'A Practice You Can Return To',
        hook: 'What the man who sank, slept and denied him learned to do with fear',
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `The worry is going to come back. Probably this week. That isn't a sign this plan failed or that you failed. It's a sign you're a person, and Peter, who wrote today's passage, would be the first to say so.

He was writing to Christians scattered across what's now Turkey, at a time when following Jesus was starting to cost people their jobs, their families, and sometimes their lives. He calls the enemy "a roaring lion," and he wasn't being dramatic. Within a few years Nero would be executing Christians in Rome, and Peter would be one of them.

Into that fear he writes one line: "Cast all your anxiety on him because he cares for you."

"Cast" is a physical word. It's the same one used on Palm Sunday when the disciples threw their cloaks over the colt for Jesus to ride. It means to fling. Peter isn't picturing you gently setting your worries down. He's picturing you heaving them onto God's back and letting him carry the weight.

And look at the reason. Not "because worrying is a sin." Not "because you should have more faith." Because he cares for you. That's the whole argument.

Peter knew what it was to fail at this. He's the disciple who sank while walking on water, fell asleep when Jesus asked him to pray, and denied him three times in one night. When this man says God cares for you, he's speaking as someone who was cared for at his worst.

He's honest that trouble can last: "after you have suffered a little while." But the sentence keeps going. God "will himself restore you and make you strong, firm and steadfast."

So when the worry comes back, you know what to do with it. Throw it.`,
        marks: [{ verse: 7, phrase: 'cares', note: 'The reason given isn’t that worry is wrong. It’s that he wants it' }, { verse: 8, phrase: 'lion', note: 'A picture of the devil, written to people whose danger was about to get very real' }, { verse: 10, phrase: 'little while', note: 'Trouble can last. The sentence doesn’t end there' }],
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 22, verseStart: 54, verseEnd: 62, note: 'The night Peter failed, and was still cared for', marks: [{ verse: 61, phrase: 'looked', note: 'The man who wrote today’s letter, at his lowest, and still cared for' }] }],
      },
    ],
  },
  {
    key: 'hope-when-hard',
    title: 'Faith on Hard Days',
    subtitle: 'Make room for grief, honest questions, and hope that does not depend on an easy life.',
    blurb: 'You can bring the unfinished story.',
    icon: 'sunny-outline',
    days: [
      {
        theme: 'You Can Say This Hurts',
        hook: 'Why the Bible kept a prayer that accuses God of forgetting',
        bookId: 'psalms', bookName: 'Psalms', chapter: 13, verseStart: 1, verseEnd: 6,
        explanation: `Somewhere along the way most of us picked up the idea that you have to be polite to God. Calm voice, tidy feelings, a positive note at the end so nobody gets uncomfortable. Complaining to him feels like a lack of faith.

The Bible didn't get that memo. Psalm 13 asks God the same question four times in two verses. "How long, Lord? Will you forget me forever? How long will you hide your face from me? How long must I wrestle with my thoughts? How long will my enemy triumph over me?" A man accusing God of forgetting him, and it got kept in the official songbook of God's people for three thousand years.

There's a name for this kind of prayer: lament. And about a third of the Psalms are laments. The Bible's own prayer book has more complaints in it than any other kind of prayer. When Jesus was dying, the prayer he reached for was a lament, Psalm 22: "My God, my God, why have you forsaken me?"

But watch what David does with the complaining. He aims it. He doesn't grumble about God to somebody else. He says it to God, to his face, which means he's still in the conversation. That's what makes it faith.

Then, in verse five, one small word: "But I trust in your unfailing love." He hasn't gotten an answer. Nothing in his situation changed between verse two and verse five. He's just said it all out loud to the right person, and something in him shifted enough to add a "but."

If something hurts today, don't tidy it. Say the "how long." God kept it in the book so you'd know you could.`,
        marks: [{ verse: 1, phrase: 'How long', note: 'Four times in two verses, and the Bible kept it' }, { verse: 5, phrase: 'But I trust', note: 'Nothing changed since verse one. He said it to the right person, and that was enough' }],
        readings: [{ bookId: 'psalms', bookName: 'Psalms', chapter: 22, verseStart: 1, verseEnd: 2, note: 'The lament Jesus prayed on the cross', marks: [{ verse: 1, phrase: 'why have you', note: 'The lament Jesus reached for from the cross' }] }],
      },
      {
        theme: 'Love Makes Room for Tears',
        hook: 'Why Jesus cried at a grave he was about to empty',
        bookId: 'john', bookName: 'John', chapter: 11, verseStart: 28, verseEnd: 36,
        explanation: `Jesus stood at the edge of the crowd outside Bethany and cried.

His friend Lazarus had died four days earlier. Jesus had waited two of those days before coming, on purpose, and he'd already told his disciples plainly, "Lazarus is dead," and that he was going to wake him up. He knew exactly how the afternoon was going to end. In a few minutes he'd call a dead man out of a tomb.

And yet when he saw Mary weeping, and the crowd weeping with her, he broke down. "Jesus wept." It's the shortest verse in the Bible.

John gives you the detail underneath. He says Jesus was "deeply moved in spirit and troubled." That's a soft translation of a strong word. It was used of horses snorting. It means something closer to shuddering with anger. Jesus wasn't just sad. He was furious, standing at a grave, at what death does to the people he loves.

Think about what that means. He was about to fix it. He could've said, "Give me five minutes, this is all about to be fine." Instead he stood in the grief with them first. The people watching said, "See how he loved him!"

That's the God you're praying to when something hurts. Not one who skips to the ending. One who knows the ending and cries anyway, because the middle is real and you're in it.

So if you're grieving, you haven't failed at hope by being sad. Jesus had perfect hope and wet eyes at the same time. And if you're standing next to someone who's grieving, you now know the first thing to do. Cry with them.`,
        marks: [{ verse: 33, phrase: 'troubled', note: 'The word is closer to anger. He is furious at what death does to people' }, { verse: 35, phrase: 'Jesus wept', note: 'He knew he was minutes from raising Lazarus. He cried anyway' }],
        readings: [{ bookId: 'john', bookName: 'John', chapter: 11, verseStart: 38, verseEnd: 44, note: 'What happened next at the tomb', marks: [{ verse: 43, phrase: 'come out', note: 'The ending he knew was coming. He still stood in the grief first' }] }],
      },
      {
        theme: 'When You Have No Words',
        hook: 'What the most articulate man in the Bible does when the words run out',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 22, verseEnd: 27,
        explanation: `Some days you sit down to pray and nothing comes. There's too much to explain, or you've explained it so many times you can't face starting again. So you sit there, quiet, and wonder if this even counts.

Paul wrote thirteen letters that ended up in the Bible. He argued philosophy in Athens and reasoned with governors and kings. If anyone ever knew how to put words together, it was Paul. And here's what he admits: "We do not know what we ought to pray for."

He's describing a world that isn't finished yet. "The whole creation has been groaning as in the pains of childbirth." Everything hurts because everything is still being born. And people who belong to God groan too, waiting for what's been promised. That isn't a failure of faith. Paul says it's what faith sounds like before the end.

Then the line that has rescued a lot of people on a lot of bad days. "The Spirit himself intercedes for us through wordless groans."

Read that slowly. When you can't find the words, God's own Spirit takes the groan you do have and prays it for you. He doesn't translate it into something more polished. He prays it, exactly as it is, in a language deeper than words. And because it's the Spirit doing the praying, the prayer is always right. He "intercedes for God's people in accordance with the will of God." Your worst, most inarticulate prayer arrives perfectly formed.

So the sigh counts. The name of the person you're scared for, said once, counts. Sitting in the chair unable to get started counts. Someone who understands it completely is already speaking for you.`,
      marks: [{ verse: 22, phrase: 'groaning', note: 'Everything hurts because everything is still being born' }, { verse: 26, phrase: 'weakness', note: 'Paul, the most articulate man in the Bible, admits he runs out of words too' }],
      },
      {
        theme: 'You Do Not Need a Reason Yet',
        hook: 'The one week Job\'s friends got right, and the thirty chapters they didn\'t',
        bookId: 'job', bookName: 'Job', chapter: 2, verseStart: 11, verseEnd: 13,
        explanation: `If someone you love is suffering, here's the rule: show up, sit down, and say less than you want to.

That rule comes from the book of Job, and from the one week in it when Job's friends got it right.

Job had lost everything in a single afternoon. His livestock, his servants, and all ten of his children. Then his health went. He sat in the ashes scraping his sores with a piece of broken pottery. His three friends heard, and they came. "They sat on the ground with him for seven days and seven nights. No one said a word to him, because they saw how great his suffering was."

Seven days. Silent. Jewish people still do this. The week of mourning after a death is called sitting shiva, which means seven, and the tradition is that visitors don't speak until the mourner speaks first. It comes from this scene.

The friends' trouble started in chapter four, when they opened their mouths. For the next thirty chapters they explain Job's suffering to him. He must have sinned. God is teaching him something. He should look at himself. Every explanation was meant to help, and every one made it worse. At the end of the book God says to them, "You have not spoken the truth about me." Their theology was confident and wrong.

Presence helped. Explanations wounded. And God himself, when he finally speaks to Job, never tells him why.

So if you're the one suffering, you don't owe anyone a reason. You're allowed to say "I don't know why" and leave it there. And if you're the friend, remember their best week, not their worst thirty chapters.`,
        marks: [{ verse: 13, phrase: 'seven days', note: 'Their best week. The trouble starts when they open their mouths' }],
        readings: [{ bookId: 'job', bookName: 'Job', chapter: 1, verseStart: 13, verseEnd: 22, note: 'What Job had lost that week', marks: [{ verse: 21, phrase: 'taken', note: 'Everything, in one afternoon. This is what the friends walked into' }] }, { bookId: 'job', bookName: 'Job', chapter: 42, verseStart: 7, verseEnd: 8, note: 'God’s verdict on the friends who explained', marks: [{ verse: 7, phrase: 'spoken', note: 'God’s verdict on thirty chapters of confident explanation' }] }],
      },
      {
        theme: 'Strength Can Include Weakness',
        hook: 'What Paul heard when he begged three times and the answer stayed no',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 12, verseStart: 7, verseEnd: 10,
        explanation: `There are two kinds of help God gives, and most of us only know how to recognize one of them.

The first kind is the thing going away. The illness clears, the door opens, the pain stops. That's real, and it happens, and we're right to ask for it.

Paul learned about the second kind. He had a problem he couldn't get rid of. He calls it "a thorn in my flesh," and he never says what it was. Some think an eye disease, some a chronic illness, some a person who kept attacking him. What we know is that it was bad enough that Paul, who'd survived beatings and shipwrecks, begged God to take it away.

"Three times I pleaded with the Lord to take it away from me."

Three times is worth pausing on. Jesus prayed three times in Gethsemane for the cup to pass. Paul knew that story. He prayed the same prayer, the same number of times, and got the same answer Jesus got. No.

But it wasn't just no. "He said to me, 'My grace is sufficient for you, for my power is made perfect in weakness.'" God didn't remove the thorn. He gave Paul himself, right in the middle of it, and said that was enough.

That's the second kind of help: being held up inside a situation that doesn't change. And Paul found something in it he'd never expected. "When I am weak, then I am strong." The thorn stayed. So did the grace. The grace turned out to be bigger.

If you're living with something you've asked God to remove far more than three times, keep asking. Paul did. But listen for the second answer too. It's the one he got.

"My grace is sufficient for you."`,
        marks: [{ verse: 7, phrase: 'thorn', note: 'He never says what it was. Whatever it was, it stayed' }, { verse: 8, phrase: 'Three', note: 'Jesus prayed three times in the garden. Same prayer, same answer' }, { verse: 9, phrase: 'grace', note: 'Not your situation will be fine. Something better: I am enough for this' }],
        readings: [{ bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 11, verseStart: 23, verseEnd: 28, note: 'What Paul had already survived before the thorn', marks: [{ verse: 25, phrase: 'shipwrecked', note: 'The man who called his troubles light. This is the list' }] }],
      },
      {
        theme: 'What Hope Actually Promises',
        hook: 'What an old prisoner saw from his island rock about how it all ends',
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 5,
        explanation: `An old man sat on a rock in the sea and watched the end of the world.

John had been exiled to Patmos, a prison island, for preaching about Jesus. He was the last of the twelve still alive. And from there he saw this: "a new heaven and a new earth."

Look at the direction. Most of us picture the end as us going up to heaven. John sees heaven coming down. "The Holy City, the new Jerusalem, coming down out of heaven from God." The plan was never to evacuate the world. It was for God to move in.

He adds a detail that sounds odd: "there was no longer any sea." That's a loss until you know what the sea meant to John's readers. It was chaos, danger, the thing that kept people apart. John was staring at it every day from his exile. In the new world, the thing that separates people is gone.

Then the line people have held onto for two thousand years. "He will wipe every tear from their eyes." John's quoting Isaiah, who wrote it seven hundred years before. Wiping a tear is what a parent does, up close. God doesn't announce that crying has stopped. He wipes the tears, one face at a time.

And then the one on the throne speaks, one of the only times in the whole book that God speaks directly: "I am making everything new!" Then, in case John doubted it: "Write this down, for these words are trustworthy and true."

Christian hope isn't "things will get better soon." It's that the tears you're crying right now are known, and the one counting them has promised to end them himself.`,
        marks: [{ verse: 1, phrase: 'sea', note: 'To John’s readers the sea meant chaos and separation. In the new world, gone' }, { verse: 4, phrase: 'wipe', note: 'Up close, one face at a time. He is quoting Isaiah, seven centuries earlier' }, { verse: 5, phrase: 'making everything new', note: 'One of the only times in the book God speaks directly. Then: write it down' }],
        readings: [{ bookId: 'isaiah', bookName: 'Isaiah', chapter: 25, verseStart: 6, verseEnd: 9, note: 'The promise John is quoting, written seven centuries earlier', marks: [{ verse: 8, phrase: 'tears', note: 'The line John quotes at the end of the Bible' }] }],
      },
      {
        theme: 'Enough for the Next Step',
        hook: 'How the most hopeful line in the Bible got written in a burned city',
        bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verseStart: 19, verseEnd: 26,
        explanation: `When something is too big to say, sometimes the only way to say it is in order. A, then B, then C. You give the grief an alphabet so it can come out one letter at a time.

That's literally what Lamentations is. In 586 BC the Babylonians broke through Jerusalem's walls, burned the temple, and marched the survivors away in chains. The writer, most likely the prophet Jeremiah, walked through the wreckage and wrote five poems about it. Each one is an acrostic: verse one starts with the first letter of the alphabet, verse two with the second, all the way to the end. Chapter three, today's chapter, does it three times over. A man taking the worst thing that ever happened to his people and giving it an order so it could be spoken.

And in the exact middle of the middle poem, surrounded by ash, is this: "Because of the Lord's great love we are not consumed, for his compassions never fail. They are new every morning; great is your faithfulness."

If you've ever sung "Great Is Thy Faithfulness," that's where the line comes from. Not a harvest festival. A burned city.

Look at how he gets there. "I remember my affliction and my wandering, the bitterness and the gall." He doesn't skip the pain. Then: "Yet this I call to mind and therefore I have hope." He chooses what to remember next. Not instead of the grief. After it, right beside it.

Your circumstances might be exactly what they were seven days ago. Do what he did anyway. Say the hard thing honestly. Then call the other thing to mind. His mercies are new every morning, which means there'll be a fresh supply tomorrow, whatever tomorrow holds.`,
        marks: [{ verse: 21, phrase: 'Yet', note: 'He chooses what to remember next. After the pain, beside it, not instead of it' }, { verse: 23, phrase: 'morning', note: 'Written in a burned city. The hymn Great Is Thy Faithfulness comes from here' }],
        readings: [{ bookId: '2+kings', bookName: '2 Kings', chapter: 25, verseStart: 8, verseEnd: 12, note: 'The day the city burned', marks: [{ verse: 9, phrase: 'burned', note: 'The day Lamentations is about' }] }],
      },
    ],
  },
  {
    key: 'learning-to-pray',
    title: 'Talk to God Honestly',
    subtitle: 'Begin a life of prayer with ordinary words, real needs, and room to listen.',
    blurb: 'You do not need religious words.',
    icon: 'chatbubble-ellipses-outline',
    days: [
      {
        theme: 'No Special Voice Required',
        hook: 'Why Jesus said the word hypocrite and meant the theatre',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 8,
        explanation: `Have you ever heard someone pray out loud and thought, I could never do that? Their sentences flow. They know the words. And then it's your turn, and your prayer sounds like the start of an awkward phone call.

Jesus takes that pressure off, and he does it by pointing at the people who were good at praying in public. "When you pray, do not be like the hypocrites." In his day a hypocrite wasn't a moral failure. It was a job. The word meant a stage actor, someone who wore a mask and played a part for an audience. Devout Jews prayed at set hours, and some had learned to be on a busy corner when the hour struck. Jesus says they got what they wanted: people saw them. "They have received their reward in full." The performance was the whole paycheck.

Then the alternative. "Go into your room, close the door and pray to your Father, who is unseen." The word for "room" meant a storeroom, the one space in a small house with a door that actually shut. No audience. Just you and the one you're talking to.

He adds one more warning, about pagans who "keep on babbling" because they think God responds to volume. And he removes the pressure completely: "Your Father knows what you need before you ask him."

Think about that. You're not briefing someone who's uninformed. You're not persuading someone who's reluctant. You're not performing for anyone. You're talking to a Father who already knows, in a room with the door shut.

So drop the voice. If you've got a prayer voice, that slightly different register you slip into, leave it at the door with the audience. Use the words you'd use with someone who loves you.`,
      marks: [{ verse: 5, phrase: 'hypocrites', note: 'The word meant a stage actor. Prayer as a performance, for an audience' }, { verse: 6, phrase: 'door', note: 'The one room in a small house with a door that shut. No audience' }, { verse: 8, phrase: 'before you ask', note: 'You are not briefing him. He already knows' }],
      },
      {
        theme: 'Begin with Who He Is',
        hook: 'The word Jesus used for God that nobody else dared to use',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 9, verseEnd: 13,
        explanation: `How you talk to someone depends entirely on who you think they are. You'd speak carefully to a demanding boss, formally to a stranger, and with total honesty to someone who loves you. Same you, three different voices. The person changes the conversation.

That's why the first two words of the prayer Jesus taught matter so much. "Our Father."

Jews in Jesus' day had many names for God. King, Lord, Almighty, the Holy One. They were so reverent they wouldn't even pronounce his personal name. Calling God "Father" in personal prayer was rare. And Jesus went further. In Gethsemane, Mark records the actual word he used: "Abba." It's the word a kid used for their dad at home.

Jesus hands that word to you. Not "the Almighty," though he is. Not "Your Majesty," though he's that too. Start with Father.

Then, in the same breath, "in heaven." Both halves matter. Father means he's close and he's kind. In heaven means he's bigger than every problem you're about to bring him. You're not talking to a friend who means well but can't help. You're talking to the one who runs everything, and he wants to be called Dad.

If the word father is a painful one for you, Jesus knew that would be true for some people. He isn't saying God is like your father. He's saying your father was supposed to be like God, and here's what that was meant to look like: patient, present, generous, glad to hear from you.

Before you ask for anything today, say the first two words and mean them. Then notice how the rest of the conversation changes.`,
        marks: [{ verse: 9, phrase: 'Our Father', note: 'The word Jesus used at home. Almost no one addressed God this way' }, { verse: 9, phrase: 'in heaven', note: 'Close and kind, and bigger than anything you’re about to bring him' }],
        readings: [{ bookId: 'mark', bookName: 'Mark', chapter: 14, verseStart: 35, verseEnd: 36, note: 'The word Jesus himself used for God', marks: [{ verse: 36, phrase: 'Abba', note: 'The actual word. It’s what a child called their dad' }] }],
      },
      {
        theme: 'Ask for What You Need',
        hook: 'The word in the Lord\'s Prayer nobody could find anywhere else',
        bookId: 'luke', bookName: 'Luke', chapter: 11, verseStart: 1, verseEnd: 4,
        explanation: `Is anything too small to pray about?

A lot of us have a quiet rule that says yes. We'll pray about a diagnosis or a crisis. We won't pray about the meeting, the bill, the tiredness, the ordinary Thursday. God has bigger things to deal with.

Luke tells us the disciples asked Jesus, "Lord, teach us to pray, just as John taught his disciples." Teachers gave their followers a prayer, and John the Baptist had given his. They wanted theirs. The one he gave them is short, and right in the middle of it is a request that seems almost too small to bother God with. "Give us each day our daily bread."

The word for "daily" is a bit of a mystery. It shows up almost nowhere else in the ancient world. No book, no inscription, at most one scrap of papyrus. Jesus seems to have used a word so specific that the early church couldn't find it anywhere else. Scholars think it means "bread for the coming day." Just enough for tomorrow. Not a week's supply. Not security. Enough.

That tells you what Jesus thought was worth praying about. Food. The ordinary, boring need that'll come back again tomorrow. If bread belongs in the prayer, so does your rent, your energy, the meeting you're dreading, the strength to get through Thursday.

And look at the pronoun. Not "give me." "Give us." Every time you ask for bread, you're asking for the person down the street who doesn't have any, and quietly volunteering to be part of the answer.

Jesus put the smallest need right in the middle of the prayer on purpose. Nothing you need is beneath it.`,
      marks: [{ verse: 1, phrase: 'teach us to pray', note: 'Teachers gave their followers a prayer. John had. They wanted theirs' }, { verse: 3, phrase: 'each day', note: 'The smallest need, in the middle of the prayer. Nothing is too ordinary' }],
      },
      {
        theme: 'Tell the Truth About Yourself',
        hook: 'What finally broke a king who\'d stayed quiet for a year',
        bookId: 'psalms', bookName: 'Psalms', chapter: 51, verseStart: 1, verseEnd: 12,
        explanation: `A prophet walked into the palace and told the king a story about a rich man who stole a poor man's only lamb. The king was furious. That man deserves to die, he said. And Nathan looked at him and said, "You are the man."

Here's what David had done. He'd seen a woman bathing, sent for her, and slept with her. She was married to one of his soldiers. When she got pregnant, David arranged for her husband to be killed in battle and married her. Then he went on with his life for about a year, as if nothing had happened, until Nathan walked in.

Psalm 51 is what came out of him. The heading says so: "When the prophet Nathan came to him after David had committed adultery with Bathsheba."

Look at how he prays. No excuses. No "she was bathing where I could see her." He says, "Against you, you only, have I sinned." That sounds odd, since he'd obviously sinned against Bathsheba and her husband. But he's understood something. Every wrong we do to a person is first a wrong against the God who made them.

Then he asks for something only God can do. "Create in me a pure heart, O God." That word "create" is the one from the first verse of Genesis, "In the beginning God created." In the whole Old Testament it's only ever used with God as the subject. People make things. Only God creates from nothing. David isn't asking for a cleanup. He's asking for a new heart, because he knows the old one can't be repaired.

That's what confession is. Not feeling bad. Telling the truth about what you did, and asking for a heart you can't make yourself.`,
        marks: [{ verse: 4, phrase: 'Against you', note: 'Every wrong done to a person is first a wrong against the God who made them' }, { verse: 10, phrase: 'Create', note: 'The Genesis word. Only God is ever its subject. A cleanup won’t do' }],
        readings: [{ bookId: '2+samuel', bookName: '2 Samuel', chapter: 12, verseStart: 1, verseEnd: 7, note: 'Nathan walks into the palace', marks: [{ verse: 7, phrase: 'man', note: 'A year of silence ends here. The psalm is what came out' }] }],
      },
      {
        theme: 'You Can Ask and Surrender',
        hook: 'What the garden\'s name meant, and why the night lived up to it',
        bookId: 'mark', bookName: 'Mark', chapter: 14, verseStart: 32, verseEnd: 42,
        explanation: `Some people think surrender means you stop wanting things. If you really trusted God, you'd stop asking him to change the situation and just accept it. Strong faith, on this view, is quiet faith.

Jesus didn't pray like that. The night before he died he went to a grove of olive trees called Gethsemane, which means "oil press," and the name fit. Mark records the prayer. "Abba, Father, everything is possible for you. Take this cup from me. Yet not what I will, but what you will."

Notice two things he does that most of us think we're not allowed to do. First, he asks for what he wants. Bluntly. Take this cup. He knew why he'd come. He'd told his disciples three times he was going to be killed. He still asked to be spared. Luke says he was in such anguish that his sweat fell like drops of blood. This wasn't serene. He begged.

Second, he asked more than once. Mark says he went back and prayed the same words a second time and a third. Persistence wasn't a lack of faith. It's what faith looked like in that garden.

And then, each time, the other half: "Not what I will, but what you will." He handed the outcome back. He didn't water down the request to make it sound more spiritual. He made the full request and then trusted the Father with the answer.

That's the pattern. Ask for what you actually want, in plain words. Then let go of the result. Both, in the same prayer, as many times as it takes.

The answer that night was no. The cup didn't pass. Three days later the whole world found out why.`,
        marks: [{ verse: 36, phrase: 'cup', note: 'He asks bluntly for what he wants. That is allowed' }, { verse: 36, phrase: 'your will|what you will', note: 'The other half. Both, in the same prayer, three times over' }],
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 22, verseStart: 41, verseEnd: 44, note: 'Luke’s extra detail about that night', marks: [{ verse: 44, phrase: 'blood', note: 'Not a serene prayer. He begged' }] }],
      },
      {
        theme: 'Prayer Changes What We Notice',
        hook: 'Who the emperor was when Paul said to pray for the emperor',
        bookId: '1+timothy', bookName: '1 Timothy', chapter: 2, verseStart: 1, verseEnd: 6,
        explanation: `Your prayers are probably too small. Not too short. Too small. They cover you, your family, your health, your job, and they stop at the edge of your own life.

Paul tells Timothy that prayers should be made "for all people," and then he gets specific: "for kings and all those in authority."

It's worth knowing who the king was. When Paul wrote this letter, the emperor in Rome was Nero. Nero had murdered his own mother. Within a few years he'd blame Christians for a fire in Rome and have them burned alive as garden torches. Paul himself would be executed on Nero's orders.

Pray for that man, Paul says. Not against him. For him.

Praying for someone doesn't mean approving of them. It means wanting their good, asking God to give them wisdom and hold back the harm they do, treating them as a human being God cares about. And Paul explains why that's even possible: "There is one God and one mediator between God and mankind, the man Christ Jesus." A mediator stands between two parties and brings them together. You don't have the power to change Nero. You have access to the one who does, and so does Nero, whether he knows it yet or not.

Prayer is supposed to do something to the person praying. It pushes the circle outward, past the people whose wellbeing affects yours, all the way to the person who might one day sign your death warrant.

So today, think of the person least likely to make your prayer list. A politician you can't stand. A boss. The neighbor who keeps parking across your driveway. Ask God for one concrete good thing for them. It won't make that relationship easy. It'll make it harder to see them as just an obstacle.`,
      marks: [{ verse: 2, phrase: 'kings', note: 'The king was Nero, who would later have Paul executed' }, { verse: 5, phrase: 'mediator', note: 'You can’t change Nero. You have access to the one who can' }],
      },
      {
        theme: 'Keep the Conversation Going',
        hook: 'What a persistent cough has to do with how Paul says to pray',
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 14, verseEnd: 24,
        explanation: `Pick one ordinary moment in your day. Boiling the kettle. The red light on the way to work. Brushing your teeth. Attach one sentence to God to it, and let it come back every day this week.

That's the practical version of something Paul wrote to one of the very first churches. This is one of the oldest documents in the New Testament, written about twenty years after the resurrection, to a church in Thessalonica he'd planted and then been forced to leave in a hurry. They were brand new believers, under pressure, without their teacher. So he gave them a handful of short instructions, and three of them go together.

"Rejoice always, pray continually, give thanks in all circumstances; for this is God's will for you in Christ Jesus."

"Continually" is the word to look at. In everyday speech back then it was used for a persistent cough. Not something that never stops, but something that keeps coming back. That's the picture. Prayer that runs through an ordinary day like a conversation you keep returning to. A quick thank you when something goes right. A quick help when it doesn't. It doesn't need a quiet room. It needs a habit of turning.

Look at the third instruction carefully. Give thanks in all circumstances. Not for all circumstances. Paul isn't asking anyone to be grateful for cancer or a layoff. He's saying that in every situation there's still something to thank God for, and finding it changes how you carry the rest.

And then a phrase people spend years hunting for: "this is God's will for you." Everybody wants to know what God wants them to do with their life. Here's part of the answer, available today, at the kettle.`,
      marks: [{ verse: 17, phrase: 'praying|pray continually', note: 'The word was used for a persistent cough. Not constant, but it keeps coming back' }, { verse: 18, phrase: 'all circumstances', note: 'In all circumstances. Not for them' }],
      },
    ],
  },
  {
    key: 'gods-love',
    title: 'Loved Before You Achieve',
    subtitle: 'Explore grace, belonging, and the freedom to stop earning your place with God.',
    blurb: 'For the part of you that feels not enough.',
    icon: 'heart-outline',
    days: [
      {
        theme: 'Put Down the Scorecard',
        hook: 'The word Paul chose for where you start with God, and it isn\'t sick',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 2, verseStart: 1, verseEnd: 10,
        explanation: `Imagine ending every day with a performance review. Helped a colleague: plus two. Snapped at your kid: minus five. Remembered to pray: maybe back in credit. Now imagine the reviewer is God, and the question every night is whether you've done enough to be loved. Nobody could live like that, and a lot of us try.

Paul opens this passage by tearing up the scorecard, and he does it with a word most of us would never pick for ourselves. "You were dead."

Not sick. Not struggling. Dead. It's deliberate, because dead people can't improve. They can't try harder. They can't earn anything. There's no review to pass.

Then two words that changed history: "But God." "Because of his great love for us, God, who is rich in mercy, made us alive with Christ even when we were dead in transgressions." Dead people don't raise themselves. Someone else has to do it.

So Paul just says it. "It is by grace you have been saved, through faith, and this is not from yourselves, it is the gift of God, not by works, so that no one can boast." You don't pay for gifts. If you paid, it'd be a purchase.

But watch what comes next, because this is where people get confused. "We are God's handiwork, created in Christ Jesus to do good works." The word translated "handiwork" is where we get the word poem. You're something God wrote. And good works are what a poem does once it exists. They aren't the entrance fee. They're the point.

A scorecard says: do good, then you'll be loved. Paul says: you're loved, you've been made alive, and now you get to do good. There was nothing on the card when he loved you.`,
      marks: [{ verse: 1, phrase: 'dead', note: 'Not sick, not struggling. Dead people can’t earn anything' }, { verse: 4, phrase: 'But God|But because of his great love', note: 'Two words that changed history' }, { verse: 8, phrase: 'gift', note: 'You don’t pay for gifts. If you paid, it would be a purchase' }, { verse: 10, phrase: 'handiwork|masterpiece', note: 'This word gives us poem. You are something God made, and good works are what it is for' }],
      },
      {
        theme: 'Come Out of Hiding',
        hook: 'Why an old man ran when no old man in that world ever ran',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24,
        explanation: `The old man ran.

Understand how strange that was. Older men in the ancient Middle East didn't run. Ever. It was undignified. You'd have to hitch up your robe and show your legs in front of the whole village. But this father had been watching the road, and when he saw his son, he didn't care about dignity. "While he was still a long way off, his father saw him and was filled with compassion for him; he ran to his son."

Here's what led up to it. The younger son had asked for his inheritance early, which in that culture was like saying "I wish you were dead." Shockingly, the father handed it over. The boy left, blew all of it, and ended up feeding pigs, the most unclean animal a Jewish boy could touch. He decided to go home, and he wrote himself a speech. He'd ask to be hired help. He assumed being a son was over.

The son starts his speech, and the father talks right over him. He never gets to the part about being a servant. "Quick! Bring the best robe and put it on him. Put a ring on his finger and sandals on his feet." The robe was honor. The ring was the family seal, authority to act in the father's name. Sandals were what sons wore. Servants went barefoot. Before the boy could finish apologizing, he'd been fully reinstated.

Jesus told this story to religious leaders who were upset that he ate with sinners. It's aimed at them, and at anyone who thinks God is waiting with his arms folded.

If you've been rehearsing a speech about why you don't deserve to come back, you can stop. He's not going to let you finish it either.`,
        marks: [{ verse: 20, phrase: 'ran', note: 'Old men in that world did not run. It was undignified. He did' }, { verse: 22, phrase: 'robe', note: 'Robe, ring, sandals: honor, authority, sonship. Servants went barefoot' }],
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 1, verseEnd: 3, note: 'Who Jesus was telling this story to', marks: [{ verse: 2, phrase: 'eating|eats with them', note: 'The story was told to these grumblers. They are the older brother' }] }],
      },
      {
        theme: 'When Someone Else Gets Grace',
        hook: 'The half of the story everyone stops reading before',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 25, verseEnd: 32,
        explanation: `Have you ever been annoyed that someone else got grace?

Not in theory. In practice. Someone who did less, behaved worse, showed up later, and got the welcome, the attention, the fresh start, while your years of doing the right thing went unnoticed.

Most people stop reading this story when the party starts. Jesus didn't. There's a second son, and he's the one the story was told for.

The older brother has been out working in the field. He comes home to music and dancing, finds out why, and refuses to go in. Listen to how he talks to his dad: "All these years I've been slaving for you and never disobeyed your orders. Yet you never gave me even a young goat." Slaving. He's lived in his father's house his whole life and thought of it as a job. And he can't even say "my brother." He says "this son of yours."

Now watch the father. He "went out and pleaded with him." That's the second time in this story the father goes outside to a son. He ran to the younger one. He walks out to the older one. Both of them were lost. One in a far country, one in the field next door.

And the father's answer is so tender: "My son, you are always with me, and everything I have is yours." The older brother had spent years earning what was already his.

Jesus was telling this to the Pharisees, the older brothers of Israel, who were furious that tax collectors were getting a welcome. And he ends the story without saying what the older brother did. It just stops, with the father outside pleading and the music playing. The Pharisees were supposed to finish it.

So are you. The father's outside. Everything he has is yours. Will you come in?`,
      marks: [{ verse: 29, phrase: 'years', note: 'A son who thinks of his father’s house as a job' }, { verse: 30, phrase: 'this son of yours', note: 'He can’t bring himself to say my brother' }, { verse: 31, phrase: 'everything I have is yours', note: 'He’d spent years earning what was already his' }],
      },
      {
        theme: 'You Are Allowed to Belong',
        hook: 'Why Paul reached for a Roman legal word to describe belonging to God',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 14, verseEnd: 17,
        explanation: `A lot of people follow God as a guest. Grateful to be let in, careful not to make a mess, quietly watching for the moment they've overstayed. It feels humble. Paul says it's the one thing that doesn't belong in the house.

He reaches for a legal word: adoption. In the Roman world adoption was serious business. The moment it went through, the old debts were cancelled, the old identity was gone, and the new son had every legal right of a child born into the family, inheritance included. Wealthy Romans adopted grown men to secure an heir. Several emperors were adopted.

That's Paul's picture. "The Spirit you received does not make you slaves, so that you live in fear again; rather, the Spirit you received brought about your adoption to sonship."

Slaves and children can live in the same house and do some of the same chores. The difference is inside. A slave works to keep his place. A child already has one. A slave hides his mistakes. A child says, "I broke it." Paul says the Spirit's whole job is to make that difference real in you, so that when you pray, the word that comes out isn't "Master" but "Abba, Father."

Then the payoff: "if we are children, then we are heirs, heirs of God and co-heirs with Christ." Whatever belongs to Jesus belongs to you, by adoption, with the papers signed.

Next time you pray, start by saying "Father" and let it sit for a second. Then ask for what you need the way a kid asks. Not because you earned it. Because it's yours.`,
      marks: [{ verse: 15, phrase: 'slaves', note: 'In Rome an adopted son had every right of one born into the family. That’s the picture' }, { verse: 17, phrase: 'heirs', note: 'Whatever belongs to Jesus belongs to you, with the papers signed' }],
      },
      {
        theme: 'Correction Is Not Rejection',
        hook: 'What the word for discipline meant to the people who first read it',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 12, verseStart: 5, verseEnd: 11,
        explanation: `Think about the best coach or teacher you ever had. The one who actually made you better. Chances are they were also the one who corrected you the most. Not because they didn't like you. Because they thought you could improve, and they weren't willing to let you stay where you were.

That's the picture behind a line that makes a lot of people flinch. "The Lord disciplines the one he loves." If you grew up with harsh discipline, you'll hear punishment in that. The writer of Hebrews means something else.

The word he uses is the word for raising a child, the whole process of bringing someone up into an adult. Correction is part of it, but the point of it is growth. The first readers heard "the Lord trains the one he loves." Later in the passage he uses another word: those who have been "trained by it." That one is the root of the word gymnasium. It's what athletes do. Nobody enjoys it, and everyone who's serious signs up for it.

He says as much: "God is treating you as his children. For what children are not disciplined by their father?" A coach who never corrects you has stopped believing you can get better.

And he's honest about how it feels. "No discipline seems pleasant at the time, but painful." No spin. Then: "Later on, however, it produces a harvest of righteousness and peace." A harvest. Something that grows slowly and feeds you for a long time.

So correction isn't evidence that God has changed his mind about you. It's evidence that he hasn't. He only trains his own. If there's something you've been defensive about, a habit a friend named, a passage that keeps poking you, that's not rejection. That's the coach who thinks you've got more in you.`,
        marks: [{ verse: 6, phrase: 'disciplines', note: 'The word means raising a child. Correction included, always with a goal' }, { verse: 11, phrase: 'harvest', note: 'Something that grows slowly and feeds you for years' }],
        readings: [{ bookId: 'proverbs', bookName: 'Proverbs', chapter: 3, verseStart: 11, verseEnd: 12, note: 'The proverb Hebrews is quoting', marks: [{ verse: 12, phrase: 'delights', note: 'Correction as proof of delight. That is the proverb Hebrews leans on' }] }],
      },
      {
        theme: 'Love Becomes Something We Do',
        hook: 'The one sentence an old apostle repeated when he had nothing left to say',
        bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 7, verseEnd: 12,
        explanation: `Near the end of his life, John had to be carried into church. He was the last of the twelve disciples still alive, a very old man, and there's an ancient story that once he was set down in front of the congregation, he'd say only one thing: "Little children, love one another." When people asked why he never said anything else, he told them it was the Lord's command, and if they did it, that was enough.

That's the man who wrote "God is love." The sentence shows up exactly twice in the Bible, both times in this letter. John had leaned against Jesus at the last supper, stood at the cross when the others ran, and had sixty years to think about what he'd seen. This is what he landed on.

But look at how he anchors it, so it doesn't float off into sentiment. "This is how God showed his love among us: He sent his one and only Son into the world that we might live through him." Love isn't first a feeling God has. It's something he did, at a cost. And then the order everything else depends on: "not that we loved God, but that he loved us." He went first.

Then John says something very practical. "No one has ever seen God; but if we love one another, God lives in us." Nobody can see God. What they can see is you. The way you treat the person across the table is the closest thing to God's face most people will ever get.

So do what the old man said. Pick one relationship today. Remember one specific way you've been loved. Then do one small, concrete thing in that relationship that looks like it.`,
        marks: [{ verse: 8, phrase: 'God is love', note: 'Said twice in the Bible, both times by the old man who leaned on Jesus at supper' }, { verse: 10, phrase: 'not that we loved God', note: 'He went first. Everything else depends on that order' }, { verse: 12, phrase: 'No one has ever seen God', note: 'What people can see is you' }],
        readings: [{ bookId: 'john', bookName: 'John', chapter: 13, verseStart: 34, verseEnd: 35, note: 'The command John never stopped repeating', marks: [{ verse: 34, phrase: 'new commandment|new command', note: 'The sentence John kept repeating when he was too old to say more' }] }],
      },
      {
        theme: 'Loved on an Ordinary Tuesday',
        hook: 'The one thing Paul left off his list of what can\'t separate you',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39,
        explanation: `Your feelings are not on the list.

That's the most useful thing in this passage for an ordinary week, the kind where you don't feel close to God and start to wonder whether the closeness was ever real.

Paul ends the greatest chapter he ever wrote with a courtroom. "If God is for us, who can be against us? Who will bring any charge against those whom God has chosen? It is God who justifies." He's picturing every accusation that could ever be made against you and pointing out that the judge has already ruled, and Jesus is standing next to you as your lawyer.

Then the question that matters on a flat Tuesday: "Who shall separate us from the love of Christ?" And he answers with a list, not a feeling. "Trouble or hardship or persecution or famine or nakedness or danger or sword." He wasn't guessing. Paul had been through every item on that list. He was writing to Christians in Rome who, within ten years, would face all of them under Nero.

Then the most confident sentence in the New Testament. "I am convinced that neither death nor life, neither angels nor demons, neither the present nor the future, nor any powers, neither height nor depth, nor anything else in all creation, will be able to separate us from the love of God that is in Christ Jesus our Lord."

Read the list again. Death and life. Present and future. Anything in creation. There's no gap for a dull day to slip through. And notice what's not on it: how you feel. The love is anchored in what God did, "he who did not spare his own Son," not in whether you sense it this morning.

So when the closeness fades, and it will, you haven't lost anything. Keep this sentence where you'll see it, and read it on the days you need it.

"Nothing else in all creation will be able to separate us from the love of God."`,
      marks: [{ verse: 31, phrase: 'for us', note: 'A courtroom. The judge has ruled and your advocate is standing beside you' }, { verse: 35, phrase: 'danger', note: 'Paul had faced every item on this list' }, { verse: 38, phrase: 'convinced', note: 'Read what isn’t on the list: how you feel' }],
      },
    ],
  },
  {
    key: 'start-at-beginning',
    title: 'The Story You Belong In',
    subtitle: 'Follow the Bible’s big story and discover what it says about God, you, and the world.',
    blurb: 'Understand how the Bible fits together.',
    icon: 'book-outline',
    days: [
      {
        theme: 'Worth Is Where We Begin',
        hook: 'Why Babylon\'s creation story made humans, and why Genesis disagrees',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31,
        explanation: `Every ancient empire had a story about where people came from, and in most of them, humans were an afterthought. In the Babylonian version, people were made from the blood of a defeated god so the other gods wouldn't have to do their own chores. Humans were servants. You existed to carry the load.

A lot of us still live inside a version of that story. Be useful, be impressive, be easy to like, or you don't count.

Genesis was written to say the opposite, on purpose. "Let us make mankind in our image, in our likeness." Then: "So God created mankind in his own image, in the image of God he created them; male and female he created them."

That phrase, the image of God, meant something specific to the first people who read it. A king couldn't be everywhere in his empire, so he'd set up statues of himself in far provinces. The statue was called the king's image. It said: this land is his, and he's represented here. And only the king was ever called the image of a god. One man, at the very top.

Genesis takes that title and hands it to everybody. The farmer. The slave. The woman. The child not born yet. Every human being is a living statue of the King, placed in his world to represent him and look after it. That's the most democratic sentence written in the ancient world.

And when God looked at all of it with people in it, the verdict went up a notch. Six times he'd said "good." Now: "It was very good."

That's where the Bible starts you. Not with what you've done. With what you are. Today, look at the person you find hardest to respect, or at yourself in the mirror, and see the statue.`,
      marks: [{ verse: 26, phrase: 'image', note: 'Kings put statues of themselves in far provinces. Genesis calls every person one' }, { verse: 31, phrase: 'very good', note: 'Six times he said good. With people in it, very good' }],
      },
      {
        theme: 'Why We Hide',
        hook: 'Why the first thing God ever asks a person is a question he knew the answer to',
        bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13,
        explanation: `Think about the small moves you make right after you've done something wrong. You leave out a detail. You mention what the other person did first. You stay busy so there's no time to talk about it. Hiding almost never involves an actual hiding place.

It started early. The serpent doesn't tell Eve to disobey. He asks a question. "Did God really say, 'You must not eat from any tree in the garden'?" That's not what God said. God had given them every tree but one. The serpent twists a generous command into a stingy one, and gets Eve thinking of God as someone holding out on her. Then the real lie: "You will not certainly die. For God knows that when you eat from it your eyes will be opened, and you will be like God." In other words, God isn't good. You'd be better off deciding for yourself.

That's the root of it. Before anyone eats anything, trust has broken. Sin in the Bible isn't first about breaking a rule. It's deciding God can't be trusted with your life and taking it into your own hands.

Look at what happens next. They hide. They sew fig leaves. When God shows up, the man blames the woman, the woman blames the serpent, and nobody says "I did it."

Now look at God. The first question he asks in the whole Bible is "Where are you?" He knew. The question was for them, an invitation to come out. And at the end of the chapter, before he sends them away, he makes them clothes. Better ones than fig leaves.

That's the whole Bible in one chapter. People hide. God comes looking, asks where they are, and covers them. So where are you hiding today?`,
        marks: [{ verse: 1, phrase: 'Did God really say', note: 'Trust breaks before anyone eats anything' }, { verse: 9, phrase: 'Where are you', note: 'The first question God asks in the Bible. He knew. It was an invitation out' }, { verse: 12, phrase: 'the woman', note: 'Hiding, then blaming. The oldest pattern there is' }],
        readings: [{ bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 20, verseEnd: 24, note: 'How the chapter ends, clothes included', marks: [{ verse: 21, phrase: 'animal skins|garments of skin', note: 'Before he sends them out, he dresses them. Better than fig leaves' }] }],
      },
      {
        theme: 'Blessed for Someone Else',
        hook: 'Why God chose a childless man of seventy-five to fix the whole world',
        bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9,
        explanation: `He was seventy-five years old, living in a prosperous city in what's now Iraq, and his wife couldn't have children. In that world, that meant his name would die with him. And God told him to leave.

"Go from your country, your people and your father's household to the land I will show you." Not even a destination. Just go, and I'll show you.

By this point in Genesis the world has gone badly wrong. Murder, a flood, a tower built out of pride. And God's answer to all of it is to talk to one old man with no kids.

Then the promises, and the last one is the hinge the rest of the Bible turns on. "All peoples on earth will be blessed through you."

Read that slowly. God is starting with one family, but the goal was never one family. Through Abram, everybody. The New Testament actually calls this sentence "the gospel in advance." The whole plan, from here to Jesus to you, is folded up inside it. God blessed one man so the blessing would keep moving.

What did Abram do? "So Abram went, as the Lord had told him." No proof, no map, no children. He packed up seventy-five years of life on the strength of a voice and a promise. The book of Hebrews says he "did not know where he was going." He went anyway.

That's what faith is in the Bible. Not believing hard enough. Trusting someone enough to act on what he said.

It's also what blessing is for. Whatever God has given you, money, a skill, a spare room, a free afternoon, was never meant to stop with you. Who is it supposed to reach next?`,
        marks: [{ verse: 1, phrase: 'country', note: 'Seventy-five, no children, and no destination named' }, { verse: 3, phrase: 'earth', note: 'The hinge of the whole Bible. One family, so that everyone gets blessed' }, { verse: 4, phrase: 'So Abram', note: 'No proof, no map. He went' }],
        readings: [{ bookId: 'galatians', bookName: 'Galatians', chapter: 3, verseStart: 6, verseEnd: 9, note: 'Why Paul called this promise the gospel in advance', marks: [{ verse: 8, phrase: 'Abraham', note: 'Paul says this promise was the good news, announced early' }] }, { bookId: 'hebrews', bookName: 'Hebrews', chapter: 11, verseStart: 8, verseEnd: 10, note: 'A man who left without knowing where he was going', marks: [{ verse: 8, phrase: 'without knowing where he was going|did not know where he was going', note: 'That is the Bible’s definition of faith: acting on what he said' }] }],
      },
      {
        theme: 'Rescue Comes Before the Rules',
        hook: 'What the Ten Commandments start with, and why it isn\'t a commandment',
        bookId: 'exodus', bookName: 'Exodus', chapter: 20, verseStart: 1, verseEnd: 17,
        explanation: `How do the Ten Commandments start?

Most people would say "You shall have no other gods." Almost nobody knows what comes before that, and it changes everything. The list doesn't start with a rule. It starts with this: "I am the Lord your God, who brought you out of Egypt, out of the land of slavery."

That's verse two, and Jewish tradition counts it as the first of the ten. Before God says "You shall not," he says "I already did." The rescue is finished. The sea has already parted. The people standing at the foot of that mountain were slaves six weeks ago and are free now, and not one of them earned it. Only then does God tell them how to live.

The order is the whole point. In every other religion of the ancient world, you obeyed the gods hoping they might help you. Here, God helps first and asks for obedience as a response. Rescue, then rules. Never rules, then rescue. And that order never changes, all the way to Jesus, who saves first and then says "follow me."

Look at the commands themselves with that in mind. Most of them are fences around something precious. Don't murder: a life. Don't commit adultery: a marriage. Don't steal: someone's work. Don't bear false witness: the truth about your neighbor. Even the Sabbath is a fence around rest, given to people who hadn't had a day off in four hundred years.

So the question to bring to any command isn't "how religious does this make me?" It's "whose good does this protect?" Read the list again with that question. Which one stops looking like a test and starts looking like a gift?`,
      marks: [{ verse: 2, phrase: 'Egypt', note: 'Before any rule, the rescue. Jewish tradition counts this as the first of the ten' }, { verse: 8, phrase: 'Sabbath', note: 'A day off, for people who hadn’t had one in four hundred years' }, { verse: 13, phrase: 'murder', note: 'Each command is a fence around something precious. This one, a life' }],
      },
      {
        theme: 'Faith Has Neighbors',
        hook: 'Why God called his own city Sodom while its temple was full',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 1, verseStart: 10, verseEnd: 20,
        explanation: `It's possible to be very religious and have God want nothing to do with it.

Isaiah opens his book by calling Jerusalem two names its people never wanted to hear. "Hear the word of the Lord, you rulers of Sodom; listen to the instruction of our God, you people of Gomorrah!"

These were religious people. The temple was packed. Sacrifices were offered every day, festivals were kept, prayers were said. And God says he can't stand it. "I have more than enough of burnt offerings." "Stop bringing meaningless offerings!" "When you spread out your hands in prayer, I hide my eyes from you."

Why? He tells them. "Your hands are full of blood." While the worship went on, the poor were being crushed, orphans ignored, widows cheated. The same hands lifted in prayer had been used to take from people who couldn't fight back. Worship offered by people who ignore their neighbors isn't worship at all. It's noise.

Then the instruction, six verbs in a row: "Learn to do right; seek justice. Defend the oppressed. Take up the cause of the fatherless; plead the case of the widow." That's what God wanted instead of more sacrifices. Not less religion. Religion that reached the people at the bottom.

And then one of the most beautiful lines in the Bible, offered to the very people he's just called Sodom: "Though your sins are like scarlet, they shall be as white as snow." Forgiveness is still on the table. It just comes with a changed life attached.

So ask the question Isaiah's readers didn't want to ask. Is there someone your faith hasn't reached yet? Someone you're ignoring, an arrangement you know isn't fair? Go there this week. According to Isaiah, that's where worship actually happens.`,
      marks: [{ verse: 10, phrase: 'Sodom', note: 'He is talking to Jerusalem. The temple was full' }, { verse: 13, phrase: 'meaningless', note: 'Religion that ignored the poor was noise to him. Not less religion, real religion' }, { verse: 17, phrase: 'justice', note: 'What he wanted instead of more sacrifices' }, { verse: 18, phrase: 'scarlet', note: 'Offered to the very people he has just called Sodom' }],
      },
      {
        theme: 'More Than Trying Harder',
        hook: 'What God promised when knowing better hadn\'t changed anyone',
        bookId: 'ezekiel', bookName: 'Ezekiel', chapter: 36, verseStart: 22, verseEnd: 28,
        explanation: `You've made the promise before. This time you'll be patient. This time you'll tell the truth. This time you'll stop. And you meant it every time, and knowing what was right somehow wasn't enough to do it.

Israel knew that feeling as a nation. They had the law, the best instructions any people ever received, and they'd broken every one of them. By the time Ezekiel was writing, they were in exile because of it. Ezekiel himself was a priest who never got to serve in the temple. He was deported to Babylon in his twenties and spent his life prophesying to fellow exiles beside an irrigation canal, hundreds of miles from home. Then the temple burned. Everything he'd trained for was gone.

From that place he delivered one of the most hopeful promises in the Old Testament. "I will give you a new heart and put a new spirit in you; I will remove from you your heart of stone and give you a heart of flesh."

Notice what the problem was. Not a lack of information. A heart of stone can't be talked into feeling. It has to be replaced.

Notice too what God says just before the promise: "It is not for your sake, people of Israel, that I am going to do these things." He isn't doing it because they earned it. He's doing it because of who he is.

Then the part Israel couldn't understand yet. "I will put my Spirit in you and move you to follow my decrees." God himself, inside a person, doing from the inside what the rules never could from the outside. Six hundred years later, Jesus told a religious teacher named Nicodemus he needed to be "born of water and the Spirit." Nicodemus knew Ezekiel. He should've known exactly which promise Jesus meant.

If there's a pattern no amount of trying has fixed, you've reached the end of what willpower can do. That's where this promise starts.`,
        marks: [{ verse: 22, phrase: 'holy name', note: 'He isn’t doing it because they earned it. Because of who he is' }, { verse: 26, phrase: 'new heart', note: 'Knowing better hadn’t changed anyone. A stone heart gets replaced, not lectured' }, { verse: 27, phrase: 'my Spirit', note: 'God inside a person, doing what the rules never could from outside' }],
        readings: [{ bookId: 'john', bookName: 'John', chapter: 3, verseStart: 1, verseEnd: 8, note: 'Nicodemus comes to Jesus at night', marks: [{ verse: 5, phrase: 'water and the Spirit', note: 'Nicodemus knew Ezekiel. He should have recognized the promise' }] }],
      },
      {
        theme: 'God Comes Near',
        hook: 'What one word in John means about where God decided to live',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 18,
        explanation: `There's a difference between someone sending you advice and someone showing up at your door. Advice can be good. But when things are really bad, what you want is for the person to come.

That's the claim John makes at the start of his Gospel, and one line in it would've stopped a Jewish reader cold. "In the beginning was the Word, and the Word was with God, and the Word was God." And then: "The Word became flesh and made his dwelling among us."

"Made his dwelling" is a single word in the original, and it literally means "pitched his tent." That's not a random picture. For forty years in the desert, God's presence had lived in a tent, the tabernacle, right in the middle of Israel's camp. It was the holiest thing they had. John is saying that tent was a preview. God has pitched his tent again, and this time the tent is a human body.

Then he describes what people saw when they looked at it: "full of grace and truth." That's a quotation too. When Moses asked to see God's glory on Mount Sinai, God passed by and described himself as "abounding in love and faithfulness." Same two words. Whatever Moses glimpsed from behind a rock, the disciples had dinner with.

He closes with the verse that answers the question this plan has been circling. "No one has ever seen God, but the one and only Son, who is himself God and is in closest relationship with the Father, has made him known."

The whole story so far has been God coming closer. A garden, a promise to Abraham, a rescue from Egypt, a law, the prophets. Now he comes all the way. Not more advice. A person at the door.`,
        marks: [{ verse: 1, phrase: 'the Word', note: 'To a Jewish reader, calling anyone God was unthinkable. John does it in line one' }, { verse: 14, phrase: 'among us', note: 'One word: he pitched his tent. Like the tabernacle in the desert, now a body' }, { verse: 18, phrase: 'No one has ever seen God', note: 'Until now. The whole story has been him coming closer' }],
        readings: [{ bookId: 'exodus', bookName: 'Exodus', chapter: 34, verseStart: 5, verseEnd: 7, note: 'The words about God that John is echoing', marks: [{ verse: 6, phrase: 'faithfulness', note: 'The two words John reuses about Jesus: grace and truth' }] }],
      },
      {
        theme: 'A New Beginning Is Possible',
        hook: 'How the man who helped kill Stephen came to write about new creation',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 5, verseStart: 14, verseEnd: 21,
        explanation: `What's the label you've been carrying?

The unreliable one. The angry one. The one who failed. The one who always ends up back where they started. Most of us have a name like that, given by someone else or by ourselves, and after a while we start to believe it's the only true thing about us.

Paul had a label that should have stuck. He'd hunted Christians, dragged them out of their homes, and watched a man named Stephen die under a pile of stones with approval. Persecutor.

And this is the man who wrote: "If anyone is in Christ, the new creation has come: The old has gone, the new is here!"

That phrase "new creation" is a deliberate echo of Genesis. Paul isn't saying you get a fresh start, like turning a page. He's saying the same God who made the world out of nothing does it again, inside a person. Something exists now that didn't exist before.

Then he explains how, in the most compressed sentence he ever wrote: "God made him who had no sin to be sin for us, so that in him we might become the righteousness of God." A trade. Jesus took what was ours. We were handed what was his. Christians have called it the great exchange for two thousand years, and Paul lived on the receiving end of it.

Look at what the new creation is for. "We are therefore Christ's ambassadors." An ambassador is someone who's been taken in by a country and sent out to speak for it. The rescued become the ones who carry the news.

A new beginning doesn't erase what happened. Paul never pretended otherwise. He brought it up in his letters. But the old label had lost its authority to say what came next. Hold yours next to this sentence. The old has gone. Paul is the proof.`,
        marks: [{ verse: 17, phrase: 'new', note: 'The Genesis word again. Something exists now that didn’t before' }, { verse: 20, phrase: 'ambassadors', note: 'Taken in by a country and sent out to speak for it' }, { verse: 21, phrase: 'sin', note: 'The great exchange. He took ours, we were handed his' }],
        readings: [{ bookId: 'acts', bookName: 'Acts', chapter: 8, verseStart: 1, verseEnd: 3, note: 'Paul before the road', marks: [{ verse: 3, phrase: 'women', note: 'The man who wrote about new creation, before the road' }] }],
      },
      {
        theme: 'Nobody Learns This Alone',
        hook: 'What three thousand new believers did without a single building',
        bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 42, verseEnd: 47,
        explanation: `You can't do half of this alone.

You can learn a lot by yourself. You can read, pray, think. But you can't practice patience by yourself. You can't be forgiven by someone by yourself. You can't be brought a meal when you're sick by yourself. Half of following Jesus needs other people in the room.

That's why the Bible's story goes where it goes. Acts 2 describes the first week of the church, and the numbers are wild. On one day, three thousand people became believers. A few weeks earlier there'd been about a hundred and twenty. Nobody had a plan for this.

Here's what they did. "They devoted themselves to the apostles' teaching and to fellowship, to the breaking of bread and to prayer."

Four things. Learning. Being together. Eating. Praying. That's the entire list. There were no church buildings. For roughly the next two hundred years there wouldn't be a single building anywhere in the world built as a church. They met in homes. Luke says so: "They broke bread in their homes and ate together with glad and sincere hearts." The first church was mostly dinner.

Look at what it produced. People sold property so nobody in the group went without. Outsiders liked them: they "enjoyed the favor of all the people." And "the Lord added to their number daily those who were being saved." There was no strategy. The way they lived with each other was the message.

This is where the story takes everyone who receives Jesus. Not into a private self-improvement project. Into a family, with a table.

If you're not part of a church, find one that takes Jesus and the Bible seriously and treats people kindly. Go once. Eat with them. That's how it started.`,
      marks: [{ verse: 42, phrase: 'devoted', note: 'Four things: learning, together, eating, praying. That’s the entire list' }, { verse: 46, phrase: 'homes', note: 'No church building anywhere for about two hundred years. Mostly dinner' }, { verse: 47, phrase: 'added', note: 'No campaign in sight. Their shared life was what people saw, and they kept joining' }],
      },
      {
        theme: 'The Ending Changes Today',
        hook: 'Why the longest chapter about heaven ends by sending you to work',
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 15, verseStart: 50, verseEnd: 58,
        explanation: `You'd expect the Bible's longest chapter about the afterlife to end by telling you to look forward to heaven. It doesn't. It ends by telling you to go to work.

First Corinthians 15 is fifty-seven verses on the resurrection: what kind of body, when, how, and why it matters. It builds to a trumpet and a taunt: "Where, O death, is your victory? Where, O death, is your sting?"

Then comes verse fifty-eight. "Therefore, my dear brothers and sisters, stand firm. Let nothing move you. Always give yourselves fully to the work of the Lord, because you know that your labor in the Lord is not in vain."

Look at the first word. Therefore. Paul has spent fifty-seven verses on the future, and his conclusion is about Monday morning. Because death loses, your work matters. Because there's a resurrection, the small faithful things you do that nobody notices aren't being poured down a hole.

That's the surprising ending of the whole story you've been walking through. It started with a good creation and a broken trust. God came looking, made promises, rescued a people, sent prophets, then came himself, died, and walked out of the tomb. And the conclusion Paul draws isn't "so wait for heaven." It's "so get to work, because none of it is wasted."

Think about what "not in vain" covers. The patience you showed a difficult relative. The honest report that cost you something. The meal you cooked for someone who never said thanks. The prayer you prayed for years without a visible answer. Paul says every one of those has a future.

The story ends by handing you a job and a promise. Whatever ordinary thing is in front of you today, do it like someone who knows how the story ends.`,
      marks: [{ verse: 55, phrase: 'sting', note: 'A taunt at death, at the end of the longest chapter about the afterlife' }, { verse: 58, phrase: 'brothers', note: 'Fifty-seven verses on heaven, and the conclusion is about Monday morning' }],
      },
    ],
  },
  {
    key: 'living-it-out',
    title: 'Following Jesus on Monday',
    subtitle: 'Let faith shape your words, choices, relationships, and ordinary responsibilities.',
    blurb: 'Small choices. A life that changes.',
    icon: 'footsteps-outline',
    days: [
      {
        theme: 'Do Something with What You Know',
        hook: 'Why Jesus\' own brother didn\'t believe him, and what changed his mind',
        bookId: 'james', bookName: 'James', chapter: 1, verseStart: 19, verseEnd: 27,
        explanation: `He grew up in the same house as Jesus, and while Jesus was alive he didn't believe a word of it.

James was Jesus' brother. John's Gospel says it flat out: "even his own brothers did not believe in him." Then the risen Jesus appeared to James, and everything changed. He became the leader of the church in Jerusalem, and one early historian says he prayed so much his knees got as calloused as a camel's.

So when James writes about the gap between hearing and doing, he's writing as a man who heard Jesus over dinner for years before he did anything about it.

His instruction is blunt: "Do not merely listen to the word, and so deceive yourselves. Do what it says." And he gives a picture his readers would've felt, because their mirrors were polished bronze and not very clear. Someone "who listens to the word but does not do what it says is like someone who looks at his face in a mirror and, after looking at himself, goes away and immediately forgets what he looks like." You looked. You saw something. You did nothing. The looking was wasted.

Then he gets specific, so nobody can hide behind good intentions. "Everyone should be quick to listen, slow to speak and slow to become angry." Look after "orphans and widows in their distress." Watch your tongue. That's what the word looks like when it leaves the page.

You've probably underlined things this year that you never acted on. James isn't asking for a new resolution. He's asking for one. Before you close this, name the one thing you already understand well enough to do today, and do it.`,
        marks: [{ verse: 19, phrase: 'slow to speak', note: 'Written by Jesus’ brother, who didn’t believe in him while Jesus was alive' }, { verse: 22, phrase: 'do what it says', note: 'The whole letter in one line' }, { verse: 23, phrase: 'mirror', note: 'Their mirrors were polished bronze. You looked, saw something, and forgot' }],
        readings: [{ bookId: 'john', bookName: 'John', chapter: 7, verseStart: 2, verseEnd: 5, note: 'James before he believed', marks: [{ verse: 5, phrase: 'brothers', note: 'James is one of these brothers' }] }],
      },
      {
        theme: 'The Person in Front of You',
        hook: 'What happened on the road so dangerous it was called the Way of Blood',
        bookId: 'luke', bookName: 'Luke', chapter: 10, verseStart: 25, verseEnd: 37,
        explanation: `It's always the wrong moment. You're late, or tired, or on your way to something that matters, and there's the person who needs something. And somewhere in your head a quiet voice starts negotiating about whether this one is really your responsibility.

Jesus told a story about that voice. The road from Jerusalem to Jericho drops more than three thousand feet in seventeen miles, through bare rock and blind corners. It was so dangerous it had a nickname: the Way of Blood. Everyone listening knew someone who'd been robbed on it.

A priest passes the wounded man. Then a Levite, a temple worker. Both religious professionals. Both cross to the other side. Then a Samaritan stops.

To feel the shock of that, you need to know Jews and Samaritans had hated each other for centuries. They disputed where God should be worshipped; the Jews had burned the Samaritan temple, and Samaritans had desecrated the Jewish one. A Jew would walk miles out of his way to avoid Samaritan territory. This is the man who kneels down, pours oil and wine on the wounds, puts the victim on his own donkey, and pays the innkeeper two days' wages with a promise to cover the rest.

Then Jesus turns to the lawyer who'd asked "Who is my neighbor?" and asks his own question: "Which of these three do you think was a neighbor to the man?" The lawyer can't even bring himself to say the word Samaritan. He says, "The one who had mercy on him."

The lawyer wanted a definition, a line showing where his obligation stopped. Jesus refused to draw one. He turned "who counts as my neighbor?" into "who will I be a neighbor to?" It's not about the other person's category. It's about your mercy.

There's someone on your road this week. Jesus' last word on it was short. "Go and do likewise."`,
      marks: [{ verse: 30, phrase: 'Jericho', note: 'The road dropped three thousand feet and was nicknamed the Way of Blood' }, { verse: 33, phrase: 'Samaritan', note: 'Jews and Samaritans had hated each other for centuries. This is the shock' }, { verse: 37, phrase: 'mercy', note: 'The lawyer can’t bring himself to say the word Samaritan' }],
      },
      {
        theme: 'Before You Press Send',
        hook: 'The word Paul used for bad speech, and what it was usually used for',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 4, verseStart: 25, verseEnd: 32,
        explanation: `Before you send the next hard message, ask one question: is this building something, or is it rotten? If you honestly can't tell, wait until the sun comes up.

That test comes straight from Paul. He gives a rule about anger that has saved a lot of marriages. "In your anger do not sin: Do not let the sun go down while you are still angry." Notice he doesn't say don't be angry. Anger is allowed. What isn't allowed is letting it sleep over. Deal with it today, because by tomorrow it'll have grown roots.

Then he turns to words, and he picks a vivid one. "Do not let any unwholesome talk come out of your mouths." The word translated "unwholesome" means rotten. It was used for spoiled fish and fruit going bad. Paul's saying some sentences stink, and you can smell them the moment they leave you. The sarcastic comeback. The detail that's true but chosen to wound. The message you drafted three times to make it sharper.

The alternative isn't silence. It's speech with a purpose: "only what is helpful for building others up according to their needs, that it may benefit those who listen." Building up according to their needs. Not what you need to get off your chest. What they need to hear.

Then a line that should stop anyone mid-sentence. "Do not grieve the Holy Spirit of God." Your words can make God sad. Not angry. Grieved. That's the reaction of someone who loves both people in the conversation.

And he ends with the reason any of this is possible: "forgiving each other, just as in Christ God forgave you." You speak gently to people because you were spoken to gently first.`,
      marks: [{ verse: 26, phrase: 'sun', note: 'Anger is allowed. Letting it sleep over isn’t' }, { verse: 29, phrase: 'helpful', note: 'The word for bad talk meant rotten, as in fish. Some sentences stink' }, { verse: 30, phrase: 'Holy Spirit', note: 'Your words can make God sad. Not angry. Grieved' }],
      },
      {
        theme: 'Forgiveness and Trust Take Different Work',
        hook: 'What Paul told people Nero would soon burn alive to do about revenge',
        bookId: 'romans', bookName: 'Romans', chapter: 12, verseStart: 17, verseEnd: 21,
        explanation: `A lot of people think forgiving someone means everything has to go back to the way it was. So they don't forgive, because they can't face going back. Paul never said that, and it helps to see what he actually said.

He wrote this to Christians in Rome. Within ten years Nero would be blaming them for a fire and burning them alive. These are the people he told: "Do not repay anyone evil for evil."

He isn't naive about the cost, and he builds in an honest limit. "If it is possible, as far as it depends on you, live at peace with everyone." As far as it depends on you. Peace takes two, and Paul admits you only control one of them. You're responsible for your side of the wall, not theirs.

Then the reason you can put revenge down: "Leave room for God's wrath, for it is written: 'It is mine to avenge; I will repay,' says the Lord." That isn't a soft line. It's a promise that wrongs will be dealt with, by a judge who sees everything and gets it right. You can stop being the judge because the position is already filled.

Notice what Paul doesn't say. He doesn't say the harm was fine, or that you have to trust the person again, or that you can't go to the authorities. He says you don't get to be the one who pays them back. Forgiveness is releasing the debt. Trust is something a person rebuilds, over time, by being trustworthy. They're different jobs, and only the first one is yours today.

Then the last line, which is the whole Christian life in seven words: "Do not be overcome by evil, but overcome evil with good."

Keep whatever boundary you need. Drop the payback. Let the judge do his job.`,
      marks: [{ verse: 18, phrase: 'everyone', note: 'Peace takes two. Paul admits you control only one of them' }, { verse: 19, phrase: 'revenge', note: 'You can stop being the judge. The position is already filled' }, { verse: 21, phrase: 'good', note: 'The whole Christian life in seven words' }],
      },
      {
        theme: 'Enough to Share',
        hook: 'Why the word for a cheerful giver is where hilarious comes from',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 9, verseStart: 6, verseEnd: 11,
        explanation: `A farmer who keeps all his seed in the barn has a very safe barn and no harvest. Seed only does something when it leaves your hand. Paul builds this whole passage on that picture: "Whoever sows sparingly will also reap sparingly, and whoever sows generously will also reap generously."

He was raising money at the time. The church in Jerusalem was starving, and he was going from city to city collecting for them. In the chapter before this one he mentions the Macedonian churches, who were desperately poor themselves, and says "their extreme poverty welled up in rich generosity." They begged for the chance to give.

Now he writes to Corinth, a wealthy port city, and he doesn't pressure them. He does the opposite. "Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver." The word translated "cheerful" is where we get the word hilarious. God loves a giver who finds it funny how good it feels. That's a long way from the guilt a lot of people attach to giving.

Then he says why you can afford to let the seed go: "God is able to bless you abundantly, so that in all things, at all times, having all that you need, you will abound in every good work." What you have was given so that you could give.

This gets twisted into a promise that giving makes you rich. Read the direction again. You're "enriched in every way so that you can be generous on every occasion." The point of the supply is the next gift, not the giver's comfort.

Most of us are waiting for a day when generosity will feel affordable. It never arrives. Look at what you have today, some money, a skill, a spare hour, decide in your heart what to do with a piece of it, and then enjoy it.`,
        marks: [{ verse: 7, phrase: 'loves', note: 'The word for cheerful is where hilarious comes from. Not guilt' }, { verse: 11, phrase: 'generous', note: 'The point of the supply is the next gift' }],
        readings: [{ bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 8, verseStart: 1, verseEnd: 5, note: 'The poor churches who begged to give', marks: [{ verse: 2, phrase: 'very poor|extreme poverty', note: 'Desperately poor themselves, and they begged for the chance to give' }] }],
      },
      {
        theme: 'Be Honest When Nobody Notices',
        hook: 'Why Jesus said the smallest choices are the real test',
        bookId: 'luke', bookName: 'Luke', chapter: 16, verseStart: 10, verseEnd: 13,
        explanation: `Who are you when nobody's checking?

Not in the big moments. In the small ones. The expense report rounded up. The credit quietly taken. The promise dropped because nobody remembered you made it. Each one feels too small to count, which is exactly why they're the real test.

Jesus talked about money more than almost any other subject. A big share of his stories are about it. And here he says something most of us would rather he hadn't: "Whoever can be trusted with very little can also be trusted with much, and whoever is dishonest with very little will also be dishonest with much."

We assume character gets tested in the big decisions. Jesus says it gets built in the small ones, where nobody's looking, because the person you are with a little is the person you'll be with a lot.

Then he names the competition. "You cannot serve both God and money." The older translations say "mammon" instead of money, and it sounds like what it is: a rival master. Jesus doesn't say money is bad. He says it wants to be served, and it won't share you. "Either you will hate the one and love the other."

That's why the small decisions matter so much. Every one is a vote for which master gets you. Be honest when it costs you a little, and you've told money it's not in charge. Cut the corner, and you've taken its side.

Jesus doesn't promise this will be rewarded in a way anyone sees. Often it costs. He promises something better: you become the kind of person who can be trusted with real things.

There's a small exception you've been making for yourself. You already know what it is. Nobody will notice when you fix it, which is exactly the point.`,
      marks: [{ verse: 10, phrase: 'little', note: 'Character isn’t tested in big moments. It’s built where nobody is checking' }, { verse: 13, phrase: 'money', note: 'Older translations say mammon. A rival master that won’t share you' }],
      },
      {
        theme: 'Keep Growing Together',
        hook: 'Why nobody decides to drift, and the one cure for it',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 10, verseStart: 19, verseEnd: 25,
        explanation: `Drift is a habit, not a decision. Nobody decides to stop following Jesus. They just show up a little less, and then a little less, until one day the whole thing feels like something they used to do.

Hebrews was written to people in exactly that spot. Jewish Christians who weren't dramatically walking away, just quietly thinking about going back to the old religion where nobody got hurt for their faith. The writer doesn't scold them. He reminds them what they've got.

"We have confidence to enter the Most Holy Place by the blood of Jesus." The Most Holy Place was the inner room of the temple, behind a curtain, where God's presence was said to dwell. One priest went in, once a year, after elaborate preparation, because getting it wrong could kill him. The writer says: you can walk in. Any time. The word for confidence there meant free speech, the right of a citizen to say anything openly in the assembly. That's your standing with God now.

Then three instructions. Draw near. Hold on to hope. And: "Let us consider how we may spur one another on toward love and good deeds." "Spur" is a strong word. It's the root of the word paroxysm. It means to provoke, to stir up, almost to irritate into action. Christian community isn't only meant to be comforting. It's meant to poke you toward becoming better than you'd be on your own.

Which is why the next line is there: "not giving up meeting together, as some are in the habit of doing, but encouraging one another." The cure for a drifting habit is people.

You've spent a week on how faith shows up on Monday. Here's the last piece. Don't try to keep it going alone. Tell one person what you're practicing. Let them spur you. Then go and spur them back.`,
      marks: [{ verse: 19, phrase: 'Most Holy Place', note: 'One priest, once a year, after elaborate preparation. Now you can walk in' }, { verse: 24, phrase: 'one another', note: 'The word means to provoke, almost to irritate into action' }, { verse: 25, phrase: 'meeting together', note: 'Drift is a habit, not a decision. The cure is people' }],
      },
    ],
  },
];

// Book journeys first: they are Selah's main daily path; the topical plans
// follow as short plans for a hard week.
export const STARTER_JOURNEYS: StarterJourney[] = [...BOOK_JOURNEYS, ...TOPICAL_JOURNEYS];
export const BOOK_STARTERS: StarterJourney[] = BOOK_JOURNEYS;
export const TOPICAL_STARTERS: StarterJourney[] = TOPICAL_JOURNEYS;

/** Whether a journey was built from a book starter (one whole chapter a day,
 *  framed by an intro and a wrap-up). A catalogue lookup, so Journey carries no
 *  new field. */
export function isBookJourney(journey: Pick<Journey, 'starterKey'> | null | undefined): boolean {
  if (!journey?.starterKey) return false;
  return STARTER_JOURNEYS.some(s => s.key === journey.starterKey && s.format === 'book');
}

/** The seal's line for finishing a book journey, if it is one. */
export function bookFinishedLine(journey: Pick<Journey, 'starterKey'> | null | undefined): string | null {
  if (!journey?.starterKey) return null;
  const starter = STARTER_JOURNEYS.find(s => s.key === journey.starterKey);
  return starter?.format === 'book' ? starter.finishedLine ?? null : null;
}


const DEFAULT_BASIS: JourneyBasis = { reason: 'understand', experience: 'new', needs: ['reading_path'] };

/**
 * Turn a starter template into a fresh runtime Journey. `profile` (always
 * present post-onboarding) supplies the basis so a future "next journey" can
 * build on it; falls back to a beginner default if absent.
 *
 * The hand-authored teaching content rides along: `explanation` pre-fills the
 * day, `marks` light the phrases it points at in the reader, and `readings`
 * add the passages it leans on.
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
    ...(d.recap ? { recap: d.recap } : {}),
    ...(d.intro ? { intro: d.intro } : {}),
    ...(d.ask ? { ask: d.ask } : {}),
    ...(d.marks ? { marks: d.marks.map(m => ({ ...m })) } : {}),
    ...(d.readings ? { readings: d.readings.map(r => ({ ...r, ...(r.marks ? { marks: r.marks.map(m => ({ ...m })) } : {}) })) } : {}),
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
    starterRefreshVersion: STARTER_CONTENT_VERSION,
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
  // The road: Mark, then Acts, then Philippians (constants/bookJourneys/ROAD.md).
  'book-mark': ['book-acts', 'living-it-out', 'gods-love'],
  'book-acts': ['book-philippians', 'living-it-out'],
  'book-philippians': ['living-it-out', 'gods-love'],
  'who-is-jesus': ['book-mark', 'living-it-out', 'gods-love'],
  'start-at-beginning': ['book-mark', 'who-is-jesus', 'living-it-out'],
  'gods-love': ['book-mark', 'living-it-out', 'learning-to-pray'],
  'peace-in-anxiety': ['book-mark', 'gods-love', 'learning-to-pray'],
  'hope-when-hard': ['book-mark', 'gods-love', 'peace-in-anxiety'],
  'learning-to-pray': ['book-mark', 'living-it-out', 'who-is-jesus'],
  'living-it-out': ['book-mark', 'who-is-jesus'],
};
const DEFAULT_NEXT = ['book-mark', 'living-it-out'];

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
    const isBook = s.format === 'book';
    if (s.days.length < (isBook ? 1 : 5)) {
      throw new Error(`StarterJourneys: "${s.key}" has only ${s.days.length} days (need >= 5).`);
    }
    if (isBook) {
      // A chapter a day, in order from chapter 1, all one book. A chapter may
      // be split into short days (Mark 1's ramp) that run on verse by verse.
      let chapter = 0;
      let nextVerse = 1;
      s.days.forEach((d, i) => {
        const newChapter = d.chapter !== chapter;
        const ok = d.bookId === s.days[0].bookId &&
          (newChapter ? d.chapter === chapter + 1 && d.verseStart === 1 : nextVerse > 1 && d.verseStart === nextVerse);
        if (!ok) {
          throw new Error(`StarterJourneys: book journey "${s.key}" day ${i + 1} must pick up where the last day stopped.`);
        }
        chapter = d.chapter;
        nextVerse = d.verseEnd != null ? d.verseEnd + 1 : 1;
        if (!d.intro || d.intro.trim().length < 40) throw new Error(`StarterJourneys: "${s.key}" day ${i + 1} is missing its intro.`);
        if (!d.hook) throw new Error(`StarterJourneys: "${s.key}" day ${i + 1} is missing its hook.`);
      });
      if (!s.finishedLine) throw new Error(`StarterJourneys: book journey "${s.key}" needs a finishedLine.`);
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
      if (d.hook != null && (d.hook.trim().length < 10 || d.hook.length > 90 || /["“”]|\d+:\d+/.test(d.hook))) {
        throw new Error(`StarterJourneys: "${s.key}" ${d.bookName} ${d.chapter} has a missing or malformed hook.`);
      }
      const checkMarks = (marks: JourneyMark[] | undefined, start: number, end: number | undefined, where: string) => {
        for (const m of marks ?? []) {
          const inRange = m.verse >= start && (end == null || m.verse <= end);
          if (!inRange || m.note.trim().length < 4 || m.note.length > (isBook ? 120 : 90) || /["“”]|\d+:\d+/.test(m.note) || (m.phrase != null && m.phrase.trim().length < 2)) {
            throw new Error(`StarterJourneys: "${s.key}" ${where} has a malformed mark (verse ${m.verse}).`);
          }
        }
      };
      checkMarks(d.marks, d.verseStart, d.verseEnd, `${d.bookName} ${d.chapter}`);
      for (const r of d.readings ?? []) {
        checkMarks(r.marks, r.verseStart, r.verseEnd, `${r.bookName} ${r.chapter} (reading)`);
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
