// Names and home towns for the generated residents (residents.ts): who lives in Toronto.
// Roughly 57% Canadian-style names (English, Scottish, Irish, French-Canadian) from towns across Canada,
// and 43% newcomer names from the communities that make up the city (South Asian, Chinese, Filipino, Caribbean,
// Middle Eastern, Korean, Vietnamese, Latin American, Eastern and Southern European, East and West African).
// Given names and surnames are only combined inside one background, except for the realistic mix of an English
// first name with a family surname ("Jessica Nguyen", "Kevin Zhang"). Western order: given name, then surname.
// Pure data and arithmetic: every roll comes from numbers the caller passes in, so the same resident always gets the same name.

export interface Roots {
  id: string; /** true = Canadian-born naming (the "North American" share); false = newcomer communities */ ca: boolean; /** weight */ w: number;
  m: readonly string[]; f: readonly string[]; sur: readonly string[]; from: readonly string[];
  /** chance of an English first name with this surname */ mix?: number; /** older people in this community get called "Auntie Rosa" / "Uncle Winston" */ kin?: boolean;
}

const s = (list: string): string[] => list.split(',').map((x) => x.trim()).filter(Boolean);
/** places are split on "|" (some contain commas: "Kingston, Jamaica") */
const p = (list: string): string[] => list.split('|').map((x) => x.trim()).filter(Boolean);

export const ROOTS: readonly Roots[] = [
  { id: 'anglo', ca: true, w: 53,
    m: s('Liam,Noah,Ethan,Owen,Connor,Tyler,Kyle,Ryan,Matthew,Andrew,Daniel,Michael,David,Robert,William,James,Thomas,Scott,Kevin,Brian,Jason,Mark,Steven,Gregory,Douglas,Gordon,Bruce,Ian,Craig,Sean,Patrick,Colin,Derek,Trevor,Brandon,Nathan,Benjamin,Jacob,Adam,Eric,Paul,Peter,Stuart,Jeffrey'),
    f: s('Emma,Charlotte,Hannah,Emily,Sarah,Jessica,Jennifer,Ashley,Amanda,Megan,Lauren,Rachel,Katherine,Heather,Michelle,Lisa,Karen,Susan,Linda,Deborah,Nancy,Shannon,Erin,Kelly,Tracy,Stephanie,Nicole,Melissa,Laura,Alison,Fiona,Caitlin,Brooke,Abigail,Madison,Samantha,Rebecca,Victoria,Margaret,Elizabeth,Christine,Andrea,Olivia,Sophie'),
    sur: s('Smith,Brown,Wilson,MacDonald,Campbell,Anderson,Thompson,Stewart,Robertson,Fraser,Murray,Graham,Hamilton,Henderson,Sinclair,MacLeod,McKenzie,Ferguson,Cunningham,Murphy,Kelly,O\'Brien,Sullivan,Gallagher,Doyle,Walsh,Kennedy,Byrne,Fitzgerald,Clarke,Bennett,Harris,Parker,Hughes,Morrison,Wright,Baker,Turner,Cooper,Carter,Mitchell,Phillips,Edwards,Collins,Marshall,Chapman,Hayes,Dawson,Whitaker,Pearson'),
    from: p('Sudbury|Halifax|Thunder Bay|Saskatoon|Kelowna|Winnipeg|Regina|Calgary|Edmonton|Victoria|St. John\'s|Fredericton|Charlottetown|Kingston, Ontario|Peterborough|Barrie|London, Ontario|Windsor|Sault Ste. Marie|North Bay|Owen Sound|Timmins|Cape Breton|Moncton|Red Deer|Lethbridge|Nanaimo|Guelph|Kitchener|Ottawa|Niagara Falls') },
  { id: 'quebec', ca: true, w: 11, mix: 0.2,
    m: s('Jean-François,Mathieu,Étienne,Maxime,Olivier,Guillaume,Sébastien,Alexandre,Philippe,Pascal,Luc,Marc-André,Antoine,Benoît,Yves,Stéphane,Simon,Félix,Gabriel,Vincent'),
    f: s('Émilie,Geneviève,Mélanie,Isabelle,Nathalie,Josée,Marie-Ève,Catherine,Valérie,Camille,Amélie,Chantal,Sylvie,Véronique,Audrey,Noémie,Élise,Julie,Annie,Mireille'),
    sur: s('Tremblay,Gagnon,Roy,Côté,Bouchard,Gauthier,Morin,Lavoie,Fortin,Gagné,Ouellet,Pelletier,Bélanger,Lévesque,Bergeron,Leblanc,Paquette,Girard,Simard,Boucher,Caron,Beaulieu,Cloutier,Dubois,Poirier,Landry,Thibault,Arsenault,Cormier,Lapointe'),
    from: p('Trois-Rivières|Quebec City|Sherbrooke|Montreal|Gatineau|Saguenay|Rimouski|Moncton|Sudbury|Hawkesbury|Drummondville|Edmundston|Timmins|Laval') },
  { id: 'indian', ca: false, w: 5, mix: 0.1, kin: true,
    m: s('Rajesh,Amit,Vikram,Rohan,Sanjay,Deepak,Nikhil,Karan,Manish,Anil,Suresh,Aditya,Varun,Rahul'),
    f: s('Priya,Neha,Pooja,Divya,Shreya,Kavita,Sunita,Meera,Ananya,Nisha,Ritu,Swati,Anjali,Deepa'),
    sur: s('Patel,Shah,Sharma,Gupta,Mehta,Desai,Verma,Joshi,Reddy,Nair,Iyer,Rao,Agarwal,Bhatt,Malhotra,Banerjee,Mukherjee,Kulkarni'),
    from: p('Mumbai|Delhi|Ahmedabad|Pune|Hyderabad|Bengaluru|Chennai|Kolkata|Surat|Vadodara|Kochi') },
  { id: 'punjabi', ca: false, w: 3, mix: 0.1, kin: true,
    m: s('Harpreet,Jaspreet,Manpreet,Gurdeep,Sukhdeep,Navdeep,Amandeep,Baljit,Kuldeep,Jagdeep,Harjit,Ranjit'),
    f: s('Simran,Harleen,Navneet,Jasleen,Manjit,Kiran,Gurleen,Amrit,Rupinder,Sukhmani,Parminder,Jaspreet'),
    sur: s('Gill,Sidhu,Dhillon,Sandhu,Brar,Grewal,Bains,Dhaliwal,Mann,Randhawa,Sohal,Aujla'),
    from: p('Ludhiana|Amritsar|Jalandhar|Chandigarh|Patiala|Bathinda') },
  { id: 'pakistani', ca: false, w: 2.5, mix: 0.05, kin: true,
    m: s('Imran,Bilal,Usman,Hamza,Faisal,Asad,Zain,Tariq,Saad,Kamran,Adnan,Waqas'),
    f: s('Ayesha,Fatima,Sana,Zainab,Hira,Maryam,Sadia,Amna,Rabia,Mahnoor,Saima,Bushra'),
    sur: s('Khan,Ahmed,Malik,Hussain,Qureshi,Siddiqui,Butt,Chaudhry,Sheikh,Mirza,Raza,Iqbal,Aslam'),
    from: p('Lahore|Karachi|Islamabad|Rawalpindi|Faisalabad|Peshawar') },
  { id: 'bangladeshi', ca: false, w: 1.5, mix: 0.05, kin: true,
    m: s('Tanvir,Rafiq,Shafiq,Mizan,Kamal,Sajid,Arif,Nasir,Mahbub,Jahid'),
    f: s('Farzana,Nusrat,Shirin,Rumana,Sharmin,Tahmina,Jannat,Sultana,Nasima,Rehana'),
    sur: s('Rahman,Islam,Hossain,Chowdhury,Uddin,Alam,Miah,Sarkar,Haque,Karim'),
    from: p('Dhaka|Chittagong|Sylhet|Khulna') },
  { id: 'tamil', ca: false, w: 2, mix: 0.1, kin: true,
    m: s('Kumaran,Siva,Ravi,Mohan,Ramesh,Prakash,Senthil,Dinesh,Karthik,Vimal,Anand,Suthan'),
    f: s('Tharani,Kavitha,Nirmala,Sangeetha,Vasanthi,Lakshmi,Meena,Shanthi,Abirami,Thivya,Yalini,Mathangi'),
    sur: s('Rajaratnam,Thurairajah,Nadarajah,Sivalingam,Kanagaratnam,Selvarajah,Balasingam,Yogarajah,Kandiah,Sinnathurai,Arulanantham,Navaratnam'),
    from: p('Jaffna|Colombo|Trincomalee|Batticaloa|Vavuniya') },
  { id: 'chinese', ca: false, w: 7, mix: 0.45, kin: true,
    m: s('Wei,Jun,Hao,Ming,Lei,Tao,Jian,Yong,Bo,Kai,Zhi Hao,Jia Wei,Yu Chen,Chun Kit,Ka Ho,Wai Man'),
    f: s('Mei Lin,Jing,Yan,Hui,Ying,Fang,Xin Yi,Yu Ting,Jia Yi,Shu Fen,Mei Ling,Wen,Qing,Lan,Wing Yan,Ka Yan'),
    sur: s('Chen,Wang,Li,Zhang,Liu,Lin,Wong,Chan,Lau,Cheung,Leung,Ng,Ho,Huang,Wu,Zhou,Xu,Yang,Zhao,Ma,Lam,Chow,Tam,Kwan'),
    from: p('Guangzhou|Hong Kong|Shanghai|Beijing|Shenzhen|Taipei|Fuzhou|Chengdu|Wuhan|Hangzhou|Nanjing|Xiamen') },
  { id: 'filipino', ca: false, w: 4.5, mix: 0.15, kin: true,
    m: s('Jose,Ramon,Rodel,Jerome,Ronald,Arnel,Jayson,Rommel,Noel,Danilo,Eduardo,Joel,Reynaldo,Ferdie'),
    f: s('Maria,Marites,Rowena,Jocelyn,Maricel,Liza,Cristina,Lourdes,Analyn,Jennylyn,Divina,Rosalie,Leonora,Imelda'),
    sur: s('Santos,Reyes,Cruz,Bautista,Ocampo,Garcia,Mendoza,Dela Cruz,Ramos,Aquino,Villanueva,Castillo,Navarro,Domingo,Pascual,Salvador,Mercado,Manalo,Soriano,Tolentino'),
    from: p('Manila|Quezon City|Cebu|Davao|Iloilo|Baguio|Pampanga|Batangas') },
  { id: 'caribbean', ca: false, w: 3.5, kin: true,
    m: s('Winston,Delroy,Andre,Marlon,Leroy,Kemar,Omar,Devon,Ricardo,Clive,Errol,Garfield,Courtney,Junior'),
    f: s('Marcia,Shanice,Latoya,Simone,Keisha,Tamara,Beverley,Donna,Nadine,Sherry-Ann,Althea,Monique,Paulette,Yvonne'),
    sur: s('Campbell,Brown,Williams,Clarke,Grant,Gordon,Thompson,Reid,Morgan,Francis,Henry,Lewis,Bailey,Mohammed,Ramkissoon,Persaud,Charles,Joseph,Baptiste,Maharaj'),
    from: p('Kingston, Jamaica|Montego Bay|Spanish Town|Mandeville|Port of Spain|San Fernando, Trinidad|Georgetown, Guyana|Bridgetown') },
  { id: 'persian', ca: false, w: 1.5, mix: 0.1,
    m: s('Reza,Ali,Mehdi,Hamid,Farhad,Kaveh,Babak,Arash,Saeed,Behzad,Navid,Kamran'),
    f: s('Shirin,Maryam,Neda,Sara,Leila,Nasrin,Parisa,Mina,Azadeh,Roya,Golnaz,Yasaman'),
    sur: s('Hosseini,Ahmadi,Karimi,Rahimi,Moradi,Jafari,Sadeghi,Rezaei,Mohammadi,Tehrani,Shirazi,Farahani,Ghorbani,Najafi'),
    from: p('Tehran|Shiraz|Isfahan|Tabriz|Mashhad|Karaj') },
  { id: 'arab', ca: false, w: 1.5, mix: 0.1,
    m: s('Ahmed,Omar,Khaled,Youssef,Karim,Tarek,Hassan,Samir,Nabil,Rami,Fadi,Mahmoud'),
    f: s('Layla,Rania,Hala,Dina,Noor,Salma,Yasmin,Mariam,Lina,Reem,Hanan,Amal'),
    sur: s('Haddad,Khoury,Nasser,Saleh,Mansour,Hamdan,Aziz,Khalil,Darwish,Sabbagh,Al-Masri,El-Sayed,Ibrahim,Shaheen'),
    from: p('Beirut|Cairo|Damascus|Aleppo|Amman|Baghdad|Alexandria') },
  { id: 'korean', ca: false, w: 2, mix: 0.4,
    m: s('Min-jun,Ji-ho,Seung-hoon,Dong-hyun,Sung-min,Jae-won,Hyun-woo,Sang-woo,Young-jae,Tae-hoon'),
    f: s('Ji-woo,Soo-jin,Min-ji,Eun-ji,Hye-jin,Seo-yeon,Mi-kyung,Yoon-ah,Da-eun,Su-bin'),
    sur: s('Kim,Park,Lee,Choi,Jung,Kang,Cho,Yoon,Han,Lim,Shin,Kwon'),
    from: p('Seoul|Busan|Incheon|Daegu|Daejeon|Gwangju') },
  { id: 'vietnamese', ca: false, w: 2, mix: 0.4,
    m: s('Minh,Tuan,Hung,Duc,Quang,Long,Nam,Khoa,Thanh,Hieu,Phong,Binh'),
    f: s('Lan,Huong,Thuy,Mai,Trang,Ngoc,Hanh,Thao,Phuong,Yen,Anh,Linh'),
    sur: s('Nguyen,Tran,Le,Pham,Hoang,Vu,Dang,Bui,Do,Huynh,Ngo,Duong,Truong,Phan'),
    from: p('Hanoi|Ho Chi Minh City|Da Nang|Hue|Hai Phong|Can Tho') },
  { id: 'latin', ca: false, w: 2, mix: 0.12,
    m: s('Carlos,Luis,Javier,Miguel,Andrés,Santiago,Mateo,Felipe,Jorge,Alejandro,Juan,Fernando,Diego,Ricardo'),
    f: s('María,Camila,Valentina,Daniela,Gabriela,Paola,Lucía,Sofía,Catalina,Mariana,Alejandra,Isabel,Ana,Carolina'),
    sur: s('García,Rodríguez,Martínez,López,González,Hernández,Pérez,Sánchez,Ramírez,Torres,Flores,Gómez,Díaz,Morales,Vargas,Castro,Rojas,Herrera,Mendoza,Salazar'),
    from: p('Mexico City|Bogotá|Medellín|Lima|Santiago, Chile|Buenos Aires|Caracas|Quito|San Salvador|Guadalajara') },
  { id: 'ukrainian', ca: false, w: 1, mix: 0.1,
    m: s('Oleksandr,Andriy,Dmytro,Serhiy,Taras,Bohdan,Mykola,Yuriy,Ihor,Oleh,Vasyl,Roman'),
    f: s('Olena,Oksana,Natalia,Iryna,Kateryna,Svitlana,Tetiana,Yulia,Halyna,Larysa,Daria,Sofiia'),
    sur: s('Kovalenko,Bondarenko,Tkachenko,Melnyk,Kravchuk,Boyko,Koval,Petrenko,Savchenko,Marchenko,Lysenko,Moroz,Rudenko,Pavlenko'),
    from: p('Kyiv|Lviv|Kharkiv|Odesa|Dnipro|Ivano-Frankivsk|Ternopil') },
  { id: 'polish', ca: false, w: 1, mix: 0.15,
    m: s('Krzysztof,Tomasz,Marek,Pawel,Andrzej,Jakub,Michal,Grzegorz,Marcin,Lukasz,Piotr,Wojciech'),
    f: s('Agnieszka,Katarzyna,Malgorzata,Anna,Ewa,Joanna,Magdalena,Monika,Dorota,Beata,Iwona,Zofia'),
    sur: s('Nowak,Wojcik,Kowalczyk,Mazur,Kaczmarek,Zajac,Krol,Wieczorek,Pawlak,Dudek,Stepien,Baran,Szewczyk,Pietrzak'),
    from: p('Warsaw|Kraków|Gdańsk|Wrocław|Poznań|Łódź|Lublin') },
  { id: 'italian', ca: false, w: 2, mix: 0.35,
    m: s('Marco,Luca,Giovanni,Antonio,Francesco,Giuseppe,Paolo,Roberto,Stefano,Vito,Domenic,Angelo,Carmine,Salvatore'),
    f: s('Giulia,Francesca,Angela,Teresa,Lucia,Carmela,Antonella,Silvia,Paola,Gina,Concetta,Rosa,Maria,Daniela'),
    sur: s('Rossi,Russo,Ferrari,Esposito,Bianchi,Romano,Colombo,Ricci,Marino,Greco,Bruno,Gallo,Conti,De Luca,Mancini,Giordano,Rizzo,Lombardi,Moretti,Caruso'),
    from: p('Rome|Naples|Calabria|Sicily|Abruzzo|Bari|Frosinone') },
  { id: 'portuguese', ca: false, w: 1.5, mix: 0.25,
    m: s('João,Manuel,José,António,Carlos,Paulo,Rui,Tiago,Nuno,Fernando,Miguel,Pedro,Luís'),
    f: s('Maria,Ana,Fátima,Teresa,Isabel,Sofia,Inês,Catarina,Marta,Beatriz,Helena,Luísa,Fernanda'),
    sur: s('Silva,Santos,Ferreira,Pereira,Oliveira,Costa,Rodrigues,Martins,Sousa,Fernandes,Gonçalves,Gomes,Lopes,Medeiros,Pacheco,Carvalho,Almeida,Correia,Melo,Tavares'),
    from: p('Lisbon|Porto|The Azores|Madeira|Braga|São Paulo|Rio de Janeiro') },
  { id: 'greek', ca: false, w: 1, mix: 0.3,
    m: s('Nikos,Yiannis,Giorgos,Kostas,Stavros,Panagiotis,Christos,Spiros,Vasilis,Thanasis,Petros,Dimitri'),
    f: s('Eleni,Katerina,Sofia,Dimitra,Georgia,Vasiliki,Despina,Ioanna,Athena,Angeliki,Voula,Stella'),
    sur: s('Papadopoulos,Georgiou,Nikolaidis,Karagiannis,Pappas,Economou,Vlahos,Demetriou,Christodoulou,Kostopoulos,Antoniou,Makris,Stavropoulos,Katsaros'),
    from: p('Athens|Thessaloniki|Patras|Crete|Kalamata|Sparta') },
  { id: 'somali', ca: false, w: 1, kin: true,
    m: s('Abdi,Mohamed,Ahmed,Hassan,Ibrahim,Abdullahi,Yusuf,Mahad,Liban,Guled,Bashir,Farhan'),
    f: s('Hodan,Ifrah,Fartun,Sahra,Hibo,Khadija,Halima,Nasra,Ubah,Idil,Amina,Deqa'),
    sur: s('Mohamud,Abdi,Hassan,Ali,Warsame,Farah,Omar,Jama,Hussein,Aden,Hersi,Nur'),
    from: p('Mogadishu|Hargeisa|Kismayo|Bosaso') },
  { id: 'ethiopian', ca: false, w: 1, kin: true,
    m: s('Dawit,Yonas,Abebe,Solomon,Bereket,Henok,Mulugeta,Getachew,Samuel,Biniam,Tewodros,Yohannes'),
    f: s('Selam,Tigist,Hiwot,Meron,Bethlehem,Rahel,Sara,Mekdes,Almaz,Genet,Saba,Liya'),
    sur: s('Tesfaye,Bekele,Haile,Tadesse,Alemu,Girma,Kebede,Desta,Wolde,Assefa,Negash,Abraha,Gebremariam,Tekle'),
    from: p('Addis Ababa|Asmara|Gondar|Mekelle|Bahir Dar|Dire Dawa') },
  { id: 'igbo', ca: false, w: 0.75, mix: 0.1, kin: true,
    m: s('Emeka,Chinedu,Obinna,Ikenna,Uche,Chidi,Nnamdi,Kelechi'),
    f: s('Ngozi,Chioma,Adaeze,Nkechi,Amaka,Ifeoma,Chiamaka,Ogechi'),
    sur: s('Okafor,Okeke,Okonkwo,Eze,Nwosu,Chukwu,Obi,Ibekwe,Onyeka,Nwachukwu'),
    from: p('Lagos|Enugu|Port Harcourt|Onitsha|Owerri|Abuja') },
  { id: 'yoruba', ca: false, w: 0.75, mix: 0.1, kin: true,
    m: s('Tunde,Segun,Femi,Kunle,Olumide,Babatunde,Kayode,Dele'),
    f: s('Funmilayo,Folake,Bukola,Yetunde,Titilayo,Bisi,Damilola,Ronke'),
    sur: s('Adeyemi,Adebayo,Balogun,Ogunleye,Olawale,Afolabi,Oyelaran,Adeleke,Ogunbanjo,Akinola'),
    from: p('Lagos|Ibadan|Abeokuta|Abuja|Ilorin') },
  { id: 'ghanaian', ca: false, w: 0.5, mix: 0.1, kin: true,
    m: s('Kofi,Kwesi,Yaw,Kojo,Kwabena,Nana,Isaac,Ebenezer'),
    f: s('Ama,Akosua,Abena,Efua,Adwoa,Esi,Afia,Akua'),
    sur: s('Mensah,Owusu,Boateng,Asante,Osei,Appiah,Agyeman,Amoah,Addo,Darko,Ofori,Antwi,Frimpong'),
    from: p('Accra|Kumasi|Tamale|Cape Coast|Takoradi') },
];

/** Where people with a family surname and an English first name tend to have grown up: Canadian cities outside Toronto proper */
const GREW_UP = ['Mississauga', 'Brampton', 'Markham', 'Richmond Hill', 'Vancouver', 'Surrey', 'Ottawa', 'Calgary', 'Hamilton', 'Winnipeg', 'Montreal', 'Edmonton', 'Vaughan', 'Windsor'];
/** Everyday short forms: the name people actually go by */
const SHORT: Record<string, string> = {
  David: 'Dave', Michael: 'Mike', Robert: 'Rob', William: 'Will', Matthew: 'Matt', Daniel: 'Dan', Andrew: 'Drew', Thomas: 'Tom', Steven: 'Steve', Gregory: 'Greg', Douglas: 'Doug', Gordon: 'Gord', Patrick: 'Pat', Benjamin: 'Ben', Nathan: 'Nate', Jacob: 'Jake', Jeffrey: 'Jeff', Peter: 'Pete', Stuart: 'Stu',
  Jennifer: 'Jen', Jessica: 'Jess', Katherine: 'Kate', Elizabeth: 'Liz', Samantha: 'Sam', Stephanie: 'Steph', Rebecca: 'Becca', Margaret: 'Maggie', Victoria: 'Vicky', Deborah: 'Deb', Susan: 'Sue', Christine: 'Chris', Abigail: 'Abby', Madison: 'Maddie', Charlotte: 'Charlie', Amanda: 'Mandy',
  'Jean-François': 'J-F', Maxime: 'Max', Sébastien: 'Seb', Alexandre: 'Alex', Guillaume: 'Guy', Geneviève: 'Gen', Mélanie: 'Mel', Isabelle: 'Isa', Nathalie: 'Nat', Véronique: 'Véro',
  Rajesh: 'Raj', Vikram: 'Vik', Sanjay: 'Sanj', Nikhil: 'Nik', Harpreet: 'Harry', Jaspreet: 'Jas', Manpreet: 'Manny', Sukhdeep: 'Sukh', Navdeep: 'Nav', Amandeep: 'Aman', Kumaran: 'Kumar',
  Francesco: 'Frank', Giuseppe: 'Joe', Giovanni: 'John', Antonio: 'Tony', Salvatore: 'Sal', Domenic: 'Dom', Francesca: 'Fran', Antonella: 'Nella',
  Oleksandr: 'Sasha', Dmytro: 'Dima', Kateryna: 'Katya', Krzysztof: 'Kris', Tomasz: 'Tom', Malgorzata: 'Gosia', Katarzyna: 'Kasia', Agnieszka: 'Aga',
  Panagiotis: 'Peter', Yiannis: 'John', Giorgos: 'George', Kostas: 'Gus', Vasilis: 'Bill', Eduardo: 'Eddie', Reynaldo: 'Rey', Alejandro: 'Alex', Santiago: 'Santi', Gabriela: 'Gaby', Valentina: 'Vale',
  Babatunde: 'Tunde', Funmilayo: 'Funmi', Olumide: 'Olu', Mulugeta: 'Mulu', Getachew: 'Getch', Bethlehem: 'Betty', Abdullahi: 'Abdul', Ebenezer: 'Eben',
};
/** Full names that belong to somebody famous (or to a well-known character): rolled again, so no resident carries one */
const TAKEN = new Set(s(`Will Smith,William Smith,Kevin Smith,Adam Smith,Matt Smith,Sam Smith,Maggie Smith,Paul Smith,Owen Wilson,Brian Wilson,Emma Thompson,Patrick Stewart,James Stewart,Heather Graham,Ashley Graham,Lauren Graham,Linda Hamilton,Sarah Ferguson,Ryan Murphy,Megan Kelly,Liam Gallagher,Robert Kennedy,David Byrne,Scott Fitzgerald,Peter Parker,Ian Wright,Steven Wright,Tom Baker,David Mitchell,Susan Collins,Mark Chapman,Tracy Chapman,James Brown,Dan Brown,Gordon Brown,Bruce Campbell,Paul Anderson,Gordon Ramsay,Patrick Roy,Brandon Roy,Derek Roy,Amit Shah,Sanjay Gupta,Imran Khan,Zain Malik,Andrew Yang,Kevin Kwan,Michelle Wu,Daniel Wu,Jason Wu,Bruce Lee,Brandon Lee,Jason Lee,Margaret Cho,Dong-hyun Kim,Ji-woo Choi,Kelly Tran,Jose Reyes,Jose Bautista,Mahmoud Darwish,Javier Hernández,Fernando Torres,Luis Díaz,James Rodríguez,Michelle Rodríguez,Robert Rodríguez,Jennifer López,Paolo Rossi,Roberto Mancini,Rui Costa,Nuno Gomes,Paulo Sousa,Tiago Silva,Mohamed Farah,Mohamed Ali,Hassan Mohamud,Liya Kebede,Kevin Boateng,Nana Addo,Trevor Francis,Errol Brown,Omar Sharif,Michael Phillips,Reza Pahlavi,Sara Tehrani`));

const pick = <T,>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.max(0, Math.floor(u * list.length)))];
const TOTAL = ROOTS.reduce((a, g) => a + g.w, 0);
/** Share of residents who get a Canadian-style name (anglo + French-Canadian) */
export const CANADIAN_SHARE = ROOTS.filter((g) => g.ca).reduce((a, g) => a + g.w, 0) / TOTAL;
/** Which background a resident has. u is a number in 0–1 */
export function rootsOf(u: number): Roots { let x = Math.min(0.999999, Math.max(0, u)) * TOTAL; for (const g of ROOTS) { x -= g.w; if (x < 0) return g; } return ROOTS[0]; }
export const rootsById = (id: string): Roots | undefined => ROOTS.find((g) => g.id === id);

export interface Rolled { /** the name people call them: "Priya Sharma", "Dave", "Mr. Okafor", "Auntie Rosa" */ name: string; given: string; sur: string; /** English first name with a family surname */ mixed: boolean }
/**
 * One roll of a name. u = four numbers in 0–1: [surname, given name, which form, English-first-name roll].
 * Returns null when the roll lands on a name that is taken (a celebrity, or given name = surname): the caller rolls again.
 * Forms: full name most of the time; first name or its everyday short form; first name + initial; "Mr./Ms./Mrs. Surname" from 40 up;
 * "Auntie/Uncle Given" from 48 up in communities that say it.
 */
export function rollName(g: Roots, sex: 0 | 1, age: number, u: readonly [number, number, number, number]): Rolled | null {
  const mixed = !!g.mix && u[3] < g.mix, pool = mixed ? (sex ? ROOTS[0].f : ROOTS[0].m) : sex ? g.f : g.m;
  const given = pick(pool, u[1]), sur = pick(g.sur, u[0]), full = given + ' ' + sur, short = SHORT[given] || given;
  if (given === sur || TAKEN.has(full) || TAKEN.has(short + ' ' + sur)) return null;
  const t = u[2];
  const name = t < 0.6 ? full : t < 0.7 ? short : t < 0.76 ? given : t < 0.84 ? `${given} ${sur[0]}.`
    : t < 0.94 ? (age >= 40 ? `${sex ? (age >= 50 ? 'Mrs.' : 'Ms.') : 'Mr.'} ${sur}` : full)
      : age >= 48 && g.kin && !mixed ? `${sex ? 'Auntie' : 'Uncle'} ${given}` : short + ' ' + sur;
  return TAKEN.has(name) ? null : { name, given, sur, mixed };
}
/** Where this person came from: a town across Canada for Canadian-style names, a city abroad for newcomers; people with an English first name and a family surname half the time grew up in another Canadian city */
export function fromOf(g: Roots, mixed: boolean, u: number, v: number): string { return mixed && !g.ca && v < 0.5 ? pick(GREW_UP, u) : pick(g.from, u); }
/** Did this person grow up in Canada (so "new to the country" talk does not fit them) */
export const grewUpHere = (from: string): boolean => GREW_UP.includes(from) || ROOTS.some((g) => g.ca && g.from.includes(from));
