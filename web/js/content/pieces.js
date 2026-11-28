/* The reading library: data only.
   PIECES: {id, sec, title, author, year, gloss: {word: meaning}, text}
   NOTES:  {id: {o: overview, p: [one note per stanza/paragraph] | null}}
   INFO:   {id: [about the author, the context]}
   Pieces are public domain, except "atal" (written for Speak). */
export const PIECES = [
{id:"if",sec:"poems",title:"If—",author:"Rudyard Kipling",year:1910,gloss:{knaves:"dishonest people; scoundrels",impostors:"people pretending to be something they're not",sinew:"tendon; by extension, physical strength","pitch-and-toss":"a gambling game of tossing coins at a mark",virtue:"moral goodness"},text:`If you can keep your head when all about you
    Are losing theirs and blaming it on you,
If you can trust yourself when all men doubt you,
    But make allowance for their doubting too;
If you can wait and not be tired by waiting,
    Or being lied about, don't deal in lies,
Or being hated, don't give way to hating,
    And yet don't look too good, nor talk too wise:

If you can dream—and not make dreams your master;
    If you can think—and not make thoughts your aim;
If you can meet with Triumph and Disaster
    And treat those two impostors just the same;
If you can bear to hear the truth you've spoken
    Twisted by knaves to make a trap for fools,
Or watch the things you gave your life to, broken,
    And stoop and build 'em up with worn-out tools:

If you can make one heap of all your winnings
    And risk it on one turn of pitch-and-toss,
And lose, and start again at your beginnings
    And never breathe a word about your loss;
If you can force your heart and nerve and sinew
    To serve your turn long after they are gone,
And so hold on when there is nothing in you
    Except the Will which says to them: 'Hold on!'

If you can talk with crowds and keep your virtue,
    Or walk with Kings—nor lose the common touch,
If neither foes nor loving friends can hurt you,
    If all men count with you, but none too much;
If you can fill the unforgiving minute
    With sixty seconds' worth of distance run,
Yours is the Earth and everything that's in it,
    And—which is more—you'll be a Man, my son!`},
{id:"ozy",sec:"poems",title:"Ozymandias",author:"Percy Bysshe Shelley",year:1818,gloss:{antique:"ancient",trunkless:"without a body or torso",visage:"face",pedestal:"the base a statue stands on",colossal:"enormous",ozymandias:"Greek name for the Egyptian pharaoh Ramesses II"},text:`I met a traveller from an antique land,
Who said—"Two vast and trunkless legs of stone
Stand in the desert. . . . Near them, on the sand,
Half sunk a shattered visage lies, whose frown,
And wrinkled lip, and sneer of cold command,
Tell that its sculptor well those passions read
Which yet survive, stamped on these lifeless things,
The hand that mocked them, and the heart that fed;
And on the pedestal, these words appear:
My name is Ozymandias, King of Kings;
Look on my Works, ye Mighty, and despair!
Nothing beside remains. Round the decay
Of that colossal Wreck, boundless and bare
The lone and level sands stretch far away."`},
{id:"tagore",sec:"poems",title:"Where the Mind is Without Fear",author:"Rabindranath Tagore",year:1912,gloss:{striving:"trying hard",dreary:"dull and gloomy",fragments:"small broken pieces"},text:`Where the mind is without fear and the head is held high;
Where knowledge is free;
Where the world has not been broken up into fragments by narrow domestic walls;
Where words come out from the depth of truth;
Where tireless striving stretches its arms towards perfection;
Where the clear stream of reason has not lost its way into the dreary desert sand of dead habit;
Where the mind is led forward by thee into ever-widening thought and action—
Into that heaven of freedom, my Father, let my country awake.`},
{id:"invictus",sec:"poems",title:"Invictus",author:"William Ernest Henley",year:1888,gloss:{fell:"fierce; cruel",bludgeonings:"heavy blows",unbowed:"not defeated",wrath:"great anger",menace:"threat",strait:"narrow",invictus:"Latin for unconquered"},text:`Out of the night that covers me,
    Black as the pit from pole to pole,
I thank whatever gods may be
    For my unconquerable soul.

In the fell clutch of circumstance
    I have not winced nor cried aloud.
Under the bludgeonings of chance
    My head is bloody, but unbowed.

Beyond this place of wrath and tears
    Looms but the Horror of the shade,
And yet the menace of the years
    Finds and shall find me unafraid.

It matters not how strait the gate,
    How charged with punishments the scroll,
I am the master of my fate,
    I am the captain of my soul.`},
{id:"road",sec:"poems",title:"The Road Not Taken",author:"Robert Frost",year:1916,gloss:{diverged:"split and went different ways",trodden:"walked on",hence:"from now"},text:`Two roads diverged in a yellow wood,
And sorry I could not travel both
And be one traveler, long I stood
And looked down one as far as I could
To where it bent in the undergrowth;

Then took the other, as just as fair,
And having perhaps the better claim,
Because it was grassy and wanted wear;
Though as for that the passing there
Had worn them really about the same,

And both that morning equally lay
In leaves no step had trodden black.
Oh, I kept the first for another day!
Yet knowing how way leads on to way,
I doubted if I should ever come back.

I shall be telling this with a sigh
Somewhere ages and ages hence:
Two roads diverged in a wood, and I—
I took the one less traveled by,
And that has made all the difference.`},
{id:"daffodils",sec:"poems",title:"I Wandered Lonely as a Cloud",author:"William Wordsworth",year:1807,gloss:{vales:"valleys",sprightly:"lively",jocund:"cheerful and merry",pensive:"deep in thought",margin:"edge"},text:`I wandered lonely as a cloud
That floats on high o'er vales and hills,
When all at once I saw a crowd,
A host, of golden daffodils;
Beside the lake, beneath the trees,
Fluttering and dancing in the breeze.

Continuous as the stars that shine
And twinkle on the milky way,
They stretched in never-ending line
Along the margin of a bay:
Ten thousand saw I at a glance,
Tossing their heads in sprightly dance.

The waves beside them danced; but they
Out-did the sparkling waves in glee:
A poet could not but be gay,
In such a jocund company:
I gazed—and gazed—but little thought
What wealth the show to me had brought:

For oft, when on my couch I lie
In vacant or in pensive mood,
They flash upon that inward eye
Which is the bliss of solitude;
And then my heart with pleasure fills,
And dances with the daffodils.`},
{id:"hope",sec:"poems",title:"\"Hope\" is the thing with feathers",author:"Emily Dickinson",year:1891,gloss:{abash:"embarrass; make ashamed",gale:"a very strong wind",extremity:"the worst hardship"},text:`"Hope" is the thing with feathers -
That perches in the soul -
And sings the tune without the words -
And never stops - at all -

And sweetest - in the Gale - is heard -
And sore must be the storm -
That could abash the little Bird
That kept so many warm -

I've heard it in the chillest land -
And on the strangest Sea -
Yet - never - in Extremity,
It asked a crumb - of me.`},
{id:"innisfree",sec:"poems",title:"The Lake Isle of Innisfree",author:"W. B. Yeats",year:1890,gloss:{wattles:"woven sticks used to build walls",glade:"an open space in a forest",linnet:"a small songbird",core:"centre"},text:`I will arise and go now, and go to Innisfree,
And a small cabin build there, of clay and wattles made;
Nine bean-rows will I have there, a hive for the honey-bee,
And live alone in the bee-loud glade.

And I shall have some peace there, for peace comes dropping slow,
Dropping from the veils of the morning to where the cricket sings;
There midnight's all a glimmer, and noon a purple glow,
And evening full of the linnet's wings.

I will arise and go now, for always night and day
I hear lake water lapping with low sounds by the shore;
While I stand on the roadway, or on the pavements grey,
I hear it in the deep heart's core.`},
{id:"tyger",sec:"poems",title:"The Tyger",author:"William Blake",year:1794,gloss:{symmetry:"balanced, matching proportions",aspire:"rise up; aim high",sinews:"tendons; muscle",anvil:"the iron block a blacksmith hammers on",dread:"here: terrible and awe-inspiring, not just frightening",frame:"shape; create",deeps:"the depths of the sea"},text:`Tyger Tyger, burning bright,
In the forests of the night;
What immortal hand or eye,
Could frame thy fearful symmetry?

In what distant deeps or skies.
Burnt the fire of thine eyes?
On what wings dare he aspire?
What the hand, dare seize the fire?

And what shoulder, & what art,
Could twist the sinews of thy heart?
And when thy heart began to beat,
What dread hand? & what dread feet?

What the hammer? what the chain,
In what furnace was thy brain?
What the anvil? what dread grasp,
Dare its deadly terrors clasp!

When the stars threw down their spears
And water'd heaven with their tears:
Did he smile his work to see?
Did he who made the Lamb make thee?

Tyger Tyger burning bright,
In the forests of the night:
What immortal hand or eye,
Dare frame thy fearful symmetry?`},
{id:"chicago",sec:"prose",title:"Address at the Parliament of Religions",author:"Swami Vivekananda",year:1893,gloss:{cordial:"warm and friendly",sects:"groups within a religion",toleration:"allowing beliefs different from your own",persecuted:"treated cruelly because of their beliefs",orient:"the countries of Asia"},text:`Sisters and Brothers of America,

It fills my heart with joy unspeakable to rise in response to the warm and cordial welcome which you have given us. I thank you in the name of the most ancient order of monks in the world; I thank you in the name of the mother of religions; and I thank you in the name of millions and millions of Hindu people of all classes and sects.

My thanks, also, to some of the speakers on this platform who, referring to the delegates from the Orient, have told you that these men from far-off nations may well claim the honour of bearing to different lands the idea of toleration. I am proud to belong to a religion which has taught the world both tolerance and universal acceptance. We believe not only in universal toleration, but we accept all religions as true. I am proud to belong to a nation which has sheltered the persecuted and the refugees of all religions and all nations of the earth.`},
{id:"gettysburg",sec:"prose",title:"The Gettysburg Address",author:"Abraham Lincoln",year:1863,gloss:{score:"twenty, so four score and seven is 87",conceived:"formed; begun",consecrate:"make sacred",hallow:"make holy",detract:"take away from"},text:`Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal.

Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure. We are met on a great battle-field of that war. We have come to dedicate a portion of that field, as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this.

But, in a larger sense, we can not dedicate—we can not consecrate—we can not hallow—this ground. The brave men, living and dead, who struggled here, have consecrated it, far above our poor power to add or detract. The world will little note, nor long remember what we say here, but it can never forget what they did here. It is for us the living, rather, to be dedicated here to the unfinished work which they who fought here have thus far so nobly advanced. It is rather for us to be here dedicated to the great task remaining before us—that from these honored dead we take increased devotion to that cause for which they gave the last full measure of devotion—that we here highly resolve that these dead shall not have died in vain—that this nation, under God, shall have a new birth of freedom—and that government of the people, by the people, for the people, shall not perish from the earth.`},
{id:"walden",sec:"prose",title:"Walden: Where I Lived",author:"Henry David Thoreau",year:1854,gloss:{deliberately:"with full intention",resignation:"accepting something you can't change",sturdily:"strongly and firmly",swath:"a wide strip, as cut by a scythe",marrow:"the soft centre of a bone; the essential part"},text:`I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.

I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary. I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close, to drive life into a corner, and reduce it to its lowest terms.`},
{id:"aurelius",sec:"prose",title:"Meditations, Book II",author:"Marcus Aurelius, tr. George Long",year:1862,gloss:{"busy-body":"someone who meddles in other people's affairs",akin:"related; of the same kind",participates:"takes part in; shares"},text:`Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.

But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me, not only of the same blood or seed, but that it participates in the same intelligence and the same portion of the divinity, I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.`},
{id:"atal",sec:"ideas",title:"Your Voice Is a Prediction",author:"On Bishnu Atal, written for Speak",year:2026,gloss:{codebook:"a stored list of patterns, each with a number",vocal:"to do with the voice","tract":"a passage in the body; the vocal tract runs from throat to lips",predictable:"able to be guessed in advance"},text:`Every time you speak on a mobile call, your voice is not sent as sound. It is sent as a recipe.

In the late 1960s, Bishnu Atal, an engineer from India working at Bell Labs, noticed something about speech. Each tiny slice of a voice, a few thousandths of a second long, can be guessed fairly well from the slices just before it. The throat, mouth and lips act like a filter, and a filter is predictable.

So instead of sending the sound itself, you can send the filter: a handful of numbers that describe the shape of the vocal tract, updated many times a second. The receiver rebuilds the voice from them. This is linear predictive coding.

Early versions sounded robotic, because the buzz that feeds the filter was too simple. In 1985, Atal and Manfred Schroeder described code-excited linear prediction. The sender keeps a codebook of possible buzz patterns, tries them, and sends only the number of the one that sounds closest.

Variants of that idea still carry a huge share of the world's phone calls. Your voice, right now, is a prediction that came true.`}
];
export const NOTES = {"if": {"o": "Kipling writes as a father telling his son what it takes to become a grown man: self-control, honesty, resilience and humility. The whole poem is one long sentence made of \"If you can...\" clauses that only resolves in the last two lines. When you read it aloud, hold that tension through every \"If\" and release it at \"Yours is the Earth\".", "p": ["Stay calm when others panic and blame you, and trust yourself while still taking their doubts seriously. Be patient, and don't answer lies or hate with more of the same. But don't turn that goodness into showing off: \"don't look too good, nor talk too wise\".", "Have dreams and ideas without letting them rule you. Triumph and Disaster are called \"impostors\" because both pass, and neither tells you who you really are. If your words get twisted or your life's work is wrecked, quietly rebuild with whatever tools you have left.", "Be willing to risk everything, lose it, and start again without complaining. When your body and nerve are worn out, keep going on willpower alone. The Will is the only thing left inside you, still saying \"Hold on!\"", "Stay honest in a crowd and humble among the powerful. Don't let enemies or friends hurt you too easily, and value people without leaning too hard on any one of them. Use every minute fully, and the world is yours. More importantly, you'll be a man: the whole long sentence finally lands here."]}, "ozy": {"o": "A traveller describes the ruins of a giant statue of a once-mighty king in the desert. The inscription boasts that other rulers should despair at his works, but nothing is left around it except empty sand. That irony is the point: power and pride don't last, and time wears away even kings.", "p": ["The story is secondhand (\"I met a traveller\"), which already puts the king at a distance. The sculptor captured the king's arrogance (\"sneer of cold command\") so well that it outlives both the sculptor's hand that mocked those passions and the king's heart that fed them. \"Look on my Works, ye Mighty, and despair!\" was meant as a threat. Now it reads as a warning, because there's nothing left to look at. End slowly on the long, flat image of sand stretching away."]}, "tagore": {"o": "From Gitanjali (1912), this is Tagore's prayer for the country he hoped India, then under British rule, would become. It describes freedom of the mind, not just political freedom: fearless, truthful, rational and united. Each line begins \"Where...\", building to one final request: \"let my country awake.\"", "p": ["Each \"Where\" line names one kind of freedom: no fear, knowledge open to all, no \"narrow domestic walls\" like caste, religion or region dividing people, honest speech, and constant striving. \"Dead habit\" is a desert that swallows the clear stream of reason, meaning tradition followed without thinking. The last line turns it all into a prayer to God (\"my Father\"). Let the \"Where\" lines build, and give the final line the most weight."]}, "invictus": {"o": "Henley wrote this after years of serious illness, including losing a leg. It is a defiant statement that no suffering can break his inner self. \"Invictus\" is Latin for unconquered.", "p": ["In total darkness (\"from pole to pole\"), he thanks whatever gods may exist for giving him a soul that can't be defeated. The deeper the darkness, the stronger the gratitude sounds.", "Hard circumstances have gripped him and luck has beaten him (\"bludgeonings of chance\"), but he hasn't flinched or cried out. \"Bloody, but unbowed\" means hurt, but not submitting.", "Beyond this life of anger and grief lies only death (\"the Horror of the shade\"). Yet the threats of the coming years find him unafraid, and always will.", "However narrow the gate to heaven, or however long the list of punishments against him, he alone controls who he is. The last two lines are the poem's famous claim, so say them slowly and firmly."]}, "road": {"o": "A traveller chooses between two paths in a wood. It's often read as praise for taking the unusual path, but look closely: Frost says the roads were worn \"really about the same.\" The poem is about how we later tell our choices as if they decided everything. The \"sigh\" at the end could be pride or regret.", "p": ["Standing where a path splits in an autumn wood (\"yellow\" leaves), he wishes he could take both. He looks down one as far as he can see.", "He takes the other, which seems a little less worn, then admits both were worn \"really about the same.\" This is the quiet hint that the choice wasn't as special as the ending will claim.", "That morning, both roads were covered in fresh leaves no one had stepped on. He tells himself he'll come back for the first road, knowing that one choice leads to the next and he probably never will.", "Years from now, he says, he'll tell this story with a sigh and claim he took the less-travelled road, and that it made all the difference. He's predicting the story he will tell, not the truth he just described. Read the ending with a little ambiguity."]}, "daffodils": {"o": "Wordsworth remembers suddenly finding a huge field of daffodils by a lake. The joy he felt then returns whenever he recalls them later, alone and quiet. It's a poem about nature and about how memory keeps happiness alive.", "p": ["He was wandering alone and aimless, like a cloud, when he suddenly saw a \"crowd\" of golden daffodils dancing in the breeze. Calling them a crowd and a host makes them seem almost like people.", "There were so many they seemed endless, like the stars in the Milky Way. \"Ten thousand\" is an exaggeration that shows how overwhelming the sight felt.", "The waves were dancing too, but the flowers outdid them in joy. A poet (\"gay\" here means happy) couldn't help being cheerful in such company, though at the time he didn't realise what a gift the sight was.", "Now, lying on his couch, empty or thoughtful, the memory flashes into his \"inward eye\", his imagination, and his heart dances with the daffodils again. This last stanza is the real point of the poem."]}, "hope": {"o": "Dickinson pictures hope as a small bird living in the soul. It sings without stopping, it's strongest in hard times, and it never asks for anything in return. Her dashes are pauses: use them.", "p": ["Hope perches inside us and sings a tune with no words, a feeling deeper than language. It \"never stops - at all\", and the dashes make you slow down on each part.", "It sings sweetest in a storm (the \"Gale\"), and only a terrible storm could silence (\"abash\") the little bird that has kept so many people warm.", "She has heard it in the coldest, strangest places. Yet even at the very worst (\"Extremity\"), it never asked her for so much as a crumb. Hope gives and asks nothing back."]}, "innisfree": {"o": "Yeats, standing on a grey city street, longs for a tiny island in a lake in Ireland where he could live simply and in peace. It's a daydream of escape, and the long, rolling lines imitate the calm he's craving. Read it slowly.", "p": ["He resolves to go to Innisfree, build a small hut of clay and woven sticks, grow beans, keep bees and live alone in a glade full of their buzzing.", "There, peace would come slowly, \"dropping\" like morning mist. Midnight shimmers with starlight, noon glows purple with heather, and evening is full of birds' wings.", "\"I will arise and go now\" comes back, which tells you he hasn't gone: he's still in the city. Standing on grey pavements, he hears the lake water \"in the deep heart's core\", meaning the longing lives deep inside him."]}, "tyger": {"o": "Blake's speaker stares at a tiger in awe and asks who could have created something so beautiful and so terrifying. It's a companion to his poem \"The Lamb\", and the big question is whether the same creator who made the gentle lamb also made the fierce tiger: how can gentleness and terror come from one source? \"Dread\" here means terrible and awe-inspiring, not just frightening.", "p": ["The tiger glows like fire in the dark forest. What immortal being could \"frame\" (shape) its \"fearful symmetry\", a design both perfect and frightening?", "Where, in the deep seas or the high skies, did the fire in its eyes come from? The creator is imagined as a daring figure who flew up and seized fire, like Icarus or Prometheus.", "What strength and skill could twist together the muscles of its heart? And when that heart began to beat, what awe-inspiring hands and feet were at work?", "Now the creator is a blacksmith: hammer, chain, furnace, anvil. Who would dare grip something so deadly? The questions come faster here, so read them with rising energy.", "When the stars threw down their spears and wept, perhaps at the moment of creation, did the creator smile at his work? Then the central question: did the one who made the lamb make you too?", "The first stanza returns with one word changed: \"Could frame\" becomes \"Dare frame\". The question is no longer whether a creator was able to make the tiger, but who would dare."]}, "chicago": {"o": "On 11 September 1893, Vivekananda opened his speech at the World's Parliament of Religions in Chicago. His greeting, \"Sisters and Brothers of America\", drew a long ovation. His message was tolerance, and more than that, acceptance of all religions as true.", "p": ["Instead of a formal \"Ladies and gentlemen\", he greets the audience as family. That warmth was unexpected, and it moved the hall before he had said anything else.", "He thanks the audience on behalf of Hindu monks and Hindus everywhere, calling Hinduism \"the mother of religions\": a claim to ancient roots broad enough to embrace other faiths.", "He goes beyond toleration, putting up with other faiths, to acceptance, believing them true. As proof, he points to India's history of sheltering persecuted people and refugees of other religions."]}, "gettysburg": {"o": "Lincoln gave this short speech in November 1863 at the dedication of a cemetery for soldiers killed at the Battle of Gettysburg, during the American Civil War. In under 300 words he recast the war as a test of whether a nation built on equality and self-government could survive.", "p": ["Eighty-seven years earlier, in 1776, the founders created a nation based on liberty and the idea that all people are equal. He begins at the nation's birth.", "The civil war is now testing whether such a nation can last. They have come to dedicate part of the battlefield as a cemetery, and it is right to do so.", "But the soldiers' sacrifice has already made this ground sacred, far beyond what words can add. The real task for the living is to finish their work, so their deaths mean something and government \"of the people, by the people, for the people\" survives. The three \"we can not\" phrases and that final triple are built to be spoken: pause between each."]}, "walden": {"o": "Thoreau explains why he went to live alone in a cabin by Walden Pond. He wanted to strip life down to its essentials and find out what really matters, so he wouldn't reach the end and discover he had never truly lived.", "p": ["He went to the woods to live \"deliberately\", on purpose, facing only the essential facts of life, to learn what life had to teach before it was too late.", "He didn't want a diluted, second-hand life, nor to give up without good reason. He wanted to \"suck out all the marrow\", the richest part, cut away everything unnecessary, and corner life to see what it is at its simplest."]}, "aurelius": {"o": "Marcus Aurelius, Roman emperor and Stoic philosopher, wrote these notes to himself. Here he prepares each morning to meet difficult people, and reminds himself why they can't harm him or make him angry.", "p": ["Expect to meet meddling, ungrateful, arrogant and dishonest people today. They behave this way because they don't understand what is truly good and evil.", "He does understand goodness, and sees that wrongdoers share the same nature and reason as he does, so they are like family. No one can force him to do wrong, so they can't truly hurt him, and he can't be angry with or hate his own kin."]}, "atal": {"o": "This piece explains linear predictive coding in plain terms. Speech is predictable from one instant to the next, so phones send a compact description of your voice, the filter, rather than the sound itself. CELP improved it by also picking the best-matching buzz from a codebook and sending just its number.", "p": null}};
export const INFO = {"if": ["Rudyard Kipling (1865 to 1936) was born in Bombay and became one of the best-known writers in English, author of The Jungle Book and Kim. In 1907 he was the first English-language writer to win the Nobel Prize in Literature.", "Written around 1895 and published in 1910 in Rewards and Fairies, framed as advice from a father to his son. Kipling said it was inspired partly by Leander Starr Jameson, a British colonial figure he admired. It became one of Britain's best-loved poems."], "ozy": ["Percy Bysshe Shelley (1792 to 1822) was an English Romantic poet, famous for radical politics and lyrical verse. He drowned at 29 when his boat sank off the coast of Italy.", "Written in 1817 as a friendly sonnet contest with his friend Horace Smith, who wrote a poem on the same subject, and published in January 1818. At the time, the British Museum was acquiring a huge fragment of a statue of Ramesses II, the king the Greeks called Ozymandias."], "tagore": ["Rabindranath Tagore (1861 to 1941) was a Bengali poet, songwriter, painter and educator who founded Visva-Bharati at Santiniketan. In 1913 he became the first non-European to win the Nobel Prize in Literature, and he wrote the national anthems of India and Bangladesh.", "This is poem 35 of the English Gitanjali (1912), Tagore's own translations of his Bengali devotional poems. It was written under British rule, and many readers take it as his vision for a free India."], "invictus": ["William Ernest Henley (1849 to 1903) was an English poet and editor. From his teens he suffered tuberculosis of the bone, and one leg was amputated below the knee. His friend Robert Louis Stevenson partly based Long John Silver on him.", "Written in 1875 from a hospital bed in Edinburgh and published untitled in 1888; the title Invictus was added later by an editor. Nelson Mandela recited it to fellow prisoners on Robben Island."], "road": ["Robert Frost (1874 to 1963) was an American poet of rural New England life and won four Pulitzer Prizes.", "Written around 1915 partly as a gentle joke on his friend, the poet Edward Thomas, who on their walks in England always wondered what they had missed on the other path. Published in 1916 in Mountain Interval."], "daffodils": ["William Wordsworth (1770 to 1850) was a leading English Romantic poet. With Samuel Taylor Coleridge he published Lyrical Ballads, and he became Poet Laureate in 1843.", "Based on a walk with his sister Dorothy beside Ullswater in the Lake District on 15 April 1802; her journal describes the same daffodils. First published in 1807; this is the 1815 version, which added the second stanza."], "hope": ["Emily Dickinson (1830 to 1886) lived most of her life in Amherst, Massachusetts, increasingly in seclusion. She wrote nearly 1,800 poems, but only about a dozen were published while she was alive.", "Written around 1861 and first published in 1891, after her death. Her dashes and capital letters were part of her style; early editors often removed them."], "innisfree": ["W. B. Yeats (1865 to 1939) was an Irish poet and playwright, a leader of the Irish literary revival, and won the Nobel Prize in Literature in 1923.", "Written in 1888 while he was homesick in London. He said the sound of a little fountain in a shop window on Fleet Street reminded him of lake water. Innisfree is a small island in Lough Gill, County Sligo, where he spent childhood summers."], "tyger": ["William Blake (1757 to 1827) was an English poet, painter and engraver, little known in his lifetime. He printed his books himself, etching text and pictures on copper and colouring each page by hand.", "Published in Songs of Experience (1794) as a pair to The Lamb from Songs of Innocence (1789). Innocence shows the world through a gentle lens, Experience through a darker one. The spelling Tyger was already old-fashioned in Blake's time."], "chicago": ["Swami Vivekananda (1863 to 1902), born Narendranath Datta in Calcutta, was a disciple of Ramakrishna and founded the Ramakrishna Mission in 1897. India celebrates his birthday, 12 January, as National Youth Day.", "Delivered on 11 September 1893 at the opening of the World's Parliament of Religions in Chicago, held alongside the World's Columbian Exposition. He was largely unknown before that day."], "gettysburg": ["Abraham Lincoln (1809 to 1865) was the 16th president of the United States. He led the Union through the Civil War, issued the Emancipation Proclamation in 1863, and was assassinated in April 1865.", "Given on 19 November 1863 at the dedication of a cemetery at Gettysburg, Pennsylvania, four and a half months after the battle there. The main speaker, Edward Everett, spoke for about two hours; Lincoln spoke for about two minutes."], "walden": ["Henry David Thoreau (1817 to 1862) was an American essayist and naturalist. His essay Civil Disobedience influenced Gandhi and Martin Luther King Jr.", "From 1845 to 1847 he lived alone in a cabin he built at Walden Pond near Concord, Massachusetts, on land owned by his friend Ralph Waldo Emerson. Walden was published in 1854; this passage is from its second chapter."], "aurelius": ["Marcus Aurelius (121 to 180 CE) was Roman emperor from 161 and is the best-known Stoic philosopher-ruler.", "The Meditations were private notes written in Greek, much of them during military campaigns on the Danube frontier, and never meant for publication. This English translation by George Long dates from 1862."], "atal": ["Bishnu S. Atal was born in 1933 in Kanpur, studied in Lucknow and at the Indian Institute of Science in Bangalore, and joined Bell Labs in 1961, where he spent decades on speech research.", "A short explainer written for Speak, based on the story you read about how Atal's work underpins mobile voice coding."]};
