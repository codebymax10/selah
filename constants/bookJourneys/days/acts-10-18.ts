import type { StarterJourney } from '@/constants/StarterJourneys';

// Acts 10-18: Doors Open, Across the Sea, and the start of City to City.
// Written to the rules in constants/bookJourneys/index.ts and ROAD.md, in the
// voice of Mark Days 1-4 (constants/bookJourneys/mark.ts).
export const ACTS_10_18: StarterJourney['days'] = [
  {
    theme: 'What God Has Made Clean',
    hook: 'On a rooftop by the sea, Peter sees a sheet full of animals let down from the sky',
    bookId: 'acts', bookName: 'Acts', chapter: 10, verseStart: 1,
    intro: `We left Peter in Joppa, a little port on the coast, lodging with another Simon, a tanner whose house stood by the sea. Today a Roman soldier comes into the story.

He is a Gentile, the Bible’s word for anyone who isn’t Jewish. Devout Jews kept the food laws God had given through Moses, and since a Gentile’s kitchen didn’t keep them, they usually wouldn’t eat at a Gentile’s table or even stay under his roof. The whole chapter turns on that.`,
    marks: [
      { verse: 1, phrase: 'Cornelius', note: 'Cornelius commanded about a hundred soldiers for Rome, the empire ruling Israel, and yet he prays to Israel’s God' },
      { verse: 5, phrase: 'Joppa', note: 'Jonah sailed from this same port to run from God’s call to foreigners. Now, in Joppa, Peter gets his own call' },
      { verse: 14, phrase: 'unclean', note: 'God’s law to Moses named some animals unclean, not to be eaten. Peter has kept that law his whole life' },
      { verse: 28, phrase: 'God has shown me|God hath shewed me', note: 'Peter has worked out what the vision meant. The sheet of animals was really about people' },
      { verse: 45, phrase: 'poured out', note: 'This is Pentecost again, the harvest festival when the Spirit first came in chapter two, now in a Roman’s home' },
    ],
    explanation: `Peter heard Jesus teach, back in Mark seven, that what we eat can’t make us unclean. Yet when the vision comes, his first reply is to tell the Lord no, and it takes three times over before the message begins to sink in. It’s the same Peter we met in Mark, quick to argue, but this time he listens and goes.

The moment I’d point you to is verse forty-four. Peter is still in the middle of his sermon when the Holy Spirit comes on everyone listening, before anyone has been baptized or asked to change a thing. Nobody in that room could say it was Peter’s idea, or that these outsiders had earned their place first. God got there before him.

Peter goes home to Jerusalem next, and some of the believers there want to know why he ate in a Gentile’s house.`,
    ask: 'Why did an angel come to a Roman soldier like Cornelius?',
  },
  {
    theme: 'First Called Christians',
    hook: 'In Antioch, the followers of Jesus are called Christians for the very first time',
    bookId: 'acts', bookName: 'Acts', chapter: 11, verseStart: 1,
    intro: `News travels fast, and by the time Peter is back in Jerusalem, the other apostles and believers there have heard where he has been.

Some of them were sure that a Gentile who wanted to follow Jesus had to become Jewish first, beginning with circumcision, a small cut of the foreskin and the sign of belonging God gave Abraham’s family. Later the scene moves north to Antioch in Syria, one of the largest cities in the Roman world.`,
    marks: [
      { verse: 3, phrase: 'ate with them|didst eat with them', note: 'Sharing a meal meant treating someone as one of your own. That, more than the visit, is what troubles them' },
      { verse: 18, phrase: 'repenting|repentance', note: 'Their objection ends in praise. Even outsiders, they see, can turn around and come back to God' },
      { verse: 20, phrase: 'Gentiles|Greeks|Grecians', note: 'The first to tell outsiders here aren’t apostles but ordinary believers from Cyprus and North Africa, never named' },
      { verse: 26, phrase: 'Christians', note: 'Christian probably began as a nickname from outsiders, meaning the Christ people, followers of God’s promised king' },
    ],
    explanation: `If the first half felt like a rerun, that’s on purpose. Luke tells the whole Cornelius story twice, and Peter brings it up again in chapter fifteen. Ancient books had no headings or bold print, so telling a story in full more than once was a writer’s way of showing it mattered.

Look, too, at where the believers in Antioch came from. They had fled Jerusalem in the persecution after Stephen’s death, the one Saul threw himself into. The trouble Saul helped stir up is what carried the news north, and now Barnabas, who once vouched for him in Jerusalem, fetches him from his hometown of Tarsus to teach in the very church that persecution helped to plant.

Next, a king turns on the church in Jerusalem, and Peter finds himself in prison again.`,
    ask: 'Who was Agabus, and how did he know a famine was coming?',
  },
  {
    theme: 'Peter at the Door',
    hook: 'Peter escapes prison and knocks at a door, but the girl who answers forgets to open it',
    bookId: 'acts', bookName: 'Acts', chapter: 12, verseStart: 1,
    intro: `The king in today’s chapter is Herod Agrippa, a nephew of the Herod who had John the Baptist beheaded in Mark six, and the second Herod on our road. Rome let him rule the Jewish homeland as king, and he worked hard to stay popular with the people of Jerusalem.

Guards in that world answered for their prisoners, and a guard who let one escape could pay with his own life.`,
    marks: [
      { verse: 2, phrase: 'James', note: 'One of the four fishermen Jesus called in Mark one, and the first of the twelve to be killed for following him' },
      { verse: 4, phrase: 'Passover|Easter', note: 'Passover is the festival of Israel’s escape from Egypt. The King James says Easter here, but the word is Passover' },
      { verse: 12, phrase: 'John Mark|also called Mark|surname was Mark', note: 'Early Christians said this John Mark later wrote the Gospel of Mark, from what Peter told him. Keep an eye on him' },
      { verse: 23, phrase: 'worms', note: 'The Jewish historian Josephus also tells how Herod was hailed as a god and then seized by sudden pains' },
    ],
    explanation: `Herod meant to put Peter on trial after Passover, the same festival at which Jesus was arrested and Peter denied him. Back then Peter couldn’t stay awake in the garden for one hour. Now, on the night before his own trial, he sleeps so soundly that the angel has to strike him to wake him. This time his sleep looks like trust.

The chapter begins with Herod and nearly ends with him. He kills James, he means to kill Peter, and then he dies himself, struck down for accepting the crowd’s praise as a god. It is hard to read, and it probably frightened its first readers too. Luke doesn’t dwell on it. He sets one plain line beside it: the word of God kept on spreading.

Peter slips away to another place after this, and from here Acts mostly follows Saul, who is about to set sail.`,
    ask: 'Why was Peter rescued from prison when James was killed?',
  },
  {
    theme: 'Sent Out from Antioch',
    hook: 'A church sends two friends across the sea, and a sorcerer who fights them goes blind',
    bookId: 'acts', bookName: 'Acts', chapter: 13, verseStart: 1,
    intro: `Barnabas and Saul are back in Antioch, and they’ve brought John Mark with them, the young man whose mother’s house Peter ran to after his escape.

Much of today happens in a synagogue, the local Jewish meeting place where the Scriptures, what we call the Old Testament, were read every Sabbath, and a visiting teacher might be invited to speak. Some Gentiles came too, people like Cornelius who worshiped Israel’s God without becoming Jewish.`,
    marks: [
      { verse: 9, phrase: 'also known as Paul|also called Paul|also is called Paul', note: 'Saul isn’t renamed. Like many Jews abroad he probably had two names, and from here Luke uses the Roman one' },
      { verse: 13, phrase: 'John Mark left them|John left them|John departing from them', note: 'Luke doesn’t say why Mark went home. Keep it in mind; two chapters from now it causes real trouble' },
      { verse: 14, phrase: 'Antioch of Pisidia|Pisidian Antioch|Antioch in Pisidia', note: 'Not the Antioch that sent them, but another city of the same name, far inland over the mountains' },
      { verse: 47, phrase: 'light to the Gentiles|light for the Gentiles|light of the Gentiles', note: 'Paul quotes Isaiah. Israel’s own prophet said God’s light was meant to reach every nation on earth' },
    ],
    explanation: `Paul’s sermon tells Israel’s story from Egypt to King David and on to Jesus, much as Stephen’s speech did in chapter seven. Saul probably heard that speech while the coats were piled at his feet. Now the same story is his to tell, and it leads to forgiveness offered to everyone listening.

This chapter also sets a pattern that repeats in town after town. Paul and Barnabas, both Jewish themselves, go first to the synagogue. Many listen gladly, Jews and Gentiles alike, until some of the local leaders turn against them. Then the two move on, and each time the door opens a little wider to outsiders.

Chapter fourteen takes them further inland, and one small town decides they must be gods.`,
    ask: 'Why did Paul make the sorcerer Elymas go blind?',
  },
  {
    theme: 'Called Gods, Then Stoned',
    hook: 'A town hails Paul and Barnabas as gods, then stones Paul and leaves him for dead',
    bookId: 'acts', bookName: 'Acts', chapter: 14, verseStart: 1,
    intro: `Today the road climbs into the hill country of what is now central Turkey, where Paul and Barnabas have reached the town of Iconium.

Later they come to Lystra, a small country town with no synagogue that we hear of. Its people worshiped the old Greek gods, and among themselves they spoke a local language of their own.`,
    marks: [
      { verse: 11, phrase: 'local dialect|Lycaonian language|speech of Lycaonia', note: 'They shout in their own language, so Paul and Barnabas probably don’t grasp what’s happening until the oxen arrive' },
      { verse: 12, phrase: 'Zeus|Jupiter', note: 'Zeus was king of the Greek gods and Hermes their messenger. Older Bibles use the Roman names, Jupiter and Mercurius' },
      { verse: 19, phrase: 'stoned Paul', note: 'Years ago Saul minded the coats while Stephen was stoned. Now Paul is the one under the stones' },
      { verse: 23, phrase: 'elders', note: 'Elders were steady, trusted leaders chosen to look after each young church once the travelers had gone' },
    ],
    explanation: `An old tale was told in this part of the world, and the Roman poet Ovid wrote it down. Zeus and Hermes, the gods your Bible may call Jupiter and Mercurius, once came to the hill country nearby disguised as travelers, and only one poor old couple took them in, while the neighbors who turned them away were punished. Many think the people of Lystra knew the story well and weren’t going to make that mistake.

Paul’s speech here is nothing like his sermon in the synagogue. These people have never read the Scriptures, so he doesn’t quote them. He talks about rain and harvests and the God who made everything, a first taste of what he will say in Athens a few chapters from now.

Back in Antioch, a question is waiting that could split the young church in two.`,
    ask: 'How did Paul survive being stoned and left for dead?',
  },
  {
    theme: 'Saved the Same Way',
    hook: 'Church leaders meet in Jerusalem to settle their biggest argument yet',
    bookId: 'acts', bookName: 'Acts', chapter: 15, verseStart: 1,
    intro: `Home in Antioch, Paul and Barnabas find a church full of Gentile believers, and not everyone thinks that’s enough.

The question is circumcision again, the sign God gave Abraham’s family that they belonged to him. Some believers from Judea insist that Gentiles must be circumcised and keep the law of Moses to be saved. It was a fair question. Jesus was Jewish, so were all the apostles, and in Genesis God had called that sign everlasting.`,
    marks: [
      { verse: 5, phrase: 'Pharisees', note: 'These Pharisees now follow Jesus. They loved God’s law and wanted it kept whole. Paul had once been a Pharisee too' },
      { verse: 11, phrase: 'grace of the Lord Jesus|grace of our Lord Jesus', note: 'Grace means God’s kindness, which nobody can earn. Peter puts Jews and outsiders on exactly the same footing' },
      { verse: 13, phrase: 'James', note: 'Not the James killed in chapter twelve, but Jesus’ own brother, now a leader of the church in Jerusalem' },
      { verse: 20, phrase: 'idols', note: 'These aren’t rules for being saved. Many think the few requests helped Jewish and Gentile believers share meals' },
      { verse: 39, phrase: 'Barnabas took John Mark|Barnabas took Mark', note: 'This isn’t the end of it. Years later Mark is back at Paul’s side, and Paul asks for him by name' },
    ],
    explanation: `This is the last time Peter speaks in Acts, and his final words are about grace. He doesn’t say outsiders can be saved the way Jews are. He says everyone is saved the same way, as a gift, Jews included. James, from the family that once thought Jesus had lost his mind, builds on it, and the letter they send asks for only a handful of things.

Then, a few verses later, Paul and Barnabas fall out over Mark, and Luke doesn’t pretend that good people never quarrel. Barnabas may have had a family reason to give him a second chance, since a later letter tells us Mark was his relative. If the early Christians were right that this is the Mark who wrote the gospel you began with, that patience counted for a great deal.

Tomorrow Paul crosses the sea to Philippi, and to a jail at midnight.`,
    ask: 'How did the apostles settle such a big question together?',
  },
  {
    theme: 'Midnight in Philippi',
    hook: 'In a Philippi jail at midnight, two beaten men sing and the prison doors fly open',
    bookId: 'acts', bookName: 'Acts', chapter: 16, verseStart: 1,
    intro: `Paul is on the road again, this time with Silas, a leader from the Jerusalem church.

Later the road takes them across the sea to Philippi, in the north of what is now Greece. It was a Roman colony, a city settled by retired Roman soldiers and run like a small copy of Rome itself. Many of its people were Roman citizens and proud of it, because citizenship brought real protection under the law. That will matter before the chapter ends.`,
    marks: [
      { verse: 3, phrase: 'circumcised', note: 'Paul did this for the local Jews, who knew Timothy’s father was Greek. It wasn’t about being saved' },
      { verse: 10, phrase: 'we', note: 'The story suddenly says we. Many think Luke, who wrote Acts, joins Paul’s team at this point' },
      { verse: 14, phrase: 'purple', note: 'Purple dye was rare and very costly. Lydia was probably a wealthy businesswoman with a large house' },
      { verse: 25, phrase: 'midnight', note: 'Remember this jail. At the very end of our road you’ll read the letter Paul later wrote to the believers here' },
      { verse: 27, phrase: 'drew his sword|drew out his sword', note: 'A guard who lost his prisoners could be put to death in their place, as Herod’s guards were in chapter twelve' },
    ],
    explanation: `The first three people we meet in Philippi could hardly be more different: a wealthy trader in purple cloth, a slave girl whose owners made money from her, and a jailer in the service of Rome. Luke sets them side by side, and before Paul leaves town, Jesus has changed things for all three.

The ending can puzzle people. Paul isn’t being proud when he refuses to slip away quietly. Officials who had beaten Roman citizens without a trial were in serious trouble, and by making them come in person, Paul probably protected the believers he was leaving behind.

Next, Paul moves on through three more cities, and the last is the most famous of all.`,
    ask: 'Why did Paul silence a slave girl who was telling the truth about him?',
  },
  {
    theme: 'To an Unknown God',
    hook: 'In Athens, Paul spots an altar to an unknown god and makes it his opening line',
    bookId: 'acts', bookName: 'Acts', chapter: 17, verseStart: 1,
    intro: `Paul and Silas have left Philippi and followed the great Roman road west to Thessalonica, the capital of the region.

Later Paul goes on alone to Athens. Its golden age was long past, but it was still the most famous city of learning in the world, crowded with temples and statues of the gods, and with people who loved debating new ideas. Its council of leading men was called the Areopagus, after the hill of Ares, or Mars, where it once met.`,
    marks: [
      { verse: 3, phrase: 'Messiah|Christ', note: 'Messiah means God’s promised king. Few expected him to suffer and die, so Paul shows it from the Scriptures' },
      { verse: 6, phrase: 'caused trouble all over the world|turned the world upside down', note: 'Their enemies mean it as a complaint, but it shows how far the news has already traveled' },
      { verse: 18, phrase: 'Epicurean|Epicureans', note: 'Epicureans thought the gods kept their distance from us. Stoics saw God as the reason running through all things' },
      { verse: 23, phrase: 'unknown god', note: 'Athens had altars to gods with no name, probably so that none would be overlooked. Paul makes one his starting point' },
      { verse: 26, phrase: 'From one man|of one blood', note: 'Paul probably means Adam, the first human God made, right at the start of the Bible' },
    ],
    explanation: `In Thessalonica and Berea, Paul reasons from the Scriptures with people who know them well, and in Berea many Jewish listeners check them every day to see if he is right. In Athens most of his listeners have never read them, so he starts somewhere else: with an altar in their own streets, a line from one of their own poets, and the Creator who gives every person life and breath.

Some of them laugh at the idea of a dead man rising, and Luke doesn’t hide that. It sounded as strange in Athens as it does to many people now. A few believe all the same, and one of them sits on the city’s council itself.

Paul never quotes the Bible’s first page that day, but it’s plainly where he begins, so before Corinth we take a detour to read it: Genesis, and God making the world.`,
    ask: 'What did Paul mean when he said God overlooked people’s ignorance?',
  },
  {
    theme: 'Don’t Be Silent',
    hook: 'Paul makes tents in Corinth, and one night the Lord tells him not to be afraid',
    bookId: 'acts', bookName: 'Acts', chapter: 18, verseStart: 1,
    intro: `From the first page of the Bible we come back to Paul, who has left Athens for Corinth, about fifty miles to the west.

Corinth was a wealthy trading city on a narrow neck of land between two seas, rebuilt by Rome and crowded with sailors, merchants and travelers from everywhere. Paul arrived alone, and a few years later he wrote to the believers in Corinth that he had come to them weak and very much afraid.`,
    marks: [
      { verse: 2, phrase: 'Claudius', note: 'Claudius was the emperor. A Roman writer says the trouble was over one Chrestus, which many think means Christ' },
      { verse: 3, phrase: 'tentmakers|tentmaker', note: 'Paul earned his keep making tents, probably from leather, so nobody could say he preached for money' },
      { verse: 9, phrase: 'don’t be silent|do not be silent|hold not thy peace', note: 'In Mark, Jesus kept telling people not to tell anyone. Now the Lord tells Paul the very opposite' },
      { verse: 12, phrase: 'Gallio', note: 'A stone inscription found at Delphi dates Gallio’s time here to about AD 51, a fixed point for dating Paul’s life' },
    ],
    explanation: `Paul had been forced out of three cities in a row and laughed at in a fourth, and by his own account he came to Corinth afraid. The Lord’s words in the night speak straight to that fear, and Paul, who has rarely stayed anywhere long, stays a year and a half.

Gallio’s ruling matters more than it looks. He was the Roman governor, and he decides that this is an argument about Jewish words and names, not a crime against Rome. Many think a judgment like that gave the believers room to keep speaking for years afterwards, which is exactly what Paul had just been told to do.

On his way home Paul stops briefly in Ephesus and promises to come back if God allows it, and the next chapter finds him there.`,
    ask: 'Why did Paul cut off his hair because of a vow?',
  },
];
