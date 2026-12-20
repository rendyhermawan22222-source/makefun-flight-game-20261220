// EMBERLINE AIRLIFT — world data: the Cinderfall Archipelago, its nine strips,
// eighteen counted sorties, five weather systems, twenty-four refits, twenty-eight feats.
// Everything here is original writing for this entry; the engine in engine.js consumes it.

export const ARCHIPELAGO = "Cinderfall Archipelago";
export const AIRLINE = "Emberline Airlift Cooperative";
export const AIRCRAFT = "Kestrel K-9 'Ember Moth' (single turboprop, floats + tundra gear)";

// Map coordinates are nautical miles east/north of Port Sable beacon. strip: heading deg, length ft.
export const ISLANDS = [
  { id: "sable",   name: "Port Sable",     x: 0,    y: 0,    strip: "09/27 gravel",  hdg: 90,  len: 3400, elev: 42,   pop: 4200, role: "HQ · fuel · clinic",        hue: "#e8b04b" },
  { id: "vess",    name: "Vess Hollow",    x: -38,  y: 26,   strip: "14/32 grass",   hdg: 140, len: 2100, elev: 310,  pop: 640,  role: "timber camp",               hue: "#7fb069" },
  { id: "marrow",  name: "Marrow Cay",     x: 44,   y: 31,   strip: "03/21 coral",   hdg: 30,  len: 2400, elev: 18,   pop: 980,  role: "fishing fleet",             hue: "#4cc9f0" },
  { id: "tarn",    name: "Tarnwick",       x: -12,  y: 58,   strip: "18/36 tundra",  hdg: 180, len: 1950, elev: 1240, pop: 410,  role: "mine + weather post",       hue: "#b8b8d1" },
  { id: "ember",   name: "Ember Isle",     x: 30,   y: 74,   strip: "11/29 ash",     hdg: 110, len: 2600, elev: 860,  pop: 1500, role: "volcano observatory",       hue: "#ef476f" },
  { id: "gull",    name: "Gullrest",       x: 78,   y: 6,    strip: "07/25 sand",    hdg: 70,  len: 1800, elev: 12,   pop: 260,  role: "lighthouse + rescue post",  hue: "#ffd166" },
  { id: "fern",    name: "Fernspire",      x: -64,  y: -22,  strip: "16/34 grass",   hdg: 160, len: 2250, elev: 540,  pop: 870,  role: "rainforest clinic",         hue: "#2a9d8f" },
  { id: "salt",    name: "Saltmarsh Row",  x: 18,   y: -46,  strip: "05/23 shell",   hdg: 50,  len: 2900, elev: 25,   pop: 2100, role: "salt works + school",       hue: "#f4a261" },
  { id: "widow",   name: "Widow's Tooth",  x: -46,  y: -58,  strip: "12/30 rock",    hdg: 120, len: 1650, elev: 980,  pop: 190,  role: "goat herders, one phone",   hue: "#9d8df1" },
];
export const islandById = (id) => ISLANDS.find((i) => i.id === id);
export const distNm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const bearingDeg = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + 360) % 360;

// Five weather systems that can force a land-or-divert call mid-sortie.
export const WEATHER_SYSTEMS = [
  { id: "front",  name: "Squall Front 'Banshee'", kind: "storm front",  icon: "⛈", effect: "gusts 38 kt, rain shafts, turbulence ±400 fpm", decision: "Punch through the gap, divert to the lee strip, or turn back before the cell closes." },
  { id: "xwind",  name: "Katabatic Crosswind",    kind: "crosswind",    icon: "🌬", effect: "steady 24 kt across the strip, rotor off the ridge", decision: "Land crabbed and short, wait it out circling, or divert to a strip aligned with the wind." },
  { id: "fog",    name: "Sea Fog 'The Blanket'",  kind: "fog",          icon: "🌫", effect: "visibility 400 m, ceiling 200 ft, strips vanish", decision: "Shoot the beacon approach, climb and divert inland, or hold until the blanket tears." },
  { id: "ash",    name: "Ember Isle Ash Plume",   kind: "ash plume",    icon: "🌋", effect: "abrasive ash, prop erosion, engine surge risk", decision: "Skirt the plume low over water, climb above it on oxygen, or divert and wait for the wind shift." },
  { id: "icing",  name: "Rime Icing Layer",       kind: "icing",        icon: "🧊", effect: "ice accretes 1 cm/min above 6,000 ft, stall speed +18 kt", decision: "Descend into warm air, cycle the boots and press on, or divert before the wing quits." },
];

// 18 counted sorties. kind: medevac | waterdrop | mail | rescue | cargo | survey
// Each has a named dispatcher and a named human at the far end, plus a readable state line.
export const SORTIES = [
  { n: 1,  kind: "mail",      from: "sable", to: "vess",   title: "First Post of the Season",   dispatcher: "Mara Quinn (dispatch)", contact: "Old Tomas the postmaster", pay: 420,  urgency: 1, weather: "xwind",  brief: "Three sacks of mail and a wedding dress, needed before Saturday. Tomas has waited since March." },
  { n: 2,  kind: "medevac",   from: "sable", to: "fern",   title: "Fever at Fernspire",         dispatcher: "Mara Quinn (dispatch)", contact: "Dr. Ines Halvorsen",       pay: 1150, urgency: 3, weather: "fog",    brief: "A nine-year-old with dengue fever. Fly in, load her and her mother, fly straight back to Port Sable clinic." },
  { n: 3,  kind: "waterdrop", from: "sable", to: "vess",   title: "Timberline Fire, East Slope",dispatcher: "Chief Rudi Santoso",    contact: "Fire boss Lena Marsh",     pay: 980,  urgency: 3, weather: "front",  brief: "Scoop from the bay, drop on the marked ring before the fire crowns into the old-growth stand." },
  { n: 4,  kind: "cargo",     from: "sable", to: "marrow", title: "Outboard Engines ×2",        dispatcher: "Mara Quinn (dispatch)", contact: "Captain Yusuf Adeyemi",    pay: 640,  urgency: 1, weather: "xwind",  brief: "Two crated outboards; the fleet is idle without them. Mind the coral strip's soft shoulder." },
  { n: 5,  kind: "rescue",    from: "sable", to: "gull",   title: "Dinghy off Gullrest Light",  dispatcher: "Coastwatch Petra Lind", contact: "Keeper Bram Okafor",       pay: 1320, urgency: 3, weather: "front",  brief: "Two teenagers in a swamped dinghy, drifting toward the reef. Spot, mark, and land on the sand spit." },
  { n: 6,  kind: "medevac",   from: "sable", to: "tarn",   title: "Crushed Hand at the Mine",   dispatcher: "Mara Quinn (dispatch)", contact: "Nurse Pema Sherpa",        pay: 1480, urgency: 3, weather: "icing",  brief: "A miner's hand, a tourniquet, and a strip at 1,240 ft in rime icing. Every minute is tissue." },
  { n: 7,  kind: "mail",      from: "sable", to: "salt",   title: "Exam Papers, Sealed",        dispatcher: "Mara Quinn (dispatch)", contact: "Headmistress Ana Ruiz",    pay: 380,  urgency: 2, weather: "fog",    brief: "National exam papers under seal. If the fog wins, forty kids sit the paper a year late." },
  { n: 8,  kind: "waterdrop", from: "sable", to: "ember",  title: "Lava-Edge Grass Fire",       dispatcher: "Chief Rudi Santoso",    contact: "Dr. Kenji Mori (observatory)", pay: 1210, urgency: 2, weather: "ash", brief: "Grass fire creeping toward the observatory fuel dump. Ash plume directly over the drop ring." },
  { n: 9,  kind: "cargo",     from: "sable", to: "widow",  title: "Winter Stores for the Tooth",dispatcher: "Mara Quinn (dispatch)", contact: "Widow Marta Kline",        pay: 720,  urgency: 1, weather: "xwind",  brief: "Flour, kerosene, goat medicine. The shortest, roughest strip in the archipelago." },
  { n: 10, kind: "medevac",   from: "sable", to: "marrow", title: "Fisherman, Hook and Heart",  dispatcher: "Mara Quinn (dispatch)", contact: "Medic Siti Rahmawati",     pay: 1090, urgency: 3, weather: "front",  brief: "A gaff hook through the forearm and chest pain besides. The squall line sits between you and him." },
  { n: 11, kind: "survey",    from: "sable", to: "ember",  title: "Plume Survey, Photo Run",    dispatcher: "Dr. Kenji Mori",        contact: "Observatory crew",         pay: 860,  urgency: 1, weather: "ash",    brief: "Photograph the crater rim through the ash gap. Steady platform, precise ring crossings." },
  { n: 12, kind: "rescue",    from: "sable", to: "tarn",   title: "Lost Geologists",            dispatcher: "Coastwatch Petra Lind", contact: "Dr. Felix Brandt (missing)", pay: 1540, urgency: 2, weather: "icing", brief: "Two geologists overdue above the tarn. Search the marked grid, land on the tundra when you find them." },
  { n: 13, kind: "waterdrop", from: "sable", to: "fern",   title: "Clinic Roof Fire",           dispatcher: "Chief Rudi Santoso",    contact: "Dr. Ines Halvorsen",       pay: 1040, urgency: 3, weather: "fog",    brief: "The clinic's thatch is alight and the fog is down. Drop by beacon and memory, or divert and lose the roof." },
  { n: 14, kind: "mail",      from: "sable", to: "gull",   title: "The Keeper's Birthday Cake", dispatcher: "Mara Quinn (dispatch)", contact: "Keeper Bram Okafor",       pay: 300,  urgency: 1, weather: "xwind",  brief: "One cake, sixty candles, zero turbulence tolerance. Bram has kept the light 41 years." },
  { n: 15, kind: "medevac",   from: "sable", to: "widow",  title: "Marta's Appendix",           dispatcher: "Mara Quinn (dispatch)", contact: "Widow Marta Kline",        pay: 1620, urgency: 3, weather: "front",  brief: "The Tooth's only phone crackled: 'It hurts bad, pilot.' Night is coming and so is the Banshee front." },
  { n: 16, kind: "cargo",     from: "sable", to: "tarn",   title: "Weather Station Batteries",  dispatcher: "Mara Quinn (dispatch)", contact: "Observer Nils Berg",       pay: 680,  urgency: 2, weather: "icing",  brief: "Without these, Tarnwick goes dark and every forecast in the archipelago gets worse." },
  { n: 17, kind: "waterdrop", from: "sable", to: "salt",   title: "Salt-Pan Reeds Ablaze",      dispatcher: "Chief Rudi Santoso",    contact: "Foreman Dedi Prasetyo",    pay: 940,  urgency: 2, weather: "xwind",  brief: "Reed beds burning toward the salt works. Crosswind will smear every drop sideways — aim off." },
  { n: 18, kind: "medevac",   from: "sable", to: "ember",  title: "The Observatory Evacuation", dispatcher: "Mara Quinn (dispatch)", contact: "Dr. Kenji Mori + crew of 3", pay: 2100, urgency: 3, weather: "ash",  brief: "The mountain is clearing its throat. Four souls, one ash plume, and the season's defining flight." },
];

// 24 refits in the hangar shop. stat: what it improves; cost in credits.
export const REFITS = [
  ["Reinforced Prop Blades", "prop", 900, "Ash and gravel erode the prop 60% slower."],
  ["De-ice Boots, Wing + Tail", "icing", 1400, "Shed rime ice with a keypress instead of a prayer."],
  ["Stormscope Lightning Mapper", "weather", 1600, "See squall cells on the map before they see you."],
  ["Beacon Approach Receiver", "fog", 1200, "Fly the fog approach to any strip with a beacon."],
  ["Belly Water Tank, 800 L", "water", 1800, "Bigger drops, wider ring credit on fire sorties."],
  ["Fast Scoop Probes", "water", 950, "Refill the tank in one low pass over the bay."],
  ["Tundra Tires, Oversize", "gear", 800, "Rough strips forgive 40% harder arrivals."],
  ["Float Strut Fairings", "speed", 700, "+9 kt cruise, less spray drag on water landings."],
  ["Engine Chip Detector", "engine", 650, "Warns before surge damage becomes a failure."],
  ["Hot-Section Overhaul", "engine", 2200, "Full power restored; surge margin doubled."],
  ["Wing Vortex Generators", "stall", 1100, "Stall speed −8 kt; kinder slow approaches."],
  ["Cockpit Oxygen, 2-Bottle", "altitude", 1300, "Climb above the ash plume legally and awake."],
  ["Aux Fuel Bladder, 90 L", "fuel", 1000, "+55 nm range for diverts that run long."],
  ["Cargo Net + Hardpoints", "cargo", 550, "Heavy crates stop shifting in turbulence."],
  ["Medevac Stretcher Bridge", "medevac", 900, "Patient stability +25%; gentler turns rewarded."],
  ["Searchlight, 1.2 Mcd", "rescue", 850, "Find dinghies and geologists in murk and dusk."],
  ["HF Radio + Relay Antenna", "comms", 600, "Dispatcher updates anywhere in the archipelago."],
  ["Black-Box Voice Recorder", "log", 500, "Every decision timestamped; +score for clean logs."],
  ["Satellite Weather Uplink", "weather", 1900, "Forecast panel shows the next system, not just this one."],
  ["Composite Wing Spar", "wing", 2400, "Wing damage threshold +70% in turbulence."],
  ["Gear Leg Dampers", "gear", 750, "Bounced landings stay bounces, not collapses."],
  ["Prop Auto-Feather", "engine", 1500, "A dead engine stops dragging you sideways."],
  ["Night Strip Lighting Kit", "night", 1050, "Portable edge lights for dusk arrivals."],
  ["Golden Propeller (cosmetic)", "style", 3000, "It does nothing. It looks magnificent. The hangar approves."],
].map(([name, stat, cost, desc], i) => ({ id: i + 1, name, stat, cost, desc }));

// 28 feats. check keys are evaluated by the engine against career counters.
export const FEATS = [
  ["First Post", "Deliver your first mail sack."], ["Fever Run", "Complete a medevac under 25 minutes."],
  ["Rainmaker", "Land a water drop inside the inner ring."], ["Cake Intact", "Deliver Bram's cake with zero damage."],
  ["Banshee Dancer", "Cross a squall front without diverting."], ["Wise Divert", "Divert and still complete the sortie."],
  ["Blanket Walker", "Land in fog on the beacon approach."], ["Ash Skimmer", "Cross the ash plume below 1,500 ft."],
  ["Ice Shedder", "Shed a full icing load and press on."], ["Crab Artist", "Land with 20+ kt of crosswind."],
  ["Tooth Tamer", "Land at Widow's Tooth three times."], ["Night Owl", "Complete a sortie after dusk."],
  ["Feather Touch", "Touch down under 120 fpm sink."], ["Short-Field Ace", "Stop in half the strip length."],
  ["Full Tank, Full Heart", "Finish a medevac with fuel to spare."], ["Searchlight Saint", "Find a rescue target in under 3 minutes."],
  ["Seasoned Hand", "Complete 6 sorties."], ["Archipelago Regular", "Complete 12 sorties."],
  ["Emberline Legend", "Complete all 18 sorties."], ["Hangar Darling", "Own 8 refits."],
  ["Fully Kitted", "Own 16 refits."], ["Golden Prop", "Buy the Golden Propeller."],
  ["Clean Sheet", "Five sorties, zero damage."], ["Scarred but Flying", "Finish a sortie with 3 damaged parts."],
  ["Dispatcher’s Favorite", "Earn Mara Quinn's commendation (3 urgent wins)."], ["Chief's Respect", "Douse 4 fires for Chief Rudi."],
  ["Coastwatch Star", "Complete both rescue sorties."], ["The Mountain Run", "Evacuate the observatory (sortie 18)."],
].map(([name, desc], i) => ({ id: i + 1, name, desc }));

export const RANKS = [
  [0, "Ramp Rat"], [2, "Junior Pilot"], [5, "Line Pilot"], [8, "Senior Pilot"],
  [11, "Check Pilot"], [14, "Chief Pilot"], [17, "Emberline Legend"],
];

// Per-part damage model: repair cost per 10% damage, and what failure feels like.
export const PARTS = [
  { id: "engine", name: "Engine (PT-6 class)", repairPer10: 260, symptom: "power fades, surge risk climbs" },
  { id: "wing",   name: "Wing + spar",         repairPer10: 210, symptom: "roll authority weakens, stall rises" },
  { id: "gear",   name: "Landing gear",        repairPer10: 150, symptom: "hard arrivals get harder" },
  { id: "floats", name: "Floats + struts",     repairPer10: 130, symptom: "water landings drag and spray" },
  { id: "prop",   name: "Propeller",           repairPer10: 180, symptom: "vibration, thrust loss" },
];

export const SCORE_FORMULA =
  "SCORE = 1000×sorties + pay earned + 250×feats + 40×clean landings − 6×damage% − 150×diverts-that-failed";
