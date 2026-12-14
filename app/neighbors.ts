// 街坊：几位有名字的 NPC。每天能当面聊一次、送一次东西，慢慢处出交情；交情到了有实惠。
// 这样一个人玩、没有好友在线的时候，社交也有地方落脚。
import type { DistrictId } from './data';

export interface Neighbor {
  name: string; icon: string; role: string; where: DistrictId;
  /** TA 喜欢收到的礼物（GIFTS 的 id），送对了涨得多 */ likes: string;
  /** 交情到 30 的实惠 */ perk: string;
  /** 按交情分三档的话：刚认识 / 熟了 / 自己人 */ lines: [string[], string[], string[]];
  /** 交情到 60 和 100 时，TA 会发短信跟你说一件自己的事，顺带一份心意（多少钱） */ stories: [[string, number], [string, number]];
}

export const NB_PERK_AT = 30, NB_MAX = 100, NB_TALK = 4, NB_GIFT = 8, NB_GIFT_LIKED = 14;

export const NEIGHBORS: Record<string, Neighbor> = {
  chen: {
    name: 'Mrs. Kowalski (Landlord)', icon: '👵', role: 'The landlord of your building, from Poland by way of Roncesvalles. Shows up for the rent every week, right on time', where: 'village', likes: 'tea', perk: '5% off weekly rent',
    stories: [['Dear, I have something to tell you. My son wants me to sell the house and move in with him in Calgary. I said no. My husband and I bought this house in 1978 and fixed it room by room. If I leave, who looks after all of you? Take this and buy yourself something good to eat.', 120], ['I have been thinking. You\'ve lived here a long time, you\'ve never been late with the rent, and you always shovel the steps without being asked. From now on, no rent increases for your room. And this is my pierogi recipe. I wrote it down for you, so one day you can teach your other half.', 300]],
    lines: [
      ['Dear, I\'ve read the hydro meter. The numbers are posted by the stairs.', 'Not so loud after eleven, okay?', 'Green bin goes out Tuesday night. Lock the lid, or the raccoons will have a party.'],
      ['Have you eaten? Don\'t order delivery all the time, it\'s no good for you.', 'The room upstairs is moving out. If a friend of yours needs a place, send them over.', 'Shut your windows when there\'s freezing rain, and keep the heat on or the pipes will burst.'],
      ['I made cabbage rolls. I\'ll bring some up in a bit.', 'You\'ve been here so long, I think of you as half my own.', 'If anything comes up, tell me. Don\'t just tough it out alone.'],
    ],
  },
  shu: {
    name: 'Roti Shop Uncle Desmond', icon: '👨‍🍳', role: 'Runs the roti shop at the corner. Up at 4 a.m. to roll the dough and start the curry', where: 'village', likes: 'rice', perk: '10% off at Parkdale\'s small restaurants',
    stories: [['I\'ll tell you something: I came to Toronto to work when I was young too. Left Trinidad in \'89 and loaded trucks in Mississauga through three winters before I could open this shop. You\'re having a hard time now, and I get it. Today\'s roti is on me.', 60], ['I plan to pack it in at the end of the year. My daughter wants me to slow down. This griddle has been with me eighteen years, and I can\'t take it along. As for the shop… if you want it, tell me. Take this first. You\'ll need it for opening day.', 380]],
    lines: [
      ['Chicken roti, or goat?', 'Pepper sauce is over there. Careful, it\'s hot for true.', 'Sit inside, it\'s freezing out there.'],
      ['The dough came out nice today. Give it a try.', 'Overtime again? Your health comes first, you know.', 'Eighteen years I\'ve run this shop. I\'ve watched this neighbourhood change.'],
      ['The usual, boneless chicken, slight pepper, right?', 'No charge today, it\'s on me… Just kidding. Nine bucks.', 'When are you buying a place? When you do, you\'re taking me out for dinner.'],
    ],
  },
  li: {
    name: 'Mr. Singh (Security)', icon: '💂', role: 'Security guard at a Liberty Village office building. An engineer back in Punjab, and he\'s seen it all here', where: 'tech', likes: 'tea', perk: 'Tech grows 10% faster (he saves you a seat at the library)',
    stories: [['My son got his offer, and it\'s on the seventh floor of this very building. From now on I sit at the desk downstairs and he writes code upstairs. What are the odds? Take these two packs of chai for your late nights.', 80], ['I retire at the end of the month. My son says it\'s his turn now. One honest thing before I go: I\'ve seen thousands of young people in this building, and you\'re one of the few who says hello to the guard. It\'s not much money. Use it to buy books.', 300]],
    lines: [
      ['Visitors have to sign in. Oh, you work here.', 'Don\'t lock your e-bike in the fire route.', 'At midnight, half the lights in this building are still on.'],
      ['Leaving this late again? You young people stay up worse than I do on night shift.', 'My son is in computer science at Waterloo. He does his co-op term next year.', 'The company upstairs moved out last month. I hear the funding fell through.'],
      ['I saved you the window seat at the library. Go on.', 'Twenty years an engineer back home, then a security licence here. That\'s how it goes. Your turn will be easier.', 'You\'re all right, kid. I\'m betting on you.'],
    ],
  },
  mei: {
    name: 'Mei (Bubble Tea)', icon: '🧋', role: 'Works at a bubble tea shop at Pacific Mall. Shakes three hundred cups a day', where: 'hqb', likes: 'flower', perk: '20% off at the bubble tea shop',
    stories: [['I found a storefront! By the GO train in Parkdale, tiny, about 130 square feet, and I talked the landlord down on the lease. I\'m still a little short, but nearly there. Try this new drink first, and tell me straight if it\'s bad.', 60], ['The shop is open!! I painted the sign myself. Somehow I didn\'t lose money in the first month. You were my first regular, so take this card: half price at my shop, forever. The money is for luck on the grand opening. You\'re not allowed to refuse it.', 260]],
    lines: [
      ['Hi, what can I get you?', 'Less ice, half sugar? Sure, one moment.', 'Tap or cash?'],
      ['My arms are sore today. Over three hundred cups.', 'I\'m saving up to open my own shop. Where do you think it should go?', 'The booth owners around Pacific Mall buy their tea ten cups at a time.'],
      ['The usual, right? I put in extra tapioca.', 'When my shop opens, come by. My treat.', 'Sometimes I think Toronto is pretty great, meeting people like you.'],
    ],
  },
  qiang: {
    name: 'Coworker Carlos', icon: '🧑‍💼', role: 'Landed three years before you and worked his way up from temp to line lead at a North York plant', where: 'longhua', likes: 'oyster', perk: '5% more pay (he teaches you how to negotiate with the boss)',
    stories: [['I\'ve saved the down payment. It\'s in Barrie, not Toronto. I could never afford Toronto in my lifetime. But it\'s right on the GO train line, so that makes me half a Torontonian, right? Come for dinner on the weekend. My wife\'s chicken adobo is something else.', 100], ['My wife and kid finally got their visas. The little one starts school in North York next term. Last night we all squeezed into the apartment for dinner, and it hit me that these ten years weren\'t wasted. Buddy, your day will come too. This is a little something from me. Don\'t say no.', 320]],
    lines: [
      ['New here? When did you land? Oh, then you\'re where I was three years ago.', 'The cafeteria food isn\'t good, but it\'s cheap.', 'No headphones on the assembly line. The line lead will chew you out.'],
      ['Want to earn more? Sign up for night shifts. The premium is good.', 'When I first got here I slept on a friend\'s couch in a Finch basement for two months. Find your own place sooner than I did.', 'The plant is hiring an office clerk next month. I\'ll keep an eye out for you.'],
      ['Never name a number first when you talk pay. Let him go first.', 'Wings this weekend? I know a place, half price on Tuesdays.', 'Get hired direct by the plant, not through the agency. That\'s when the benefits start.'],
    ],
  },
  zhou: {
    name: 'Market Vendor Fatima', icon: '🧕', role: 'Sells socks and phone cases from a cart outside St. Lawrence Market. Nobody spots a by-law officer sooner', where: 'dongmen', likes: 'cake', perk: 'Earn 15% more at your stall (she shares her good spot with you)',
    stories: [['My daughter\'s marks are in: top of her class! Her teacher says she should apply to the specialized high school downtown. I didn\'t sleep all night. Eight years of running this stall, all for this day. Have some baklava and share the luck.', 80], ['My daughter got in. On the first day I walked her to the gate, and she turned around and said: Mama, one day I\'ll take care of you. This is the last year for my stall. These are the best socks I have, and a little something too. I hope everything goes smoothly for you as well.', 300]],
    lines: [
      ['Three pairs for $10. Take your pick.', 'Hey, check out the phone cases. Every model.', 'Don\'t block my stall, there are customers behind you.'],
      ['By-law came by twice today. I pushed my cart for three blocks.', 'Location is everything for a stall. The first one outside the GO train exit sells best.', 'My daughter is in Grade 8, and her marks are great.'],
      ['Here, take the spot next to mine. We\'ll sell together.', 'If you see a uniform, yell "By-law!" and we run together.', 'You\'re a smooth talker. You sell better than I do.'],
    ],
  },
  deng: {
    name: 'Cabbie Abdi', icon: '🚕', role: 'Thirty years behind the wheel of a Toronto cab, from gas sedans to a hybrid. He knows every jammed road in the city', where: 'cbd', likes: 'tea', perk: '20% off taxi rides',
    stories: [['Kid, let me tell you how it was. I started driving a cab in Toronto in the nineties, when you could still find parking on Bloor St. One good night of fares was more than a month\'s pay back in Mogadishu. Now everyone calls a car on their phone and the roads are always under construction, and people are in the same hurry as ever. Take this for a coffee, and stop staying up so late.', 80], ['I hand in the plate and retire next month. Thirty years. I watched this city grow up one condo at a time. Remember this: in Toronto, if you\'re willing to hustle, there\'s always a road. Next time you take a cab, give them my name… never mind, it won\'t help, ha. Take this little something.', 260]],
    lines: [
      ['Where to, my friend? Hop in.', 'At this hour we take Lake Shore. The Gardiner is jammed enough to make you question your life.', 'Card or cash?'],
      ['Overtime again? There\'s water in the back, help yourself.', 'I\'m telling you, snowy days are the best for business, and the hardest.', 'Of the fares I\'ve picked up at that building, eight out of ten write code.'],
      ['Hop in. Meter\'s off for this one.', 'My daughter got into U of T this year. She\'s studying right here, no need to go far.', 'When you\'re worn out, tell me. I\'ll drive you down to the lake for some air.'],
    ],
  },
  lan: {
    name: 'Volunteer Margaret', icon: '🦺', role: 'A red-vest volunteer at the lakefront info booth. A retired elementary school teacher, she now spends her days giving directions along the water', where: 'bay', likes: 'flower', perk: '1 extra hour logged each time you volunteer',
    stories: [['Let me tell you, dear. I came to Toronto from Cape Breton in \'72 with my husband, and we didn\'t know a soul. It was the neighbours who helped us move in and lent us a pot. So when I retired, I put on this red vest. You can\'t pay that sort of thing back, you can only pass it along. Take this and buy yourself something tasty.', 60], ['The city gave me a volunteer award. That\'s not what made me happy. What made me happy was a young girl running back today to tell me: I signed up to volunteer too. You see, that\'s how this city gets built, one person bringing along the next. This little something is for coffee with your friends, on me.', 220]],
    lines: [
      ['Hello, need a hand? The washroom is two hundred metres straight ahead.', 'It\'s hot out. There\'s a water refill station here, help yourself.', 'Cyclists, please use the bike lane.'],
      ['Out for a run again? It\'s windy off the lake today, put on another layer.', 'Our booth is short of hands. Come by on the weekend if you\'re free.', 'Straight across the lake is the American side. On a clear day you can see the far shore.'],
      ['Here, I baked these oatcakes myself.', 'Seeing you reminds me of my old students. Every one of them made something of themselves.', 'Come over for supper sometime. My husband\'s fish chowder is first-rate.'],
    ],
  },
  huang: {
    name: 'Painter Gord', icon: '🎨', role: 'Painted souvenir landscapes for the visitors at Guild Park for twenty years. Two years ago he started painting his own work', where: 'dafen', likes: 'tea', perk: 'Half-price painting lessons from the artists at Guild Park',
    stories: [['Let me tell you, I came to the Guild as a studio helper at seventeen. My teacher had me paint skies for three months. Nothing but skies. After that I painted a dozen little lake scenes a day for the gift shop, until even my dreams were blue. Now my daughter is at art college, and she says, Dad, what you paint is just souvenirs. I said those souvenirs raised you. Take this and buy a tube of good paint.', 70], ['My painting is in the gallery, the one by the park entrance. Not a souvenir. My own: the Bluffs before dawn, the lake the colour of slate. On opening day I stood in front of my own painting and didn\'t know where to put my hands. Go see it when you have time. The coffee\'s on me.', 240]],
    lines: [
      ['Want a painting? Prints are $40. Originals cost extra.', 'Don\'t touch. The paint\'s still wet.', 'For lessons, go to the studio up ahead. They have teachers.'],
      ['This commission ships to Vancouver today. Rush job.', 'See this cloud? Lay down the base colour first, then add the highlights.', 'What separates a souvenir painter from an artist? Whether you dare to paint your own.'],
      ['Come, sit. I\'ll show you how to mix a grey.', 'Take a look at my new one for me. Tell me what\'s off.', 'Kid, you need one skill in your hands that nobody can take from you.'],
    ],
  },
  jin: {
    name: 'Jeweller Priya', icon: '💍', role: 'Counter clerk at a Little India jeweller. Her hands never shake when she weighs gold. Her family came from Gujarat', where: 'shuibei', likes: 'flower', perk: '20% off custom rings and pearls in Little India',
    stories: [['Let me tell you. At eighteen I came to Gerrard Street to work my aunt\'s counter. My hands shook on the first day and I dropped a gold chain down the gap in the display case. It cost me half a month\'s pay. Now I can tell the weight of a bangle with my eyes closed. Two years ago I took over half a counter of my own, with my own name on it. Take this, for luck.', 88], ['Business was good this wedding season, so I took over the other half of the counter and hired a girl to help. Her hands shook on the first day too. I told her not to worry, mine did the same. When you get married and need wedding gold, skip the mall and come to me. No making charge for you. Take this little something for now.', 288]],
    lines: [
      ['Hello, looking at gold or silver?', 'Today\'s price per gram is on the big screen at the door. Have a look.', 'The making charge is one thing and the gram price is another. I\'ll bill them separately for you.'],
      ['Back again? A batch of handmade bridal sets came in today. Gorgeous.', 'Those "one fixed price" online deals? Bring one in and I\'ll work out whether it\'s worth it.', 'In this business, it\'s all about repeat customers.'],
      ['This one looks good on you. I\'ll give it to you at cost.', 'Don\'t tell anyone I gave you this price.', 'Come by for chai sometime. I make it properly, with cardamom.'],
    ],
  },
  chang: {
    name: 'Fishmonger Manuel', icon: '🎣', role: 'Stall owner at the fish market in the Port Lands. He fished off the Azores when he was young. Now he minds a counter of ice and a lobster tank', where: 'yantian', likes: 'tea', perk: '20% off seafood and smoked fish in the Port Lands',
    stories: [['Let me tell you, kid. I went out on the boats with my father at sixteen, off São Miguel. Then I came to Toronto, and the closest I could get to the sea was the fish counter in Kensington. Thirty years later I have my own stall by the ship channel. Different water, same smell on my hands. Take this for a coffee.', 80], ['My son works on the lake freighters. He\'s a wheelsman, up the Seaway and across to Thunder Bay, grain and salt, weeks at a time. He says, Dad, one of my ships carries more than every fish you ever caught. I said so what? Nobody ever sat down to a plate of road salt. He laughed. Here, take this.', 260]],
    lines: [
      ['Have a look. Came in this morning, fresh on ice.', 'Pick a pickerel with clear eyes. That\'s how you know.', 'Cooking is next door. Give them my name.'],
      ['Windy on the lake today, so less came in. Two bucks more.', 'This perch is wild, from Lake Erie. You can taste the difference.', 'Past this street it used to be nothing but docks and coal yards.'],
      ['Here, I saved this lobster for you. A heavy one.', 'You get it at cost. Don\'t tell anyone.', 'Come by on Sunday. I\'m grilling sardines.'],
    ],
  },
  po: {
    name: 'Hat-Maker Granny Edith', icon: '👒', role: 'A Unionville granny who has made straw hats by hand for sixty years. Her fingers are covered in nicks from the straw', where: 'gankeng', likes: 'cake', perk: 'Half-price hat-making lessons in Unionville',
    stories: [['Sit down, dear, and Granny will tell you. I learned to braid straw from my mother at twelve, on a farm just up the road. Every woman around here made her own hat for the fall fair then. Later nobody wore them, the farms turned into subdivisions, and I thought this craft would go into the grave with me. Who knew people would come to learn it again, and call it heritage. Take this and buy some candy.', 60], ['Last month a girl from the university stayed two weeks and filmed everything, how I split the straw, how I start the crown, one step at a time. She cried when she left and said, Granny, you have to live to a hundred. I said, silly girl, as long as someone carries on the craft, I\'m not afraid. This is from Granny to you.', 220]],
    lines: [
      ['Take your time. Everything is made by hand.', 'The straw is sharp. Mind your fingers.', 'For lessons, go next door. There\'s a teacher.'],
      ['Have you had your tea yet?', 'This one takes three days to make. No machine can do it.', 'We all wore these out in the fields. Kept the sun off your neck.'],
      ['Come, Granny will show you how to start a crown.', 'This little one is for you. It\'ll look nice hung in your room.', 'Drop by when you\'re free. Granny will put the kettle on.'],
    ],
  },
};

/** 交情叫什么 */
export const nbLabel = (v: number) => (v >= 60 ? 'Like family' : v >= NB_PERK_AT ? 'Friendly' : v >= 8 ? 'Familiar face' : 'Just met');
/** 按交情挑一句话（同一天同一个人说的是同一句） */
export function nbLine(id: string, v: number, day: number): string {
  const n = NEIGHBORS[id]; if (!n) return '';
  const tier = v >= 60 ? 2 : v >= NB_PERK_AT ? 1 : 0; const list = n.lines[tier];
  return list[(day * 7 + id.length * 3 + id.charCodeAt(0)) % list.length];
}
