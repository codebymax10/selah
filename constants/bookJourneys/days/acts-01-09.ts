import type { StarterJourney } from '@/constants/StarterJourneys';

// Acts 1-9: Fire, and Scattered.
// Written to the rules in constants/bookJourneys/index.ts and ROAD.md, in the
// voice of Mark Days 1-4 (constants/bookJourneys/mark.ts).
export const ACTS_1_9: StarterJourney['days'] = [
  {
    theme: 'Wait for the Promise',
    hook: 'Jesus is taken up out of sight, and his friends are left staring at the sky',
    bookId: 'acts', bookName: 'Acts', chapter: 1, verseStart: 1,
    intro: `You’ve finished Mark, and today we begin our second book. It’s usually called the Acts of the Apostles. An apostle is someone sent out, and it’s the name for Jesus’ closest friends, the ones who scattered when he was arrested.

The book doesn’t name its author, but early Christians agreed it was Luke, who traveled with Paul. You’ll meet Paul soon, though at first under another name. Luke had already written a gospel, one of the four books about Jesus’ life, and his first line points back to it.`,
    marks: [
      { verse: 1, phrase: 'Theophilus', note: 'We don’t know who Theophilus was. The name means friend of God, and Luke wrote both his books to him' },
      { verse: 5, phrase: 'baptized with the Holy Spirit|baptized with the Holy Ghost', note: 'John the Baptist promised this in Mark’s first chapter: not just water this time, but God’s own Spirit' },
      { verse: 8, phrase: 'ends of the earth|uttermost part of the earth', note: 'This is the map of the whole book: Jerusalem first, then Judea around it, then Samaria, then the wider world' },
      { verse: 26, phrase: 'Matthias', note: 'Casting lots was like drawing straws. They wanted twelve again, probably one for each of Israel’s twelve tribes' },
    ],
    explanation: `Look who is in the upstairs room in verse fourteen. In Mark, Jesus’ family thought he was out of his mind and came to take him home. Now his mother and his brothers are praying alongside his followers. Luke doesn’t say what changed their minds, but something clearly did. Peter is there too, the one named in the message at the empty tomb, already on his feet and leading them.

The biggest change is in Jesus’ last words. All through Mark he told people to keep quiet about him, and the book ended with the women too frightened to speak. Here, as he leaves, he tells his friends the opposite: they are to be his witnesses, in Jerusalem and far beyond it. The time for keeping the secret is over.

First they wait, and the Spirit he promised arrives on a festival morning, with the city full of visitors.`,
    ask: 'Where did Jesus go when he was taken up into the cloud?',
  },
  {
    theme: 'Wind and Fire',
    hook: 'A roar like wind, flames above every head, and a crowd hearing its own languages',
    bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 1,
    intro: `About ten days after Jesus was taken up, his friends are still together in Jerusalem, waiting as he told them to.

Today is Pentecost, a harvest festival held fifty days after Passover, the spring feast that remembers Israel’s escape from Egypt. The name Pentecost simply means fiftieth. Jewish pilgrims traveled to it from all over the known world, so the city is crowded with devout people who grew up speaking other languages.`,
    marks: [
      { verse: 3, phrase: 'tongues of fire|cloven tongues', note: 'In the Old Testament, fire often showed that God was present, as in the burning bush Moses saw' },
      { verse: 9, phrase: 'Parthians', note: 'This list runs from what is now Iran to Rome and North Africa. In effect, the whole known world is in one crowd' },
      { verse: 38, phrase: 'repent', note: 'To repent means to turn around: to stop going your own way and come back to God' },
      { verse: 42, phrase: 'sharing in meals|breaking of bread', note: 'Many think this means shared meals that included the bread and wine Jesus gave his friends at his last supper' },
    ],
    explanation: `If the Holy Spirit is a new idea to you, Peter gives the best way in. In the Old Testament, God’s Spirit came on particular people for particular tasks, a king here and a prophet there. The prophet Joel looked ahead to a day when the Spirit would come on everyone, young and old, men and women, even servants. Peter says that day has arrived, and the crowd is watching it happen.

Then there’s what Peter now says out loud. In Mark chapter eight he was the first of Jesus’ friends to call him the Messiah, the king God had promised, and Jesus told him to tell no one. Today he says it to thousands of people, in the same city where Jesus was crucified.

Next, Peter and John go up to the Temple to pray, past a man who is carried to the gate every day.`,
    ask: 'How could everyone in the crowd hear them in their own language?',
  },
  {
    theme: 'Walking and Leaping',
    hook: 'A man who has never walked goes leaping into the Temple',
    bookId: 'acts', bookName: 'Acts', chapter: 3, verseStart: 1,
    intro: `Since Pentecost the new believers have gone to the Temple every day, as devout Jews did, so that’s where today’s chapter takes place.

The Temple in Jerusalem was the heart of Jewish worship, a huge complex of courtyards, gates and covered walkways around the sanctuary. Prayers were said there at set hours, one of them at three in the afternoon. Giving to the poor was part of worship too, which is why people who couldn’t work sat begging at the gates.`,
    marks: [
      { verse: 6, phrase: 'name of Jesus Christ', note: 'To do something in someone’s name meant doing it on their authority. Peter is clear the power isn’t his own' },
      { verse: 8, phrase: 'leaping|jumping', note: 'The prophet Isaiah once promised a day when the lame would leap like a deer. Luke may want you to hear that echo' },
      { verse: 11, phrase: 'Solomon’s Colonnade|called Solomon’s', note: 'A long roofed walkway along the edge of the Temple courts, big enough for a crowd to gather' },
      { verse: 22, phrase: 'prophet like me|like unto me', note: 'Moses told Israel that God would one day send another prophet like him. Peter says this is Jesus' },
    ],
    explanation: `Peter takes the man by the right hand and pulls him to his feet, and he had seen that done before. In Mark’s first chapter, in Peter’s own house, Jesus took his feverish mother-in-law by the hand and helped her up. This time Peter is the one reaching down.

Mark spent the first half of his book on one question: who is this man? Peter now has answers, and the names he gives Jesus are bold ones: the Holy One, the one who gives life, the prophet Moses promised. He doesn’t spare his listeners, but he speaks as one of them, a son of Abraham talking to his own people, and he allows that they acted without knowing what they were doing. Even now, he says, the door is open.

Peter is still speaking when the priests and the Temple guard arrive, and that’s where the next chapter begins.`,
    ask: 'What did Peter mean when he said God would restore everything?',
  },
  {
    theme: 'They Can’t Stay Quiet',
    hook: 'Two fishermen are put on trial before the council that condemned Jesus',
    bookId: 'acts', bookName: 'Acts', chapter: 4, verseStart: 1,
    intro: `Among the men who come to stop Peter are the Sadducees, the powerful priestly families who ran the Temple. You met them in Mark, testing Jesus with a puzzle about a woman married to seven brothers, because they didn’t believe the dead would rise. So preaching in their Temple that Jesus had risen troubled them twice over.

The council was the Jewish high court in Jerusalem, about seventy priests, elders and teachers of the law, led by the high priest.`,
    marks: [
      { verse: 6, phrase: 'Caiaphas', note: 'Caiaphas was the high priest who put Jesus on trial. Annas, his father-in-law, had held the post before him' },
      { verse: 13, phrase: 'been with Jesus', note: 'They had no formal training in the Scriptures, so their confidence took the experts by surprise' },
      { verse: 20, phrase: 'seen and heard', note: 'This verse is the turning point of the road: the secret Jesus kept in Mark is now something his friends can’t keep' },
      { verse: 27, phrase: 'Herod', note: 'This is the Herod who had John the Baptist beheaded in Mark chapter six. Acts has two more Herods to come' },
      { verse: 36, phrase: 'Barnabas', note: 'His nickname means son of encouragement. Remember him; he’ll stand up for Saul when others are afraid to' },
    ],
    explanation: `It helps to know who is sitting in that room. This is the council that tried Jesus only weeks earlier. That night Peter waited in the courtyard below, warming himself by a fire, and denied three times that he even knew Jesus. Now he faces the same leaders and tells them that the man they condemned is the only one who can save.

Then comes the order to keep quiet, and the secret has turned completely around. In Mark it was Jesus who asked people not to tell, and the women at the tomb said nothing because they were afraid. Now the most powerful men in Jerusalem forbid it, and two of the friends who once ran away answer that they can’t stay silent about what they have seen and heard.

Chapter five tests whether this new community is as good as it looks.`,
    ask: 'Why did the first believers sell their land and share everything?',
  },
  {
    theme: 'If This Is From God',
    hook: 'The apostles are locked in jail overnight, and by morning they’re preaching again',
    bookId: 'acts', bookName: 'Acts', chapter: 5, verseStart: 1,
    intro: `The believers have been sharing what they own, and the last chapter ended with Barnabas selling a field and handing the money to the apostles.

Today begins with one of the hardest stories in Acts, and I’ll say a little about it afterwards. Later you’ll meet Gamaliel, a Pharisee and one of the most respected teachers in Jerusalem. The Pharisees, remember, were devout people who took God’s law seriously, and Gamaliel is a fine example of one.`,
    marks: [
      { verse: 3, phrase: 'lied to the Holy Spirit|lie to the Holy Ghost', note: 'Peter calls this lying to the Holy Spirit, and in the next verse lying to God. To him, they’re one and the same' },
      { verse: 11, phrase: 'church', note: 'Church here means the believers themselves, not a building. They didn’t have any buildings yet' },
      { verse: 15, phrase: 'shadow', note: 'In Mark, crowds pushed just to touch Jesus’ clothes. Now they hope even Peter’s shadow will fall on them' },
      { verse: 34, phrase: 'Gamaliel', note: 'Saul, whom you’ll meet soon, trained under Gamaliel. He says so himself later in Acts' },
    ],
    explanation: `Ananias and Sapphira’s story is hard, and Luke doesn’t soften it. It frightened the first believers too; Luke says so twice. Their wrong wasn’t keeping some of the money, because Peter says the land and the money were theirs to do with as they liked. It was pretending to give it all, probably hoping to be thought as generous as Barnabas. Luke doesn’t explain how they died, and it’s honest to find the story troubling.

Gamaliel, the fairest voice in the council, warns that if this movement comes from God, nobody will be able to stop it, and the rest of Acts puts that to the test. Look at Peter, too. Not long ago he couldn’t admit to a servant girl that he knew Jesus. Now he is flogged for speaking about him, and walks out rejoicing.

Next, the church has grown so large that the apostles need help.`,
    ask: 'Why were the apostles glad after being flogged?',
  },
  {
    theme: 'A Face Like an Angel',
    hook: 'Stephen stands before the council, and his face shines like an angel’s',
    bookId: 'acts', bookName: 'Acts', chapter: 6, verseStart: 1,
    intro: `It’s good to have you back. The believers in Jerusalem now number in the thousands, and every one of them is still Jewish, though from two different backgrounds. Some grew up abroad and spoke Greek. Others were from the homeland and spoke mostly Aramaic, its everyday language.

Widows often had no income of their own in that world, so the church gave them food each day, and that’s where the trouble starts.`,
    marks: [
      { verse: 5, phrase: 'Philip', note: 'Not Philip the apostle but a different man with the same name. Watch for him in chapter eight' },
      { verse: 7, phrase: 'priests', note: 'Even many priests believed. This was still a movement inside Judaism, not one set against it' },
      { verse: 9, phrase: 'Freed Slaves|Freedmen|Libertines', note: 'A synagogue is a Jewish meeting place for prayer and Scripture. This one was for freed slaves and their families' },
      { verse: 15, phrase: 'an angel’s|face of an angel', note: 'Luke may be thinking of Moses, whose face shone after he had been with God. Stephen is accused of insulting Moses' },
    ],
    explanation: `The complaint came from the Greek-speaking side, and the church’s answer is easy to miss. All seven men chosen have Greek names, so they were probably from the very group that felt overlooked. Rather than defend themselves, the apostles handed the work, and the trust that went with it, to the people who had raised the problem. Laying hands on them was a way of setting them apart for the task.

The charges against Stephen may sound familiar. At Jesus’ trial in Mark, people stood up with false testimony and claimed he had threatened to destroy the Temple. Now the same kind of charge comes before the same council, this time aimed at one of his followers.

Stephen gets to answer tomorrow, and he starts a very long way back, with Abraham.`,
    ask: 'Why did Stephen’s teaching make some people so angry?',
  },
  {
    theme: 'The Coats at Saul’s Feet',
    hook: 'Stephen is stoned outside the city, and a young man named Saul minds the coats',
    bookId: 'acts', bookName: 'Acts', chapter: 7, verseStart: 1,
    intro: `Stephen is still standing before the council, accused of speaking against Moses and the Temple, and the high priest asks him if the charges are true.

His answer is the longest speech in Acts, and it’s really Israel’s story, from Abraham to the building of the Temple, in one telling. You don’t need to know these stories already. Watch for three people: Abraham, the father of the Jewish people; Joseph, sold as a slave by his own brothers; and Moses, who led Israel out of Egypt.`,
    marks: [
      { verse: 56, phrase: 'Son of Man', note: 'Son of Man was Jesus’ name for himself. At his trial he told this council they would see him at God’s right hand' },
      { verse: 58, phrase: 'Saul', note: 'Saul is his Jewish name. Later in Acts he goes by his Roman name, Paul, and you’ll come to know him well' },
    ],
    explanation: `Stephen isn’t giving a history lesson; he’s answering the charges. Think about where God appears in his three stories: with Abraham far from home, with Joseph in Egypt, with Moses at a burning bush in the desert. God was never confined to one building, and that is his reply about the Temple. Joseph and Moses were both rejected by their own people before God used them to rescue those people. Stephen speaks as a Jew to fellow Jews, with the sharp words of Israel’s own prophets, and he sees that pattern again in what was done to Jesus.

Luke also slips in a detail that is easy to miss: the men throwing the stones lay their coats at the feet of a young man named Saul. Hold on to that name.

The next chapter opens on the day Stephen is buried, a hard day for every believer in Jerusalem.`,
    ask: 'Why did Stephen ask God not to hold it against his killers?',
  },
  {
    theme: 'A Chariot on the Desert Road',
    hook: 'A royal official reads Isaiah in his chariot, and a stranger runs up beside him',
    bookId: 'acts', bookName: 'Acts', chapter: 8, verseStart: 1,
    intro: `Luke now follows Philip, another of the seven men chosen in chapter six to share out the food.

Much of the chapter happens in Samaria, the region just north of Judea. The Samaritans shared the law of Moses with their Jewish neighbors, but they worshiped on their own holy mountain, and the two peoples had distrusted each other for centuries. Jesus named Samaria in the first chapter, as one of the places his friends would carry the news.`,
    marks: [
      { verse: 3, phrase: 'house to house|every house', note: 'The young man who minded the coats is now hunting believers in their own homes' },
      { verse: 20, phrase: 'your money|Thy money', note: 'Harsh words, but Peter doesn’t give up on Simon. In the next breath he urges him to turn back to God and pray' },
      { verse: 27, phrase: 'Ethiopian|Ethiopia', note: 'Ethiopia here means the kingdom south of Egypt, in what is now Sudan, at the edge of the world Jerusalem knew' },
      { verse: 30, phrase: 'heard the man reading|heard him read|Do you understand', note: 'Reading aloud, even alone, was common then. That’s how Philip could hear what he was reading' },
    ],
    explanation: `The official Philip meets was an outsider in Jerusalem twice over: a foreigner, and a eunuch, which usually meant a man who had been castrated. The law of Moses kept such men out of the assembly of God’s people, so he could probably only go so far into the Temple he had traveled to visit. Yet he was riding home reading Isaiah, and a few chapters after the passage in his lap, Isaiah promises that eunuchs who hold on to God will have a place in his house and a name better than sons and daughters. Luke doesn’t say whether he had read that far.

Jesus’ map is unfolding. The news has reached Samaria, and now it rides south in a chariot toward the ends of the earth.

His question about whom the prophet meant is a good one, so tomorrow we step off the road to read it.`,
    ask: 'Why didn’t the Samaritans receive the Spirit until Peter and John came?',
  },
  {
    theme: 'Who Are You, Lord?',
    hook: 'A light on the Damascus road, and the man hunting believers falls to the ground',
    bookId: 'acts', bookName: 'Acts', chapter: 9, verseStart: 1,
    intro: `Isaiah’s poem about the silent, suffering servant is behind us, and Luke turns back to Saul, last seen dragging believers out of their homes in Jerusalem.

Damascus was a large city in Syria, about a week’s journey to the north, with a big Jewish community and several synagogues. The news about Jesus had already reached it, which is exactly why Saul is heading there.`,
    marks: [
      { verse: 2, phrase: 'the Way|this way', note: 'Before anyone called them Christians, Jesus’ followers were known as people of the Way' },
      { verse: 10, phrase: 'Ananias', note: 'Not the Ananias from chapter five. This one is a believer in Damascus; it was a common Jewish name' },
      { verse: 15, phrase: 'Gentiles', note: 'Gentiles means everyone who isn’t Jewish. The man sent to arrest believers will carry the news to them' },
      { verse: 17, phrase: 'Brother Saul', note: 'The first word a believer says to Saul is brother, and it comes from one of the people he came to arrest' },
      { verse: 27, phrase: 'Barnabas', note: 'This is Barnabas the encourager from chapter four, who sold his field. He and Saul will travel together later' },
    ],
    explanation: `Saul’s first words to the light are a question: who are you, Lord? It is Mark’s big question, first asked in the boat after the storm, and Saul gets the plainest answer yet. Jesus, whose followers he has been hunting, is alive, and takes every attack on them as an attack on himself.

The end of the chapter belongs to Peter. In Mark chapter five he watched Jesus send the mourners away from a dead girl’s room, take her hand and tell her to get up, in Aramaic talitha koum. Now Peter sends the mourners out, kneels, and says Tabitha, get up. If he spoke Aramaic, as he probably did, his words were one letter away from his teacher’s. This is one of my favorite moments in Acts.

Chapter ten finds Peter on a rooftop in Joppa at noon, while a Roman officer’s messengers are already on their way.`,
    ask: 'Why would Jesus choose Saul, of all people?',
  },
];
