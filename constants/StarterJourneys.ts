import { BIBLE_BOOKS, type Translation } from '@/constants/BibleBooks';
import type { Journey, JourneyBasis, JourneyDay, JourneyReading } from '@/lib/journey/types';
import type { OnboardingProfile } from '@/lib/useOnboardingProfile';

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
  'theme' | 'bookId' | 'bookName' | 'chapter' | 'verseStart' | 'verseEnd'
> & {
  explanation: string;
  /** One-line teaser for this day, shown the evening BEFORE it is read (seal
   *  ceremony, home rest card, morning notification). An honest invitation:
   *  name a real question or need the devotional addresses, without clickbait.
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
  days: StarterDay[];
};

export const STARTER_JOURNEYS: StarterJourney[] = [
  {
    key: 'who-is-jesus',
    title: 'Getting to Know Jesus',
    subtitle: 'Discover the person at the center of Christianity and what it means to trust him.',
    blurb: 'Start with a person worth knowing.',
    icon: 'star-outline',
    days: [
      {
        theme: 'You Can Start Here',
        hook: 'What if you do not know what you believe yet?',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 35, verseEnd: 42,
        explanation: `You can be interested in Jesus and still feel awkward about Christianity. Other people seem to know when to pray, what to believe, and where to find things in the Bible. You might just have a question you can't leave alone.

In today's reading, two people begin following Jesus before they know very much about him. When they ask where he is staying, he invites them to come and see. They spend time with him. That is how their relationship begins.

There is a helpful distinction here: learning about someone and getting to know them are connected, but they aren't identical. You could read a friend's biography and still need an actual conversation. Christianity includes beliefs worth understanding, but those beliefs lead us toward a person. Jesus is someone to listen to, trust, and follow.

That doesn't mean switching off your questions. These first followers are asking questions from the start. Nor does it mean every impression you have is Jesus speaking. We get to know him by paying attention to what he actually says and does in Scripture, rather than inventing the version we would prefer.

For this week, give yourself permission to begin there. Read with one simple question in mind: What am I learning about Jesus? You don't need to sound religious or pretend certainty. You can take him seriously enough to listen, even while you are still finding your words.`,
        pause: 'What would you most like to understand about Jesus this week?',
        readings: [{ bookId: 'john', bookName: 'John', chapter: 20, verseStart: 30, verseEnd: 31, note: 'Why these accounts of Jesus were written down' }],
      },
      {
        theme: 'A Seat at the Table',
        hook: 'Do you need to sort yourself out before coming to Jesus?',
        bookId: 'mark', bookName: 'Mark', chapter: 2, verseStart: 13, verseEnd: 17,
        explanation: `It is easy to imagine a future version of yourself who would be better at faith. More disciplined. Less angry. Finally past that habit. Perhaps that person could approach Jesus without feeling embarrassed.

But look at who Jesus sits down to eat with. Levi is a tax collector, and the company at his table draws criticism from religious teachers. Jesus doesn't wait for a room full of respectable people. He explains his presence by comparing himself to a doctor: sick people are the ones who need help.

This teaches us something essential about grace. Grace is God's kindness that we can't earn. Jesus moves toward people who need him, including people whose choices need to change. Their need is the reason to come, rather than a reason to stay away.

There is a difference between being welcomed and being told that everything you do is fine. A good doctor takes an illness seriously precisely because the patient matters. Jesus calls Levi to follow him. His welcome opens the possibility of a different life.

We often reverse that order. We think we must become different so that God will want us. This encounter shows Jesus offering himself to someone who needs a new beginning. Change grows from responding to that invitation.

Bring the real version of yourself to him today. Name one thing you would rather hide, without excuses and without a speech about how terrible you are. You can ask for help before you have the improvement to show for it.`,
        pause: 'What have you been treating as something you must fix before you can approach Jesus?',
      },
      {
        theme: 'What God Is Like',
        hook: 'Where do your assumptions about God come from?',
        bookId: 'john', bookName: 'John', chapter: 14, verseStart: 5, verseEnd: 11,
        explanation: `When you picture God, what comes to mind? An impatient authority figure? Someone disappointed with you? A distant presence who has more important things to do? We all bring assumptions, often shaped by the people who first taught us about him.

Philip asks Jesus to show the disciples the Father. Jesus answers by pointing to himself. To know him is to know what the Father is like. This is one reason Christians give Jesus such a central place: he does more than offer advice about God. He makes God known.

That gives us somewhere solid to begin when our ideas about God conflict. We can look at Jesus. His patience with confused disciples matters. His attention to overlooked people matters. So do his honesty about wrongdoing and his call to follow him. We should let all of him shape our understanding, rather than selecting only the qualities we find comfortable.

Jesus also calls himself the way to the Father. The Christian invitation is to trust him, rather than work out a route to God through being impressive enough or knowing enough. Our hope rests in who he is and what he does for us.

Today, notice one assumption you have carried about God. Then hold it beside what you are learning about Jesus. An assumption can feel familiar without being accurate. You don't have to defend every idea you arrived with; getting to know someone includes allowing them to surprise you.`,
        pause: 'Which assumption about God do you want to examine in light of Jesus?',
      },
      {
        theme: 'Help My Unbelief',
        hook: 'Can trust and doubt exist in the same prayer?',
        bookId: 'mark', bookName: 'Mark', chapter: 9, verseStart: 14, verseEnd: 27,
        explanation: `Sometimes we think faith means feeling completely certain. If doubt turns up, we assume we have failed the test. That can make prayer feel dishonest: either we hide our questions or we stop praying until they are settled.

The father in today's passage takes a different approach. His child is suffering, and he asks Jesus for help. When Jesus speaks about belief, the father admits that he both believes and needs help with his unbelief. He brings his trust and his struggle into the same conversation.

Faith is trust placed in someone. Its strength doesn't come from our ability to maintain a confident mood. What matters is the person we are trusting. This father isn't confident in himself; he is asking Jesus to do what he can't.

The account ends with Jesus helping his son. It isn't a formula promising that every request will have the same outcome if we believe hard enough. That would turn someone else's suffering into a verdict on their faith. What we can see here is that an honest admission of struggle doesn't stop this father from approaching Jesus.

You can do that too. Perhaps you believe God cares but can't understand what is happening. Perhaps you want to follow Jesus but have a question you are frightened to say aloud. Start with the truth. A prayer can be as simple as asking for help with the trust you do have and the trust you are still learning.`,
        pause: 'What would an honest prayer about your doubts sound like today?',
      },
      {
        theme: 'Why the Cross Matters',
        hook: 'Why does Christianity put a cross at the center?',
        bookId: 'romans', bookName: 'Romans', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `If Jesus came to teach kindness, it might seem strange that Christians talk so much about his death. Why put a cross at the center of a faith about love?

Paul's answer is that our problem goes deeper than needing better advice. Sin means turning away from God in how we live, think, and treat other people. It damages relationships, including our relationship with him. We need forgiveness and reconciliation: a broken relationship being put right.

Today's passage says that Jesus died for us while we were still sinners. God didn't wait for us to become lovable enough to help. The cross is his love taking the cost of our rescue seriously. Christians understand Jesus' death as something he did for us, so that we can be forgiven and brought into peace with God.

Notice what this says about both wrongdoing and worth. Our sin matters enough to require more than being brushed aside. And we matter enough that God didn't leave us in it. You don't have to minimize your failures to believe you are loved.

This also changes how we approach an apology to God. We aren't persuading a reluctant person to care. We are responding to the love he has already shown in Jesus. We can admit the truth, ask for forgiveness, and begin to live differently.

Take a moment to thank Jesus for something more specific than being a good example. Thank him for making a way for you to be reconciled to God.`,
        pause: 'How does the cross change what you think you need to do to earn God’s love?',
      },
      {
        theme: 'More Than a Memory',
        hook: 'What difference does it make that Jesus is alive?',
        bookId: 'john', bookName: 'John', chapter: 20, verseStart: 19, verseEnd: 29,
        explanation: `We can admire someone from history without expecting them to have anything to do with our lives now. Their words may inspire us, but the relationship only goes one way.

Christianity makes a different claim about Jesus. His followers said that the person who had been killed was alive again. In today's reading, they meet him, see his wounds, and hear him speak. Thomas moves from refusing to accept their report to addressing Jesus as his Lord and his God.

The resurrection means that the cross was not the end of Jesus' story. Christians believe he defeated death and is alive now. When we pray, we are responding to a living Lord, rather than keeping a teacher's memory alive. When we face death, our hope rests in what he has done, rather than in our ability to think positively.

That is a large claim, and it deserves serious attention. You don't need to pretend it is easy to understand. Thomas's questions are included in the account. So is Jesus' invitation to believe, which reaches beyond those who could see him in that room.

Consider how you have been approaching Jesus this week. As an interesting figure? A source of useful ideas? There is room to begin there, but the resurrection asks us to consider more. If he is alive, getting to know him can become a relationship of trust and response. You can speak to him today about what you are beginning to understand.`,
        pause: 'What would change if you approached Jesus as someone alive and present rather than only a historical teacher?',
      },
      {
        theme: 'Stay Close',
        hook: 'How do you keep going after the first few days?',
        bookId: 'john', bookName: 'John', chapter: 15, verseStart: 1, verseEnd: 12,
        explanation: `Starting something can feel easier than continuing it. You finish a plan, feel encouraged, and then ordinary life returns. You miss a morning. An old reaction comes back. You wonder whether any of it counted.

Jesus describes life with him using a vine and its branches. A branch produces fruit because it stays connected to the vine. He tells his followers to remain in him, to let his words remain in them, and to live in his love.

This helps us understand Christian growth. Love, patience, honesty, and courage develop through an ongoing dependence on Jesus. We can't manufacture that life simply by trying to look like good Christians. We need him, and we keep responding to him.

Remaining is active. In this passage it includes listening to Jesus, praying, and obeying his command to love one another. A relationship with him has a shape in everyday life. It might mean reading a short passage carefully, asking for help before a difficult conversation, or doing the loving thing when you would prefer to avoid it.

Choose a small rhythm you can return to, including after you miss it. Read a little. Speak honestly to God. Act on something you understand. Look for a trustworthy church community where you can learn alongside others.

The purpose of this week was to help you begin knowing Jesus. You don't graduate from needing him when the final day is complete. You keep getting to know him, and you learn to carry that relationship into the life you already have.`,
        pause: 'What simple rhythm will help you keep getting to know Jesus after this week?',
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
        hook: 'Does feeling anxious mean you are failing at faith?',
        bookId: 'psalms', bookName: 'Psalms', chapter: 56, verseStart: 1, verseEnd: 4,
        explanation: `Worry can come with a second problem: feeling guilty for being worried. You believe God cares, so why are you still running through everything that might go wrong? Soon you are anxious about the situation and about whether you are a bad Christian.

Today's psalm gives us a more honest place to start. The writer describes being afraid and choosing to trust God. Fear is present in the same passage as faith. He doesn't wait to feel calm before turning toward God.

That distinction matters. An emotion tells you something about what you are experiencing; it isn't a complete report on your relationship with God. Trust can mean bringing fear to him while your stomach is still tight and your thoughts are still busy. You don't have to produce a peaceful feeling to make the prayer count.

The psalm also names the danger. It doesn't use religious language to pretend that nothing is wrong. Christian trust takes real concerns seriously while remembering that they aren't the only reality. There is also a God to whom we can speak.

Begin this week by being specific. Instead of trying to sound grateful enough or faithful enough, tell God what you are afraid might happen. You can ask for his help without first solving your feelings. This plan is a place to practice that honesty, not a deadline by which your anxiety must disappear.`,
        pause: 'What fear could you name honestly to God instead of feeling ashamed of it?',
        readings: [{ bookId: 'psalms', bookName: 'Psalms', chapter: 62, verseStart: 5, verseEnd: 8, note: 'An invitation to tell God what is really going on' }],
      },
      {
        theme: 'Today Is Enough to Carry',
        hook: 'How much of tomorrow are you trying to live today?',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 25, verseEnd: 34,
        explanation: `Planning and worrying can look similar from the outside. Both involve thinking about the future. But planning helps you decide what to do; worry can keep asking for a certainty that no amount of thinking can provide.

Jesus speaks to people concerned about basic needs: food, drink, and clothing. He points them toward their Father's care and tells them that tomorrow has concerns of its own. He isn't giving a lecture about being better organized. He is teaching them whose care they live under.

His instruction to seek God's kingdom means giving first place to God's ways and purposes. We ask what faithfulness looks like in the day we actually have. We still make responsible plans. We also acknowledge that we can't live all our future days in advance.

That can make the next step smaller. You may need to send an application; you can't decide every employer's response. You may need an honest conversation; you can't control every word the other person will say. Responsibility has limits. Recognizing them doesn't mean you have stopped caring.

Choose one concern today and separate the next useful action from the outcome you can't guarantee. Bring both to God. Then do the action that belongs to today. Jesus doesn't promise a trouble-free tomorrow in this passage. He directs our attention toward a Father who knows what we need, and a present day in which we can follow him.`,
        pause: 'What part of a future concern can you responsibly act on today?',
      },
      {
        theme: 'Make It a Request',
        hook: 'What happens when a circling worry becomes an honest prayer?',
        bookId: 'philippians', bookName: 'Philippians', chapter: 4, verseStart: 4, verseEnd: 9,
        explanation: `A worry often begins as a sentence: What if I can't manage? What if this goes wrong? The sentence repeats, but it never quite becomes a conversation.

Paul invites the Philippians to bring their requests to God, with thanksgiving. That is more personal than telling yourself to stop worrying. A request names what you need and brings it to someone who can hear you. You are allowed to be specific.

Thanksgiving doesn't require calling a painful situation good. It means remembering actual reasons for gratitude alongside the concern: help someone has offered, a need already met, or God's welcome when you pray. Fear can make one uncertain outcome occupy your whole view. Gratitude makes room for things that are also true.

Paul describes God's peace guarding hearts and minds in Christ. He doesn't say that prayer gives us control over outcomes. We are bringing our needs into a relationship, rather than using the correct words to secure a result. Nor does an unsettled feeling afterward mean we prayed incorrectly.

Try turning one recurring worry into a direct request. Ask for the help, provision, courage, or wisdom you need. Add one thing you can honestly thank God for. You can return to that prayer when the thought returns.

The point isn't to perform a technique perfectly. It is to practice talking to God about the things you otherwise carry around alone. A concern can become a conversation, even when the situation remains unfinished.`,
        pause: 'What specific request is underneath the worry you keep returning to?',
      },
      {
        theme: 'Being Limited Is Human',
        hook: 'Do you feel responsible for keeping everything from falling apart?',
        bookId: 'psalms', bookName: 'Psalms', chapter: 131, verseStart: 1, verseEnd: 3,
        explanation: `Sometimes the pressure we feel comes from a job we have quietly given ourselves: make sure nothing bad happens to anyone, and never let anybody down. No one could do that job. Still, we blame ourselves when we can't keep up.

The writer of this short psalm steps back from things too great for him. He describes a quieted soul using the picture of a child with its mother. The child's safety rests in a relationship, without requiring the child to understand or manage everything around them.

This is humility in an everyday form. Humility includes admitting that we are creatures with limits. We can care deeply without knowing everything. We can act responsibly without being responsible for every outcome. God hasn't asked us to become God.

That is different from neglect. Some things really are ours to do, and trust doesn't give us permission to ignore them. But many of us need to learn where a responsibility ends. You can offer someone support without choosing their life for them. You can work carefully and still need rest. You can ask for help before you reach the end of yourself.

Notice one place where you have confused caring with controlling. Bring it to God in plain words. Then consider what it would mean to do your part and leave room for someone else to do theirs. A quiet soul isn't a person who has solved everything. This psalm places its hope in the Lord.`,
        pause: 'Where are you taking responsibility for something you cannot actually control?',
      },
      {
        theme: 'Let Someone Know',
        hook: 'What if receiving help is part of trusting God?',
        bookId: 'galatians', bookName: 'Galatians', chapter: 6, verseStart: 1, verseEnd: 5,
        explanation: `When something is worrying you, it can be tempting to keep it private until you have a better story to tell. You don't want to be dramatic. You don't want to need too much. So you tell everyone you are fine and keep carrying it.

Paul tells Christians to carry one another's burdens. He also speaks about each person carrying their own load. Together, these instructions describe a community where we take responsibility for our lives and help each other with what is heavy. Needing support doesn't cancel your responsibility; having responsibility doesn't cancel your need for support.

This matters for how we understand God's care. We often look for help to arrive as a private feeling of strength. Sometimes care reaches us through a person who listens, prays, brings a meal, or helps with a practical task. Accepting that help can be an act of trust.

You don't need to share everything with everyone. Choose someone trustworthy, and name one thing that would actually help. You could ask them to listen without rushing to advise, check in after a difficult appointment, or sit with you while you make a decision.

Prayer and help from other people belong together. Being part of Christ's community means you are allowed to be the person receiving care sometimes. You won't always have the energy to carry someone else's burden. Today, letting someone know about yours may be the faithful next step.`,
        pause: 'Who could you ask for one specific kind of help this week?',
      },
      {
        theme: 'When Nothing Changes Yet',
        hook: 'Can you trust God without knowing how this will end?',
        bookId: 'habakkuk', bookName: 'Habakkuk', chapter: 3, verseStart: 17, verseEnd: 19,
        explanation: `It is easier to talk about trust after a situation has worked out. Looking back, we can point to what helped. Waiting is different. We don't have the ending, and reassurance can sound empty when it skips that fact.

Habakkuk describes a world where the things people depend on have failed: crops, fruit, and animals. These are serious losses, not minor inconveniences. Yet he chooses to place his joy in God and calls the Lord his strength.

He doesn't predict an immediate turnaround. His confidence has a different basis. God remains worthy of trust even when the visible conditions give him little to celebrate. This is one of the harder things Christian faith asks us to learn: our relationship with God can't depend entirely on getting the outcome we wanted.

That doesn't make disappointment wrong. The book contains searching questions and distress. The closing trust belongs to someone who has brought those struggles to God, rather than someone who has never had them.

If your circumstances are still uncertain, you don't have to announce that everything will be fine. You can say something smaller and truer: I don't know what will happen, and I want to keep turning to God for strength. Let that be enough for today.

Choose a practical way to express that trust while you wait. Keep a commitment, accept support, or pray honestly again. Faithfulness is possible before the explanation arrives.`,
        pause: 'What would trusting God look like today if you did not have to predict the outcome?',
      },
      {
        theme: 'A Practice You Can Return To',
        hook: 'What do you do when the same worry comes back?',
        bookId: '1+peter', bookName: '1 Peter', chapter: 5, verseStart: 6, verseEnd: 11,
        explanation: `You might finish this week and recognize the same worry tomorrow. That doesn't erase what you have learned. A relationship with God is something we practice through changing days, not a lesson we pass once and never need again.

Peter tells his readers to bring their anxieties to God because he cares for them. That reason is the heart of the invitation. We aren't handing our concerns to someone annoyed by the interruption. We are turning toward someone who cares.

The surrounding passage is realistic about hardship. Peter calls for alertness, perseverance, and solidarity with others who suffer. Trusting God doesn't mean becoming passive or expecting life to stop being difficult. It means living through those difficulties with a different source of support and hope.

You now have a few simple ways to respond when worry returns. Name what is frightening you. Turn it into a request. Identify the part that belongs to today. Let someone trustworthy help. You don't need to do all of these in a perfect order. Start with the one you can manage.

Most of all, remember why you can return. God's care is the reason Peter gives, and you don't have to become less needy to qualify for it. If tomorrow is harder than today, you can pray again. If it is lighter, receive that with gratitude. The next step is learning to keep bringing your actual life to the God who cares for you.`,
        pause: 'Which practice from this week will you return to when worry rises again?',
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
        hook: 'Why does the Bible include prayers that sound upset with God?',
        bookId: 'psalms', bookName: 'Psalms', chapter: 13, verseStart: 1, verseEnd: 6,
        explanation: `Sometimes people try to comfort us so quickly that there is no room to say what hurts. We learn to add a positive ending before anyone becomes uncomfortable. Before long, we start doing the same thing in prayer.

But the Bible includes prayers that begin with questions, frustration, and tears. This psalm asks how long God will seem absent. It names sorrow and asks him to respond. Christians call this kind of prayer lament: telling God the truth about suffering and asking for his help.

Lament is part of a relationship with God. The writer keeps addressing him, even when he feels forgotten. He brings the complaint to the very person whose presence he misses. That is a form of faith, although it may sound different from the confident prayers we expect.

The psalm ends in trust, but its opening isn't a mistake to rush past. We have been given the whole prayer. You don't have to force yourself through every stage before you close your eyes tonight.

Start by naming what hurts. You can tell God what you miss, what you don't understand, and what you wish were different. Ask him for the help you need. An honest prayer may be unfinished, emotional, or short. You are still speaking to him. There is room in the life of faith for the words you have been afraid to say.`,
        pause: 'What have you felt you needed to tidy up before saying it to God?',
        readings: [{ bookId: 'psalms', bookName: 'Psalms', chapter: 34, verseStart: 17, verseEnd: 18, note: 'God’s attention to people whose hearts are broken' }],
      },
      {
        theme: 'Love Makes Room for Tears',
        hook: 'Why did Jesus weep when he knew what he would do?',
        bookId: 'john', bookName: 'John', chapter: 11, verseStart: 28, verseEnd: 36,
        explanation: `Knowing the right belief doesn't make loss stop hurting. You can believe in eternal life and still miss someone at breakfast. You can trust God and still find an ordinary reminder unexpectedly painful.

In today's reading, Jesus meets Mary after her brother Lazarus has died. He sees her tears and the grief around her, and he weeps. In the wider account, he will raise Lazarus. Yet knowing what comes next doesn't keep him from entering the sorrow of that moment.

This teaches us something about Christian compassion. Hope doesn't require emotional distance. Jesus doesn't treat grieving people as though they should have understood enough theology to stop crying. His love includes being present with them in their pain.

We can learn to receive that kind of care, and to offer it. When someone is hurting, we don't always need a reason, a lesson, or a sentence beginning with at least. We can listen. We can remember the person they miss. We can stay after the first wave of support has passed.

If you are grieving, let yourself be honest about what today brings. Tears don't contradict love for God. And if you are beside someone who is grieving, consider a simple act of presence. You don't have to explain the loss to be useful. Jesus' tears show us that love can take sorrow seriously even where hope is real.`,
        pause: 'Where do you need space to grieve without being rushed toward a positive conclusion?',
      },
      {
        theme: 'When You Have No Words',
        hook: 'What if all you can bring to prayer is a sigh?',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 22, verseEnd: 27,
        explanation: `Some days prayer feels beyond you. There is too much to explain, or you have explained it so often that you can't bear to begin again. You sit quietly and wonder whether this counts as turning to God at all.

Paul writes about a world that groans and people who groan as they wait for God's promised restoration. In the middle of that unfinished world, the Holy Spirit helps us in our weakness, including when we don't know what to pray.

Christians believe the Spirit is God present and at work in his people. This passage describes his help at the point where our own words run out. Our relationship with God doesn't depend on our ability to produce an articulate account of what is happening inside us.

That is different from assuming that every feeling is a message from God. Paul is speaking about God's help in prayer. The comfort lies in God's understanding and care, rather than in our skill at interpreting ourselves.

You can bring the prayer you have today. It may be one sentence asking for help. It may be the name of the person you are worried about. It may be quiet attention when speaking feels impossible.

You don't have to make your pain easy to understand before approaching God. He already knows more than you can say. Let that give you permission to come without a polished prayer, and without apologizing for how little energy you have.`,
        pause: 'What would you want God to understand today if you did not have to explain it perfectly?',
      },
      {
        theme: 'You Do Not Need a Reason Yet',
        hook: 'Can you stay close to God without explaining your suffering?',
        bookId: 'job', bookName: 'Job', chapter: 2, verseStart: 11, verseEnd: 13,
        explanation: `When something painful happens, people often look for a reason. Sometimes they offer one before they have really listened: perhaps God is teaching you patience, closing a door, or preparing something better. Those explanations may sound comforting to the speaker and crushing to the person who is hurting.

Job's friends begin by coming to him, grieving with him, and sitting quietly. For seven days they don't speak because they see how great his suffering is. Later in the book, their attempts to explain his situation cause further pain. This first response offers a simpler lesson: presence can be loving when explanations would be premature.

The Bible doesn't give us permission to claim that we know the hidden purpose of someone else's suffering. Trusting God's wisdom includes admitting the limits of ours. We can believe that God is good without having a convincing answer to why this particular thing happened.

If you are suffering, you don't owe anyone a lesson that makes your experience easier for them to accept. You can say that you don't know why, and that you would appreciate company, practical help, or prayer.

If you are supporting someone, resist the urge to make their situation meaningful on demand. Ask what would help today. Follow through on something ordinary. Faithful presence may look like bringing dinner or sitting in a waiting room. You can point someone toward God's care by offering your own, without claiming to explain his plans.`,
        pause: 'What kind of support would help you more than another explanation right now?',
      },
      {
        theme: 'Strength Can Include Weakness',
        hook: 'What if God helps you without removing the hard thing?',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 12, verseStart: 7, verseEnd: 10,
        explanation: `It is natural to measure God's help by what changes. The problem goes away, the door opens, or the pain eases. When the difficulty remains, we can wonder whether he has heard us at all.

Paul describes repeatedly asking the Lord to remove an affliction he calls a thorn. He doesn't tell us exactly what it was, and we don't need to guess. The answer he records is that Christ's grace is sufficient and his power is made perfect in weakness.

Paul learns that God's help can take the form of sustaining him in a condition he wanted removed. Weakness doesn't disqualify him from being loved by God or useful to others. His life can show Christ's strength without making him look impressive.

This doesn't make suffering good in itself. It isn't an instruction to refuse help, stay in danger, or stop asking for change. Paul did ask. The passage challenges the assumption that a continuing struggle proves God is absent or that our lives can matter only after we overcome it.

You may be able to do less than you once could. You may need more help than you expected. That doesn't make you a failed version of a Christian. Ask God for what you need today, including the strength to receive care. Your limits are real, and they aren't the full measure of what God can do in your life.`,
        pause: 'Where have you assumed you must become stronger before your life can be useful to God?',
      },
      {
        theme: 'What Hope Actually Promises',
        hook: 'Is Christian hope just believing things will get better soon?',
        bookId: 'revelation', bookName: 'Revelation', chapter: 21, verseStart: 1, verseEnd: 5,
        explanation: `Sometimes hope gets reduced to predicting a better week. We tell ourselves that everything will work out, then feel unprepared when some things can't be put back the way they were.

Christian hope makes a deeper claim. Today's passage describes God dwelling with his people in a renewed creation, where death, mourning, crying, and pain will no longer have a place. God promises to make all things new. The final Christian hope is a world put right by him.

That promise doesn't give us a timetable for relief in our present circumstances. It does tell us that suffering isn't something God plans to leave untouched forever. Death is an enemy he overcomes, and the tears of his people matter to him.

Notice how personal the picture is. God is with his people, wiping away tears. The promised future is about restored life with him, rather than simply escaping everything human or forgetting what love meant.

You don't have to use that future to silence today's grief. It can give you a reason to keep trusting while grief is still here. We can admit that something is terribly wrong and believe God will finally put things right.

When you hear yourself demanding certainty about next week, remember the promise this passage actually gives. We don't know every turn ahead. We do know the future Christians are taught to hope for: life with God, where suffering and death no longer rule.`,
        pause: 'How is the hope of God putting things right different from needing everything to improve immediately?',
      },
      {
        theme: 'Enough for the Next Step',
        hook: 'What can faithfulness look like when life still feels hard?',
        bookId: 'lamentations', bookName: 'Lamentations', chapter: 3, verseStart: 19, verseEnd: 26,
        explanation: `A week of reading can't settle every question or finish anyone's grief. You may be leaving this plan with the same circumstances you brought into it. That doesn't mean nothing valuable has happened.

Today's passage comes from a book of sorrow over devastation. The writer remembers his suffering, then deliberately brings God's mercy and faithfulness to mind. Both belong to the same prayer. He hasn't forgotten the pain in order to speak about hope.

This gives us a realistic way to continue. Faith can include remembering what is true about God when it is difficult to feel it. His mercy isn't a prediction that today's events will be easy. It is a reason to keep turning toward him in the day we have.

You have permission to pray honestly, to grieve, to run out of words, and to accept companionship. You can ask for change without pretending to know why the hard thing happened. You can place your hope in God's promised future while taking the present seriously.

Choose a next step that fits your actual capacity. It might be contacting a trusted person, keeping one ordinary routine, or praying a short psalm again tomorrow. Small doesn't mean meaningless.

You don't need to finish this week with a triumphant account of your suffering. You can finish with a little more honesty and a willingness to keep receiving help. God's faithfulness is something to return to, especially when your own strength feels inconsistent.`,
        pause: 'What manageable next step would help you keep receiving care after this plan?',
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
        hook: 'Who are you trying to impress when you pray?',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 5, verseEnd: 8,
        explanation: `Have you ever heard someone pray and thought you could never do it like that? Their sentences flow. They know the right words. Meanwhile, your own prayer sounds like the beginning of an awkward phone call.

Jesus' teaching takes some pressure off. He warns against praying to impress an audience and against piling up words as though length would make God listen. Prayer is directed to the Father, who already knows what we need.

That means prayer isn't a presentation. We don't have to create a religious version of ourselves before we speak. God's knowledge also means we aren't updating him on facts he missed. We are bringing our lives into a relationship with him: asking, thanking, admitting, and trusting.

Jesus encourages prayer in private because being seen can become the point. Public prayer has a place, but a private conversation removes the need to sound good for anyone else. You can stop halfway through a sentence. You can begin again. You can use the words you would normally use.

Try a short prayer today in a place where you can give it your attention. Tell God one thing that is happening and one thing you need. Then stop without adding filler to make it feel more impressive.

Learning to pray will involve learning more about God, and there is plenty of room to grow. But the starting requirement isn't eloquence. You can speak honestly to the Father now.`,
        pause: 'What would you say to God if you stopped trying to sound like someone who knows how to pray?',
        readings: [{ bookId: 'hebrews', bookName: 'Hebrews', chapter: 4, verseStart: 14, verseEnd: 16, note: 'Why Jesus gives us confidence to approach God' }],
      },
      {
        theme: 'Begin with Who He Is',
        hook: 'Why did Jesus teach us to call God Father?',
        bookId: 'matthew', bookName: 'Matthew', chapter: 6, verseStart: 9, verseEnd: 13,
        explanation: `The person we think we are speaking to changes the way we speak. We might approach a demanding manager carefully, a stranger formally, and someone who loves us with much greater honesty. Our picture of God affects prayer in the same way.

Jesus teaches his followers to begin by addressing their Father in heaven. Father expresses relationship and care; in heaven reminds us that God is greater than us. We come with both trust and respect.

If your experience of a father has been painful or absent, this language may be difficult. You don't have to pretend otherwise. Jesus is teaching us about God's character, rather than claiming that every human father reflects it well. Let what Jesus shows of God help shape the meaning over time.

The prayer begins with God's name, kingdom, and will. To honor his name means wanting him to be known and treated as holy. To seek his kingdom and will means wanting his good rule to shape life here, including our own choices.

This gently expands prayer beyond asking God to support our existing plans. We learn to ask what matters to him. Before your requests today, take a moment to remember who you are addressing. You could thank him for welcoming you, then ask him to help you want what is good. Your concerns still belong in the conversation. Beginning with God helps you bring them to someone greater than the concerns themselves.`,
        pause: 'How does your current picture of God affect the way you talk to him?',
      },
      {
        theme: 'Ask for What You Need',
        hook: 'Are ordinary needs too small to bring to God?',
        bookId: 'luke', bookName: 'Luke', chapter: 11, verseStart: 1, verseEnd: 4,
        explanation: `Some people feel comfortable praying about major crises but hesitate over ordinary needs. Asking for help with work, a meal, or a difficult day can seem too small. Surely God has more important things to attend to.

Yet Jesus includes daily bread in the prayer he teaches. Bread is ordinary, necessary, and something we need again. He makes room for dependence in the middle of everyday life. We are allowed to ask God for what sustains us.

Notice the word our. The prayer is bigger than securing my comfort. When we ask for daily bread, we remember that other people need provision too. Prayer can make us more attentive to the person who doesn't have enough, and more willing to share what we have.

Asking doesn't mean treating God as a way to get everything we want. Needs and wishes aren't always the same, and prayer gives us room to learn the difference. Nor does it replace the ordinary work of earning, planning, or helping. We can ask for provision and participate in providing for someone else.

Name an ordinary need today without apologizing for it. Ask for the food, energy, help, or opportunity you need. Then remember someone whose needs are easy for you to overlook. Your life isn't too mundane for prayer. Jesus deliberately taught us to bring the part of life that will need attention again tomorrow.`,
        pause: 'What ordinary need have you been reluctant to bring to God?',
      },
      {
        theme: 'Tell the Truth About Yourself',
        hook: 'What does God want when you know you have done wrong?',
        bookId: 'psalms', bookName: 'Psalms', chapter: 51, verseStart: 1, verseEnd: 12,
        explanation: `After doing something wrong, we often swing between defending ourselves and attacking ourselves. We explain why it was understandable, or we decide that we are simply a terrible person. Neither response does much to repair the damage.

Confession is another way. It means agreeing with God about what is wrong and bringing it to him honestly. In this psalm, the writer asks for mercy, names his sin, and asks God to renew him. He wants more than relief from feeling guilty. He needs to be changed.

That helps us pray more specifically. Instead of a vague apology for everything, we can name the lie, the cruel comment, or the responsibility we avoided. We don't need excuses to make God merciful. His mercy is the reason we can tell the truth.

Confession also takes the people we have hurt seriously. Asking God for forgiveness doesn't replace apologizing, returning what we took, or accepting appropriate consequences. A changed heart should begin to show up in changed behavior.

Choose one thing you need to admit today. Tell God plainly, ask for forgiveness, and ask for help to act differently. If repair is needed, consider the first responsible step.

The aim isn't to punish yourself with a longer prayer. It is to come back into honesty with God and let that honesty shape your life. You can take your wrongdoing seriously without deciding that it is all you will ever be.`,
        pause: 'What would honest confession include for you today, beyond simply feeling bad?',
      },
      {
        theme: 'You Can Ask and Surrender',
        hook: 'Does trusting God mean you should stop asking for change?',
        bookId: 'mark', bookName: 'Mark', chapter: 14, verseStart: 32, verseEnd: 42,
        explanation: `Sometimes we think surrender means no longer wanting anything strongly. If we truly trust God, perhaps we should stop asking for a situation to change and simply accept it.

In Gethsemane, Jesus prays with deep distress. He asks the Father to take away what lies ahead, and he entrusts himself to the Father's will. Both are present. He is honest about what he desires and willing to obey God.

That gives us a different understanding of surrender. We don't have to disguise our request or pretend the outcome doesn't matter. We can ask boldly and still acknowledge that we don't see everything God sees. Trust leaves the final decision with him.

This passage belongs to Jesus' unique path toward the cross. It isn't a reason to tell someone to remain in abuse or to treat another person's harmful demands as God's will. Following God includes taking truth, justice, and safety seriously.

Bring a request that matters deeply to you. Ask for the change you want, without weakening the words to sound more spiritual. Then ask God to help you trust and follow him through the answer, including if the answer is difficult to understand.

You may need to pray that more than once. Jesus returned to prayer in the garden. Surrender can be something we keep practicing, with real feelings and real requests, rather than a calm sentence we manage to say once.`,
        pause: 'What request do you want to bring honestly to God while leaving room for his wisdom?',
      },
      {
        theme: 'Prayer Changes What We Notice',
        hook: 'Who tends to be missing from your prayers?',
        bookId: '1+timothy', bookName: '1 Timothy', chapter: 2, verseStart: 1, verseEnd: 6,
        explanation: `Our prayers can gradually become as narrow as our to-do lists. We bring our deadlines, our worries, and the people closest to us. Those things matter, but they aren't the whole world God cares about.

Paul urges prayer for all people, including those in authority. He connects that wide concern with God's desire for people to be saved and know the truth. Christian prayer learns to look beyond the people whose wellbeing directly affects our own.

Praying for someone doesn't mean approving of every choice they make. You can ask God to give a leader wisdom, restrain harm, and protect people affected by their decisions. You can pray for a difficult neighbor without pretending the relationship is easy. Love can begin with wanting another person's real good.

This also helps us remember that Jesus is the mediator between God and humanity: the one through whom we approach God. We aren't trying to make ourselves powerful enough to control another person's future. We are asking God to care for them in ways we can't.

Think of someone who wouldn't usually make your prayer list. Ask for something concrete and good for them. Then pay attention to whether there is a small way you could act with care as well. Prayer won't make every relationship simple. It can make us less willing to treat other people as though they are only obstacles in our own story.`,
        pause: 'Who could you pray for today whose needs rarely enter your attention?',
      },
      {
        theme: 'Keep the Conversation Going',
        hook: 'How can prayer become part of an ordinary day?',
        bookId: '1+thessalonians', bookName: '1 Thessalonians', chapter: 5, verseStart: 14, verseEnd: 24,
        explanation: `A quiet room and an uninterrupted morning can help us pray. They can also become conditions we wait for indefinitely. Real life contains commutes, children, interruptions, tiredness, and days that begin before we feel ready.

Paul tells the Thessalonians to pray continually and give thanks in all circumstances. Around those instructions, he writes about patience, helping the weak, and seeking good for others. Prayer belongs inside an active life of love.

Praying continually doesn't mean speaking without stopping or feeling guilty whenever you think about something else. It points toward a life that keeps turning to God. A set time can support that habit, and brief prayers can carry it into the rest of the day.

You might ask for patience before answering a message. Thank God when someone helps you. Admit a wrong response as soon as you notice it. Bring a person's name to him while you walk. These ordinary moments can become part of the conversation.

Giving thanks in all circumstances also differs from calling every circumstance good. We can be grateful for God's care and for real kindness while still grieving what is wrong.

Choose one regular moment to attach a short prayer to this week. Keep it simple enough to return to after you forget. The point is a growing relationship, not a flawless record. You now have permission to use ordinary words, bring real needs, and begin again. Keep talking to the God you are learning to know.`,
        pause: 'What ordinary moment could become a reminder to turn toward God each day?',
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
        hook: 'Are you treating your relationship with God like a review?',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 2, verseStart: 1, verseEnd: 10,
        explanation: `Imagine ending every day with a review of whether you have done enough to be loved. Helpful today: a few points. Impatient again: lose several. Remembered to pray: perhaps back in credit. It would be exhausting to live in any relationship that way.

Yet many of us approach God with an invisible scorecard. Paul gives the Ephesians a different starting point. Salvation, being rescued from sin and brought into life with God, is his gift. We receive it through faith. We can't boast that we earned it.

That is grace. God acts from his mercy and love toward people who need rescue, rather than waiting for them to become impressive candidates. You can take a deep breath before you have a successful day to report.

Paul then says we are created in Christ for good works. Those actions matter, but notice their place in the argument. We aren't doing them to purchase the rescue. They belong to the new life God gives us. Receiving love and responding to love is a very different way to live from anxiously trying to qualify for it.

Today, notice when you begin calculating your value in God's eyes. If you have done wrong, admit it and make the needed change. If you have done good, give thanks. Neither moment requires restarting a competition for God's affection.

This week is about learning to live from grace. It can free us to grow because we are no longer spending all our energy proving that we deserve to begin.`,
        pause: 'Where do you notice yourself trying to earn a place with God?',
        readings: [{ bookId: 'titus', bookName: 'Titus', chapter: 3, verseStart: 3, verseEnd: 7, note: 'God’s mercy as the starting point of our rescue' }],
      },
      {
        theme: 'Come Out of Hiding',
        hook: 'What do you expect God to do when you come back?',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 11, verseEnd: 24,
        explanation: `After you have let someone down, returning can feel harder than staying away. You rehearse an apology and imagine their disappointment. Perhaps they will let you back, but things will always feel colder now.

Jesus tells a story about a son who wastes what his father has given him and decides to return home. Before he delivers his entire prepared speech, his father runs to meet him, embraces him, and welcomes him as a son.

The story shows the joy of receiving someone who was lost. It doesn't pretend the son's choices were harmless. He recognizes that he has sinned, and he comes home. But the father's response is more generous than the reduced place the son planned to request.

That is a helpful correction to the idea that repentance means persuading God to be kind. Repentance is turning back toward him, admitting the wrong direction and beginning to take a different one. We come because his mercy makes returning possible.

You may have been absent from prayer or carrying something you don't want to admit. You don't need to spend another week inventing the perfect apology. Begin with the truth and ask for forgiveness.

Human relationships can also need repair, boundaries, and time; this story doesn't erase those responsibilities. It does show the character of the God Jesus invites us to approach. Returning to him is a reason for joy. You can take that first step before you feel worthy of the welcome.`,
        pause: 'What are you expecting from God that makes returning to him feel difficult?',
      },
      {
        theme: 'When Someone Else Gets Grace',
        hook: 'Why can another person’s welcome feel unfair?',
        bookId: 'luke', bookName: 'Luke', chapter: 15, verseStart: 25, verseEnd: 32,
        explanation: `It is possible to love the idea of grace until someone else receives it. Especially someone who has done less work, made worse choices, or received attention while your faithfulness went unnoticed.

The older brother in Jesus' story is angry about the celebration for his brother. He describes his years of service and compares what each of them has received. He has remained at home, but he speaks as though life with his father were an unpaid debt.

The father comes out to him too. His response reminds the older son of their relationship and invites him to share the joy of his brother's return. Both sons need to receive the father's love, although their struggles look different.

This can reveal something uncomfortable in us. We may be obeying God partly to establish that we deserve more than other people. When they receive kindness, it threatens the arrangement we thought we had earned.

Grace doesn't make faithfulness pointless or wrongdoing unimportant. It does challenge the idea that God's love is a prize that becomes less valuable when he offers it to someone else. Another person's welcome doesn't reduce your belonging.

Notice one comparison that has been making you resentful. Tell God about it honestly. Then consider what it would mean to receive his love without using someone else's failures to prove your worth. You are allowed to enjoy being close to him, rather than keeping a record of why you deserve more.`,
        pause: 'Whose experience of kindness has been making you compare rather than rejoice?',
      },
      {
        theme: 'You Are Allowed to Belong',
        hook: 'Do you feel like a guest who could overstay with God?',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 14, verseEnd: 17,
        explanation: `Being welcomed once and feeling that you belong are different experiences. A guest watches for signs that it is time to leave. A child can ask for help, open a conversation, and expect the relationship to continue beyond a good afternoon.

Paul uses the language of adoption to describe believers' relationship with God. Through the Spirit, they address him as Father. They are his children and heirs with Christ. This is stronger language than being tolerated at a distance.

Christian belonging rests in what God has done through Jesus. It isn't an award for naturally confident or religious people. The Spirit leads us into a relationship in which we can approach God as our Father, rather than living as though fear must drive every interaction.

That doesn't mean we always feel secure, or that being God's children protects us from suffering. Paul mentions suffering with Christ in the same passage. Belonging continues through difficult experiences; it isn't proved by their absence.

You might need time for this truth to feel familiar. Start by noticing how you approach God when you need something. Do you speak as though your presence is an inconvenience? Do you feel you must make a good case before he will care?

Today, try beginning your prayer with the relationship Jesus makes possible. Address God as Father and tell him what you need. You can be respectful without keeping yourself at a distance. Children have things to learn, but they are still children while they learn them.`,
        pause: 'What might change in your prayers if you believed you belonged with God?',
      },
      {
        theme: 'Correction Is Not Rejection',
        hook: 'Can God love you and still ask you to change?',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 12, verseStart: 5, verseEnd: 11,
        explanation: `If love means approving of everything, then correction will always feel like rejection. The moment someone points out a problem, we hear that we have lost our place with them.

Hebrews describes God's discipline as part of his care for his children. Discipline here includes training that helps them share in his holiness, learning to live in a way that reflects his goodness. The goal is growth, even when the process is uncomfortable.

We need to read this carefully. The passage doesn't authorize cruel parenting, spiritual control, or someone claiming that their harmful behavior is God's correction. Nor can we look at every painful event and confidently announce which mistake God is punishing. The point is that God's commitment to his children includes forming them.

Grace therefore gives us a reason to be teachable. We can discover that we were wrong without deciding we are unwanted. Scripture may challenge an excuse. A trustworthy person may name a pattern we have avoided. We can consider the correction honestly and act on what is true.

Think about one area in which you have become defensive. Is there something specific you need to learn or change? Ask God for the courage to face it without turning it into a verdict on your entire worth.

You are loved as someone who can grow. God's kindness doesn't leave you trapped in every familiar habit. It gives you a secure reason to become more honest, more responsible, and more willing to learn.`,
        pause: 'What correction could you consider more honestly if you did not hear it as rejection?',
      },
      {
        theme: 'Love Becomes Something We Do',
        hook: 'How does receiving God’s love change an ordinary relationship?',
        bookId: '1+john', bookName: '1 John', chapter: 4, verseStart: 7, verseEnd: 12,
        explanation: `Being told to love people can sound like another demand on a tired person. Be more patient. Give more. Care better. If that is all we hear, we may end up performing kindness while becoming resentful underneath.

John begins somewhere else: love comes from God, and God has shown his love by sending his Son. Our love for others is a response to being loved first. We receive before we are asked to give.

This doesn't mean waiting until we feel wonderfully loved before doing anything difficult. It means remembering the source and reason for Christian love. We are learning to treat others with the kind of generosity God has shown us. Their usefulness, success, or ability to repay us isn't the measure of their value.

That can make love quite ordinary. We listen without preparing our defense. We give someone credit. We help with a task no one will notice. We speak truthfully and kindly when silence would be easier.

Love also needs wisdom. It doesn't require giving someone unlimited access to hurt you or agreeing to every request. Wanting a person's good can include a clear boundary and an honest no.

Choose one relationship to bring before God today. First, thank him for a specific way he has shown you kindness. Then consider one concrete way to express love in that relationship. You don't need a grand gesture. The love you have received can take a practical form in the next conversation.`,
        pause: 'What is one concrete way you could respond to God’s love in how you treat someone today?',
      },
      {
        theme: 'Loved on an Ordinary Tuesday',
        hook: 'What remains true when you no longer feel inspired?',
        bookId: 'romans', bookName: 'Romans', chapter: 8, verseStart: 31, verseEnd: 39,
        explanation: `An encouraging week can leave you feeling closer to God. Then an ordinary day arrives and you feel very little. The reading seems familiar. Prayer is distracted. You wonder whether the closeness was real.

Paul grounds confidence in God's love in something steadier than our feelings. He points to God giving his Son, to Christ's death and resurrection, and to Christ interceding for his people. His conclusion is that nothing in creation can separate them from God's love in Christ Jesus.

The passage names real hardships. Trouble, deprivation, danger, and death aren't evidence that God's love has failed. Paul is writing about a love that holds through them, rather than promising they will never happen.

Your emotional life will change too. Some days you will find it easy to receive this truth. Other days you may need to read it slowly and ask for help believing it. A quiet feeling doesn't overturn what Jesus has done.

As this week ends, take one truth with you: you are invited to live from God's love, rather than spend each day trying to manufacture it. Let that shape both repentance when you do wrong and gratitude when you do good.

You can keep a small reminder somewhere you will see it during an ordinary week. God has shown his love in Jesus. Return to that fact when your inner scorecard reappears. There is more growing to do, and love is the place from which you can begin again.`,
        pause: 'Which truth about God’s love do you want to remember on days when you do not feel it?',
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
        hook: 'What gives a person value before they have achieved anything?',
        bookId: 'genesis', bookName: 'Genesis', chapter: 1, verseStart: 26, verseEnd: 31,
        explanation: `Most of us learn early how people get valued: be useful, attractive, successful, or easy to like. Even if we reject those standards in theory, we can still use them on ourselves before breakfast.

The Bible begins with a different account of human worth. God makes human beings in his image and calls his creation very good. Before there is a career, a reputation, or a religious achievement, there is a person made by God.

Being made in God's image means that human life has a dignity we didn't invent and can't award selectively. It also comes with a task: humanity is given responsibility within creation. We are meant to represent God's good care in how we live in his world.

This is the starting point of the Bible's story. Wrongdoing will matter deeply, but it isn't the first thing the Bible says about us. We are created by God, with worth and purpose. That changes the questions we ask. Instead of only asking how to become more impressive, we can ask how to care faithfully for what God has entrusted to us.

Today, notice someone you are tempted to judge by their usefulness, including yourself. Remember that being made in God's image comes before those comparisons. Then choose one small way to treat that person with dignity. The Bible's opening claim about humanity becomes meaningful when it changes how we see an actual human being.`,
        pause: 'Where have you been measuring human worth by achievement or usefulness?',
        readings: [{ bookId: 'james', bookName: 'James', chapter: 3, verseStart: 7, verseEnd: 10, note: 'Why being made in God’s likeness changes how we speak to people' }],
      },
      {
        theme: 'Why We Hide',
        hook: 'Why is admitting wrong often harder than doing it?',
        bookId: 'genesis', bookName: 'Genesis', chapter: 3, verseStart: 1, verseEnd: 13,
        explanation: `Think about the small moves we make after doing something wrong. We leave out a detail. We explain what the other person did first. We stay busy so there is no time to discuss it. Hiding rarely requires a physical hiding place.

In Genesis, the first humans distrust God's instruction, take what he has forbidden, and then hide. When questioned, blame follows. The story shows sin damaging trust in God and honesty between people. It is a pattern we can recognize in ourselves.

Sin is more than accidentally breaking an unfamiliar rule. At its root is a decision to go our own way rather than trust God's goodness and authority. The results spread outward. We hurt others and then build defenses that make repair harder.

God's questions bring the people into the open. There are consequences, and the rest of the Bible will unfold God's response to the brokenness introduced here. For now, notice how quickly wrongdoing turns into hiding, and how little hiding actually repairs.

You don't need to blame yourself for everything that is wrong in your life. But where you do have responsibility, honesty is a better beginning than a convincing excuse. Name one thing you have been avoiding. Ask God for the courage to tell the truth about your part. We need help because the problem is real, and telling the truth makes it possible to receive that help.`,
        pause: 'What is one situation in which you could stop defending yourself and take honest responsibility?',
      },
      {
        theme: 'Blessed for Someone Else',
        hook: 'What if God’s gifts are meant to reach beyond you?',
        bookId: 'genesis', bookName: 'Genesis', chapter: 12, verseStart: 1, verseEnd: 9,
        explanation: `It is natural to ask what faith will do for our own lives. Will it give me peace, direction, or a stronger sense of purpose? Those are understandable questions. The Bible also teaches us to ask who else might benefit from what God gives us.

God calls Abram to leave what is familiar and promises to bless him. The promise reaches beyond one man's future: through him, all the families of the earth will be blessed. God begins a particular relationship with a purpose that includes others.

A blessing is a gift of God's goodness. In this passage, being blessed also brings a calling to become a blessing. Abram is part of a larger story than personal success. Later, the Bible will connect God's promises to Abraham with the good news of Jesus reaching the nations.

This helps us hold our own gifts differently. Time, ability, money, hospitality, and experience can become ways to serve. We don't need to be wealthy or influential before our lives can bring good to someone else.

Look at something you already have rather than something you wish you had. Perhaps you know how to do a task someone finds difficult. Perhaps you have room at a table or time for a conversation. Ask how that gift could benefit a particular person today. Learning to trust God includes learning that his goodness doesn't need to stop with us.`,
        pause: 'What have you been given that could become a practical good for someone else?',
      },
      {
        theme: 'Rescue Comes Before the Rules',
        hook: 'Why do the commandments begin by remembering a rescue?',
        bookId: 'exodus', bookName: 'Exodus', chapter: 20, verseStart: 1, verseEnd: 17,
        explanation: `If you open the Bible expecting a list of requirements, the Ten Commandments can seem to confirm your suspicion. Follow these rules and perhaps God will decide you are worth helping.

But notice how the passage begins. God identifies himself as the one who brought Israel out of slavery in Egypt. The rescue has already happened. These instructions are given to people he has delivered, teaching them how to live in relationship with him and one another.

The order is important. Obedience is a response to God's action, rather than the price Israel paid to escape slavery. The commands also concern real relationships: worship, rest, family, truthfulness, property, and human life. God cares about what freedom becomes in everyday practice.

Christians read these commands as part of the larger Bible story, fulfilled in Christ and applied through his teaching. They still show us that God's care includes a moral shape for life. A relationship with him can't remain separate from how we treat people.

We often want either acceptance without change or rules that let us earn acceptance. Scripture gives us a more demanding and more generous picture: God rescues, and his rescued people learn to live differently.

As you read, choose one command that touches an ordinary part of your week. Consider whose good it protects. That question can help you see obedience as a response to God's care, rather than an arbitrary test of how religious you can be.`,
        pause: 'Which command becomes clearer when you consider whose wellbeing it protects?',
      },
      {
        theme: 'Faith Has Neighbors',
        hook: 'Can worship be sincere if we ignore how we treat people?',
        bookId: 'isaiah', bookName: 'Isaiah', chapter: 1, verseStart: 10, verseEnd: 20,
        explanation: `It is possible to be busy with religious activity and still avoid the thing God is asking us to face. We attend, sing, read, and pray while making peace with unfairness in the rest of our lives.

Through Isaiah, God confronts people whose worship sits alongside serious wrongdoing. He tells them to turn from evil, seek justice, correct oppression, and care for vulnerable people. The issue isn't that worship itself is worthless. It is that worship can't serve as a cover for refusing God's ways.

The prophets are God's messengers calling his people back to faithfulness. They help us see that sin includes more than private habits. It includes the ways people use power, withhold justice, and overlook those who need protection.

This matters when we imagine spiritual growth as simply feeling closer to God during a quiet moment. A growing relationship with him should make us more honest and attentive outside that moment. Prayer belongs beside fair treatment, not in place of it.

You aren't responsible for solving every injustice today. Begin with the relationships and responsibilities you actually have. Is someone being ignored? Are you benefiting from an arrangement you know is unfair? Is there a person whose needs you keep explaining away?

Ask God to help you see clearly, then take one appropriate action. A corrected payment, an honest report, or speaking up for someone can be part of worship taking its proper place in a whole life.`,
        pause: 'Where might your treatment of someone need to catch up with the faith you express?',
      },
      {
        theme: 'More Than Trying Harder',
        hook: 'What do we need when knowing better has not changed us?',
        bookId: 'ezekiel', bookName: 'Ezekiel', chapter: 36, verseStart: 22, verseEnd: 28,
        explanation: `Most of us know the experience of making a sincere promise and breaking it. We meant to be patient. We meant to tell the truth. We knew what was right, and knowing didn't seem to be enough.

The Bible's story reaches that problem repeatedly. God's people receive his instructions and still turn away. In today's passage, spoken to Israel, God promises cleansing, a new heart, and his Spirit within them. He will act to renew them from the inside.

In the Bible, the heart includes our desires, decisions, and loyalties. A new heart means more than learning a few better techniques. God's people need him to change what they love and the direction in which they live. Christians understand this promise as part of the story that leads to the new life Jesus gives through the Spirit.

This doesn't make our choices irrelevant. The promised change leads toward obedience. But it tells us why self-improvement alone can't carry the whole weight of Christian living. We need God's forgiveness and ongoing work in us.

Where have you been relying entirely on another forceful promise to yourself? Bring that pattern to God. Ask for help with the desire beneath the behavior, and take the practical step that is yours to take. You can remove an opportunity for wrongdoing, seek accountability, or make an apology. Those actions can become responses to God's help, rather than attempts to prove you no longer need any.`,
        pause: 'What pattern in your life needs God’s help at the level of desire, not just willpower?',
      },
      {
        theme: 'God Comes Near',
        hook: 'Why did God enter human life instead of sending more advice?',
        bookId: 'john', bookName: 'John', chapter: 1, verseStart: 1, verseEnd: 18,
        explanation: `Advice can be helpful, but there are moments when what we need most is for someone to come. A message about caring is different from a person showing up and sharing our situation.

John opens his account of Jesus with the claim that the Word was with God and was God, and that the Word became flesh. Christians call this the incarnation: God the Son becoming truly human. Jesus is God's own coming among us.

This is a major turn in the Bible's story. The God who creates, calls, rescues, and promises renewal enters human life. John says that Jesus makes the Father known. We learn God's character by paying attention to him, including his grace and his truth.

The incarnation also tells us that ordinary human life isn't beneath God's attention. Jesus' humanity is real. Christianity doesn't invite us to escape being human in order to get close to God. It invites us to know God through the Son who became human for us.

As you read, resist turning Jesus into only an inspirational teacher. John is making a larger claim. Consider what it means for the questions you have brought to this plan. God has made himself known through a person we can listen to and learn from.

Choose one thing about Jesus to pay closer attention to: how he welcomes, what he challenges, or what he says about his Father. The story becomes personal as we begin to know the one at its center.`,
        pause: 'What does God coming near in Jesus change about how approachable you imagine him to be?',
      },
      {
        theme: 'A New Beginning Is Possible',
        hook: 'Can your past be real without deciding your whole future?',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 5, verseStart: 14, verseEnd: 21,
        explanation: `We sometimes give people a permanent name based on an old chapter: the unreliable one, the angry one, the person who failed. We can do the same to ourselves until change begins to feel dishonest, as though the old version is the only real one.

Paul describes those who belong to Christ as a new creation. He connects this new life with Jesus' death and resurrection and with reconciliation to God. Reconciliation means a broken relationship being restored. God acts through Christ to bring people back to himself.

A new beginning doesn't mean our history never happened. Forgiveness can coexist with consequences, repair, and a long process of learning different habits. What changes is that the past no longer has the authority to define every possibility ahead. Life in Christ gives us a new belonging and a new direction.

Paul also says that reconciled people receive a work of reconciliation. Having received God's welcome, they carry the message of that welcome to others. The rescue becomes something to share, rather than a private improvement project.

Consider one label you have treated as final. Is it an honest description of something that needs attention, or have you turned it into a claim that you can't change? Bring both your responsibility and your hope to God. You can begin living differently without pretending that nothing happened. The Christian story makes room for real forgiveness and a real next chapter.`,
        pause: 'What old label has been making it difficult for you to believe a new direction is possible?',
      },
      {
        theme: 'Nobody Learns This Alone',
        hook: 'Why does the Bible’s story lead into a community?',
        bookId: 'acts', bookName: 'Acts', chapter: 2, verseStart: 42, verseEnd: 47,
        explanation: `You can learn a lot from reading alone. You can't practice every part of following Jesus alone. Patience, generosity, forgiveness, and being helped all require other people to become more than ideas.

Acts describes the early Christians devoting themselves to the apostles' teaching, shared life, meals, and prayer. They respond to needs with generosity. The news of Jesus forms a community with habits, relationships, and practical responsibilities.

This is where the Bible's story takes people who receive Christ. They are brought into a family of believers. Church, at its best, is a community learning to worship God, understand Scripture, and love one another because of Jesus.

Real churches contain imperfect people and need accountability. This passage doesn't ask you to ignore harmful behavior or treat leaders as beyond question. It gives a picture by which communities can examine themselves: are people learning, praying, sharing, and caring for one another?

If you are new to faith, you don't have to arrive at church already knowing how everything works. Look for a community that takes Jesus and Scripture seriously, welcomes questions, and treats people with care. Start with a conversation or a visit.

An app can support your reading and prayer. It can't become the person who brings you a meal, notices when you disappear, or lets you learn generosity by meeting their need. Part of growing in faith is allowing actual people to know you.`,
        pause: 'What is one step you could take toward learning about Jesus alongside other people?',
      },
      {
        theme: 'The Ending Changes Today',
        hook: 'Why does the Bible’s future make ordinary faithfulness matter?',
        bookId: '1+corinthians', bookName: '1 Corinthians', chapter: 15, verseStart: 50, verseEnd: 58,
        explanation: `It can be difficult to keep doing good when you can't see much result. An act of care is forgotten. A faithful effort seems small. We wonder whether anything lasting comes from ordinary obedience.

Paul closes his teaching about resurrection by telling Christians that their work in the Lord isn't in vain. The connection matters. Because God will overcome death and raise his people, life lived in response to Jesus has a future beyond what we can measure now.

The Bible's story began with God's good creation and followed humanity's broken trust, God's promises, and his rescue through Jesus. It ends in the confidence that death and sin won't have the final say. Christians live in the middle of that story, with the Spirit's help and a hope they didn't create themselves.

That makes today's choices meaningful. We can work honestly, love patiently, repent when we are wrong, and care for what God has made. We don't need immediate applause to know that faithfulness matters to him.

You now have a way to orient yourself as you read more of the Bible. Ask what a passage shows about God, what has gone wrong, and how it fits his work of rescue and renewal. Then ask how to respond.

Choose one ordinary responsibility to carry with greater care today. The big story isn't only information to remember. It gives us a reason to live with hope in the actual places and relationships God has entrusted to us.`,
        pause: 'What ordinary act of faithfulness becomes more worthwhile in light of the hope of resurrection?',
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
        hook: 'When does learning about faith begin to change your life?',
        bookId: 'james', bookName: 'James', chapter: 1, verseStart: 19, verseEnd: 27,
        explanation: `It feels good to understand something new. We underline a sentence, save a passage, and think that is exactly what I needed. But recognition and response are different things. You can agree with advice about listening and still interrupt the next person who speaks.

James compares hearing God's word without acting on it to looking in a mirror and immediately forgetting what you saw. The point of a mirror is that it helps you respond to what is actually there. Scripture also deserves a response beyond admiration.

James makes the application concrete: listen carefully, be slow to anger, control your speech, and care for vulnerable people. Following Jesus reaches into the next conversation and the needs around you. It isn't limited to the moments when you are reading about him.

This isn't a demand to fix your whole life today. A more useful question is: What do I already understand well enough to act on? Perhaps you know you owe someone an apology. Perhaps you keep postponing a practical kindness. Begin there.

Choose one action before you close this reading. Make it specific enough that you will know whether you did it. Learning is still valuable; it gives us something true to respond to. But the purpose of this week is to help what you are learning become visible in ordinary life. One honest act of obedience is a good place to start.`,
        pause: 'What do you already understand about following Jesus that you could act on today?',
        readings: [{ bookId: 'luke', bookName: 'Luke', chapter: 6, verseStart: 46, verseEnd: 49, note: 'Jesus connects a firm foundation with acting on his words' }],
      },
      {
        theme: 'The Person in Front of You',
        hook: 'How often do we wait for a convenient person to love?',
        bookId: 'luke', bookName: 'Luke', chapter: 10, verseStart: 25, verseEnd: 37,
        explanation: `Most of us like the idea of being caring. It becomes more complicated when care interrupts the schedule, costs something, or involves a person we wouldn't naturally choose.

Jesus tells a story in which a wounded man is passed by and then helped by a Samaritan. The man who helps gives time, attention, and money. At the end, Jesus asks which person acted as a neighbor. He turns the question toward the practice of mercy.

We often ask where our responsibility ends. Jesus asks us to notice what love can do for the person whose need is in front of us. A neighbor isn't simply someone who belongs to our preferred circle. Being a neighbor means responding with mercy across the boundaries we might otherwise use to excuse ourselves.

That doesn't mean saying yes to every request or acting without regard for safety. We need wisdom about what help is appropriate. But wisdom should help us care well, rather than become a polished reason never to care at all.

Look at one need you have already noticed. It might belong to a colleague, a relative, or someone you usually walk past. Identify a practical response within your ability. You could offer a lift, share a meal, help find support, or give someone your undivided attention.

You don't have to wait for a dramatic opportunity to become a loving person. Ordinary interruptions often reveal whether love has become more than an intention.`,
        pause: 'Whose need have you noticed but kept hoping someone else would respond to?',
      },
      {
        theme: 'Before You Press Send',
        hook: 'What are your words trying to accomplish in this conversation?',
        bookId: 'ephesians', bookName: 'Ephesians', chapter: 4, verseStart: 25, verseEnd: 32,
        explanation: `A message can be factually correct and still be written to wound. We know how to make a point, include the detail that will embarrass someone, and then defend ourselves by saying it was true.

Paul tells Christians to put away falsehood and speak words that build others up according to their needs. Truth and care belong together. He also addresses anger, bitterness, kindness, and forgiveness because speech grows out of the way we are treating people in our hearts.

Building someone up doesn't mean avoiding difficult subjects or giving constant reassurance. An honest correction can help. A clear boundary can help. The question is whether our words serve a good purpose, or whether we are using truth as permission to punish.

Before sending a difficult message, ask what you want it to accomplish. Are you trying to clarify, repair, protect, or ask for change? Or do you mainly want the other person to feel small? The answer may suggest that you need to rewrite it, wait, or have a different kind of conversation.

If the hurtful words have already been spoken, take responsibility for them specifically. You can apologize for cruelty without pretending the underlying issue has disappeared.

Following Jesus includes learning to use your voice differently. That change may not look dramatic. It may be one sentence removed from a message, one honest apology, or one moment when you choose to listen before assuming you already understand.`,
        pause: 'What could you change in a difficult conversation so that your words serve a good purpose?',
      },
      {
        theme: 'Forgiveness and Trust Take Different Work',
        hook: 'Does forgiving someone mean everything has to go back to normal?',
        bookId: 'romans', bookName: 'Romans', chapter: 12, verseStart: 17, verseEnd: 21,
        explanation: `When someone hurts us, the desire to make them feel the same pain can seem fair. We rehearse the perfect reply or imagine a chance to settle the score. Sometimes we call this justice when we really mean revenge.

Paul tells Christians not to repay evil with evil and to leave vengeance with God. He also says to live at peace as far as it depends on them. That phrase acknowledges a real limit: peace involves people whose choices we can't control.

Giving up personal revenge doesn't mean declaring that the harm was acceptable. It doesn't require hiding wrongdoing, refusing lawful accountability, or returning to an unsafe relationship. Justice and protection still matter. We can entrust judgment to God while taking appropriate steps to prevent further harm.

Forgiveness also differs from restored trust. Trust develops where someone becomes trustworthy, often through honesty, changed behavior, and time. Reconciliation requires participation from both people. You can't manufacture it alone.

Perhaps the next step is releasing a small plan to punish someone: the humiliating comment, the retaliatory message, or the wish to make everyone take your side. You can ask God for help with that while keeping a needed boundary.

This may take repeated prayer and support. You don't have to claim you feel warm toward the person today. Begin by choosing not to add another wrong to the one already done, and seek a response that takes both goodness and truth seriously.`,
        pause: 'What would giving up personal revenge look like while still keeping the boundaries or accountability you need?',
      },
      {
        theme: 'Enough to Share',
        hook: 'Why do we keep moving the point at which we will be generous?',
        bookId: '2+corinthians', bookName: '2 Corinthians', chapter: 9, verseStart: 6, verseEnd: 11,
        explanation: `We can always imagine a future in which generosity will feel easier. After the next pay rise. When life is less busy. Once there is more margin. Sometimes waiting is responsible. Sometimes enough keeps moving further away.

Paul encourages the Corinthians to give thoughtfully and willingly, rather than under pressure. He describes God's provision as enabling good work and generosity. What we receive can become a way to meet needs beyond our own.

This passage is sometimes treated as a promise that giving money will make us rich. That misses the direction of Paul's argument. The outcome he emphasizes is generosity and thanksgiving to God, not a guaranteed personal return. Giving is an act of love, not an investment scheme.

It is also meant to be willing. Pressure, shame, and claims that God will reject you unless you give are contrary to the spirit of this passage. Responsible generosity considers real obligations and the good of the people involved.

Take an honest look at what you could share. Money may be part of it. So might a skill, a possession, a meal, or an hour of attention. Choose something specific and proportionate to what you have.

You don't need to become someone with unlimited resources. You can become someone who makes room for another person's good. Generosity grows as we practice trusting that everything we receive doesn't have to end in our own comfort or security.`,
        pause: 'What could you share freely this week without neglecting a real responsibility?',
      },
      {
        theme: 'Be Honest When Nobody Notices',
        hook: 'What do your quiet choices reveal about who you are becoming?',
        bookId: 'luke', bookName: 'Luke', chapter: 16, verseStart: 10, verseEnd: 13,
        explanation: `Some choices feel too small to count. A detail left off a form. Credit taken for someone else's work. A promise we quietly drop because no one seems to remember. We save our idea of integrity for the major decisions.

Jesus connects faithfulness in small things with faithfulness in larger ones. He also warns that we can't serve both God and money. Our everyday handling of what we have reveals the loyalties that are shaping us.

Integrity means that the person we are when nobody checks is connected to the person we present in public. It grows through repeated choices, including inconvenient ones. If truth matters only when being caught is likely, we are still learning to love truth itself.

This teaching isn't a promise that every honest action will bring a promotion or visible reward. Sometimes honesty costs us. The reason to be faithful is that we belong to God and other people's good matters, even when the result is less comfortable for us.

Think about one small area where you have been making an exception for yourself. Correct a number. Give proper credit. Keep the commitment, or honestly explain why you can't. If you made a mistake, admitting it is a better step than protecting the appearance of perfection.

The ordinary parts of life are places where character develops. You don't need to wait for a major test to practice following Jesus. The quiet decision in front of you matters already.`,
        pause: 'What small act of honesty would make your private choices more consistent with your faith?',
      },
      {
        theme: 'Keep Growing Together',
        hook: 'How do you keep practicing when the week’s motivation fades?',
        bookId: 'hebrews', bookName: 'Hebrews', chapter: 10, verseStart: 19, verseEnd: 25,
        explanation: `You may have noticed a few things you want to change this week. The temptation now is to make a large private promise: from tomorrow, I will be more loving, generous, patient, and honest. It sounds sincere, but it can leave you trying to carry everything alone.

Hebrews begins this passage with the confidence believers have to approach God through Jesus. From that welcome come several responses: draw near, hold onto hope, and encourage one another toward love and good deeds. Christian growth has both a relationship with God and a shared life with others.

Notice that the community is meant to help people love and act well. Encouragement is more than telling everyone they are doing fine. It can mean noticing progress, asking an honest question, offering help, or reminding someone of hope when they want to give up.

Choose one practice from this week to continue. Keep it concrete: pause before a heated reply, give regularly within your means, or follow through on a particular responsibility. Then consider telling a trustworthy person what you are practicing. Invite encouragement, rather than asking them to monitor your worth.

When you get it wrong, return to God, take responsibility, and begin again. The passage grounds our confidence in Jesus, who makes our approach possible.

Following him on Monday will usually look ordinary from the outside. Over time, those ordinary responses can change how you live with people. Keep learning, keep receiving help, and keep putting what you understand into practice.`,
        pause: 'Which practice will you continue, and who could help you keep returning to it?',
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
 * day and `pause` supplies its authored question. Extra interactive reflection
 * support can still be generated when the reader opens the Reflect block.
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
