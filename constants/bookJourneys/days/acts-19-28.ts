import type { StarterJourney } from '@/constants/StarterJourneys';

// Acts 19-28: the rest of City to City, On Trial, and Storm and Rome.
// Written to the rules in constants/bookJourneys/index.ts and ROAD.md, in the
// voice of Mark Days 1-4 (constants/bookJourneys/mark.ts).
// Acts 21-26 reads as a courtroom drama, one hearing a day. Acts 22 points to
// the 1 Timothy 1 detour and Acts 23 picks up from it; Acts 27 points to the
// Romans 8 detour and Acts 28 picks up from it. No marks on 24:7 or 28:29
// (NIV/NLT leave them out). Acts 28 hands over to Philippians.
export const ACTS_19_28: StarterJourney['days'] = [
  {
    theme: 'The Riot at Ephesus',
    hook: 'A silversmith stirs up a whole city to save his business, and the theater fills',
    bookId: 'acts', bookName: 'Acts', chapter: 19, verseStart: 1,
    intro: `Last chapter ended with Apollos, a gifted speaker who had known only John the Baptist’s message until Priscilla and Aquila took him aside. Now he has crossed over to Corinth, and Paul keeps his promise and comes back to Ephesus.

Ephesus was the great city of the Roman province of Asia, which is western Turkey today, not the continent. It was a busy port, proud of its enormous temple to the goddess Artemis. Paul stays here longer than anywhere else in Acts, more than two years.`,
    marks: [
      { verse: 15, phrase: 'who are you|who are ye', note: 'As in Mark, an evil spirit knows exactly who Jesus is. It’s these seven brothers it doesn’t recognize' },
      { verse: 19, phrase: 'burned them', note: 'Magic books were big business in Ephesus. This bonfire was worth tens of thousands of days’ wages' },
      { verse: 21, phrase: 'Rome', note: 'The first time Paul says he must see Rome. The rest of Acts is the long, surprising road that gets him there' },
      { verse: 24, phrase: 'Artemis|Diana', note: 'Older Bibles call her Diana. Her temple at Ephesus was one of the seven wonders of the ancient world' },
      { verse: 29, phrase: 'amphitheater|theater|theatre', note: 'The theater’s ruins still stand in Ephesus. It probably held around twenty-five thousand people' },
    ],
    explanation: `Underneath all the shouting, this riot is about money. Demetrius and his fellow craftsmen sold little silver shrines of Artemis, and Demetrius complains that so many people have turned away from idols that the trade is suffering. That says a lot about two years of quiet teaching in a lecture hall. The Way, as the first believers called their faith, was changing what a whole city bought and sold.

Then the city’s top official says what the crowd won’t hear. These men have robbed no temple and insulted no goddess, and the riot is the real danger, because Rome came down hard on cities that couldn’t keep order. Officials keep finding Paul and his friends guilty of nothing, from Gallio in Corinth to this man, and that list will grow.

Next, Paul leaves Ephesus for good and turns toward Jerusalem.`,
    ask: 'How could cloths that had touched Paul heal sick people?',
  },
  {
    theme: 'A Tearful Goodbye',
    hook: 'A young man dozes off in a window during a long sermon and falls three floors',
    bookId: 'acts', bookName: 'Acts', chapter: 20, verseStart: 1,
    intro: `After the riot, Paul sets out on a long round of goodbyes, first to the churches he started in Greece, then slowly by sea toward Jerusalem, where he hopes to arrive in time for a festival.

Partway through the chapter the story slips back into we, as it did on the way to Philippi, which probably means Luke is traveling with Paul again. That’s why the scenes that follow are so full of small, close-up details.`,
    marks: [
      { verse: 6, phrase: 'Philippi', note: 'Philippi again, home of the midnight jail. Paul stays for Passover, the feast remembering the night of the lamb' },
      { verse: 7, phrase: 'first day of the week', note: 'Sunday, the day Jesus rose. Their shared meal was probably the one Jesus gave his friends at his last supper' },
      { verse: 9, phrase: 'Eutychus', note: 'His name means fortunate. The writer, probably in the room, says plainly that he was picked up dead' },
      { verse: 16, phrase: 'Pentecost', note: 'Pentecost, the harvest festival fifty days after Passover, was the day the Spirit came in chapter two' },
      { verse: 35, phrase: 'more blessed to give', note: 'This saying of Jesus isn’t in any of the four Gospels. It survived because people like Paul passed it on' },
    ],
    explanation: `Paul’s speech at Miletus is the only one of his in Acts given to believers, the leaders of the church he started in Ephesus. It sounds more like his letters than anything else in the book: warm, plain-spoken and honest about what the work has cost him. It’s the closest Acts comes to letting us hear him as his friends knew him.

The night with Eutychus fits a pattern you may have noticed. Jesus raised Jairus’s daughter in Mark, Peter raised Tabitha in chapter nine, and now Paul tells a frightened room that the young man is alive. The friends keep doing what their teacher did.

From here on, Paul walks toward Jerusalem knowing trouble is waiting, much as Jesus did in Mark. He sails there next, and at almost every stop someone begs him not to go.`,
    ask: 'Who were the wolves Paul warned the Ephesian leaders about?',
  },
  {
    theme: 'Arrested in the Temple',
    hook: 'A rumor sweeps through the Temple, and a mob drags Paul out to kill him',
    bookId: 'acts', bookName: 'Acts', chapter: 21, verseStart: 1,
    intro: `Today a new part of the road begins, and the pace changes. For the next six chapters Paul is arrested, accused, plotted against and put on trial, so it helps to read them like a courtroom drama, one hearing at a time.

Two bits of background help. The church in Jerusalem was made up of Jewish believers who still kept the law of Moses. And Roman soldiers kept watch from a fortress beside the Temple, with steps leading straight down into its courtyards.`,
    marks: [
      { verse: 8, phrase: 'Philip', note: 'The same Philip who met the Ethiopian traveler on the desert road in chapter eight. He settled here' },
      { verse: 10, phrase: 'Agabus', note: 'The prophet who foretold a famine in chapter eleven. Prophets often acted out their message, as he does next' },
      { verse: 18, phrase: 'James', note: 'Jesus’ brother, whom you met in chapter fifteen. In Mark, Jesus’ family thought he was out of his mind' },
      { verse: 28, phrase: 'holy place', note: 'Gentiles, anyone who wasn’t Jewish, could enter only the outer court. Signs warned that going further meant death' },
      { verse: 38, phrase: 'Egyptian', note: 'A rebel leader who had escaped the Romans a few years earlier. The commander thinks he has caught him at last' },
    ],
    explanation: `The request James and the other leaders make can seem odd. A rumor had spread that Paul was telling Jewish believers to stop circumcising their sons, the small cut on baby boys that marked them as belonging to God’s people. That wasn’t what Paul taught. He had argued that outsiders didn’t need to become Jewish to follow Jesus, not that Jews should stop being Jewish. So he joins four men in a Temple ritual to show he still honors the law, and that visit is where he’s recognized.

Paul’s road also keeps echoing Jesus’ last days. A prophet says he’ll be handed over to the Gentiles, his friends weep, and at last they say the Lord’s will be done, much as Jesus prayed in the garden. Then a crowd shouts to be rid of him.

The next chapter opens with Paul on those steps, asking to speak to the mob.`,
    ask: 'Why did Paul go to Jerusalem when everyone begged him not to?',
  },
  {
    theme: 'Paul Tells His Story',
    hook: 'Bruised and in chains, Paul tells a furious crowd how Jesus stopped him in his tracks',
    bookId: 'acts', bookName: 'Acts', chapter: 22, verseStart: 1,
    intro: `Yesterday ended with Paul in chains at the top of the fortress steps, a furious crowd below him, and a sudden hush. Now he speaks to them in their own everyday language, Aramaic, which older Bibles call Hebrew.

You know the story he tells, because you read it in chapter nine, so listen for how he tells it this time. He mentions his old teacher Gamaliel, the respected scholar who spoke up for the apostles in chapter five.`,
    marks: [
      { verse: 1, phrase: 'my defense|my defence', note: 'A courtroom word. It’s the first of several times in these chapters that Paul stands up to make his defense' },
      { verse: 20, phrase: 'Stephen', note: 'Paul brings up the coats himself. You watched him hold them while Stephen was stoned, back in chapter seven' },
      { verse: 21, phrase: 'Gentiles', note: 'The crowd listened until this word. They already believed he had brought a Gentile into the Temple' },
      { verse: 25, phrase: 'Roman citizen|a Roman', note: 'It was against Roman law to flog a citizen who hadn’t been tried, and the officer could be punished for it' },
      { verse: 28, phrase: 'citizen by birth|born a citizen|free born', note: 'The commander had paid a large sum to become a citizen. Paul was born one, and now the commander is afraid' },
    ],
    explanation: `This is the second time Acts tells the story of Paul’s turnaround, and a third is still to come. As with Cornelius, Luke repeats the stories he most wants you to remember.

Listen, too, to how carefully Paul speaks to this crowd. He says he was zealous for God, just as they are, and calls Ananias a devout man respected by the whole Jewish community. He isn’t attacking them; he’s telling them he once stood exactly where they stand.

His Roman citizenship matters from here on. In the chapters ahead, Roman law will protect him more than once from the people who want him dead.

Tomorrow we step off the road for a few lines from a letter to Timothy, where Paul looks back on what that turnaround meant and calls himself the worst sinner of them all.`,
    ask: 'Did the men with Paul on the road hear the voice or not?',
  },
  {
    theme: 'Forty Men and a Nephew',
    hook: 'More than forty men swear not to eat until Paul is dead',
    bookId: 'acts', bookName: 'Acts', chapter: 23, verseStart: 1,
    intro: `From the letter to Timothy we return to Jerusalem, the day after the riot. The commander still doesn’t know what Paul is accused of, so he brings him before the council.

That council was the highest Jewish court, made up of leading priests, elders and teachers of the law. It’s the same council that tried Jesus in Mark, and the one that once gave Paul letters to arrest believers in Damascus. Pharisees and Sadducees both sat on it, and they disagreed about a great deal.`,
    marks: [
      { verse: 2, phrase: 'Ananias', note: 'Not the Ananias who welcomed Paul in Damascus. This is the high priest, remembered by later historians as greedy' },
      { verse: 6, phrase: 'Pharisee', note: 'Paul knows how to split the room. Pharisees believed God would raise the dead; Sadducees, the priests’ party, did not' },
      { verse: 11, phrase: 'Rome', note: 'Hold on to this promise. Whatever happens in the next few chapters, Paul is going to reach Rome' },
      { verse: 16, phrase: 'nephew|son of Paul’s sister|sister’s son', note: 'Acts tells us almost nothing about Paul’s family. Then his sister’s son, never named, walks into the fortress' },
      { verse: 22, phrase: 'Don’t let anyone know|Don’t tell anyone|tell no man', note: 'The road’s old instruction turns up in a new place. This time keeping a secret saves Paul’s life' },
    ],
    explanation: `The commander’s letter has a small, very human twist. He writes that he rescued Paul after learning he was a Roman citizen. In fact he only found that out when he was about to have Paul flogged, which was itself against the law, so he tidies the story in his own favor. Even so, the letter says plainly that Paul has done nothing to deserve death or prison. That makes one more official who can’t find a crime.

He takes the plot seriously, too. Around four hundred and seventy soldiers leave at nine at night to escort one prisoner out of the city. Acts never tells us what became of the forty men, or of their vow.

Paul now waits under guard in Caesarea, the Roman capital on the coast. His accusers are on their way, and they’re bringing a lawyer.`,
    ask: 'Why did Paul call the high priest a whitewashed wall?',
  },
  {
    theme: 'The Governor Who Stalled',
    hook: 'A hired lawyer flatters the governor, then brands Paul a troublemaker',
    bookId: 'acts', bookName: 'Acts', chapter: 24, verseStart: 1,
    intro: `Paul is now under guard in the governor’s palace at Caesarea, and today his case comes to court.

The judge is Felix, the Roman governor of Judea. The high priest comes down from Jerusalem to accuse Paul, and he brings a professional speaker named Tertullus, a kind of prosecuting lawyer. In a Roman court the accusers spoke first and then the accused replied, so you’ll hear both sides. Listen for the difference between the way Tertullus talks and the way Paul does.`,
    marks: [
      { verse: 5, phrase: 'riots|riot|sedition', note: 'Gallio had brushed aside a religious quarrel. Stirring up riots was different: to Rome, that was rebellion' },
      { verse: 17, phrase: 'money to aid|gifts for the poor|alms', note: 'His letters show Paul spent years collecting money from his churches for poor believers in Jerusalem' },
      { verse: 24, phrase: 'Drusilla', note: 'Historians say Drusilla was a daughter of the Herod who died in chapter twelve, and left her first husband for Felix' },
      { verse: 26, phrase: 'bribe|money should have been given', note: 'Felix probably knew Paul had brought money to Jerusalem, and hoped some of it might come his way' },
    ],
    explanation: `Tertullus opens by thanking Felix for bringing the nation peace, which everyone knew was flattery. Historians of the time remember Felix’s years in charge as full of unrest and harsh crackdowns. Paul keeps it plain and makes a sharp legal point: the visitors from Asia who started the trouble aren’t even here, and Roman law expected accusers to face the person they accused.

The private scene afterwards is the most striking. A prisoner talks to a powerful couple about doing right, self-control and the judgment to come, and it’s the governor who grows afraid. Given how his marriage began, that may not be surprising. Felix sends Paul away until a more convenient time, a time that never seems to come. For two years he keeps him waiting, hoping for money and keeping the accusers happy.

Two years on, a new governor arrives, and the case opens all over again.`,
    ask: 'Why did Paul say both the good and the wicked will rise again?',
  },
  {
    theme: 'An Appeal to Caesar',
    hook: 'A new governor wants to send Paul back to Jerusalem, so Paul appeals to the emperor',
    bookId: 'acts', bookName: 'Acts', chapter: 25, verseStart: 1,
    intro: `Felix is gone, and Paul is still a prisoner in Caesarea. The new governor, Porcius Festus, wastes no time.

Caesar was the title of the Roman emperor, who at this time would have been Nero. Any Roman citizen had the right to ask for his case to be heard by the emperor himself, a little like taking it to the highest court in the land.`,
    marks: [
      { verse: 3, phrase: 'ambush|laying wait', note: 'Two years later, the old plan of an ambush on the road is back. His accusers haven’t forgotten him' },
      { verse: 11, phrase: 'appeal', note: 'His right as a citizen, and also his way to Rome, just as he was promised in chapter twenty-three' },
      { verse: 13, phrase: 'Agrippa', note: 'This is the third Herod you’ve met on the road. His father was the king who died in chapter twelve' },
      { verse: 19, phrase: 'alive', note: 'A Roman’s view from outside, and he gets to the heart of it. Everything turns on whether Jesus is alive' },
      { verse: 23, phrase: 'great pomp', note: 'In chapter nine, Jesus said Paul would carry his name before kings. Here is the first one' },
    ],
    explanation: `Festus is no villain, but he is a politician. He wants to please Paul’s accusers, much as Pilate wanted to please the crowd in Mark, so he suggests a trial in Jerusalem. That would have meant the road where the ambush was waiting, and Paul’s appeal to Caesar takes the case out of local hands for good. The promise that he will reach Rome comes true through a point of Roman law.

Then Festus has a problem. He must send a prisoner to the emperor with a list of charges, and he can’t name a single one. That’s why the king is invited to listen: Festus needs help writing his letter.

So the third Herod takes his seat. One Herod beheaded John the Baptist in Mark, another killed James and died suddenly, and this one is about to hear Paul out.

Tomorrow Paul tells his story to a king.`,
    ask: 'Why didn’t Festus just set Paul free?',
  },
  {
    theme: 'Paul Before the King',
    hook: 'Paul pleads his case before a king, and the governor shouts that he’s mad',
    bookId: 'acts', bookName: 'Acts', chapter: 26, verseStart: 1,
    intro: `The hall is full of officers and city leaders, King Agrippa and his sister Bernice are in their seats, and Festus is hoping for something to put in his letter. Paul finally gets to speak.

Rome had given Agrippa a say over the Temple, including the right to choose the high priest, so he knew Jewish beliefs and the prophets well. Paul speaks to him as someone who will understand.`,
    marks: [
      { verse: 14, phrase: 'goads|pricks|fight against my will', note: 'An old farm saying: an ox that kicks against the driver’s pointed stick only ends up hurting itself' },
      { verse: 18, phrase: 'darkness to light', note: 'Paul was blinded by a light on the road. Now his work is opening other people’s eyes' },
      { verse: 24, phrase: 'insane|out of your mind|beside thyself', note: 'Paul hears what Jesus heard. In Mark chapter three, Jesus’ own family said he was out of his mind' },
      { verse: 26, phrase: 'in a corner', note: 'The opposite of a secret. What Jesus once told people to keep quiet is now argued openly before a king' },
      { verse: 28, phrase: 'Christian', note: 'Older Bibles hear Agrippa as almost persuaded. Most modern ones hear him brushing Paul off with a dry question' },
    ],
    explanation: `This is the third time Acts tells the story of Paul’s turnaround, and each telling fits its audience. To the crowd in Jerusalem he stressed his devotion to the law. To a king who knows the prophets, he talks about the hope Israel had waited for and a light meant for every nation. And this time Jesus’ words come to him directly, without Ananias in between.

Something has shifted in the room as well. The prisoner is no longer defending himself. He is trying to win the king over, and he wishes everyone listening could have what he has, apart from the chains.

One official after another has now said that Paul has done nothing to deserve death or prison, and with that the courtroom stretch of the road is over. In the next chapter, Paul finally boards a ship for Rome.`,
    ask: 'Was King Agrippa close to believing Paul?',
  },
  {
    theme: 'Storm and Shipwreck',
    hook: 'A ship is lost in a storm for two weeks, and a prisoner keeps everyone alive',
    bookId: 'acts', bookName: 'Acts', chapter: 27, verseStart: 1,
    intro: `Paul has waited two long years for this, and at last he is on his way to Rome, with other prisoners, in the care of a Roman officer named Julius. The writer is on board too, which is why the story says we, and sailors have long admired how exact his account of the voyage is.

Ships on the Mediterranean stopped sailing over the winter, and the weeks just before were the most dangerous. This voyage is running late.`,
    marks: [
      { verse: 9, phrase: 'late in the fall|Day of Atonement|the fast', note: 'The Day of Atonement, a solemn Jewish fast, fell in late September or October. Sailing after it was risky' },
      { verse: 24, phrase: 'be afraid, Paul|Fear not, Paul', note: 'The second time God promises Paul he’ll reach Rome. This time the promise covers everyone on board' },
      { verse: 35, phrase: 'gave thanks', note: 'He takes bread, gives thanks and breaks it, just as Jesus did when he fed the hungry crowds in Mark' },
      { verse: 42, phrase: 'kill the prisoners', note: 'Remember the jailer in Philippi. Guards could pay with their own lives for an escape, so the soldiers want them dead' },
    ],
    explanation: `You may have caught an echo of Jonah, whose story we read early on this road. There too a storm struck, sailors threw the cargo overboard, and one man on board knew the God who made the sea. But the two men are opposites. Jonah was running away from God, and the crew were saved by throwing him into the sea. Paul is going exactly where God sent him, and everyone on board is spared for his sake.

By the end, the prisoner is the one everyone listens to, from the officer and his soldiers to the hungry crew.

Paul had already written a long letter to the believers in Rome, telling them how much he longed to visit them. Tomorrow, before we follow him to Rome, we’ll read part of that letter, written before any of this happened.`,
    ask: 'How did Paul know the ship would be lost but everyone would live?',
  },
  {
    theme: 'Rome at Last',
    hook: 'A snake bites Paul by the fire, and the islanders wait for him to drop dead',
    bookId: 'acts', bookName: 'Acts', chapter: 28, verseStart: 1,
    intro: `Yesterday you read what Paul had written to the believers in Rome before he ever met them, that nothing in all creation can separate us from God’s love. Now we rejoin him among the survivors of the wreck, cold and wet on a strange shore, and still heading their way.

The island is Malta, south of Sicily. From there the journey goes on by ship to Italy, and then on foot up the Appian Way, the great Roman road into the capital.`,
    marks: [
      { verse: 4, phrase: 'justice|vengeance', note: 'Many people then believed in a goddess of justice who always caught the guilty, even after a narrow escape' },
      { verse: 6, phrase: 'a god', note: 'At Lystra people called Paul a god and then stoned him. Here the same thing happens in reverse' },
      { verse: 15, phrase: 'Three Taverns', note: 'Believers from Rome, probably readers of his letter, walked thirty or forty miles out to meet him' },
      { verse: 25, phrase: 'Isaiah|Esaias', note: 'Jesus quoted this same passage in Mark chapter four, about people who heard his stories without understanding' },
      { verse: 31, phrase: 'no one tried to stop him|without hindrance|no man forbidding him', note: 'The last words of Acts. Paul is still under arrest, but he speaks freely, and the story is still going' },
    ],
    explanation: `Many readers are surprised that Acts stops here. We never learn how Paul’s trial ended, and nobody is sure why. Some think the writer finished while Paul was still waiting; others think he stopped on purpose, because his point was made. At the start of Acts, Jesus said his friends would carry the news to the ends of the earth, and now it has reached the heart of the empire.

Isaiah’s words can sound harsh, but they were a prophet’s grief over his own people, and Paul goes on welcoming everyone who visits.

This road began with a healed man told to keep quiet and women too afraid to speak. Now a prisoner in Rome talks openly about Jesus, and no one tries to stop him.

Last on the road is Philippians, a letter Paul wrote in chains to the church in Philippi, the city of the midnight jail.`,
    ask: 'What happened to Paul after the book of Acts ends?',
  },
];
