// Brickslope in English and Swedish. The English text is the key: tr('Find {name}', { name }) gives the Swedish
// when the game speaks Swedish, and the English (with {name} filled in) otherwise, so a missing translation shows
// English rather than a key.
//
// The language: the player's choice if they made one (⚙️), else Swedish for a device set to Swedish, a device in
// Sweden or Åland (a locale like en-SE), or one on Stockholm time; else English.
// Page text: an element with data-t="English text" gets its translation as its text; data-t-aria and data-t-title
// do the same for aria-label and title. I18N.apply() redoes the page (setLang calls it) and fires 'langchange'.
// Classic script, loaded first: game.js, missions.js, toys.js and map.js use tr().
'use strict';
const I18N = (() => {
  const KEY = 'brickslope.lang';
  const SV = {
    // page
    'Building the mountain…': 'Bygger berget…',
    'Could not start: ': 'Kunde inte starta: ',
    'A new version is ready. Reload to play it.': 'En ny version finns. Ladda om för att spela den.',
    'Updating to the new version…': 'Uppdaterar till den nya versionen…',
    'Install app': 'Installera appen',
    'Stars': 'Stjärnor',
    'Someone needs help': 'Någon behöver hjälp',
    'Map': 'Karta', 'Settings': 'Inställningar', 'Close': 'Stäng', 'Back': 'Tillbaka',
    'Sound': 'Ljud', 'Language': 'Språk', 'Picture': 'Bild', 'World': 'Värld', 'Island': 'Ö', 'Mountains': 'Berg',
    'Auto': 'Auto', 'Low': 'Låg', 'Medium': 'Mellan', 'High': 'Hög',
    'Toys': 'Leksaker', 'Snowman': 'Snögubbe', 'Jump': 'Hopp', 'Cocoa': 'Choklad', 'Fireworks': 'Fyrverkeri',
    'Weather': 'Väder', 'Sunny': 'Sol', 'Sunset': 'Solnedgång', 'Snowing': 'Snöfall',
    'Time of day': 'Tid på dygnet', 'Evening': 'Kväll', 'Night': 'Natt', 'Morning': 'Morgon',
    '🌙 Good night! The lamps are on.': '🌙 God natt! Lamporna är tända.', '🌄 Good morning!': '🌄 God morgon!',
    '🥶 Cold': '🥶 Fryser', '🍔 Hungry': '🍔 Hungrig', '😴 Tired': '😴 Trött', '🚻 Needs the loo': '🚻 Kissnödig', '😊 Happy': '😊 Glad',
    '🌙 Going to bed': '🌙 Ska sova', '🥶 Going in to warm up': '🥶 Går in och värmer sig', '🍲 Going for lunch': '🍲 Ska äta lunch',
    '🦌 You found a reindeer!': '🦌 Du hittade en ren!', '🦊 You found a fox!': '🦊 Du hittade en räv!', '🐇 You found a snow hare!': '🐇 Du hittade en snöhare!',
    '🐦 You found the little birds!': '🐦 Du hittade småfåglarna!', '🦉 You found the night owl!': '🦉 Du hittade nattugglan!', '🏆 You found every animal!': '🏆 Du hittade alla djuren!',
    '🚜 Off to groom {run}!': '🚜 Iväg och pista {run}!', '🚜 Every run is fresh already!': '🚜 Alla backar är redan nypistade!',
    '🚜 Grooming {run}': '🚜 Pistar {run}', '🚜 Going home to rest': '🚜 Åker hem och vilar',
    '🚑 {name} gets a ride down on the sled': '🚑 {name} får åka ner i räddningspulkan', '🚑 The ski patrol helped {name} up': '🚑 Pisträddningen hjälpte {name} upp',
    '🚁 {name} flies home in the helicopter': '🚁 {name} flyger hem med helikoptern', '🐕 {dog} found {name}! Dig here!': '🐕 {dog} hittade {name}! Gräv här!',
    '🚁 The rescue helicopter is ready': '🚁 Räddningshelikoptern är redo', '🚁 Flying to the snow slide': '🚁 Flyger till snöraset', '🚁 Flying home': '🚁 Flyger hem',
    '🚁 Rescue flight for {name}': '🚁 Räddningsflygning för {name}', '🐕 {dog} is sniffing for skiers under the snow': '🐕 {dog} nosar efter åkare under snön',
    '🚑 Waiting by the patrol hut': '🚑 Väntar vid räddningsstugan', '🚑 Helping {name}': '🚑 Hjälper {name}', '🚑 Taking {name} down on the sled': '🚑 Kör ner {name} i pulkan',
    '🚑 On the way to {name}': '🚑 På väg till {name}', '🚑 Going back to the hut': '🚑 Åker tillbaka till stugan',
    '🚑 The ski patrol is coming': '🚑 Pisträddningen är på väg', '🚑 With the ski patrol': '🚑 Med pisträddningen',
    'Bonfire': 'Brasa', 'Music': 'Musik', 'Rope': 'Rep', 'Snow gun': 'Snökanon', 'More': 'Mer', 'More toys': 'Fler leksaker', 'Close a run': 'Stäng en backe', 'Snow cannon': 'Snökanon',
    '👆 Tap a run!': '👆 Tryck på en backe!', '🚧 Put the rope across a run!': '🚧 Sätt repet tvärs över en backe!',
    '🚧 {run} is closed': '🚧 {run} är stängd', '🚧 {run} is closed already': '🚧 {run} är redan stängd', '🟢 {run} is open again': '🟢 {run} är öppen igen',
    '🔥 Warming up by the fire': '🔥 Värmer sig vid brasan', '🎶 Dancing': '🎶 Dansar',
    '😴 Going for a rest': '😴 Ska vila', '🚻 Off to the loo': '🚻 Ska på toa', '🛏️ Sleeping': '🛏️ Sover',
    'Rotate left': 'Vrid åt vänster', 'Rotate right': 'Vrid åt höger', 'Zoom in': 'Zooma in', 'Zoom out': 'Zooma ut',
    '👆 Tap a skier to ride': '👆 Tryck på en åkare för att åka',
    '👆 Tap the snow!': '👆 Tryck på snön!',
    '🎮 A ride · X toy · Y help': '🎮 A åk · X leksak · Y hjälp',
    '🎿 Ride!': '🎿 Åk!', '👋 Wave': '👋 Vinka', '🎩 Hat': '🎩 Hatt',
    'Go': 'Åk', 'Stop': 'Stopp', 'Steer left and right': 'Styr åt vänster och höger',
    '◀ ▶ steer · ▲ go · ▼ stop · E help · B walk · F snowball · V camera · Esc back': '◀ ▶ styr · ▲ åk · ▼ stanna · E hjälp · B gå · F snöboll · V kamera · Esc tillbaka',
    'Switch camera': 'Byt kamera',
    '🎮 Stick steer · RT go · LT stop · A help · B back': '🎮 Spak styr · RT åk · LT stanna · A hjälp · B tillbaka',
    'Show me': 'Visa',
    // guests
    '⛷️ Skiing': '⛷️ Åker skidor', '⏳ Waiting for the lift': '⏳ Väntar på liften', '🚡 On the lift': '🚡 Åker lift',
    '🏠 Going inside': '🏠 Går in', '🍲 Having lunch': '🍲 Äter lunch', '⛷️ Going skiing': '⛷️ Ska åka',
    '🆘 Fell over!': '🆘 Ramlade!', '⭐ You': '⭐ Du', '❄️ Stuck in the snow!': '❄️ Fast i snön!', '🚶 Walking': '🚶 Går',
    '☕ Cocoa time': '☕ Chokladpaus', '🙈 Hiding': '🙈 Gömmer sig', 'helped!': 'hjälpte till!', '{friend} is riding': '{friend} åker',
    // riding
    '⛷️ Off you go!': '⛷️ Iväg!', 'Boing! 🌲': 'Boing! 🌲', 'Oops! 💫': 'Hoppsan! 💫',
    '🚡 Wait for the chair…': '🚡 Vänta på stolen…', '🚡 Ride the lift': '🚡 Åk lift',
    "🙈 That's {name}! Find them as someone else.": '🙈 Det är {name}! Leta med någon annan.',
    "That's {friend}'s skier!": 'Den åkaren är {friend}s!',
    '🤝 Help {name}': '🤝 Hjälp {name}', '{name} is up again!': '{name} är uppe igen!',
    'Nice jump!': 'Fint hopp!', 'Super jump!': 'Superhopp!',
    // toys and stars
    '{n} stars! Hooray!': '{n} stjärnor! Hurra!', '🙅 Not there. Try the snow!': '🙅 Inte där. Prova snön!',
    '✨ A whole trail!': '✨ En hel rad!', '👑 That crown stays on!': '👑 Kronan sitter kvar!',
    // missions
    'Stuck snowmobile': 'Snöskotern sitter fast', 'Dig it out!': 'Gräv loss den!', '⛏️ Dig it out': '⛏️ Gräv loss',
    'The snowmobile is free!': 'Snöskotern är loss!',
    'Find {name}': 'Hitta {name}', 'Wears a golden crown': 'Har en guldkrona', '🙌 Found {name}!': '🙌 Hittade {name}!',
    'You found {name}!': 'Du hittade {name}!',
    'Lost from ski school': 'Borta från skidskolan', '🤝 Take {name} back': '🤝 Följ {name} tillbaka',
    '{name} is going back to ski school.': '{name} går tillbaka till skidskolan.',
    'Snow slide!': 'Snöras!', 'Dig out {n} friend': 'Gräv fram {n} kompis', 'Dig out {n} friends': 'Gräv fram {n} kompisar',
    '⛏️ Dig out {name}': '⛏️ Gräv fram {name}', '{name} is out!': '{name} är fri!', 'Everyone is out. Hooray!': 'Alla är fria. Hurra!',
    'close!': 'nära!', '🎿 Go!': '🎿 Åk!',
    // together
    'Play together': 'Spela tillsammans',
    'Open this on another device on the same network:': 'Öppna det här på en annan enhet i samma nätverk:',
    'Playing alone': 'Spelar ensam', 'Connecting…': 'Ansluter…',
    'You are {animal}': 'Du är {animal}', 'Fox': 'Räven', 'Bear': 'Björnen', 'Panda': 'Pandan', 'Frog': 'Grodan', 'Penguin': 'Pingvinen', 'Bunny': 'Kaninen', 'Lion': 'Lejonet', 'Tiger': 'Tigern',
    '✨ A new version: reloading…': '✨ En ny version: laddar om…', 'Find {friend}': 'Hitta {friend}', '{n} m away': '{n} m bort', '🎮 {friend} is driving it': '🎮 {friend} kör den', '🎮 {friend} is driving it!': '🎮 {friend} kör den!', '💤 Away a while: out of the vehicle': '💤 Borta ett tag: ute ur fordonet', '🎮 {friend} is flying it': '🎮 {friend} flyger den',
    '🏝️ Everyone is on the island': '🏝️ Alla är på ön', '🏔️ Everyone is on the mainland': '🏔️ Alla är på fastlandet', '{animal} joined!': '{animal} är med!', '{animal} left': '{animal} gick',
    // the picture map, the Troll Forest
    'Names on the map': 'Namn på kartan', 'Ski school': 'Skidskolan', 'Skating': 'Skridskor', 'Sledding': 'Pulkabacken', 'Train': 'Tåget', 'Summit': 'Toppen',
    '{place}: follow the arrow!': '{place}: följ pilen!', '{place}: here we are!': '{place}: framme!', '🚉 Off at: {station}': '🚉 Gå av: {station}',
    'Troll Forest': 'Trollskogen', 'Troll Trail': 'Trollstigen', '🧙 A gnome! {n} of {all}': '🧙 En tomte! {n} av {all}', '🎉 All the gnomes are home! The troll is happy.': '🎉 Alla tomtar är hemma! Trollet är glatt.',
    '🧌 You found the troll!': '🧌 Du hittade trollet!', '🤧 Atchoo!': '🤧 Attjo!', '👃 Tickle the troll': '👃 Kittla trollet', '👋 Wave to the troll': '👋 Vinka till trollet',
    '🧌 Visit the troll in the Troll Forest': '🧌 Hälsa på trollet i Trollskogen', '🧙 Find {n} gnomes by the Troll Trail': '🧙 Hitta {n} tomtar vid Trollstigen',
    // Penguin Island
    'Penguin Island': 'Pingvinön', '🎈 On a trip to Penguin Island': '🎈 På utflykt till Pingvinön', 'Home': 'Hem', '🐧 You found Penguin Island!': '🐧 Du hittade Pingvinön!', '🐧 Welcome back to Penguin Island!': '🐧 Välkommen tillbaka till Pingvinön!',
    '🎈 Fly to Penguin Island!': '🎈 Flyg till Pingvinön!', '🎈 Fly home': '🎈 Flyg hem', '🎈 Wait for the balloon': '🎈 Vänta på ballongen', '⏳ Coming in {n} s': '⏳ Kommer om {n} s',
    '🎈 The balloon is on its way!': '🎈 Ballongen är på väg!', '🎈 Up, up and away!': '🎈 Upp, upp och iväg!', '🎈 Home to the resort!': '🎈 Hem till skidorten!',
    '🐧 A penguin follows you!': '🐧 En pingvin följer efter dig!', '🐧 {n} penguins follow you!': '🐧 {n} pingviner följer efter dig!', '🐧 A penguin parade!': '🐧 En pingvinparad!',
    '🐧 All the penguins are in your parade!': '🐧 Alla pingviner är med i din parad!', '🐟 Feed the penguins': '🐟 Mata pingvinerna', '🐟 Yum! The penguins love fish.': '🐟 Mums! Pingvinerna älskar fisk.',
    '🐧 Slide on your belly!': '🐧 Glid på magen!', '🐧 Wheee! Just like a penguin!': '🐧 Hiii! Precis som en pingvin!',
    '🎈 Fly the balloon to Penguin Island': '🎈 Flyg ballongen till Pingvinön', '🐧 Lead a parade of five penguins': '🐧 Led en parad med fem pingviner',
    // the seasons
    'Season': 'Årstid', '📅 By the date': '📅 Efter datumet', '🎄 Christmas': '🎄 Jul', '🕯️ Lucia': '🕯️ Lucia', '🏅 Winter break': '🏅 Sportlov', '🐣 Easter': '🐣 Påsk', '❄️ Just winter': '❄️ Bara vinter',
    '🎄 Merry Christmas! Look for presents on the snow.': '🎄 God jul! Leta efter paket på snön.', '🕯️ Happy Lucia! Look for saffron buns on the snow.': '🕯️ Glad Lucia! Leta efter lussekatter på snön.',
    '🏅 It is the winter break! Look for medals on the snow.': '🏅 Det är sportlov! Leta efter medaljer på snön.', '🐣 Happy Easter! Look for painted eggs on the snow.': '🐣 Glad påsk! Leta efter målade ägg på snön.',
    '🎁 A present! {n} of {all}': '🎁 Ett paket! {n} av {all}', '🎅 You found every present!': '🎅 Du hittade alla paketen!',
    '🥐 A saffron bun! {n} of {all}': '🥐 En lussekatt! {n} av {all}', '🕯️ You found every saffron bun!': '🕯️ Du hittade alla lussekatterna!',
    '🏅 A medal! {n} of {all}': '🏅 En medalj! {n} av {all}', '🏆 You found every medal!': '🏆 Du hittade alla medaljerna!',
    '🥚 An Easter egg! {n} of {all}': '🥚 Ett påskägg! {n} av {all}', '🐣 You found every Easter egg!': '🐣 Du hittade alla påskäggen!',
    '🎁 Find {n} presents by the green runs': '🎁 Hitta {n} paket vid de gröna backarna', '🥐 Find {n} saffron buns by the green runs': '🥐 Hitta {n} lussekatter vid de gröna backarna',
    '🏅 Find {n} medals by the green runs': '🏅 Hitta {n} medaljer vid de gröna backarna', '🥚 Find {n} Easter eggs by the green runs': '🥚 Hitta {n} påskägg vid de gröna backarna',
    '🎅 Look up! Santa is flying over the resort!': '🎅 Titta upp! Tomten flyger över skidorten!', '🧹 Look up! The Easter witches are flying to Blåkulla!': '🧹 Titta upp! Påskkärringarna flyger till Blåkulla!',
    '🎅 Ho ho ho! Santa dropped you a present!': '🎅 Ho ho ho! Tomten släppte ner ett paket till dig!', '🧹 The Easter witches dropped you some sweets!': '🧹 Påskkärringarna släppte ner lite godis till dig!',
    '🎆 Happy New Year!': '🎆 Gott nytt år!',
    '🕯️ Lucia comes down the {run}! Watch from the bottom, or ride up and join.': '🕯️ Lucia kommer nerför {run}! Titta från nedanför, eller åk upp och var med.', '🕯️ Join the Lucia procession': '🕯️ Var med i luciatåget',
    '🕯️ You carry a candle in the procession!': '🕯️ Du bär ett ljus i luciatåget!', '🕯️ What a beautiful Lucia procession!': '🕯️ Vilket vackert luciatåg!', 'Lucia · {run}': 'Lucia · {run}', '🕯️ In the Lucia procession': '🕯️ Med i luciatåget', '👀 Watching Lucia': '👀 Tittar på luciatåget',
    // the crystal cave
    '💎 You found the crystal cave!': '💎 Du hittade kristallgrottan!', '💎 The crystal cave!': '💎 Kristallgrottan!', '💎 Take the train through the crystal cave': '💎 Åk tåget genom kristallgrottan',
    // the map
    'Tap ✕ to close': 'Tryck ✕ för att stänga', 'Easy': 'Lätt', 'Intermediate': 'Medel', 'Advanced': 'Svår', 'Expert': 'Expert',
    'Off-piste (unmarked)': 'Offpist (omarkerad)', 'Gondola  ━   Chairlift  ┼   T-bar  ┄': 'Gondol  ━   Stollift  ┼   Ankarlift  ┄',
    'Click the map to look there': 'Klicka på kartan för att titta där', 'M or Esc to close': 'M eller Esc för att stänga', 'You': 'Du',
    'chairlift': 'stollift', 'double chair': 'dubbelstol', 'gondola': 'gondol', 'T-bar': 'ankarlift',
    // places
    'Brick Summit': 'Klosstoppen', 'East Peak': 'Östtoppen', 'North Peak': 'Nordtoppen', 'Sentinel': 'Väktaren',
    'Summit Express': 'Toppexpressen', 'East Peak lift': 'Östtoppsliften', 'West Bowl double': 'Västskålens dubbel',
    'North Gondola': 'Norra gondolen', 'Shoulder T-bar': 'Axelliften',
    'Valley run': 'Dalbacken', 'Meadow': 'Ängen', 'Sunny Side': 'Solsidan', 'Couloir': 'Rännan', 'West Bowl': 'Västra skålen',
    'Ridge': 'Kammen', 'Black run': 'Svarta backen', 'Blue run': 'Blå backen', 'Red run': 'Röda backen',
    'North Couloir': 'Norra rännan', 'North Face': 'Nordväggen', 'Northern Traverse': 'Norra traversen',
    'East Back Bowl': 'Östra bakskålen', 'Off-piste': 'Offpist', 'Shoulder Link': 'Axellänken', 'West Trees': 'Västra skogen',
    'Back Side lift': 'Baksidesliften', 'Sunrise': 'Soluppgången', 'Back Bowl': 'Bakre skålen', 'Round the Top': 'Runt toppen', 'Sunset Link': 'Solnedgångslänken',
    'Village': 'Byn', 'Back Side': 'Baksidan', '🚂 Take the train': '🚂 Åk tåg', '🚉 Wait for the train…': '🚉 Vänta på tåget…', '🚉 Here we are!': '🚉 Framme!',
    '🚉 Waiting for the train': '🚉 Väntar på tåget', '🚂 On the train': '🚂 Åker tåg',
    // driving the snowcats, the snowmobiles and the trains (drive.js)
    '🎮 Drive!': '🎮 Kör!', '🎮 You are driving it': '🎮 Du kör den', '🛷 Snowmobile': '🛷 Snöskoter', '🚜 Snowcat': '🚜 Pistmaskin', '🚂 Train': '🚂 Tåg',
    '🛷 You drive the snowmobile! Find someone who fell and help them up.': '🛷 Du kör snöskotern! Hitta någon som ramlat och hjälp hen upp.',
    '◀ ▶ turn · ▲ ▼ drive · E help · V camera · Esc back': '◀ ▶ sväng · ▲ ▼ kör · E hjälp · V kamera · Esc tillbaka', '🏥 The patrol hut': '🏥 Pistpatrullens stuga',
    '🚜 Groom a run': '🚜 Preparera en backe', '🚜 Resting in its spot': '🚜 Vilar på sin plats', '🚜 You drive the snowcat! Drive over a run to groom it.': '🚜 Du kör pistmaskinen! Kör över en backe för att preparera den.',
    '◀ ▶ turn · ▲ ▼ drive · E honk · V camera · Esc back': '◀ ▶ sväng · ▲ ▼ kör · E tuta · V kamera · Esc tillbaka', '📯 Honk': '📯 Tuta',
    '🚂 You drive the train! Stop at the stations for the passengers.': '🚂 Du kör tåget! Stanna vid stationerna för passagerarna.',
    '▲ go · ▼ stop · E whistle · V camera · Esc back': '▲ kör · ▼ stanna · E vissla · V kamera · Esc tillbaka', '🚉 {station}! Everyone off and on!': '🚉 {station}! Alla av och på!',
    '🚂 Whistle': '🚂 Vissla', '🚉 At {station}': '🚉 Vid {station}', '🚂 On its way': '🚂 På väg',
    // flying the helicopter, and sending it
    '🚁 Rescue helicopter': '🚁 Räddningshelikopter', '🚁 Fly it!': '🚁 Flyg den!', '🆘 Fetch {name}': '🆘 Hämta {name}',
    '🚁 Send the helicopter': '🚁 Skicka helikoptern', '🚁 Ready on the helipad': '🚁 Redo på helikopterplattan', '🎮 You are flying it': '🎮 Du flyger den',
    '🚁 The helicopter is on its way to {name}!': '🚁 Helikoptern är på väg till {name}!', '🚁 The helicopter is already on its way to {name}': '🚁 Helikoptern är redan på väg till {name}',
    '🚁 The helicopter is busy. Try again soon!': '🚁 Helikoptern är upptagen. Försök snart igen!', '🚁 You are the pilot! Up and away!': '🚁 Du är piloten! Upp och iväg!',
    '🏥 Drop off {name}': '🏥 Släpp av {name}', '⬇️ Land': '⬇️ Landa', '🚁 Pick up {name}': '🚁 Hämta upp {name}', '⬇️ Land by {name}': '⬇️ Landa vid {name}',
    '🐕 {dog}, find them!': '🐕 {dog}, leta!', '⬇️ Land at the snow slide': '⬇️ Landa vid snöraset', '🚁 {name} is on board! Fly to the helipad 🅷': '🚁 {name} är ombord! Flyg till helikopterplattan 🅷',
    '🩹 {name} is safe and sound!': '🩹 {name} är i säkerhet!', '🅷 The helipad': '🅷 Helikopterplattan', '❄️ Snow slide': '❄️ Snöras',
    'Up': 'Upp', 'Down': 'Ner', '◀ ▶ turn · ▲ ▼ fly · Space up · Shift down · E help · V camera · Esc back': '◀ ▶ sväng · ▲ ▼ flyg · Mellanslag upp · Shift ner · E hjälp · V kamera · Esc tillbaka',
    // walking, ski school, litter
    'Walk': 'Gå', 'Skis on': 'Skidor på',
    '🥾 Skis off! Walk around and explore.': '🥾 Skidorna av! Gå runt och upptäck.', '🎿 Skis on!': '🎿 Skidorna på!', '🥾 Out for a walk': '🥾 Ute på promenad',
    '🎓 Going to ski school': '🎓 Ska till skidskolan', '🎓 Waiting for the ski class': '🎓 Väntar på skidlektionen', '🎓 At ski school': '🎓 I skidskolan',
    '👋 Leave ski school': '👋 Lämna skidskolan', '🎓 Join the ski school': '🎓 Gå i skidskolan',
    '🎓 Welcome! The next class starts soon: wait here.': '🎓 Välkommen! Nästa lektion börjar snart: vänta här.',
    '🎓 Welcome to ski school! The class starts in a moment.': '🎓 Välkommen till skidskolan! Lektionen börjar strax.',
    '👋 Bye, ski school!': '👋 Hej då, skidskolan!', '🎓 Follow the teacher! First the magic carpet.': '🎓 Följ läraren! Först rullbandet.',
    '🎓 Ski school diploma! {n} of {m} cones.': '🎓 Skidskolediplom! {n} av {m} koner.',
    '⛷️ Again! Round the cones.': '⛷️ En gång till! Runt konerna.', '⛷️ Now you! Ski round the cones.': '⛷️ Nu du! Åk runt konerna.',
    '👋 You left the ski school.': '👋 Du lämnade skidskolan.', '🌟 All four cones! Super!': '🌟 Alla fyra konerna! Superbra!', '👍 {n} of 4 cones!': '👍 {n} av 4 koner!',
    '🎓 The ski school! Ride a skier over here and press 🎓 to join the class.': '🎓 Skidskolan! Åk hit med en åkare och tryck på 🎓 för att vara med.',
    'can': 'burken', 'cup': 'muggen', 'wrapper': 'papperet', 'banana skin': 'bananskalet', 'bottle': 'flaskan',
    '🗑️ Throw it in the bin': '🗑️ Släng i papperskorgen', '🗑️ Pick up the {what}': '🗑️ Plocka upp {what}',
    '🗑️ Got it! Now find a green bin.': '🗑️ Upplockat! Hitta en grön papperskorg.', '🗑️ {n} to throw away': '🗑️ {n} att slänga',
    'Thanks for keeping the mountain clean!': 'Tack för att du håller berget rent!',
    '🧹 Jansson the janitor picks up the litter nobody else does.': '🧹 Vaktmästare Jansson plockar upp skräpet som ingen annan tar.',
    '🗑️ Litter! Ride a skier over here and pick it up.': '🗑️ Skräp! Åk hit med en åkare och plocka upp det.',
    // snowballs and sleds
    '❄️ Snowball! Hit a guest for a star.': '❄️ Snöboll! Träffa en gäst för en stjärna.', '😆 {who} got you!': '😆 {who} träffade dig!', '😆 Got you!': '😆 Träff!',
    '❄️ You got {friend}!': '❄️ Du träffade {friend}!', '❄️ Bullseye!': '❄️ Mitt i prick!',
    '🛷 Put the sled back': '🛷 Ställ tillbaka pulkan', '🛷 Thanks! Back on the rack.': '🛷 Tack! Tillbaka i stället.', '🛷 Take a sled': '🛷 Ta en pulka',
    '🛷 Go pulls it up the hill. Turn round, Go again: wheee!': '🛷 Åk drar den uppför backen. Vänd dig om, Åk igen: wiii!',
    '🛷 Wheee! What a ride!': '🛷 Wiii! Vilken åktur!', '🛷 Sledding': '🛷 Åker pulka',
    '🛷 The sledding hill! Ride a skier over here and take a pulka.': '🛷 Pulkabacken! Åk hit med en åkare och ta en pulka.',
    // lift breakdowns
    '🔧 {lift} has stopped! A mechanic is on the way.': '🔧 {lift} har stannat! En mekaniker är på väg.',
    '✅ {lift} is running again!': '✅ {lift} går igen!', '🚶 Leave the queue': '🚶 Gå ur kön',
    '🔧 Hand up a spanner': '🔧 Räck upp en skiftnyckel', '🔧 Thanks! Just what I needed.': '🔧 Tack! Precis vad jag behövde.',
    '🔧 {lift} has stopped. The mechanic is fixing it!': '🔧 {lift} har stannat. Mekanikern lagar den!', '🔧 The lift has stopped': '🔧 Liften har stannat',
    // building with stars
    'Build': 'Bygg', '🏗️ Build with your stars': '🏗️ Bygg med dina stjärnor', '✅ Built': '✅ Byggd',
    'Christmas tree': 'Julgran', 'Snow castle': 'Snöslott', 'Waffle stand': 'Våffelstuga', 'Sauna': 'Bastu', 'Carousel': 'Karusell', 'Ferris wheel': 'Pariserhjul',
    'Lantern post': 'Lyktstolpe', "Kids' slide": 'Barnrutschkana', 'Bandstand': 'Musikpaviljong', 'Lookout tower': 'Utkikstorn', 'Hot-air balloon': 'Luftballong',
    '👆 Tap where it should go': '👆 Tryck där den ska stå', '✓ Build here': '✓ Bygg här', '✓ Move here': '✓ Flytta hit', 'Turn left': 'Vrid åt vänster', 'Turn right': 'Vrid åt höger', 'Cancel': 'Avbryt',
    '🙅 Not there: it needs open, flat snow': '🙅 Inte där: den behöver öppen, plan snö', '{what} has moved': '{what} har flyttats', '📍 Move': '📍 Flytta', '🗑️ Take away': '🗑️ Ta bort', 'Taken away: ⭐ {n} back': 'Borttagen: ⭐ {n} tillbaka',
    'Giant snowman': 'Jättesnögubbe', 'Hot-dog stand': 'Korvkiosk', 'Igloo café': 'Igloo-kafé', 'Ice rink': 'Skridskobana', 'Terrain park': 'Hopp-park',
    'New: {what}!': 'Nytt: {what}!', '⭐ {n} more stars to build that!': '⭐ {n} stjärnor till så kan du bygga den!',
    // families and friends
    '👨‍👩‍👧 With {names}': '👨‍👩‍👧 Med {names}', '👫 With {names}': '👫 Med {names}',
    '👨‍👩‍👧 Waiting for the family': '👨‍👩‍👧 Väntar på familjen', '👫 Waiting for friends': '👫 Väntar på kompisarna',
    '😟 Waiting for {name}': '😟 Väntar på {name}', '⏳ Waiting for the others': '⏳ Väntar på de andra',
    '😢 Lost! Looking for the family': '😢 Vilse! Letar efter familjen', '🧒 Following you to the family': '🧒 Följer dig till familjen',
    '👨‍👩‍👧 Skiing with you': '👨‍👩‍👧 Åker med dig', '👫 Skiing with you': '👫 Åker med dig',
    '👨‍👩‍👧 Your family skis with you!': '👨‍👩‍👧 Familjen åker med dig!', '👫 Your friends ski with you!': '👫 Kompisarna åker med dig!',
    '😢 {name} has lost their family! Can you help?': '😢 {name} har kommit bort från sin familj! Kan du hjälpa till?',
    '🧒 Help {name} find the family': '🧒 Hjälp {name} hitta familjen',
    "👨‍👩‍👧 {name}'s family is waiting by the {lift}.": '👨‍👩‍👧 Familjen till {name} väntar vid {lift}.',
    "👨‍👩‍👧 Find {name}'s family: {names}": '👨‍👩‍👧 Hitta familjen till {name}: {names}',
    '👨‍👩‍👧 {name} is back with the family!': '👨‍👩‍👧 {name} är tillbaka hos familjen!',
    // daily wishes
    "Today's wishes": 'Dagens önskningar', "✨ Today's wishes": '✨ Dagens önskningar',
    '👋 Wave to {n} guests': '👋 Vinka till {n} gäster', '🎩 Put silly hats on {n} guests': '🎩 Sätt tokiga hattar på {n} gäster',
    '🚂 Take the train': '🚂 Åk tåget', '🚡 Ride the {lift}': '🚡 Åk {lift}', '🦌 Find an animal': '🦌 Hitta ett djur',
    '🚡 Ride {n} different lifts': '🚡 Åk {n} olika liftar', '❄️ Hit {n} guests with snowballs': '❄️ Träffa {n} gäster med snöbollar',
    '🚀 Do {n} jumps': '🚀 Gör {n} hopp', '🛷 Slide down the sledding hill {n} times': '🛷 Åk pulka nerför backen {n} gånger',
    '🗑️ Put {n} pieces of litter in a bin': '🗑️ Släng {n} skräp i en papperskorg', '🤝 Help {n} skiers who fell': '🤝 Hjälp {n} åkare som ramlat',
    '🧒 Bring a lost child back to their family': '🧒 Hjälp ett vilset barn tillbaka till familjen',
    '👫 Ride a lift with your family or friends': '👫 Åk lift med din familj eller dina kompisar',
    '🎓 Get a ski school diploma': '🎓 Ta ett skidskolediplom', '👑 Help out with a mission': '👑 Hjälp till med ett uppdrag',
    '✨ Wish come true: {wish}': '✨ Önskan uppfylld: {wish}', '✨ All three wishes today! Bonus stars!': '✨ Alla tre önskningarna idag! Bonusstjärnor!',
    '✨ All done today! New wishes in the morning.': '✨ Klart för idag! Nya önskningar i morgon bitti.', 'All three: +{n} ⭐ more': 'Alla tre: +{n} ⭐ till',
    '✨ New wishes for today! Tap ✨ to see them.': '✨ Nya önskningar för idag! Tryck på ✨ för att se dem.',
    '🏁 Race in the slalom': '🏁 Kör slalomtävlingen', '🔥 Join the torchlight descent': '🔥 Var med i fackeltåget',
    // events
    '🏁 Slalom race on the {run}! Ride to the start to race, or watch at the finish.': '🏁 Slalomtävling i {run}! Åk till starten och tävla, eller titta vid målet.',
    '🔥 Torchlight descent down the {run}! Watch from the bottom, or ride up and join.': '🔥 Fackeltåg nerför {run}! Titta från nedanför, eller åk upp och var med.',
    '🏁 Race results: {top}': '🏁 Resultat: {top}', '⏱️ {name}: {time} s': '⏱️ {name}: {time} s',
    '🏁 Race!': '🏁 Tävla!', '🔥 You carry a torch in the line!': '🔥 Du bär en fackla i tåget!',
    '🏁 3…': '🏁 3…', '🏁 {n}…': '🏁 {n}…', '🏁 Go!': '🏁 Kör!', '🏁 Out of the race!': '🏁 Utgått ur tävlingen!',
    '🚩 Missed a gate! +2 s': '🚩 Missad port! +2 s', 'You': 'Du',
    '🏁 {time} s: {place}!': '🏁 {time} s: {place}!', '🥇 You won': '🥇 Du vann', '🥈 Second': '🥈 Tvåa', '🥉 Third': '🥉 Trea',
    'Fourth': 'Fyra', 'Fifth': 'Femma', 'Finished': 'I mål',
    '🔥 What a beautiful torchlight descent!': '🔥 Vilket vackert fackeltåg!',
    'Slalom race · {run}': 'Slalomtävling · {run}', 'Torchlight descent · {run}': 'Fackeltåg · {run}',
    '🏁 Raced: {time} s': '🏁 Tävlade: {time} s', '🏁 In the slalom race': '🏁 Med i slalomtävlingen',
    '🔥 In the torchlight descent': '🔥 Med i fackeltåget', '👀 Watching the race': '👀 Tittar på tävlingen', '👀 Watching the torches': '👀 Tittar på fackeltåget',
  };

  function detect() {
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch { /* no storage */ }
    if (saved === 'sv' || saved === 'en') return saved;
    const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map((l) => String(l).toLowerCase());
    if (langs.some((l) => l === 'sv' || l.startsWith('sv-'))) return 'sv';
    if (langs.some((l) => /-(se|ax)$/.test(l))) return 'sv';   // in Sweden or Åland, whatever the language
    try { if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Stockholm') return 'sv'; } catch { /* no Intl */ }
    return 'en';
  }

  let lang = detect();
  const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);
  function t(en, vars) { return fill(lang === 'sv' ? SV[en] ?? en : en, vars); }
  function apply(root = document) {
    document.documentElement.lang = lang;
    for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
    for (const el of root.querySelectorAll('[data-t-aria]')) el.setAttribute('aria-label', t(el.dataset.tAria));
    for (const el of root.querySelectorAll('[data-t-title]')) el.title = t(el.dataset.tTitle);
  }
  function setLang(l) {
    lang = l === 'sv' ? 'sv' : 'en';
    try { localStorage.setItem(KEY, lang); } catch { /* no storage */ }
    apply();
    dispatchEvent(new Event('langchange'));
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => apply()); else apply();
  return { t, apply, setLang, get lang() { return lang; }, missing: () => Object.keys(SV).length };
})();
const tr = I18N.t;   // (not t: the game has many locals called t)
