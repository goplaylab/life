// What can a group be about? emoji | name | other words people search for | how OpenStreetMap calls the places for it
const T = `
#Wheels and engines
🏎️|Karting|go kart e-karting gokart racing race|sport=karting
🚗|Cars|auto tuning car meet garage|
🏁|Formula 1|f1 racing motorsport grand prix|
🏍️|Motorbikes|motorcycle moto bike motocross|sport=motocross
🛵|Mopeds and scooters|vespa scooter 50cc apn|
🎮|Sim racing|racing simulator assetto iracing|
🛞|Drifting|drift rally car|sport=motor
🚙|Off-road|4x4 jeep offroad quad atv|
🚜|Tractors and farming|farm tractor agriculture|
🚂|Trains|railway model train|railway=station
✈️|Planes|aviation plane spotting flying|aeroway=aerodrome
🛩️|RC cars and planes|remote control rc car model|sport=rc_car;sport=model_aerodrome
🚁|Drones|fpv drone flying|
🚚|Road trips|roadtrip drive van camper|tourism=viewpoint
🚐|Van life|camper camping caravan|tourism=caravan_site
#Ball games
⚽|Football|soccer nogomet futsal|sport=soccer
🏀|Basketball|hoops streetball kosarka|sport=basketball
🏐|Volleyball|odbojka volley|sport=volleyball
🏖️|Beach volleyball|sand beach volley|sport=beachvolleyball
🤾|Handball|rokomet|sport=handball
🏈|American football|nfl touchdown|sport=american_football
🏉|Rugby|scrum|sport=rugby;sport=rugby_union
⚾|Baseball|softball bat|sport=baseball
🏏|Cricket|bat wicket|sport=cricket
🏑|Field hockey|hockey|sport=field_hockey
🥍|Lacrosse||
🤽|Water polo|vaterpolo|sport=water_polo
🎳|Bowling|pins strike kegljanje|leisure=bowling_alley;sport=10pin;sport=9pin
🎱|Pool and billiards|snooker biljard pool|sport=billiards
⛳|Golf|driving range|leisure=golf_course
🕳️|Mini golf|minigolf glow golf|leisure=miniature_golf
🥏|Ultimate frisbee|frisbee disc|
🎯|Disc golf|frisbee golf|sport=disc_golf
🎾|Tennis|racket|sport=tennis
🏸|Badminton|shuttle racket|sport=badminton
🏓|Table tennis|ping pong|sport=table_tennis
🎾|Padel|racket padel|sport=padel
🥎|Squash|racket|sport=squash
🏓|Pickleball|paddle|sport=pickleball
🎳|Petanque|boules bocce balinanje|sport=boules
⚽|Football fans|supporters ultras match watching|leisure=stadium
#Snow and ice
⛷️|Skiing|ski piste smucanje slopes|landuse=winter_sports;sport=skiing
🏂|Snowboarding|snowboard park slopes|landuse=winter_sports;sport=skiing
🎿|Cross-country skiing|nordic langlauf|piste:type=nordic
⛸️|Ice skating|skating rink drsanje|leisure=ice_rink;sport=ice_skating
🏒|Ice hockey|hokej puck|sport=ice_hockey;leisure=ice_rink
🛷|Sledding|sled toboggan sankanje|piste:type=sled
🥌|Curling|stones ice|sport=curling
❄️|Snowball fights|snow snowman winter|leisure=park
#Water
🏊|Swimming|pool plavanje|leisure=swimming_pool;sport=swimming;leisure=water_park
🎢|Water parks|slides aqua park|leisure=water_park
🏄|Surfing|waves surf|sport=surfing
🏄|Paddleboarding|sup board|sport=sup;amenity=boat_rental
🛶|Kayaking and canoeing|kayak canoe river|sport=canoe;amenity=boat_rental
🚣|Rowing|boat veslanje|sport=rowing
🌊|Rafting|white water river|sport=rafting
⛵|Sailing|boat wind|sport=sailing;leisure=marina
🤿|Diving|scuba snorkel freediving|sport=scuba_diving;amenity=dive_centre
🪁|Kitesurfing|kite wind|sport=kitesurfing
🚤|Wakeboarding|wake cable|sport=wakeboarding
🎣|Fishing|fish ribolov lake|leisure=fishing;shop=fishing
🧖|Sauna and spa|wellness thermal bath terme|leisure=sauna;amenity=public_bath
🏖️|Beach days|sea sun sand|natural=beach
🧊|Cold plunges|ice bath cold water|natural=water
#Moving
💪|Gym|fitness workout weights lifting fitnes|leisure=fitness_centre
🤸|Calisthenics|street workout pull ups bars|leisure=fitness_station
🏃|Running|jogging marathon tek|leisure=track
🚶|Walking|walk steps stroll|leisure=park
🚴|Road cycling|bike cycling bicycle kolo|shop=bicycle
🚵|Mountain biking|mtb downhill enduro bike park|sport=cycling;route=mtb
🚲|BMX|pumptrack bike tricks|sport=bmx;leisure=pumptrack
🛹|Skateboarding|skate park skatepark|sport=skateboard;leisure=skatepark
🛼|Roller skating|inline rollerblades|sport=roller_skating
🛴|Scootering|stunt scooter|sport=skateboard
🏋️|CrossFit|wod functional training|sport=crossfit
🧘|Yoga|stretch pilates|sport=yoga
🤸|Gymnastics|flips tumbling|sport=gymnastics
🤸|Parkour|freerunning flips jump|sport=parkour
🦘|Trampolines|trampoline park jump woop|leisure=trampoline_park;sport=trampoline
🧗|Climbing|boulder bouldering wall plezanje|sport=climbing;leisure=climbing
🌳|Rope courses|high ropes adventure park zipline|leisure=high_ropes_course;tourism=theme_park
💃|Dancing|dance salsa ballroom|leisure=dance;amenity=dancing_school
🩰|Ballet|dance|leisure=dance
🕺|Hip-hop dance|street dance breakdance|leisure=dance
📣|Cheerleading|cheer|
🏃‍♀️|Athletics|track and field sprint jump|leisure=track;sport=athletics
🏊‍♂️|Triathlon|ironman swim bike run|
🐎|Horse riding|horses equestrian|leisure=horse_riding;sport=equestrian
🏹|Archery|bow arrow|sport=archery
🤺|Fencing|sword|sport=fencing
🎯|Shooting sports|range airsoft target|sport=shooting
🥊|Boxing|kickboxing punch|sport=boxing
🥋|Judo|martial arts|sport=judo;sport=martial_arts
🥋|Karate|martial arts|sport=karate;sport=martial_arts
🥋|Taekwondo|martial arts kicks|sport=taekwondo;sport=martial_arts
🤼|Wrestling and BJJ|jiu jitsu mma grappling|sport=martial_arts;sport=wrestling
🥷|MMA|martial arts fight ufc|sport=martial_arts
🪂|Skydiving|parachute paragliding|sport=free_flying;sport=parachuting
🎢|Bungee and thrills|adrenaline jump zipline|sport=bungee_jumping
#Outdoors
🥾|Hiking|mountains trails hribi pohod|tourism=viewpoint;tourism=alpine_hut
⛰️|Mountaineering|alps peaks triglav summit|tourism=alpine_hut
🏕️|Camping|tent campfire kampiranje|tourism=camp_site
🔥|Campfires and BBQ|grill picnic barbecue piknik|leisure=firepit;amenity=bbq
🧺|Picnics|park food blanket|leisure=picnic_table;tourism=picnic_site
🌌|Stargazing|astronomy stars telescope space|amenity=planetarium;man_made=observatory
🐦|Birdwatching|birds nature|leisure=bird_hide
🍄|Mushroom picking|gobe forest foraging|
🌲|Forest and nature|woods scouts bushcraft|leisure=nature_reserve
⛺|Scouts|taborniki skavti|
🧭|Orienteering|map compass|sport=orienteering
📍|Geocaching|treasure gps cache|
🦇|Caves|caving jame speleology|natural=cave_entrance;tourism=attraction
🏰|Castles|history gradovi|historic=castle
🌅|Sunrises and sunsets|viewpoint sky|tourism=viewpoint
🌱|Gardening|plants flowers vrt|shop=garden_centre;leisure=garden
🏙️|City walks|explore old town urban|tourism=attraction
🏚️|Old places|abandoned lost places history|historic=ruins
#Games
🎮|Video games|gaming console playstation xbox|leisure=amusement_arcade
🖥️|PC gaming|lan party steam|leisure=amusement_arcade
📱|Mobile games|phone brawl stars clash|
⛏️|Minecraft|server building blocks|
🔫|Fortnite|battle royale|
⚽|EA FC and FIFA|football game fc|
🚓|GTA|gta 6 online rockstar|
🧱|Roblox|games|
🎯|Shooter games|cs2 valorant cod counter strike|
🐉|League of Legends|lol moba riot|
🏎️|Racing games|forza gran turismo mario kart|
🕹️|Retro games|arcade nintendo gameboy|leisure=amusement_arcade
🎲|Board games|catan boardgame druzabne igre|leisure=tabletop_games;shop=games
🃏|Card games|cards tarok uno poker night|
🐲|Dungeons and Dragons|dnd rpg roleplay|shop=games
⚔️|Warhammer and miniatures|painting minis|shop=games
♟️|Chess|sah checkmate|
🧩|Puzzles|jigsaw rubik cube|
🎴|Trading cards|pokemon magic yugioh tcg|shop=games
🔐|Escape rooms|puzzle room soba pobega|leisure=escape_game
🔦|Laser tag|laser arena|sport=laser_tag;leisure=sports_centre
🎨|Paintball|airsoft gotcha|sport=paintball
🪖|Airsoft|milsim bb|sport=airsoft;sport=paintball
🥽|VR|virtual reality headset|leisure=amusement_arcade
🎯|Darts|pikado bullseye|sport=darts
❓|Pub quizzes|trivia quiz kviz|amenity=pub
🫥|Hide and seek|tag city games|leisure=park
🎪|Theme parks|roller coaster gardaland|tourism=theme_park
#Building and tech
🧱|LEGO|bricks moc technic|shop=toys
🖨️|3D printing|printer bambu maker filament|leisure=hackerspace
🤖|Robots|robotics arduino servo|leisure=hackerspace
🔌|Electronics|soldering pcb circuits esp32|shop=electronics;leisure=hackerspace
💻|Coding|programming apps websites python|leisure=hackerspace;amenity=coworking_space
🧠|AI|artificial intelligence claude machine learning|
🔧|DIY and tools|workshop repair fix|shop=doityourself;shop=hardware
🪵|Woodworking|wood carpentry carving|shop=hardware
⚙️|Mechatronics|engineering cad machines|
🖱️|PC building|custom pc hardware setup|shop=computer
🛰️|Space and rockets|nasa spacex model rockets|amenity=planetarium;tourism=museum
🔬|Science|experiments chemistry physics|tourism=museum
🚀|Startups|business founders entrepreneur|amenity=coworking_space
📈|Investing and money|stocks crypto finance|
🕵️|Cybersecurity|hacking ctf|
📻|Ham radio|radio amateur|
#Music
🎵|Music|listening songs playlists|shop=music;amenity=music_venue
🎤|Concerts and festivals|gig live koncert|amenity=music_venue;amenity=nightclub
🎸|Guitar|acoustic electric|shop=musical_instrument
🥁|Drums|beat|shop=musical_instrument
🎹|Piano|keyboard keys|shop=musical_instrument;amenity=music_school
🎻|Violin and classical|orchestra classical|amenity=music_school;amenity=theatre
🪗|Accordion|harmonika folk|shop=musical_instrument
🎷|Jazz|saxophone blues|amenity=music_venue
🎤|Karaoke|singing sing|amenity=karaoke_box;amenity=bar
🗣️|Choir|singing zbor|
🎧|DJing|mixing electronic techno|amenity=nightclub
🎙️|Rap and hip-hop|beats freestyle|
🎛️|Making music|producer beats fl studio band|amenity=studio;shop=musical_instrument
💿|Vinyl records|record collection|shop=music
🇰🇷|K-pop|bts dance korean|
🤘|Rock and metal|band concert|amenity=music_venue
#Making and art
🎨|Drawing and painting|art sketch paint|shop=art;tourism=gallery
✏️|Comics and manga|draw comic|shop=books;shop=comic
🎭|Theatre|acting drama improv|amenity=theatre
📷|Photography|camera photo|tourism=viewpoint;shop=photo
🎬|Filmmaking|video youtube editing short film|
📱|Content creation|tiktok reels instagram youtube clips|
🏺|Pottery|ceramics clay|craft=pottery
🧶|Knitting and crochet|yarn wool|shop=wool
🧵|Sewing and fashion|clothes design|shop=fabric
💍|Jewellery making|beads bracelets|craft=jeweller
✍️|Writing|poems stories blog|amenity=library
🖌️|Graffiti and street art|spray murals|tourism=artwork
🖼️|Museums and galleries|exhibition art|tourism=museum;tourism=gallery
🎆|Animation and cartoons|cartoon animate blender|
🕯️|Candles and crafts|handmade craft|shop=craft
📓|Journaling|bullet journal scrapbook|
#Food and drinks
🥤|Drinks|drinking drink juice bar pub pijaca pice|amenity=cafe;amenity=bar
🍽️|Eating out|eat eating food lunch dinner restaurant hrana kosilo|amenity=restaurant;amenity=fast_food
🍳|Cooking|recipes kitchen kuhanje|
🧁|Baking|cakes cookies bread|shop=pastry;shop=bakery
🍕|Pizza|pizzeria|cuisine=pizza
🍔|Burgers|fast food|cuisine=burger
🍣|Sushi and Asian food|ramen chinese thai|cuisine=sushi;cuisine=asian;cuisine=japanese
🌮|Street food|kebab burek tacos|amenity=fast_food
🍦|Ice cream|gelato sladoled|amenity=ice_cream
☕|Coffee|cafe kava espresso|amenity=cafe
🧋|Bubble tea|boba|cuisine=bubble_tea;shop=bubble_tea
🍵|Tea|matcha tea house|shop=tea;amenity=cafe
🍽️|Trying restaurants|dinner foodies|amenity=restaurant
🥐|Brunch|breakfast zajtrk|amenity=cafe
🥗|Vegan and vegetarian|plant based|diet:vegan=only;diet:vegetarian=only
🌶️|Spicy food|hot chili|
🍫|Chocolate and sweets|candy dessert|shop=chocolate;shop=confectionery
#Watching and reading
🎞️|Cinema|movies film kino|amenity=cinema
🍿|Movie nights|netflix films sofa|amenity=cinema
📺|Series|tv shows binge|
🍥|Anime|manga one piece naruto|shop=comic
🦸|Marvel and superheroes|dc avengers|amenity=cinema
🪄|Harry Potter and fantasy|lord of the rings|
👻|Horror|scary movies|amenity=cinema
📚|Books|reading book club knjige|amenity=library;shop=books
🎙️|Podcasts|listening|
😂|Memes|funny jokes comedy|
🎤|Stand-up comedy|comedian|amenity=theatre
#School and learning
📖|Studying together|homework exams school ucenje|amenity=library
🎓|Matura and exams|final exams revision|amenity=library
➗|Maths|math numbers|
🗣️|Languages|learn speak exchange|amenity=language_school
🇬🇧|English|language practice|
🇩🇪|German|language deutsch|
🇪🇸|Spanish|language|
🇮🇹|Italian|language|
🇯🇵|Japanese|language japan|
🏛️|History|past wars museum|tourism=museum;historic=castle
🤔|Philosophy|thinking debate|
🗳️|Debate|speaking arguments|
🧪|School class|classmates razred class trip|
🎓|University|students faculty campus|amenity=university
#Animals
🐕|Dogs|dog walking puppy pes|leisure=dog_park
🐈|Cats|cat cafe macka|
🐠|Aquariums|fish tank|shop=pet;tourism=aquarium
🦎|Reptiles|snakes lizards|shop=pet
🐴|Horses|riding stable|leisure=horse_riding
🦁|Zoo and wildlife|animals safari|tourism=zoo
🐝|Beekeeping|honey bees cebelarstvo|
🐾|Helping animals|shelter volunteer|amenity=animal_shelter
#Going out
🎉|Parties|birthday house party zabava|amenity=nightclub;amenity=events_venue
🕺|Clubs|nightclub techno dance|amenity=nightclub
🎂|Birthdays|surprise party|
🛍️|Shopping|mall clothes|shop=mall
👟|Sneakers and streetwear|shoes fashion drops|shop=shoes
👗|Thrifting|second hand vintage flea market|shop=second_hand
🎡|Fairs and markets|christmas market amusement|amenity=marketplace
🎄|Christmas|december market|amenity=marketplace
🎃|Halloween|costumes spooky|
🎪|Circus and magic|tricks magician|
🚶|Just hanging out|chill talk bench|leisure=park
☕|After work|colleagues drinks|amenity=cafe
#Travel
🧳|Travel|trips holidays potovanje|tourism=information
🚆|Interrail|train europe backpacking|railway=station
🏙️|City breaks|weekend trip europe|tourism=attraction
🎒|Backpacking|hostel cheap travel|tourism=hostel
🏝️|Summer holidays|sea island morje|natural=beach
🎓|Graduation trip|maturanc maturantski izlet|
#Collecting
🏅|Coins and stamps|numismatics|
⌚|Watches|clock horology|shop=watches
🚗|Model cars|hot wheels diecast|shop=toys
🧸|Figures and toys|funko plush|shop=toys
🕰️|Antiques|vintage old|shop=antiques
💎|Rocks and minerals|crystals fossils|tourism=museum
#Good for the world
🌍|Climate and nature|environment eco recycling|amenity=recycling
🧹|Clean-ups|trash litter volunteer|leisure=park
🤝|Volunteering|help charity community|amenity=social_facility
🚒|Firefighters|gasilci volunteer fire|amenity=fire_station
🩹|First aid|red cross rescue|
👵|Helping older people|visit company|amenity=social_centre
⛪|Faith and community|church mosque prayer group|amenity=place_of_worship
#Your people
👨‍👩‍👧‍👦|Family|parents kids druzina siblings|leisure=playground
👶|Parents with kids|playdate baby|leisure=playground
🏫|Old classmates|reunion|
🏠|Neighbours|street block building|
💼|Work friends|colleagues office|
❤️|Best friends|besties crew|
🧑‍🎓|Student dorm|roommates|
🌐|New in town|meet people expats|amenity=cafe
🧘|Mental health and calm|breathing support meditation|leisure=park
📵|Less phone time|digital detox offline|leisure=park
🌙|Night owls|late night|
🌞|Early birds|morning sunrise|amenity=cafe
`;
export const TOPICS = [];
export const KINDS = [];
let kind = '';
for (const line of T.split('\n')) {
  if (line[0] === '#') KINDS.push((kind = line.slice(1)));
  else if (line) {
    const [e, n, w, o] = line.split('|');
    TOPICS.push({ k: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), e, n, w: `${n} ${w}`.toLowerCase(), o: o ? o.split(';') : [], kind });
  }
}
const by = new Map(TOPICS.map((t) => [t.k, t]));
// a group may also be about something of its own: "~Extreme ironing"
export const topic = (k) => by.get(k) || (k?.[0] === '~' ? { k, e: '✨', n: k.slice(1), w: '', o: [], own: true } : null);
export function search(q) {
  const w = q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!w.length) return [];
  const score = (t) => {
    let s = 0;
    const words = t.w.split(/[^\p{L}\p{N}]+/u);
    for (const x of w) {
      const hit = t.n.toLowerCase().startsWith(x)
        ? 5
        : t.n.toLowerCase().includes(x)
          ? 3
          : words.some((y) => y.startsWith(x))
            ? 2
            : x.length > 3 && t.w.includes(x)
              ? 1
              : 0;
      if (!hit) return 0;
      s += hit;
    }
    return s;
  };
  return TOPICS.map((t) => [score(t), t])
    .filter((x) => x[0])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 24)
    .map((x) => x[1]);
}
