// Toronto Slang: the city's own street slang, plus the local words for work, renting, money, food and getting around.
// Everyday words only; each explanation says where you would actually hear it.
// 2026-11-27: the Cantonese phrasebook category this file started with (it came from a game set in Shenzhen) is gone, along with the entries that only
// made sense there; in its place is `tdot`, Toronto street slang.

export type SlangCat = 'tdot' | 'work' | 'rent' | 'money' | 'eat' | 'go' | 'city';
export const SLANG_CATS: Record<SlangCat, string> = { tdot: 'Toronto slang', work: 'Work', rent: 'Renting', money: 'Money', eat: 'Food & Drink', go: 'Commute', city: 'City' };
export type Slang = { w: string; cat: SlangCat; say?: string; mean: string; eg: string };

export const SLANG: Slang[] = [
  // Toronto street slang (a lot of it comes from Jamaican Patois and Somali, by way of Scarborough, Rexdale and Jane and Finch)
  { w: 'Wagwan', cat: 'tdot', mean: 'A greeting: "what\'s going on?" From Jamaican Patois. The usual reply is "nothing much".', eg: '"Wagwan, fam? Haven\'t seen you since the summer."' },
  { w: 'Fam', cat: 'tdot', mean: 'What you call a friend, or anyone you are talking to. It does not have to be actual family.', eg: '"Trust me, fam, the patties at Warden are worth the trip."' },
  { w: 'Waste yute', cat: 'tdot', mean: 'Someone who is wasting their potential or acting like a fool. Said about a person, usually with a shake of the head.', eg: '"He skipped the interview to sleep in. Waste yute."' },
  { w: 'Yute', cat: 'tdot', mean: 'A young person, a kid. From the Patois way of saying "youth".', eg: '"The yutes from down the block are always at the ball court."' },
  { w: 'Seen', cat: 'tdot', mean: '"Got it", "understood", "I hear you". A one-word reply.', eg: '"Meet at Kennedy station at six." "Seen."' },
  { w: 'Reach', cat: 'tdot', mean: 'To come over, to show up somewhere.', eg: '"We\'re at the court till nine. Reach if you\'re free."' },
  { w: 'Styll', cat: 'tdot', mean: 'Tacked on the end of a sentence to mean "still", "though" or "for real". Pronounced like "still".', eg: '"That shawarma was good, styll."' },
  { w: 'Cheesed', cat: 'tdot', mean: 'Annoyed, angry.', eg: '"The bus drove right past me. I was cheesed."' },
  { w: 'Marved', cat: 'tdot', mean: 'Very hungry. Short for "starving".', eg: '"I haven\'t eaten since breakfast. I\'m marved."' },
  { w: 'Bare', cat: 'tdot', mean: 'A lot of, very many.', eg: '"There were bare people on the streetcar this morning."' },
  { w: 'Ting', cat: 'tdot', mean: 'A thing. Also a situation, or a person someone is seeing.', eg: '"Pass me that ting on the counter."' },
  { w: 'Say less', cat: 'tdot', mean: '"You don\'t need to explain any more: I\'m in."', eg: '"Free wings at the bar on Tuesday?" "Say less."' },
  { w: 'Nize it', cat: 'tdot', mean: 'Stop talking, cut it out, be quiet.', eg: '"Nize it, the teacher is looking at us."' },
  { w: 'Dun know', cat: 'tdot', mean: '"Of course", "you already know". Said in agreement, not in doubt.', eg: '"You coming to Caribana this year?" "Dun know!"' },
  { w: 'Link up', cat: 'tdot', mean: 'To meet up with someone.', eg: '"Let\'s link up at Scarborough Town after work."' },
  { w: 'Soft', cat: 'tdot', mean: '"It\'s all good", "no problem", "don\'t worry about it".', eg: '"Sorry I\'m late." "It\'s soft, we just got here."' },
  { w: 'From time', cat: 'tdot', mean: 'For a long while, since way back.', eg: '"I\'ve known him from time. Grade three."' },
  { w: 'The ends', cat: 'tdot', mean: 'Your own neighbourhood, the area you are from.', eg: '"I\'m heading back to the ends. See you tomorrow."' },
  { w: 'Timmies', cat: 'tdot', mean: 'Tim Hortons, the coffee-and-doughnut chain on what feels like every corner.', eg: '"Doing a Timmies run. Want anything?"' },
  { w: 'Keener', cat: 'tdot', mean: 'Someone who is a little too eager: first to arrive, hand always up.', eg: '"She finished the assignment the day it was handed out. What a keener."' },
  { w: 'Give\'r', cat: 'tdot', mean: 'Go all out, give it everything you have.', eg: '"Last shift before the long weekend. Just give\'r."' },
  { w: 'Klick', cat: 'tdot', mean: 'A kilometre.', eg: '"The cottage is about two hundred klicks north of the city."' },
  { w: 'Runners', cat: 'tdot', mean: 'Running shoes, sneakers.', eg: '"Don\'t wear your good runners. It\'s slushy out."' },
  { w: 'Washroom', cat: 'tdot', mean: 'What Canadians call a public toilet. Not "restroom", not "bathroom".', eg: '"Excuse me, where\'s the washroom?"' },
  { w: 'Mickey', cat: 'tdot', mean: 'A 375 ml flask-shaped bottle of liquor. The next sizes up are a twenty-sixer and a forty.', eg: '"Pick up a mickey of rye for the cottage."' },
  { w: 'Zed', cat: 'tdot', mean: 'The last letter of the alphabet, the Canadian way. Say "zee" and people will know you learned your ABCs somewhere else.', eg: '"It\'s \'organize\' with a zed, eh."' },

  // 打工
  { w: 'Newcomer ', cat: 'work', mean: 'Someone who came to Toronto from somewhere else to build a life and hasn\'t put down roots yet. That\'s most of this city.', eg: '"Ten years in, and I still feel like I just got here."' },
  { w: 'Worker', cat: 'work', mean: 'What people with jobs call themselves, half joking.', eg: '"Good morning, fellow wage earners."' },
  { w: 'The grind', cat: 'work', mean: 'Work, the daily slog. It doesn\'t matter if you lay bricks or write code.', eg: '"Can\'t talk. Back at it."' },
  { w: 'Daily pay', cat: 'work', mean: 'Casual work paid out at the end of each shift, no contract. You\'ll find the most around Finch in North York.', eg: '"Got a one-day gig today. Moving boxes, $130."' },
  { w: 'General labour', cat: 'work', mean: 'Entry-level work on an assembly line or in a warehouse. No skills required.', eg: '"The plant\'s hiring. No experience needed, steel-toe boots required."' },
  { w: 'LMIA', cat: 'work', mean: 'Labour Market Impact Assessment: the approval an employer needs before hiring a foreign worker. Be careful with anyone who offers to sell you one.', eg: '"He said the job comes with the paperwork. Then he asked for ten grand."' },
  { w: 'Ghost consultant', cat: 'work', mean: 'An unlicensed immigration or job agent who takes fees and then disappears.', eg: '"Anyone who wants $300 up front just to \'register\' you is almost always a scam."' },
  { w: 'Overtime', cat: 'work', mean: 'Normal in plenty of Toronto jobs: in Liberty Village the office lights are still on at 10 p.m. In Ontario the extra hours pay time and a half after 44 a week.', eg: '"Last GO train home again tonight."' },
  { w: 'CLB', cat: 'work', mean: 'Canadian Language Benchmark: the scale immigration uses for your English or French test scores. A higher level means more immigration points.', eg: '"I need a 9 in all four skills. Listening keeps sinking me."' },
  { w: 'Pie in the sky', cat: 'work', mean: 'A boss\'s promises that sound wonderful and never arrive.', eg: '"Stock options \'once we go public next year\'. Same story every day."' },
  { w: 'Slack off', cat: 'work', mean: 'Quietly doing other things on company time.', eg: '"Nothing going on this afternoon. Might coast for a bit."' },
  { w: 'Two weeks\' notice', cat: 'work', mean: 'The usual heads-up before you quit a job. With Toronto rent to pay, quitting with nothing lined up takes real nerve.', eg: '"I\'ve got three months of savings. I handed in my notice."' },

  // 租房
  { w: 'Parkdale', cat: 'rent', mean: 'Old walk-ups and rooming houses just west of downtown. Cheap rent and a streetcar at the door make it the first stop for a lot of newcomers.', eg: '"Regent Park, St. James Town, Spadina and Dundas West: I\'ve lived in them all."' },
  { w: 'Walk-up', cat: 'rent', mean: 'An old low-rise apartment building with no elevator. Standard in the older neighbourhoods.', eg: '"Third floor, no elevator. Moving day was leg day."' },
  { w: 'Bachelor', cat: 'rent', mean: 'A one-room apartment: bed, kitchen and living room all in the same space. Cheaper than a one-bedroom.', eg: '"One room for $1,200, two months\' rent up front."' },
  { w: 'Sublet', cat: 'rent', mean: 'Renting a place from the tenant instead of from the landlord. Common for a summer, risky without the landlord\'s consent.', eg: '"Hydro\'s not included. The guy I rent from wants $60 a month for it."' },
  { w: 'First and last', cat: 'rent', mean: 'The opening month\'s rent and the final month\'s rent, both paid before you move in. In Ontario a landlord can\'t ask for more deposit than that, apart from a key deposit.', eg: '"Rent\'s $2,000, so that\'s $4,000 before I get the keys."' },
  { w: 'N12', cat: 'rent', mean: 'The notice a landlord serves to end your tenancy because they, a relative or a buyer wants to move in. You get 60 days and one month\'s rent as compensation.', eg: '"We got the notice. The landlord\'s son is moving in, supposedly. Out by the end of next month."' },
  { w: 'Freezing rain', cat: 'rent', mean: 'Rain that freezes the moment it lands. Sidewalks turn into rinks, branches snap and the power can go out.', eg: '"It\'s coming down as ice today. Whatever you do, don\'t go out in runners."' },
  { w: 'Hydro', cat: 'rent', mean: 'Electricity. Ontario\'s power once came mostly from water, so the electricity bill is still "the hydro bill". Always ask whether it\'s included in the rent.', eg: '"Rent\'s half the price out there, but the power bill\'s extra and the commute is long."' },
  { w: 'Community housing', cat: 'rent', mean: 'Low-rent homes provided by the city (TCHC). You join a waitlist, and the wait runs for years.', eg: '"By the time my name comes up on the waitlist it\'ll be years from now."' },

  // 搞钱
  { w: 'Money', cat: 'money', mean: 'Earning a living. Hands down the favourite topic whenever Torontonians meet.', eg: '"Forget dating. Rent comes first."' },
  { w: 'You\'re a Torontonian now', cat: 'money', mean: 'The city\'s best-known welcome. Nobody asks where you started: once you\'re here, you\'re one of us.', eg: 'You see the line all over the airport and the GO train.' },
  { w: 'Diversity Our Strength', cat: 'money', mean: 'The City of Toronto\'s official motto. About half the people who live here were born in another country.', eg: 'It\'s on the city\'s coat of arms, and people really do quote it.' },
  { w: 'Side hustle', cat: 'money', mean: 'A second income after work: a market stall, delivery runs, an online shop.', eg: '"Office by day, selling lemon tea at a stall by night."' },
  { w: 'Tip', cat: 'money', mean: 'The 15 to 20 percent you add for table service, haircuts, taxis and delivery. Servers count on it, and the card machine will suggest it for you.', eg: '"Good service tonight. I left 20 percent."' },
  { w: 'Costco run', cat: 'money', mean: 'Driving out to stock up in bulk. Newcomers learn fast that the rotisserie chicken and the hot dog combo are the best deals in town.', eg: '"Going to stock up tomorrow. Need anything?"' },
  { w: 'Kijiji', cat: 'money', mean: 'The classifieds site where Toronto buys and sells used stuff: furniture, bikes, winter tires. Meet the seller somewhere public.', eg: '"Furnished my whole room second-hand for $200."' },
  { w: 'PR card', cat: 'money', mean: 'Proof that you are a permanent resident. It opens the door to school for the kids, community housing applications and more.', eg: '"I\'ve got my year of Canadian work in. Time to apply."' },
  { w: 'CPP / RRSP', cat: 'money', mean: 'CPP is the pension deducted from every legit paycheque; an RRSP is your own retirement savings, sometimes matched by the employer. Cash jobs give you neither.', eg: '"Ask at the interview: is there RRSP matching?"' },

  // 吃喝
  { w: 'Dim sum', cat: 'eat', mean: 'Tea and small plates at a Chinese restaurant: shrimp dumplings, siu mai, chicken feet, BBQ pork buns.', eg: '"Taking Mom and Dad out for har gow this weekend."' },
  { w: 'Roti', cat: 'eat', mean: 'A West Indian flatbread wrapped around curried chicken, goat or potato. Cheap and filling: the working stiff\'s lifeline.', eg: '"One of those before the overtime starts."' },
  { w: 'Doubles', cat: 'eat', mean: 'A Trinidadian street snack: curried chickpeas between two pieces of fried flatbread, eaten out of the paper.', eg: '"Two doubles, slight pepper."' },
  { w: 'Shawarma', cat: 'eat', mean: 'Spit-roasted chicken or beef shaved into a pita with garlic sauce and pickled turnip. A few bucks a wrap, and open late.', eg: '"It\'s one in the morning. Going for a shawarma."' },
  { w: 'Double-double', cat: 'eat', mean: 'A Tim Hortons coffee with two creams and two sugars. Order it by name and you sound like you grew up here.', eg: '"Medium coffee, two cream, two sugar, and a honey cruller."' },
  { w: 'Lemon Tea', cat: 'eat', mean: 'Iced tea with lemon slices pounded by hand. A standard order at any Hong Kong-style café.', eg: '"Less ice, 30% sugar."' },
  { w: 'Timbit', cat: 'eat', mean: 'A bite-sized doughnut hole from Tim Hortons. Somebody always shows up at the office with a box of twenty.', eg: '"Grab a 20-pack for the team on your way in."' },
  { w: 'Momo', cat: 'eat', mean: 'Tibetan dumplings, steamed or fried, with a fiery tomato dip. Parkdale\'s Little Tibet is the place for them, and a top late-night pick.', eg: '"Two plates of beef momos for the four of us."' },

  // 通勤
  { w: 'E-bike', cat: 'go', mean: 'An electric bicycle. They\'re all over Toronto: couriers, commuters and parents on the school run rely on them.', eg: '"Ten minutes to work on two wheels."' },
  { w: 'Tap card', cat: 'go', mean: 'The reloadable fare card for Toronto\'s buses, streetcars and GO train. You touch it to the reader on the way in.', eg: '"My card\'s empty. Loading fifty."' },
  { w: 'Rush hour', cat: 'go', mean: 'The GO train from 7:30 to 9 in the morning. On Lakeshore West, Stouffville line or Line 5 you may let a few trains go by before you can squeeze on.', eg: '"The lineup at Sheppard goes right out of the station."' },
  { w: 'Blue Night', cat: 'go', mean: 'The overnight TTC buses and streetcars that take over after the last GO train, around 1:30 a.m. The night shift\'s ride home.', eg: '"Leave now or we miss the last train and it\'s the night bus."' },
  { w: 'Cross the border', cat: 'go', mean: 'Heading to Buffalo through a border crossing. The cross-border bus leaves from Union Station.', eg: '"Going over to the States this weekend to do some shopping."' },
  { w: 'Streetcar', cat: 'go', mean: 'The red TTC trams that run along King, Queen, Spadina and more. Slow in traffic, but there\'s always another one coming.', eg: '"I was in a hurry, so I hopped on the 504."' },

  // 城市
  { w: 'Pacific Mall', cat: 'city', mean: 'A huge indoor Asian mall in Markham, packed with tiny booths. Any phone can be fixed and any gadget found.', eg: '"Phone\'s broken. Taking it up to Markham to get it fixed."' },
  { w: 'Liberty Village', cat: 'city', mean: 'Old factories turned into condos and tech offices just west of downtown. The office lights stay on late.', eg: '"I work there and live up in North York."' },
  { w: 'Lake Ontario', cat: 'city', mean: 'The big lake at the foot of the city, with a waterfront trail that runs for kilometres. Run, bike, watch the sunset. The far shore is the USA.', eg: '"Biking along the waterfront this weekend."' },
  { w: 'Queen\'s Park', cat: 'city', mean: 'The park around the Ontario Legislature, just north of College. Big old trees, statues and squirrels everywhere.', eg: '"Cut through the park and you\'re at the ROM in ten minutes."' },
  { w: 'TPL', cat: 'city', mean: 'The Toronto Public Library: free, quiet, air-conditioned, with Wi-Fi. Lots of people go there to study.', eg: '"Spending the whole afternoon studying at the library this weekend."' },
  { w: 'Snow day', cat: 'city', mean: 'When a blizzard closes the schools, and sometimes the whole city. Working stiffs love it and dread it.', eg: '"Blizzard warning for tomorrow. No work!"' },
  { w: 'Guild Park', cat: 'city', mean: 'An artists\' colony on the Scarborough shore, known for its studios and for the salvaged stone facades standing in its gardens.', eg: '"Going out to the Guild to buy a painting for the living room."' },
  { w: 'Little India', cat: 'city', mean: 'The Gerrard India Bazaar in the east end: gold and jewellery shops, saris and sweets.', eg: '"Shopping for wedding gold? Go to Gerrard."' },
  // ── 第二批 ──
  { w: 'Check-ins', cat: 'work', mean: 'Clocking in and out at work. Also: going to a trendy spot just to take the photo.', eg: '"One minute late is still late. The time clock doesn\'t do favours."' },
  { w: 'Canadian experience', cat: 'work', mean: 'What every employer asks for and no newcomer has yet. You get it by volunteering, through a co-op, or with a survival job.', eg: '"Ten years as an engineer back home, and they still ask if I\'ve worked here before."' },
  { w: 'Survival job', cat: 'work', mean: 'Work you take just to cover the rent while you get back into your real field.', eg: '"The delivery app pays the bills. I\'m still writing my licensing exams."' },
  { w: 'Landed', cat: 'work', mean: 'Having become a permanent resident. People still say "landed immigrant", and the day your PR came through is your landing date.', eg: '"Her PR came through last month. She\'s finally in."' },
  { w: 'workhorse', cat: 'work', mean: 'A working stiff\'s joke about themselves: worked like a beast of burden.', eg: '"The 8 a.m. GO train: a whole train of us hauling ourselves to work."' },
  { w: 'assembly line', cat: 'work', mean: 'A production line where everyone has one station and repeats the same motion thousands of times a day.', eg: '"Twelve hours on my feet at the plant. My legs didn\'t feel like mine."' },
  { w: 'T4', cat: 'work', mean: 'The tax slip your employer gives you by the end of February, showing last year\'s pay and deductions. You need it to file your tax return.', eg: '"No slip yet? Chase HR before the April deadline."' },
  { w: 'Flat broke', cat: 'work', mean: 'Out of money with nothing lined up. You hear it a lot around Finch.', eg: '"If I don\'t pick up a shift soon I\'ll have nothing left."' },
  { w: 'KD', cat: 'eat', mean: 'Kraft Dinner: boxed mac and cheese. The cheapest hot meal there is when money\'s tight.', eg: '"A buck fifty a box. A hot dog chopped in is extra."' },
  { w: 'Two-four', cat: 'eat', mean: 'A case of 24 beers. It\'s also why the Victoria Day long weekend in May gets called by the same name.', eg: '"Pick up a case of 24 for the long weekend."' },
  { w: 'All-dressed', cat: 'eat', mean: 'A chip flavour with everything at once: barbecue, ketchup, salt and vinegar, sour cream and onion. On a hot dog or pizza it means every topping.', eg: '"One hot dog with everything on it."' },
  { w: 'Poutine', cat: 'eat', mean: 'Fries topped with cheese curds and hot gravy. Born in Quebec, loved everywhere at 2 a.m.', eg: '"Large, extra curds, and a pop."' },
  { w: 'Regular', cat: 'eat', mean: 'Coffee-counter shorthand: one cream and one sugar. "Black" means nothing in it at all.', eg: '"Large coffee, one and one."' },
  { w: 'Serviette', cat: 'eat', mean: 'A paper napkin. The word came over from French, and nobody here blinks when you ask for one.', eg: 'The server drops a stack of them beside your wings. You\'ll need every one.' },
  { w: 'Peameal bacon', cat: 'eat', mean: 'Cured pork loin rolled in cornmeal. On a bun at St. Lawrence Market, it\'s a Toronto classic.', eg: '"Saturday morning at the market: one on a bun and a coffee, and the whole morning to sit."' },
  { w: 'Jamaican patty', cat: 'eat', mean: 'A flaky yellow pastry filled with spiced beef. Sold warm at GO stations and corner stores for a couple of bucks.', eg: '"Two beef ones from the stand at Warden station. Eat them while they\'re hot."' },
  { w: 'Butter tart', cat: 'eat', mean: 'A small pastry shell with a gooey filling of butter, sugar and egg. Raisins or no raisins is a national debate.', eg: '"Half a dozen, please. No raisins."' },
  { w: 'Caesar', cat: 'eat', mean: 'Canada\'s own cocktail: vodka, clam-and-tomato juice, hot sauce and a celery-salt rim. Not the salad.', eg: '"Auntie says a long weekend brunch isn\'t brunch without one. Extra spicy."' },
  { w: 'Corner Store', cat: 'city', mean: 'A small neighbourhood shop for snacks, drinks and lottery tickets.', eg: '"The shop downstairs will hold your parcels for you."' },
  { w: 'Loonie / Toonie', cat: 'money', mean: 'The $1 and $2 coins. One has a loon on it; the other is worth two of them.', eg: '"Got any coins? The laundry machine only takes ones and twos."' },
  { w: 'E-Transfer', cat: 'money', mean: 'Sending money from your bank app to someone\'s email or phone number. It\'s how rent and split bills get paid.', eg: '"Just send me your half of the hydro bill tonight."' },
  { w: 'stall', cat: 'money', mean: 'A shop space or booth. Every little unit at Pacific Mall is one.', eg: '"Rented a spot at Splendid China Mall to sell phone accessories."' },
  { w: 'Gridlock', cat: 'go', mean: 'A traffic jam.', eg: '"The 401 is jammed again. I\'m late."' },
  { w: 'TTC', cat: 'go', mean: 'The Toronto Transit Commission: the red streetcars and the buses. Locals use the three letters for all of it, and to explain being late.', eg: '"Don\'t drive downtown. Just take transit."' },
  { w: 'The 401', cat: 'go', mean: 'Highway 401, one of the widest and busiest highways in North America. Locals always say "the" in front of the number.', eg: '"Rush hour this morning: I moved two kilometres in half an hour."' },
  { w: 'By-law officers are coming', cat: 'city', mean: 'The words every street vendor dreads.', eg: 'One shout of "By-law!" and every cart on the street is gone within thirty seconds.' },
  { w: 'the GTA', cat: 'city', mean: 'The Greater Toronto Area: Toronto plus Mississauga, Brampton, Vaughan, Markham and the rest of the ring around it.', eg: '"Dinner in Mississauga this weekend. It\'s twenty minutes on the GO train."' },
  // ── 第三批：多伦多十大观念（2010 年特区三十周年时市民评选出来的）和几句流传很广的话 ──
  { w: 'Mans', cat: 'tdot', mean: 'Toronto slang for "I" or "me", and sometimes for "we" or "they". It\'s singular, despite the s on the end. You\'ll hear it on the bus, at the basketball court and all over Scarborough.', eg: '"I\'m not going out tonight, fam. Mans is tired."' },
  { w: 'Ahlie', cat: 'tdot', mean: 'Toronto slang for "right?" or "am I lying?". Tacked onto the end of a sentence to ask for agreement.', eg: '"Best patty in the city, ahlie?"' },
  { w: 'Raps', cat: 'city', mean: 'The Toronto Raptors, the city\'s NBA team and 2019 champions. "We the North."', eg: '"Lost by twenty last night? No worries. Next game."' },
  { w: 'Leafs', cat: 'city', mean: 'The Toronto Maple Leafs, the hockey team this city never gives up on. No Stanley Cup since 1967.', eg: '"This is the year." Somebody says it every October.' },
  { w: 'Toque', cat: 'city', mean: 'A knitted winter hat, pronounced "tuke". You\'ll own three by January and lose two by March.', eg: '"It\'s minus fifteen out there. Where\'s your hat?"' },
  { w: 'Red vest', cat: 'city', mean: 'TTC customer service staff, dressed in red. You\'ll find them at busy stations pointing people the right way.', eg: '"Lost in the station? Look for somebody in red."' },
  { w: 'Cottage country', cat: 'city', mean: 'The lakes a couple of hours north of the city: Muskoka, the Kawarthas, Haliburton. Half of Toronto seems to vanish there on summer weekends, and Monday is all about the traffic coming back.', eg: '"Where were you all weekend?" "Up north." "Oh, at the lake."' },
  { w: 'The 905', cat: 'city', mean: 'The suburbs around Toronto, named for their area code: Mississauga, Brampton, Vaughan, Markham, Pickering. The city itself goes by its own code.', eg: '"I grew up out there. It was an hour on the GO train just to get downtown."' },
  { w: 'Basement apartment', cat: 'rent', mean: 'A rental unit below ground level in a house. Cheap, with small windows near the ceiling, and you learn your landlord\'s footsteps by heart.', eg: '"Living below ground, you need luck just to get your laundry dry."' },
  { w: 'T-dot', cat: 'tdot', mean: 'An older nickname for Toronto, from "T.O." You still hear it from people who were born and raised here.', eg: '"I was born and raised here, but my mom\'s from Kingston and my dad\'s from Manila, so I couldn\'t tell you where I\'m \'from\'."' },
  { w: 'HST', cat: 'money', mean: 'The 13% sales tax in Ontario. It\'s not on the price tag: it shows up at the till, so everything costs more than it says.', eg: '"The tag said $20. At the cash it was $22.60. Every time."' },
  { w: 'Drive until you qualify', cat: 'rent', mean: 'House-hunting advice in the GTA: keep heading away from the city until the price fits your mortgage. For many that ends in Barrie or Hamilton.', eg: '"Saved five years for the down payment and finally got on the property ladder in Barrie."' },
  { w: 'ON', cat: 'go', mean: 'The short form for Ontario on addresses and forms. To drive here you climb the licence ladder: G1, then G2, then the full G.', eg: '"Two years after landing, I finally have my full G and Ontario plates on my own car."' },
  { w: 'Patio season', cat: 'eat', mean: 'The few warm months when every restaurant and bar puts tables outside and nobody wants to eat indoors.', eg: '"Five places below the office, and three of them have tables out."' },
  // 第四批：更多粤语口头禅、职场、房子、吃的、路上、城市
  { w: 'ROE', cat: 'work', mean: 'Record of Employment: the form an employer files when your job ends. You need it to claim EI.', eg: '"I heard the whole team next door was laid off last week."' },
  { w: 'SIN', cat: 'work', mean: 'Social Insurance Number: the nine digits you need to work and pay taxes. Give it to your employer and your bank, and to nobody who phones you asking for it.', eg: '"First week here: the number from Service Canada, a bank account, a phone plan."' },
  { w: 'Co-op', cat: 'work', mean: 'A paid work term that is part of a college or university program. For many students it\'s the first Canadian job on the résumé.', eg: '"He did a work term in Liberty Village and they kept him on."' },
  { w: 'Stat holiday', cat: 'work', mean: 'A public holiday set by law, like Canada Day or Family Day. Work it and you\'re owed premium pay.', eg: '"Monday\'s a holiday. Take the shift and it\'s time and a half."' },
  { w: 'Condo', cat: 'rent', mean: 'A unit you own inside a building, with monthly maintenance fees on top of the mortgage. Many are bought as investments and rented out by their owners.', eg: '"It\'s cheap for the size, but look at the maintenance fees before you fall in love."' },
  { w: 'Rooming house', cat: 'rent', mean: 'A house rented out one room at a time, with a shared kitchen and bathroom. It costs far less than an apartment, but not every one is licensed.', eg: '"Cheap, yes. But get something in writing before you hand over cash."' },
  { w: 'Renoviction', cat: 'rent', mean: 'When a landlord evicts tenants "to renovate" and then re-rents the place for much more. Every tenant in an old walk-up has heard the rumour that their building is next.', eg: '"Half a building in Parkdale got the notice last year."' },
  { w: 'Landlord / Landlady', cat: 'money', mean: 'Someone who lives off collecting rent. In Parkdale, the one in slippers with the huge ring of keys.', eg: '"On the first of every month, there\'s the knock on the door, right on time."' },
  { w: 'TFSA', cat: 'money', mean: 'Tax-Free Savings Account. Whatever your savings earn inside it is never taxed. A newcomer\'s contribution room starts in the year they arrive.', eg: '"First paycheque: opened one and set up $100 a month."' },
  { w: 'Credit score', cat: 'money', mean: 'The number lenders and landlords check before they trust you. Newcomers start with none and build it with a credit card paid off in full.', eg: '"The landlord wants to see my credit history. I landed three weeks ago!"' },
  { w: 'BeaverTail', cat: 'eat', mean: 'Fried dough stretched flat like the tail of a beaver and covered in cinnamon sugar. Best eaten hot, with skates on.', eg: '"One with cinnamon sugar and lemon, please."' },
  { w: 'Ketchup chips', cat: 'eat', mean: 'Potato chips dusted in tangy tomato seasoning. A Canadian thing: your fingers turn red and you keep going.', eg: '"Road trip snacks: a bag of the red ones each, to start."' },
  { w: 'Nanaimo bar', cat: 'eat', mean: 'A no-bake square with a crumb base, custard middle and chocolate top, named after a city in British Columbia.', eg: '"Bringing a tray of them when I visit home for the holidays."' },
  { w: 'Potluck', cat: 'eat', mean: 'A meal where every guest brings a dish to share. Bring something from back home and you\'ll be asked for the recipe.', eg: '"Office lunch on Friday, everybody brings a dish. I\'m making dumplings."' },
  { w: '30% sugar / Less ice', cat: 'eat', mean: 'Standard lines when ordering bubble tea. Toronto has a tea shop on nearly every block.', eg: '"One iced lemon tea, light on the sweet, easy on the cubes."' },
  { w: 'UP Express', cat: 'go', mean: 'The train between Union Station and Pearson Airport: 25 minutes, soft seats and room for luggage. It costs a few times a TTC fare.', eg: '"Treating myself today: taking the airport train."' },
  { w: 'Border crossing', cat: 'go', mean: 'Where you enter the USA on the way to Buffalo: the Peace Bridge, the Rainbow Bridge, Lewiston-Queenston. Lineups on long weekends are normal.', eg: '"Take the Peace Bridge. It\'s the straight shot to Buffalo."' },
  { w: 'Cross-border shoppers', cat: 'go', mean: 'Americans driving up from Buffalo on weekends to eat, shop and stretch their dollar. The lines at the bridges get long and the good restaurants need a reservation. (Canadians heading south to the Outlets are the same thing in reverse.)', eg: '"Skip that mall on the weekend. It\'s packed with out-of-towners and dinner is a two-hour wait."' },
  { w: 'the 6ix', cat: 'tdot', mean: 'A nickname for Toronto, made popular by Drake. It nods to the 416 and 647 area codes.', eg: '"Winter here runs from November right through April."' },
  { w: 'The 416', cat: 'city', mean: 'Toronto proper, named for its original area code. Long-time Torontonians use it to mean the city, as opposed to the suburbs around it.', eg: '"My dad came to the city in the 80s, when half of downtown was parking lots."' },
  { w: 'Muddy York', cat: 'city', mean: 'Toronto\'s nickname from the early 1800s, when it was a small town called York and the streets were mostly mud. People bring it up to show how far the city has come.', eg: '"From a muddy little town to a city of millions: every tour guide tells that one."' },
  { w: 'The Pasture', cat: 'city', mean: 'The bronze cows resting on the lawn at TD Centre, in the middle of the Financial District. A calm spot among the bank towers.', eg: '"Meet me by the cows at noon."' },
  { w: 'CN Tower', cat: 'city', mean: 'The 553-metre tower by the lake, the tallest thing on the skyline. Wherever you are in the city, it shows you which way is south.', eg: '"Go to Sugar Beach at night and shoot the skyline all lit up."' },
  { w: 'Bay Street', cat: 'city', mean: 'Canada\'s answer to Wall Street: the bank towers and law firms of the Financial District. "Working on Bay" means working in finance.', eg: '"Add up what the companies on that one street are worth and the number is scary."' },
  { w: 'Toronto blue', cat: 'city', mean: 'The city\'s best weather: a sky so blue it glows. On days like that, every Torontonian\'s feed is the same photo.', eg: '"Another perfect blue day. Let\'s walk by the lake after work."' },
  { w: 'The Bluffs', cat: 'city', mean: 'The Scarborough Bluffs: tall pale cliffs along the lake in the east end, with beaches and trails below. On weekends the parking lot fills up early.', eg: '"Hike the Scarborough shore once and your legs hurt for three days."' },
  // 第五批：跟着新片区来的词（小印度、吉尔德、东区唐人街、黑溪、于人村）
  { w: 'GIC', cat: 'money', mean: 'Guaranteed Investment Certificate: you lock money in at a bank for a fixed time at a fixed rate. International students often need one for the study permit.', eg: '"Rates are down again. Ask if they\'ll add a quarter point."' },
  { w: 'Tax return', cat: 'money', mean: 'What you file with the CRA every spring, by April 30. Newcomers should file even with little income, because that\'s how the benefits start.', eg: '"Filed in March and got a refund in two weeks. I\'ll take it."' },
  { w: 'Under the table', cat: 'work', mean: 'Paid in cash, with no pay stub and no deductions. That means no CPP, no EI and nothing to fall back on if the boss doesn\'t pay.', eg: '"It\'s all cash, ten bucks an hour. Take it or leave it."' },
  { w: 'Studio painter', cat: 'work', mean: 'Someone who paints for a living in the studios at Guild Park. Many started as teenage apprentices and learned one stroke at a time, with no art school.', eg: '"He painted for other people for twenty years. Two years ago he started on his own work and had a show."' },
  { w: 'Eh', cat: 'tdot', mean: 'Tacked onto the end of a sentence to turn it into a friendly question. The most Canadian word there is.', eg: '"Cold out there, isn\'t it?" is the long way to say it.' },
  { w: 'Sorry', cat: 'tdot', mean: 'Said when you bump into someone, when someone bumps into you, and when nobody bumped anyone. More a reflex than an apology.', eg: 'Two people reach the same door, both say it, and nobody did anything wrong.' },
  { w: 'Pop', cat: 'eat', mean: 'What Canadians call a soft drink. Not "soda".', eg: '"A slice and a can of something fizzy, five bucks."' },
  { w: 'LCBO', cat: 'eat', mean: 'The Liquor Control Board of Ontario: the government stores where you buy wine and spirits. Beer has its own chain, The Beer Store.', eg: '"The liquor store closes early on Sunday. Go now."' },
  { w: 'Wind chill', cat: 'city', mean: 'How cold it feels once the wind is counted. Minus 10 on the thermometer can be minus 25 on your face.', eg: '"It says minus 8, but it feels like minus 20."' },
  // 第六批：金、海鲜、老多伦多
  { w: 'Boxing Day', cat: 'money', mean: 'December 26, one of the biggest sale days of the year. People line up before the stores open.', eg: '"Need a new TV? Wait until the day after Christmas."' },
  { w: 'Penny', cat: 'money', mean: 'The one-cent coin, phased out in 2013. Cash totals are now rounded to the nearest five cents.', eg: '"$4.98? That\'s five bucks cash."' },
  { w: 'Canadian Tire money', cat: 'money', mean: 'Paper coupons that the hardware chain hands out like cash. Everyone has a few in a kitchen drawer.', eg: '"Found $3.40 of it in the glovebox."' },
  { w: 'pay stub', cat: 'work', mean: 'The slip that comes with every paycheque, showing your hours, your gross pay and what came off for tax, CPP and EI. Keep them: landlords and banks ask to see the last few.', eg: '"The landlord wants my last three pay stubs before he\'ll sign the lease."' },
  { w: 'Hogtown', cat: 'city', mean: 'An old nickname for Toronto, from the days when its stockyards and pork packers were known across the country. The city grew out from the market around today\'s St. Lawrence.', eg: '"Hogtown first, the 6ix later. Same city, and the roots are still at St. Lawrence."' },
  { w: 'the PATH', cat: 'city', mean: 'The underground walkway beneath the Financial District: about 30 km of tunnels linking office towers, food courts and GO stations. In January, people get from Union Station to their desks without putting on a coat.', eg: '"I got lost in the PATH again. The signs point everywhere except out."' },
  { w: 'parkette', cat: 'city', mean: 'A tiny park squeezed in between buildings: a bench, two trees, maybe a swing. Toronto has hundreds of them, each with its own name on a sign.', eg: '"Meet me at the parkette on the corner. I\'ll bring the coffee."' },
  { w: 'street meat', cat: 'eat', mean: 'A hot dog or sausage from a street cart, with toppings you pile on yourself. The carts outside City Hall and the stadiums are the classic ones.', eg: '"Game\'s over. Let\'s grab some street meat before the GO train."' },
  { w: 'bagged milk', cat: 'eat', mean: 'In Ontario, milk comes as three plastic bags inside one big bag. You drop a bag into a pitcher and snip off the corner. Newcomers stare at it the first time.', eg: '"Who cut the corner this big? The milk goes everywhere."' },
];

/** 今天的“每日一词”（按天数轮换） */
/** 每天的小考题：按天数定下来（同一天怎么开都是同样的题）。每题给一句解释，四个词里选一个；三个错的优先从同一类里挑 */
export type QuizQ = { mean: string; options: string[]; answer: number };
export function slangQuiz(day: number, n = 5): QuizQ[] {
  let seed = (day * 2654435761) >>> 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pick = <T,>(arr: T[], k: number): T[] => { const a = arr.slice(), out: T[] = []; while (out.length < k && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return out; };
  return pick(SLANG, n).map((s) => {
    const same = SLANG.filter((x) => x.cat === s.cat && x.w !== s.w), rest = SLANG.filter((x) => x.cat !== s.cat);
    const wrong = pick(same, 3); if (wrong.length < 3) wrong.push(...pick(rest, 3 - wrong.length));
    const options = pick([s, ...wrong], 4).map((x) => x.w);
    // 解释里要是直接出现了这个词，就把它遮住，不然等于送分
    let mean = s.mean; for (const part of s.w.split(' / ')) mean = mean.split(part).join('＿＿');
    return { mean, options, answer: options.indexOf(s.w) };
  });
}
export function slangOfDay(day: number): Slang { return SLANG[((day % SLANG.length) + SLANG.length) % SLANG.length]; }
