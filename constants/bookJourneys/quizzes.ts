import type { QuizContent, VerseRef } from '@/constants/bookJourneys/specials';

// The road's eight quizzes (ROAD.md), keyed by stop: 'mark:1:quiz' etc.
//
// Games, not tests: easy on purpose, about people and surprises, never
// doctrine or memorising. Every line shown as speech is a paraphrase that
// holds in NLT, NIV and KJV alike (the app shows the real verse at `ref` in
// the reader's own translation), and every answer is right in all three:
// Mark 3:21 is family in NIV/NLT but friends in KJV, the Lystra gods and the
// Ephesus goddess go unnamed, and Acts 26:28 is "Almost thou persuadest me"
// in KJV. Each quiz only uses chapters the reader has already read.

const mark = (chapter: number, verse: number): VerseRef => ({ bookId: 'mark', chapter, verse });
const acts = (chapter: number, verse: number): VerseRef => ({ bookId: 'acts', chapter, verse });

// Power match: the same five boxes on every card.
const POWERS = ['Wind', 'Evil', 'Sickness', 'Death', 'Hunger'];
const [WIND, EVIL, SICKNESS, DEATH, HUNGER] = [0, 1, 2, 3, 4];

const PETER = ['Old Peter', 'New Peter'];
const [OLD, NEW] = [0, 1];

export const QUIZZES: Record<string, QuizContent> = {
  'mark:1:quiz': {
    key: 'mark:1:quiz',
    title: 'Snapshot',
    mechanic: 'one tap per scene',
    intro: 'A quick game to finish Mark 1. Each card is a scene from the last four days; tap what happened. There’s no score and no clock, just the story.',
    cards: [
      {
        prompt: 'A man in the desert, dressed in camel hair, is baptizing crowds in the river. What does he live on?',
        options: ['Locusts and wild honey', 'Bread from the nearest town', 'Nothing but water'],
        answer: 0,
        reveal: 'Many think the clothes were a clue: Elijah, a great prophet from long ago, dressed the same way.',
        ref: mark(1, 6),
      },
      {
        prompt: 'Jesus walks along the lake and calls two brothers, Simon and Andrew. What are they doing?',
        options: ['Counting their money', 'Casting a net into the lake', 'Asleep in their boat'],
        answer: 1,
        reveal: 'He said he’d teach them to fish for people instead, and they left their nets and went with him.',
        ref: mark(1, 17),
      },
      {
        prompt: 'Simon’s mother-in-law is in bed with a fever. Jesus takes her hand and helps her up. What does she do next?',
        options: ['Goes back to bed', 'Starts looking after her guests', 'Runs to tell the neighbours'],
        answer: 1,
        reveal: 'The fever left her at once. By that evening the whole town was crowding at the door.',
        ref: mark(1, 31),
      },
      {
        prompt: 'Jesus heals a man with leprosy and tells him to keep it quiet. What does the man do?',
        options: ['Tells no one', 'Tells everyone he meets', 'Moves to another country'],
        answer: 1,
        reveal: 'He spread the news so widely that Jesus couldn’t openly go into a town anymore.',
        ref: mark(1, 45),
      },
    ],
    twist: {
      prompt: 'One chapter in, and look how much you already remember.',
      reveal: 'The crowd in Capernaum kept asking what this new teaching was. One chapter in, you can see why.',
      ref: mark(1, 27),
    },
  },

  'mark:6:quiz': {
    key: 'mark:6:quiz',
    title: 'Power match',
    mechanic: 'drag each miracle onto what Jesus overpowered',
    intro: 'Six chapters in, and Mark has packed in a lot of miracles. Match each one to the thing Jesus overpowered: wind, evil, sickness, death or hunger.',
    cards: [
      {
        prompt: 'A storm is swamping the boat, and Jesus is asleep. He wakes up and speaks to it.',
        options: POWERS,
        answer: WIND,
        reveal: 'He simply told the wind and the waves to be quiet, and the lake went completely still.',
        ref: mark(4, 39),
      },
      {
        prompt: 'A man nobody can chain lives among the tombs. A herd of pigs ends up in the lake.',
        options: POWERS,
        answer: EVIL,
        reveal: 'Soon the man was sitting quietly, dressed and in his right mind, and the locals were frightened.',
        ref: mark(5, 15),
      },
      {
        prompt: 'Five loaves, two fish, and five thousand men a long way from the nearest town.',
        options: POWERS,
        answer: HUNGER,
        reveal: 'Everyone ate as much as they wanted, and there were still twelve baskets of leftovers.',
        ref: mark(6, 42),
      },
      {
        prompt: 'Ill for twelve years, a woman pushes through the crowd just to touch his clothes.',
        options: POWERS,
        answer: SICKNESS,
        reveal: 'She came up behind him in the crush, but Jesus stopped everything to find her, and called her daughter.',
        ref: mark(5, 34),
      },
      {
        prompt: 'Jairus’s little girl has died, and the mourners laugh when Jesus says she’s only asleep.',
        options: POWERS,
        answer: DEATH,
        reveal: 'She got up and walked, and in the same breath he told them to keep it quiet and get her something to eat.',
        ref: mark(5, 43),
      },
    ],
    twist: {
      prompt: 'Look at the boxes: wind, evil, sickness, death and hunger. Every one of them is full.',
      reveal: 'Nothing has been off limits for him, and the question his friends asked in the boat keeps growing: who is this?',
      ref: mark(4, 41),
    },
  },

  'mark:8:quiz': {
    key: 'mark:8:quiz',
    title: 'Rumor mill',
    mechanic: 'tap who’s talking',
    intro: 'Everybody in Mark has an opinion about Jesus. Each bubble is something someone said about him, or to him. Tap who said it.',
    cards: [
      {
        prompt: 'He’s lost his mind. We have to go and get him.',
        options: ['Teachers from Jerusalem', 'People close to him', 'Herod'],
        answer: 1,
        reveal: 'The people closest to him came to take charge of him. Later his mother and brothers were outside, asking for him.',
        ref: mark(3, 21),
      },
      {
        prompt: 'His power over demons comes from the prince of demons himself.',
        options: ['His hometown', 'A demon', 'Teachers from Jerusalem'],
        answer: 2,
        reveal: 'They’d come all the way from Jerusalem to say it. Jesus asked why Satan would ever drive out Satan.',
        ref: mark(3, 22),
      },
      {
        prompt: 'Jesus, Son of the Most High God, what do you want with me? Don’t torment me!',
        options: ['A demon', 'Herod', 'People close to him'],
        answer: 0,
        reveal: 'The evil spirits keep naming him correctly, long before any of his friends manage it.',
        ref: mark(5, 7),
      },
      {
        prompt: 'Isn’t he just the carpenter, Mary’s son? His sisters live right here.',
        options: ['The disciples', 'His hometown', 'Teachers from Jerusalem'],
        answer: 1,
        reveal: 'The people who’d known him for years took offense, and Jesus was amazed at how little they believed.',
        ref: mark(6, 3),
      },
      {
        prompt: 'It’s John, the man I beheaded. He’s come back from the dead!',
        options: ['The disciples', 'A demon', 'Herod'],
        answer: 2,
        reveal: 'This Herod had John killed at his own birthday party. Keep him in mind; two more Herods are coming.',
        ref: mark(6, 16),
      },
    ],
    twist: {
      prompt: 'Everyone else guesses John the Baptist, Elijah or one of the prophets. Then one of his own friends says: You’re the Messiah, God’s promised king.',
      reveal: 'That was Peter, answering the question from the boat at last. And Jesus gave the order from chapter one: tell no one.',
      ref: mark(8, 30),
    },
  },

  'mark:12:quiz': {
    key: 'mark:12:quiz',
    title: 'Find the third door',
    mechanic: 'try yes, try no, find the third door',
    intro: 'In Jerusalem, people kept trying to catch Jesus out with questions where both obvious answers lose. Find the third door: the way out he took.',
    cards: [
      {
        prompt: 'The Temple leaders corner him: Who gave you the right to do all this? What does he do?',
        options: ['Shows them a miracle', 'Asks them a question about John', 'Walks away in silence'],
        answer: 1,
        reveal: 'His question about John left them stuck, so they said they didn’t know. Then he wouldn’t tell them either.',
        ref: mark(11, 33),
      },
      {
        prompt: 'Some Pharisees and Herod’s supporters ask: Should we pay taxes to Caesar, the Roman emperor, or not?',
        options: ['Yes', 'No', 'Give Caesar what’s his, and God what’s God’s'],
        answer: 2,
        reveal: 'He asked whose face was on their coin. Caesar’s, they said, and his answer left them amazed.',
        ref: mark(12, 17),
      },
      {
        prompt: 'Some Sadducees, who say the dead never rise, ask about a woman who married seven brothers, one after another. When the dead rise, whose wife will she be?',
        options: ['Nobody marries then', 'The first brother’s', 'All seven of them'],
        answer: 0,
        reveal: 'Risen life isn’t like this one, he said. Nobody marries; they’re like the angels in heaven.',
        ref: mark(12, 25),
      },
      {
        prompt: 'Four questions people put to him, and only one of them wasn’t a trap. Which one?',
        options: ['Who gave you the right?', 'Should we pay taxes?', 'Whose wife will she be?', 'Which commandment matters most?'],
        answer: 3,
        reveal: 'An expert in the law liked Jesus’ answers and asked a real question. Jesus answered: love God, love your neighbor.',
        ref: mark(12, 28),
      },
    ],
    twist: {
      prompt: 'Three traps, three ways out nobody saw coming, and then one honest question.',
      reveal: 'Jesus told that man he wasn’t far from God’s kingdom, and after that nobody dared ask him anything.',
      ref: mark(12, 34),
    },
  },

  'acts:5:quiz': {
    key: 'acts:5:quiz',
    title: 'Old Peter or new Peter?',
    mechanic: 'swipe old or new',
    intro: 'In Mark, Peter let Jesus down. In Acts, he’s the one speaking up. Sort each moment: is this the old Peter or the new one?',
    cards: [
      {
        prompt: 'Jesus asks him to stay awake and keep watch while he prays. He falls asleep.',
        options: PETER,
        answer: OLD,
        reveal: 'Jesus woke him with his old name, Simon, and asked if he couldn’t stay awake for even an hour.',
        ref: mark(14, 37),
      },
      {
        prompt: 'A crowd in Jerusalem says his friends must be drunk. He stands up and tells them they’re not.',
        options: PETER,
        answer: NEW,
        reveal: 'Far too early in the day to be drunk, he said. Then he told them about Jesus, and about three thousand joined.',
        ref: acts(2, 15),
      },
      {
        prompt: 'By a fire in the high priest’s courtyard, people say he’s one of Jesus’ followers. He swears he doesn’t know the man.',
        options: PETER,
        answer: OLD,
        reveal: 'Then the rooster crowed, he remembered what Jesus had told him, and he broke down and cried.',
        ref: mark(14, 72),
      },
      {
        prompt: 'A man who has never been able to walk asks him for money. He has none, so he offers something better.',
        options: PETER,
        answer: NEW,
        reveal: 'He took the man by the hand, and the man went into the Temple walking, jumping and praising God.',
        ref: acts(3, 8),
      },
      {
        prompt: 'The council orders him and John to stop speaking about Jesus. He says they can’t keep quiet about what they’ve seen.',
        options: PETER,
        answer: NEW,
        reveal: 'In Mark, Jesus kept telling people not to tell. Now his friends are ordered to stay quiet, and they can’t.',
        ref: acts(4, 20),
      },
    ],
    twist: {
      prompt: 'By the fire, a servant girl said he’d been with Jesus, and he denied it. Now the council is amazed at how boldly he speaks.',
      reveal: 'Even his enemies can see the thing he once denied: he’s been with Jesus. It’s the same Peter, and a changed man.',
      ref: acts(4, 13),
    },
  },

  'acts:12:quiz': {
    key: 'acts:12:quiz',
    title: 'Group chat',
    mechanic: 'guess who sent the text',
    intro: 'Imagine the first Christians had phones. Each card is a moment from chapters six to twelve, rewritten as a text. Guess who sent it.',
    cards: [
      {
        prompt: 'I can see heaven wide open, and Jesus standing at God’s right hand!!',
        options: ['Saul', 'Stephen', 'Philip'],
        answer: 1,
        reveal: 'His listeners covered their ears and rushed at him, leaving their coats with a young man named Saul.',
        ref: acts(7, 56),
      },
      {
        prompt: 'Look, there’s water right here! Is there any reason I can’t be baptized now?',
        options: ['The Ethiopian official', 'Simon the sorcerer', 'Philip'],
        answer: 0,
        reveal: 'He’d been reading Isaiah in his chariot. Philip told him about Jesus, and he didn’t want to wait.',
        ref: acts(8, 36),
      },
      {
        prompt: 'Lord, are you sure? I’ve heard all about this man and the harm he’s done to your people.',
        options: ['Peter', 'Saul', 'Ananias'],
        answer: 2,
        reveal: 'The Lord said Saul was his chosen messenger. So Ananias went, and the first thing he called Saul was brother.',
        ref: acts(9, 13),
      },
      {
        prompt: 'No way, Lord. I have never eaten anything unclean in my life.',
        options: ['Cornelius', 'Peter', 'The Ethiopian official'],
        answer: 1,
        reveal: 'It happened three times, and just then men sent by a Roman officer arrived at the gate asking for him.',
        ref: acts(10, 14),
      },
      {
        prompt: 'Get up, quick. Sandals on, coat on, and follow me.',
        options: ['An angel', 'A prison guard', 'Herod'],
        answer: 0,
        reveal: 'Peter thought he was seeing a vision, and only realized it was real once he was out in the street alone.',
        ref: acts(12, 8),
      },
    ],
    twist: {
      prompt: 'I’m outside the door. Why won’t anyone let me in??',
      reveal: 'It’s Peter, just out of prison. Rhoda was so happy she ran to tell everyone and left him standing there knocking.',
      ref: acts(12, 14),
    },
  },

  'acts:20:quiz': {
    key: 'acts:20:quiz',
    title: 'Postcards',
    mechanic: 'tap the city on the map',
    intro: 'Imagine Paul sent postcards home. Each one is a line from his travels in chapters thirteen to twenty. Tap the city it came from.',
    cards: [
      {
        prompt: 'First they called me a god, then they stoned me. I got up and walked back into town.',
        options: ['Lystra', 'Athens', 'Ephesus'],
        answer: 0,
        reveal: 'The crowd decided Barnabas was the king of the gods and Paul his messenger, because Paul did the talking.',
        ref: acts(14, 12),
      },
      {
        prompt: 'Beaten and locked in the stocks, we sang hymns at midnight. Then an earthquake shook every door open.',
        options: ['Ephesus', 'Philippi', 'Lystra'],
        answer: 1,
        reveal: 'Nobody ran. That same night the jailer washed their wounds, and he and his whole household were baptized.',
        ref: acts(16, 25),
      },
      {
        prompt: 'The city is full of idols. I even found an altar to an unknown god, so I told them who he is.',
        options: ['Corinth', 'Philippi', 'Athens'],
        answer: 2,
        reveal: 'Some laughed, some wanted to hear more, and a few believed, including a woman named Damaris.',
        ref: acts(17, 23),
      },
      {
        prompt: 'The silversmiths say I’m bad for business, and now the whole city is in the theater, shouting for hours.',
        options: ['Ephesus', 'Athens', 'Troas'],
        answer: 0,
        reveal: 'A silversmith worried about sales started it, and most of the crowd didn’t even know why they were there.',
        ref: acts(19, 32),
      },
      {
        prompt: 'I preached until midnight, and a young man sitting in the window fell asleep and fell from the third floor.',
        options: ['Lystra', 'Troas', 'Philippi'],
        answer: 1,
        reveal: 'His name was Eutychus. Paul went down, hugged him, said he was alive, then went back up and talked till dawn.',
        ref: acts(20, 9),
      },
    ],
    twist: {
      prompt: 'Now look at the map. Your taps have drawn a line from city to city.',
      reveal: 'That line is Paul’s route, thousands of miles across what’s now Turkey and Greece, and he means to finish it.',
      ref: acts(20, 24),
    },
  },

  'acts:26:quiz': {
    key: 'acts:26:quiz',
    title: 'Courtroom',
    mechanic: 'match the line to the face',
    intro: 'Paul has faced a mob, a Roman commander, two governors and a king. Each card is a line from the courtroom drama. Tap the face that said it.',
    cards: [
      {
        prompt: 'You speak Greek? So you’re not that Egyptian who started a revolt?',
        options: ['Felix', 'The Roman commander', 'Festus'],
        answer: 1,
        reveal: 'He’d mistaken Paul for a wanted rebel. Paul told him he was a Jew from Tarsus and asked to speak to the crowd.',
        ref: acts(21, 38),
      },
      {
        prompt: 'I’ll keep sending for him. Sooner or later he’ll offer me money to let him go.',
        options: ['Felix', 'Festus', 'King Agrippa'],
        answer: 0,
        reveal: 'Felix hoped for a bribe that never came, and he left Paul waiting in custody for two years.',
        ref: acts(24, 26),
      },
      {
        prompt: 'I’d like to hear this man for myself.',
        options: ['Herod, who beheaded John', 'Herod, who jailed Peter', 'King Agrippa'],
        answer: 2,
        reveal: 'All three are one family. Agrippa was the son of the Herod who jailed Peter, the third Herod on our road.',
        ref: acts(25, 22),
      },
      {
        prompt: 'Paul, you’re out of your mind! All your studying has driven you mad.',
        options: ['Festus', 'King Agrippa', 'Felix'],
        answer: 0,
        reveal: 'Back in Mark, the people closest to Jesus said the same about him. Paul calmly replied that he spoke plain truth.',
        ref: acts(26, 24),
      },
      {
        prompt: 'Paul, are you trying to persuade me to become a Christian?',
        options: ['Felix', 'King Agrippa', 'Festus'],
        answer: 1,
        reveal: 'Some Bibles make the king sound amused, others almost won over. Paul wished they’d all be like him, chains aside.',
        ref: acts(26, 28),
      },
    ],
    twist: {
      prompt: 'Afterwards, in private, King Agrippa says to Festus: This man could have been set free…',
      reveal: '…if he hadn’t appealed to Caesar, the emperor. So now Paul goes to Rome, just as the Lord had promised him.',
      ref: acts(26, 32),
    },
  },
};

// Snapshot moved to Day 1 (Nov 2026) so the first reading ends with a game.
// It kept its three Mark 1 cards; these two Mark 2 cards are parked here,
// unused, until they find a new home.
export const PARKED_MARK_2_CARDS: QuizContent['cards'] = [
      {
        prompt: 'The house is packed. Four men can’t get their paralyzed friend anywhere near Jesus. What do they do?',
        options: ['Give up and go home', 'Wait until tomorrow', 'Dig through the roof'],
        answer: 2,
        reveal: 'Jesus saw their faith, and the first thing he told their friend was that his sins were forgiven.',
        ref: mark(2, 5),
      },
      {
        prompt: 'Jesus invites Levi, a tax collector, to follow him. Where do we find Jesus next?',
        options: ['At a dinner full of tax collectors', 'Collecting taxes himself', 'Hiding from Levi’s friends'],
        answer: 0,
        reveal: 'When people complained about the company he kept, he said doctors are for the sick, not the healthy.',
        ref: mark(2, 17),
      },
];
