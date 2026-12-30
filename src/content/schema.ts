/**
 * Content schemas. Every JSON file under /content is parsed through these at
 * build time (scripts/validate-content.ts) and again at load.
 */
import { z } from 'zod';

export const PHASES = ['dawn', 'day', 'dusk', 'night'] as const;
/** A fish's size grade against its kind, smallest first (sim/catch.ts `Grade`). */
export const GRADES = ['small', 'average', 'large', 'trophy', 'record'] as const;
export const ARCHETYPES = ['runner', 'diver', 'jumper', 'bulldog', 'thrasher', 'none'] as const;
/** How far a player has come with a legend (improvement spec 12.1), in order. Unheard is the start, and has no name. */
export const LEGEND_STAGES = ['heard', 'seen', 'known', 'hooked', 'landed'] as const;
/** A legend has the full arc (improvement spec 12); a named fish is a smaller one from one person's story (13.4). */
export const LEGEND_TIERS = ['legend', 'named'] as const;
export const CLUE_DIMENSIONS = ['where', 'when', 'season', 'bait', 'moon', 'tide'] as const;
export const METHODS = ['bait', 'lure', 'sight', 'trap', 'net', 'hand'] as const;
export const RARITIES = ['common', 'uncommon', 'rare', 'epic'] as const;
/** The flood pulse: where a river region's water stands this month. */
export const WATER = ['low', 'rising', 'high', 'falling'] as const;

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'ids are lower-case kebab');
const mod = z.number().min(0).max(2);
/** A multiplier that can cut something but never take it away. */
const more = z.number().gt(0).max(2);

/**
 * Where a fact comes from. Only a species' source titles reach the game (the field guide lists them under a caught
 * fish); the build strips the rest of the research from the bundle (src/content/research.ts), so it is optional
 * here and `assembleContent` requires it wherever content is checked.
 */
export const SourceRef = z.object({
  title: z.string().min(1),
  url: z.url().optional(),
  /** ISO date the source was checked, or "pending-review" until the research pass verifies it. */
  accessed: z.string().min(1).optional(),
  supports: z.string().min(1).optional(),
});

/** Research the game never shows: required by `assembleContent` when it checks content, stripped from the bundle. */
const Sources = z.array(SourceRef).optional();

export const Species = z.object({
  id,
  commonName: z.string().min(1),
  scientificName: z.string().min(1),
  kind: z.enum(['fish', 'crustacean', 'cephalopod', 'mollusc', 'echinoderm', 'sighting']),
  family: z.string().min(1),
  lengthCm: z.object({
    min: z.number().positive(),
    common: z.number().positive(),
    max: z.number().positive(),
    measure: z.enum(['TL', 'FL', 'SL', 'CW', 'CL', 'ML', 'SH']),
  }).refine((l) => l.min < l.common && l.common < l.max, 'need min < common < max'),
  lengthWeight: z.object({ a: z.number().positive(), b: z.number().positive() }).nullable(),
  recordNote: z.string().optional(),
  fight: z.object({
    archetype: z.enum(ARCHETYPES),
    strengthFactor: z.number().min(0),
    stamina: z.number().min(0),
    /** Runs for the pilings, roots or rocks when hooked. Bulldogs and divers do unless this says false; any other kind only if it says true. */
    seeksCover: z.boolean().optional(),
  }),
  silhouette: z.string().min(1),
  /** Placeholder colours until specimen art arrives. */
  tint: z.object({ body: z.string(), accent: z.string().optional() }).optional(),
  /**
   * How an air-breather (silhouette "dolphin" or "otter") shows at the surface, where the scene draws it.
   * `pod`: how many travel together, one entry per sighting in turn (default 1, 2, 3; otters 2, 3, 4).
   * `fin`: the dorsal fin's height against the back (default 0.16). `wet`: how much of its colour a wet back
   * keeps (default 0.55). `roll`: seconds above water in each roll (default 1.6).
   */
  surfacing: z.object({
    pod: z.array(z.number().int().min(1)).min(1).optional(),
    fin: z.number().min(0).optional(),
    wet: z.number().min(0).max(1).optional(),
    roll: z.number().min(0.2).optional(),
  }).optional(),
  conservation: z.object({ iucn: z.string(), releaseOnly: z.boolean(), note: z.string().optional() }),
  /** The share of this kind with white flesh (white king salmon), found out when one is kept and cleaned. */
  flesh: z.object({ white: z.number().min(0).max(1) }).optional(),
  /** An item had from cleaning one, besides the cut bait and bones: a salmon's head, for halibut. */
  cleanGives: id.optional(),
  baseValue: z.number().min(0),
  /** Creatures picked up by hand that go into the bag as an item (bait) rather than the creel. */
  gathersAs: z.object({ item: id, qty: z.number().int().positive() }).optional(),
  description: z.string().min(40),
  facts: z.array(z.string().min(10)).min(2).max(4),
  /** For the art prompts: required where content is checked, stripped from the bundle. */
  visualNotes: z.string().min(10).optional(),
  sources: z.array(SourceRef).min(1, 'every species needs a source'),
});

export const Occurrence = z.object({
  speciesId: id,
  locationId: id,
  zones: z.array(id).min(1),
  rarity: z.enum(RARITIES),
  phaseMod: z.object({ dawn: mod, day: mod, dusk: mod, night: mod }),
  monthMod: z.array(mod).length(12),
  /** How the tide changes it, where the place has one (decisions entry 193). Better at some states, never absent at any: above 0. */
  tideMod: z.object({ low: more, rising: more, high: more, falling: more }).optional(),
  methods: z.array(z.enum(METHODS)).min(1),
  affinity: z.record(z.string(), mod),
  minGear: z.object({ rodTier: z.number().optional(), requiresFinder: z.boolean().optional() }).optional(),
  /** Only fish at least this long come here: migrating adults, say, while the young keep to the backwaters. */
  minCm: z.number().optional(),
  /** Fish longer than this must go back here (a size limit, like the Kenai's for rainbows), though their kind may be kept elsewhere. */
  keepMaxCm: z.number().positive().optional(),
  confidence: z.enum(['high', 'medium', 'low']),
  sources: Sources,
  designNotes: z.string().optional(),
});

/** The waves a tide is made of (sim/tide.ts `WAVE_SPEED` has their speeds). */
export const TIDE_WAVES = ['M2', 'S2', 'N2', 'K2', 'K1', 'O1', 'P1'] as const;

/**
 * A place's tide, by the hour (decisions entry 193): the figures `src/sim/tide.ts` reads. Which tide a place has, the
 * full one or only its twice-a-day part, is which waves are listed here, so changing it changes no code.
 */
export const Tide = z.object({
  /** Average sea level, metres above the chart's zero. */
  mean: z.number(),
  /** The instant the waves' `peak` angles are measured from, as an ISO date and time. */
  from: z.iso.datetime().transform((d) => Date.parse(d)),
  /** `m` is half the wave's height from trough to crest; `peak` is how many degrees after `from` it first crests. */
  waves: z.array(z.object({ wave: z.enum(TIDE_WAVES), m: z.number().positive(), peak: z.number().min(0).max(360) })).min(1),
  sources: Sources,
});

/** A day of the year, "MM-DD". */
export const MMDD = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/, 'a date is "MM-DD"');

/**
 * The world's part of a condition: the hour, the month, the river, the tide, the moon, judged at a place. The simulation
 * checks these without a player, so zones, water events, takers, a legend's signs and a catch errand's `when`
 * take only these.
 */
export const WorldCond = z.discriminatedUnion('type', [
  z.object({ type: z.literal('phase'), phases: z.array(z.enum(PHASES)).min(1) }),
  /** 0 = January, in the location's calendar. */
  z.object({ type: z.literal('month'), months: z.array(z.number().int().min(0).max(11)).min(1) }),
  z.object({ type: z.literal('water'), levels: z.array(z.enum(WATER)).min(1) }),
  /** The tide by the hour, against its own high and low that day, at a place with tide figures. Never the only way to something the player needs. */
  z.object({ type: z.literal('tide'), states: z.array(z.enum(WATER)).min(1) }),
  /** Moon index 0 (new) to 7. */
  z.object({ type: z.literal('moon'), moons: z.array(z.number().int().min(0).max(7)).min(1) }),
  /** Between two dates, both included, "MM-DD"; a window that ends before it starts runs over the new year. */
  z.object({ type: z.literal('date'), from: MMDD, to: MMDD }),
  /** Days of the week, 0 = Sunday, in the location's calendar. */
  z.object({ type: z.literal('weekday'), days: z.array(z.number().int().min(0).max(6)).min(1) }),
  /** Local clock hours: from the start of `from` to the start of `to`; a window past midnight wraps. */
  z.object({ type: z.literal('hours'), from: z.number().int().min(0).max(23), to: z.number().int().min(0).max(24) }),
]);

/**
 * One condition, about the world (above) or about the player: something that has happened while playing. Lessons,
 * thoughts, people's remarks and topics, letters, companions, errands' `when`, a legend's sign's `after`, hotspots
 * and the unlocks of regions, places and zones all wait on these. World conditions are judged where the player is,
 * or for an unlock, at the place it opens.
 */
const BaseCond = z.discriminatedUnion('type', [
  ...WorldCond.options,
  z.object({ type: z.literal('stat'), stat: z.enum(['casts', 'catches', 'lost']), min: z.number() }),
  /** Event counters: stolen, missed, snapped, pulled, longCast, darkCast, nightCast, creelFull, kept, cleaned, newKind, cast:<location>/<zone>. */
  z.object({ type: z.literal('count'), key: z.string(), min: z.number() }),
  /** The item has been held at some time (in the bag now or not). */
  z.object({ type: z.literal('held'), item: id }),
  z.object({ type: z.literal('kinds'), min: z.number() }),
  z.object({ type: z.literal('at'), location: id }),
  /** No hook left to fish with: the player must never be stuck. */
  z.object({ type: z.literal('hookless') }),
  /** Island days lived: 1 on the first day, counted from the device clock. */
  z.object({ type: z.literal('day'), min: z.number() }),
  /** Journal pages found from the earlier castaway. */
  z.object({ type: z.literal('pages'), min: z.number() }),
  z.object({ type: z.literal('know'), lesson: id }),
  z.object({ type: z.literal('flag'), flag: z.string() }),
  /** An errand accepted, or with `done`, finished. */
  z.object({ type: z.literal('quest'), quest: id, done: z.boolean().default(false) }),
  /** The player has met this person: their first meeting has played. */
  z.object({ type: z.literal('met'), person: id }),
  /** Such a catch is on record. With `grade`, the personal best is at least that grade (and, with a place, was caught there). */
  z.object({ type: z.literal('caught'), species: id.optional(), grade: z.enum(['large', 'trophy', 'record']).optional(), location: id.optional(), region: id.optional() }),
  /** A legend's clue is known: "<legend>:<dimension>", or a legend's id for any of its clues. */
  z.object({ type: z.literal('clue'), id: z.string() }),
  /** The player has been to this location, or anywhere in this region. */
  z.object({ type: z.literal('visited'), location: id.optional(), region: id.optional() }),
  /** The player was out of this person's region (or, with no person, the region they are in) at least this many days: the last trip, once back; so far, while still away. */
  z.object({ type: z.literal('away'), days: z.number().positive() }),
  /**
   * In the basket or the larder now (a species), or in the bag (an item, or any one of `items`). In a place's
   * `unlock`, `why` says in the castaway's words why it is needed, and puts the closed place on the map.
   */
  z.object({ type: z.literal('carrying'), species: id.optional(), item: id.optional(), items: z.array(id).min(2).optional(), why: z.string().min(10).optional() }),
  /** The letter has been read. */
  z.object({ type: z.literal('letter'), id }),
  /** A legend has come at least this far: heard of, seen, known, hooked or landed. With `fate`, landed and kept, or let go. */
  z.object({ type: z.literal('legend'), id, stage: z.enum(LEGEND_STAGES), fate: z.enum(['kept', 'released']).optional() }),
  /** The recipe is known. */
  z.object({ type: z.literal('recipe'), recipe: id }),
  /** A boat of at least this tier for the water: the region of the place it opens, or the one the player is in. */
  z.object({ type: z.literal('boat'), tier: z.number() }),
]);

/** Holds when its condition does not: a hotspot gone once an errand is done. */
const NotCond = z.object({ type: z.literal('not'), cond: BaseCond });

/**
 * A condition that first held after the player last talked to this person, or
 * last left this person's town. Only for what people say.
 */
const SinceCond = z.object({ type: z.literal('since'), last: z.enum(['talk', 'visit']), cond: BaseCond });

export const Cond = z.discriminatedUnion('type', [...BaseCond.options, NotCond, SinceCond]);

/** Any one group, all holding. */
export const When = z.array(z.array(Cond));

/**
 * One line in a list someone picks from (idle lines, a daily opener, a companion's bubbles, the thoughts of a
 * legend's story): plain words, or words said only while `when` holds, such as a line naming a neighbour once the
 * player has met them (decisions entry 134). Each list keeps a plain line, except a companion's cue, which falls
 * through to the next cue when nothing in it can be said.
 */
export const said = (min: number) => z.union([z.string().min(min), z.object({ say: z.string().min(min), when: z.array(z.array(Cond).min(1)).min(1) }).strict()]);
export type Said = string | { say: string; when: Cond[][] };
/** The words of a line. */
export const sayOf = (l: Said): string => (typeof l === 'string' ? l : l.say);

export const GatherNode = z.object({
  /** One item, or a weighted table to draw from on each pick. */
  item: id.optional(),
  table: z.array(z.object({ item: id, weight: z.number().positive() })).optional(),
  max: z.number().int().positive(),
  regrowMin: z.number().positive(),
  /** Never drops below one, so the player cannot be stuck. */
  infinite: z.boolean().optional(),
  requiresTool: id.optional(),
  phases: z.array(z.enum(PHASES)).optional(),
  /** Restocks from a seeded daily draw instead of a timer (beach wash-up). */
  daily: z.boolean().optional(),
  /** Creatures caught by hand: each pick draws from this zone's hand-method pool. */
  handZone: id.optional(),
  /** The method a handZone pick draws on: by hand, or with a hand net such as a dip net. */
  method: z.enum(['hand', 'net']).optional(),
}).refine((n) => !!n.item || !!n.table || !!n.handZone, 'node needs item, table or handZone');

export const Hotspot = z.object({
  id,
  /** `count`: the board where the run counts are chalked up each morning (Alaska). */
  kind: z.enum(['gather', 'station', 'pickup', 'npc', 'shop', 'board', 'market', 'museum', 'count']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  label: z.string(),
  glyph: z.string(),
  node: GatherNode.optional(),
  station: z.string().optional(),
  ref: z.string().optional(),
  /** Shown only while one group of these holds. */
  when: When.optional(),
  /**
   * A town's smokehouse, with `station: "cure"` (decisions entry 137): fish go in, wait (`balance.smokehouse`) and
   * come out preserved, at the preserved price, which never falls. Each town cures its own way.
   */
  cure: z.object({
    /** The panel's title: "Salt house". */
    name: z.string().min(1),
    /** The word for a fish that came out of it, before its name: "Salted", "Dried", "Smoked". */
    made: z.string().min(1),
    /** What is done here, said plainly, under the title. */
    about: z.string().min(1),
    /** Where the way of curing comes from (research only, stripped from the bundle). */
    sources: Sources,
  }).optional(),
});


/** Cover a hooked fish runs for (improvement spec 11.2). */
export const Structure = z.object({
  side: z.enum(['left', 'right', 'both']),
  /** `line`: not a snag but the edge of water closed to fishing. A fish that gets over it is cut free (decisions entry 193). */
  kind: z.enum(['pilings', 'roots', 'reef', 'timber', 'rocks', 'kelp', 'line']),
  pull: z.number().positive().max(3),
});

export const Zone = z.object({
  id,
  name: z.string(),
  minCastRange: z.number().min(0).max(1),
  junkRate: z.number().min(0).max(1),
  junkTable: id,
  /** False for zones a cast cannot land in: hand-gathering, trap-only, and water closed to fishing (`noFishing`). */
  cast: z.boolean().default(true),
  blurb: z.string().optional(),
  /** The flood pulse: the zone exists only while the region's water stands at one of these levels. */
  water: z.array(z.enum(WATER)).min(1).optional(),
  /** Cover a hooked fish runs for: which side of the fight it lies on, what it is, and how hard it draws a fish that seeks it. */
  structure: Structure.optional(),
  /** Only while the world allows (any group, all holding): a river's open season, a lake's ice. */
  when: z.array(z.array(WorldCond).min(1)).optional(),
  /** Only once the player meets all of these: a boat only one person has, say. A `carrying` here always says `why`. */
  unlock: z.array(Cond).optional(),
  /**
   * What the castaway says of this zone while its season has it closed: on arriving and on a tap where there is no
   * water left to cast into and this one opens next (decisions entry 149), and over its own water, greyed, while
   * aiming at the rest (entry 152). `{date}` is the day it opens, read from its own `when`. For water the tide closes,
   * a line has `{time}` instead, the hour it is back (entry 193); a zone that waits on both has lines of each.
   * The first line that can be said now is said, so one for a player who lacks what `unlock` wants comes first.
   */
  closed: z.array(said(10)).min(1).optional(),
  /**
   * Water nobody may fish, such as a protected reef (decisions entry 193), and why, in the castaway's words. It is
   * seen, with whatever swims and shows in it, and `cast` is false. Beyond water that can be fished it is a line: a
   * cast stops short of its `minCastRange`. Where it is the only water, the place is one to look at and sketch.
   */
  noFishing: z.object({ why: z.string().min(10) }).optional(),
  /**
   * Where this zone's water is in the painting, for a place whose waters have ground between them (decisions entry
   * 152): the heights of its near and far edges, and its sides where a pier or a bank stands in it, in image
   * coordinates. A cast in the zone is drawn between those edges. How far a rod must reach stays `minCastRange`.
   */
  painted: z.object({
    near: z.number().min(0).max(1),
    far: z.number().min(0).max(1),
    left: z.number().min(0).max(1).optional(),
    right: z.number().min(0).max(1).optional(),
  }).optional(),
  /**
   * The zone is a hole to fish straight down through, such as one cut in the ice (decisions entry 153): the middle of
   * its water in the painting and half its width and height, in image coordinates. A tap or a pull lets the line down
   * it, with no aim, and all that happens to the line is seen in it. `balance.hole` says what cast that counts as.
   */
  hole: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    rx: z.number().positive().max(0.5),
    ry: z.number().positive().max(0.5),
  }).optional(),
});


/**
 * A short-lived thing on the water to read and act on (spec section 11.1).
 * Casting into it while it lasts makes the fish it carries more likely. A
 * bonus, never a requirement, and nothing counts down on screen.
 */
export const WaterEvent = z.object({
  id,
  kind: z.enum(['birds', 'boil', 'tailing', 'school', 'rollers', 'nervous']),
  zone: id,
  /** Any one group, all holding. None: any time. */
  when: z.array(z.array(WorldCond).min(1)).optional(),
  /** Seconds between one showing and the next, and how long each lasts. */
  every: z.tuple([z.number().positive(), z.number().positive()]),
  lasts: z.tuple([z.number().positive(), z.number().positive()]),
  /** Species ids, or tags such as "jacks", whose weight is multiplied while the bait is in it. */
  boost: z.object({ species: z.array(id).optional(), tags: z.array(z.string()).optional(), mult: z.number().min(1).max(10) }),
  /** The castaway's words the first time this one is seen. */
  first: z.string().min(10),
  sources: Sources,
});

/** A predator that takes a fish off the line (spec section 11.4). */
export const Taker = z.object({
  speciesId: id,
  zones: z.array(id).min(1),
  phases: z.array(z.enum(PHASES)).optional(),
  /** Any one group, all holding: the months a bear is awake, say. None: all year. */
  when: z.array(z.array(WorldCond).min(1)).optional(),
  /** Lengths of hooked fish it goes for, in cm. */
  preyCm: z.tuple([z.number().positive(), z.number().positive()]),
  /** Chance per second of fight. About one fight in fifty where it hunts. */
  perS: z.number().positive().max(0.05),
  /**
   * It gives warning (decisions entry 196): instead of taking the fish at once it comes up behind it, and the player
   * has this many seconds to land it. Without it the fish is simply gone. `perS` is then the chance per second that it
   * comes. A warning longer than most fights at a place costs next to nothing there, so set the two together:
   * `npm run thief-odds` says what they come to.
   */
  warnS: z.number().min(2).max(20).optional(),
  sources: Sources,
});

export const Location = z.object({
  id,
  regionId: id,
  name: z.string(),
  kind: z.enum(['port', 'spot', 'camp', 'gather']),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  /** IANA zone, or "device" for the island, which runs on the phone's clock. */
  tz: z.string(),
  /** Real zone used for sun maths when tz is "device". */
  solarTz: z.string().optional(),
  /** This place's own tide, in place of its region's. */
  tide: Tide.optional(),
  habitat: z.string(),
  blurb: z.string(),
  zones: z.array(Zone),
  /** Zone ids where silhouettes cruise and sight casting works. */
  sightZones: z.array(id).default([]),
  /** Things that happen on the water here: birds, boils, tailing fish. */
  events: z.array(WaterEvent).default([]),
  /** Predators that take a fish off the line here. */
  takers: z.array(Taker).default([]),
  unlock: z.array(Cond),
  map: z.object({ x: z.number(), y: z.number() }),
  scene: z.object({
    background: z.string(),
    /** Art for one water level, where the river changes the view (beaches out at low water). */
    backgrounds: z.partialRecord(z.enum(WATER), z.string()).optional(),
    /** What the painting looks out over, for the art prompts: the sea (the default), across a river, or across a lake. A flood-pulse region's places are rivers. */
    view: z.enum(['sea', 'river', 'lake']).optional(),
    /** For the art prompt only: this place's own look, in place of its region's (and of the sea's clear-blue default). */
    look: z.string().min(10).optional(),
    /**
     * Art for while a seasonal zone is open, where it changes the view, whether or not the player can fish it
     * (decisions entry 149). `background` is what shows when no such zone is open: the lake is under ice until its
     * open water comes.
     */
    zoneBackgrounds: z.record(id, z.string()).optional(),
    waterPolygon: z.array(z.array(z.number()).length(2)),
    /**
     * Where open water lies across the art (image x, 0..1), far out and close in, for water events to show
     * in. Without it they use the middle of the screen. For art where a pier or a bank fills one side.
     */
    openWater: z.object({ far: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]), near: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]) }).optional(),
    /**
     * Piles in the painting that show which way the tide is going (decisions entry 196): the wood above the water is
     * wet while it falls and dry while it rises. The middle of each pile where it meets the water, its width, and how
     * far up the painting the whole of a tide goes on it, in image coordinates. The place needs a tide.
     */
    piles: z.array(z.object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().positive().max(0.2),
      range: z.number().positive().max(0.4),
    }).strict()).min(1).optional(),
    /** How loud the surf is in the ambient sound here, 0 to 1: an open beach 1, a sheltered spot 0.6 (the default), inland 0.2. */
    surf: z.number().min(0).max(1).optional(),
    hotspots: z.array(Hotspot),
  }),
});

/**
 * A run of fish (Alaska's signature, research/alaska/fishing.md section 1): a curve over the real calendar that
 * brings one species to some zones, building from `start` to `peak` and fading to `end`. While a run holds its
 * zones, its weight there replaces the occurrence's month weight. Each year draws its own strength and timing.
 */
export const Run = z.object({
  id,
  /** "late-run sockeye", for the count board and the guide. */
  name: z.string(),
  speciesId: id,
  locationId: id,
  zones: z.array(id).min(1),
  start: MMDD,
  peak: MMDD,
  end: MMDD,
  /** The weight multiplier at an ordinary peak. */
  height: z.number().positive(),
  /** Strength in odd years against even ones: pinks run strong in even years. */
  oddYears: z.number().min(0).max(1).optional(),
  /** A run the sonar counts: its daily figure at an ordinary peak, and what is counted ("large kings"). */
  count: z.object({ peak: z.number().positive(), label: z.string(), /** The daily word's slot for yesterday's figure: {kings}, {reds}. Runs sharing a slot add. */ slot: z.string().regex(/^[a-z]+$/) }).optional(),
  /** False for a run that is counted and seen but closed to all fishing: it never bites. */
  fishable: z.boolean().default(true),
  sources: Sources,
});

/** A stretch of days, the first and the last both in it. One that ends before it starts runs over the new year. */
const Days = z.object({ from: MMDD, to: MMDD }).strict();

/**
 * A closed season (decisions entry 193): on these days nobody may take these kinds anywhere in the region. A closed
 * kind does not bite, and nor does a legend or named fish of it, but it is still there to see. The dates are the ones
 * the law gives: the same every year (`yearly`), or published year by year (`years`).
 */
export const Closure = z.object({
  id,
  /** What the law calls these fish, for whoever keeps the record: "coral reef fin fish". Never shown in the game. */
  name: z.string().min(3),
  speciesIds: z.array(id).min(1),
  yearly: z.array(Days).min(1).optional(),
  /** By the year each stretch starts in. */
  years: z.record(z.string().regex(/^\d{4}$/, 'a year is four digits'), z.array(Days).min(1)).optional(),
  /**
   * The days in any year `years` does not give. `repeat`: the nearest listed year's again. `newMoon`: a stretch in each
   * of these months (0 = January), `days` long, starting `before` days ahead of the new moon's date at `tz`: the
   * later one, where a month has two.
   */
  after: z.union([
    z.literal('repeat'),
    z.object({ newMoon: z.object({ months: z.array(z.number().int().min(0).max(11)).min(1), before: z.number().int().min(0).max(14), days: z.number().int().min(1).max(60), tz: z.string() }).strict() }).strict(),
  ]).optional(),
  sources: Sources,
}).refine((c) => !!(c.yearly || c.years), 'a closed season needs dates: yearly, years, or both')
  .refine((c) => !c.years === !c.after, '"years" and "after" go together: the published years, and the rule for the rest');

/**
 * A legal size (decisions entry 196): a fish of this kind under `minCm`, or over `maxCm`, goes back anywhere in the
 * region, and its card says why. A limit at one place only is its occurrence's `keepMaxCm`.
 */
export const SizeLimit = z.object({
  speciesId: id,
  minCm: z.number().positive().optional(),
  maxCm: z.number().positive().optional(),
  sources: Sources,
}).strict().refine((l) => l.minCm != null || l.maxCm != null, 'a legal size needs minCm, maxCm or both')
  .refine((l) => l.minCm == null || l.maxCm == null || l.minCm < l.maxCm, 'minCm must be under maxCm');

/**
 * A blackboard of the longest fish of each kind, every line a rival's until the player's own longest beats it
 * (decisions entry 196). Earlier catches and fish let go all count. Once the player has held `balance.blackboard.takeBackAt`
 * lines overnight, the rival takes one of them back, once.
 */
export const Blackboard = z.object({
  /** At the top of it, and on the button that opens it. */
  name: z.string().min(3),
  /** Whose wall it hangs on: it opens from their panel, and they say why a line stays as it is. */
  keeper: id,
  /** The name chalked beside the rival's lines, and the one beside the player's. */
  rival: z.string().min(1),
  yours: z.string().min(1),
  lines: z.array(z.object({
    speciesId: id,
    /** The rival's length, in whole centimetres. The player's must be longer. */
    cm: z.number().int().positive(),
    /** The longest length he may put back when he takes this line back. None: he never takes this one. */
    backCm: z.number().int().positive().optional(),
    /** The line never changes hands, and what the keeper says once the player's best is longer. */
    never: z.string().min(5).optional(),
    /** Rubbed out the morning after this first holds, and the gap left. Only for a line that never changes hands. */
    gone: When.optional(),
  }).strict()).min(1),
  /** Below them, a line for the smallest fish on a hook in this region: the length to be under, whose it is, and when it is added. */
  smallest: z.object({ cm: z.number().positive(), name: z.string().min(1), when: When.optional() }).strict().optional(),
}).strict();

export const Region = z.object({
  id,
  name: z.string(),
  order: z.number(),
  blurb: z.string(),
  map: z.object({ x: z.number(), y: z.number() }),
  unlock: z.array(Cond),
  /** Cost of a passage, once the unlock conditions hold. */
  passage: z.number().optional(),
  /** What the crossing is like, on the voyage card and in the log the first time. */
  voyage: z.string().optional(),
  /**
   * The castaway's next goal in this region's town until they take an errand there, in their own words:
   * whom to look for, and where to fish for free. Shown in the Thinking note. Every region with a port needs one.
   */
  townGoal: z.string().min(10).optional(),
  /** The flood pulse: the water level for each calendar month at the region, January first. */
  water: z.array(z.enum(WATER)).length(12).optional(),
  /** What each water level means here, in a line, for the map. */
  waterNotes: z.partialRecord(z.enum(WATER), z.string()).optional(),
  /** The tide at the region's places, by the hour, but for any with a `tide` of their own. */
  tide: Tide.optional(),
  /** Runs of fish on the real calendar (the signature in Alaska). */
  runs: z.array(Run).optional(),
  /** Closed seasons: kinds nobody may take on some dates, as the law there has them (decisions entry 193). */
  closures: z.array(Closure).min(1).optional(),
  /** Legal sizes, one line to a kind (decisions entry 196). */
  sizes: z.array(SizeLimit).min(1).optional(),
  /** The blackboard in this region's town (decisions entry 196). */
  blackboard: Blackboard.optional(),
  /** The one mechanic new to this region, in a line (the region contract, docs/SPEC.md section 14). Never shown in the game. */
  signature: z.string().min(10),
  /**
   * The first place a newcomer can fish, and the gear the region expects them to bring (a rig preset).
   * The arrival-variety test runs here on this rig; after the first region, its rod, line, reel and hook
   * must be had in an earlier region.
   */
  arrival: z.object({ locationId: id, rig: id }),
  /**
   * Badges of this region's own, shown after the ones anyone can earn. Each has one test: `sameDay`, these kinds
   * all caught on one local day (the Cayes' grand slam), or `everyAnimal`, every kind that lives in the region recorded.
   */
  badges: z.array(z.object({
    id,
    glyph: z.string(),
    name: z.string(),
    desc: z.string(),
    sameDay: z.array(id).min(2).optional(),
    everyAnimal: z.literal(true).optional(),
  }).refine((b) => !!b.sameDay !== !!b.everyAnimal, 'a region badge needs exactly one of sameDay and everyAnimal')).optional(),
  /**
   * Things on show in this region's museum wing besides its specimens (decisions entry 139): an item handed over
   * in an errand, such as the schooner's bell. Each shows under the wing once one group of `when` holds, with a
   * line on what it is.
   */
  exhibits: z.array(z.object({
    item: id,
    when: When,
    /** The label beside it in the wing, written plain. */
    about: z.string().min(10),
  })).optional(),
});

export const Item = z.object({
  id,
  name: z.string(),
  kind: z.enum(['material', 'bait', 'hook', 'line', 'rod', 'reel', 'lure', 'float', 'sinker', 'tool', 'utility', 'trap', 'station', 'raft', 'boat', 'goods', 'chart']),
  glyph: z.string(),
  desc: z.string(),
  /** Extra detail for the art prompt only; never shown in the game. */
  visualNotes: z.string().min(10).optional(),
  /** A rod's in-hand prompt detail, in place of `visualNotes` (which is for its bag icon); never shown in the game. */
  handNotes: z.string().min(10).optional(),
  /** Something to read in the bag: `list` is the other castaway's list, a line in his hand for each legend. */
  reads: z.literal('list').optional(),
  /** Coins when sold at a market. */
  value: z.number().optional(),
  rod: z.object({ tier: z.number(), range: z.number(), power: z.number(), accuracy: z.number() }).optional(),
  line: z.object({ strength: z.number() }).optional(),
  reel: z.object({ greenBonus: z.number(), capacity: z.number() }).optional(),
  hook: z.object({ minCm: z.number(), maxCm: z.number(), sizeShift: z.number() }).optional(),
  bait: z.object({ tags: z.array(z.string()).min(1), sizeShift: z.number().default(0) }).optional(),
  lure: z.object({ type: z.string(), speedBand: z.array(z.number()).length(2), sizeShift: z.number().default(0) }).optional(),
  float: z.object({ windowBonus: z.number() }).optional(),
  sinker: z.object({ rangeBonus: z.number() }).optional(),
  trap: z.object({ capacity: z.number(), minSoakH: z.number(), maxSoakH: z.number(), method: z.enum(['trap', 'net']).default('trap') }).optional(),
  /** `waters` lists the regions the boat can be used in; without it, everywhere. */
  boat: z.object({ tier: z.number(), waters: z.array(id).optional() }).optional(),
  finder: z.object({ tier: z.number() }).optional(),
  /** Colours where the fishing scene draws the item rather than painting it: a rod's blank (body) and grip (accent), a float's body and cap. */
  tint: z.object({ body: z.string(), accent: z.string().optional() }).optional(),
});

export const Recipe = z.object({
  id,
  tier: z.number().int().min(1).max(4),
  inputs: z.array(z.object({ item: id, qty: z.number().int().positive() })),
  tools: z.array(id).default([]),
  station: id.optional(),
  output: z.object({ item: id, qty: z.number().int().positive() }),
  /** "start" recipes are known from the first minute; the rest are discovered. */
  known: z.enum(['start', 'discover', 'taught']).default('discover'),
  /** Smoked-fish provisions and other inputs that are not plain items. */
  special: z.enum(['provisions']).optional(),
  blurb: z.string(),
});

export const Rumour = z.object({
  id,
  speciesId: id,
  dimension: z.enum(['where', 'when', 'bait', 'method']),
  text: z.string().min(10),
  /** Cells of the observed grid this rumour marks, e.g. "phase:night", "bait:crab", "zone:lagoon/flats". */
  fillsCells: z.array(z.string()),
  source: z.string(),
});

export const Page = z.object({
  id,
  order: z.number().int(),
  title: z.string(),
  text: z.string(),
  recipes: z.array(id).default([]),
  rumours: z.array(id).default([]),
  /** The last page carries the bearing off the island. */
  bearing: z.boolean().optional(),
  /** The lesson this page teaches. It arrives in a bottle the moment that lesson's trigger happens. */
  lesson: id.optional(),
  /** Legends this page names: reading it, the castaway has heard of them. */
  names: z.array(id).default([]),
  /** Clues this page gives, as "<legend id>:<dimension>": what the other castaway wrote down about a named fish. */
  clues: z.array(z.string()).default([]),
});


/** One way a lesson can be learned: what has happened, and how the castaway tells it. */
export const LessonTrigger = z.object({
  /**
   * All must hold. Counts and stats are measured from the moment the lesson
   * opened (its prerequisites learned and its `after` items made), so a lesson
   * follows from what the player does next, not from what they did before.
   */
  if: z.array(Cond).min(1),
  /** What just happened, in the castaway's voice. True for this trigger only. */
  seen: z.string().min(10),
});

/**
 * A lesson: something the castaway works out by fishing. It explains one idea
 * in plain words and unlocks what that idea lets you make or reach. Each one
 * is caused by something that happens in play, and is taught the moment it
 * happens: on a card in the castaway's words, or, when `via` names a page,
 * by the other castaway's page in a bottle on the very next cast.
 */
export const Lesson = z.object({
  id,
  order: z.number().int(),
  regionId: id,
  title: z.string(),
  glyph: z.string(),
  /** The fishing idea, plainly, for someone who has never fished. */
  lesson: z.string().min(20),
  /** What it means in the game: what you can now make, and where to find what it needs. */
  effect: z.string().min(10),
  /** What is on the castaway's mind while this is the next thing to work out. */
  hint: z.string(),
  requires: z.array(id).default([]),
  /** Items that must have been made first: the lesson opens once you have used what the last one taught. */
  after: z.array(id).default([]),
  /** Any one trigger teaches it; the first listed that holds supplies the words. */
  triggers: z.array(LessonTrigger).min(1),
  /** A page from the other castaway that brings this lesson, in a bottle on the next cast. */
  via: id.optional(),
  unlocks: z.object({ recipes: z.array(id).default([]), flags: z.array(z.string()).default([]) }).default({ recipes: [], flags: [] }),
});

/**
 * A thought: the castaway's own voice, the moment something in their days
 * changes. This is the story: a person with nothing to do but fish, fishing
 * their way off an island. Each thought follows from one event and is had
 * once, straight away.
 */
export const Thought = z.object({
  id,
  order: z.number().int(),
  /** Only thought in this region. */
  regionId: id,
  /** Shown one under the other. {days} becomes "a day" or "N days"; {catches} and {kinds} are counts. */
  lines: z.array(z.string().min(2)).min(1),
  /** Any one group of conditions, all holding, brings the thought. */
  when: z.array(z.array(Cond).min(1)).min(1),
  /** The region contract's beats a thought stands for: its arrival, or leaving it. Never shown. */
  marks: z.enum(['arrival', 'leaving']).optional(),
});

export const JunkTable = z.object({
  id,
  entries: z.array(z.object({ item: id, weight: z.number().positive() })).min(1),
});

export const RigPreset = z.object({
  id,
  label: z.string(),
  rod: id,
  line: id,
  reel: id.optional(),
  hook: id.optional(),
  bait: id.optional(),
  lure: id.optional(),
  float: id.optional(),
  sinker: id.optional(),
  method: z.enum(['bait', 'lure', 'sight']),
});

/**
 * Something the player sees of a legend before the fight (improvement spec 12.2). Shadows, jumps and swirls
 * show in their zone even out of casting range, and so does a scatter; a follow comes behind a lure retrieved
 * through the zone; a take is him taking a fish the player is fighting there.
 */
export const Sign = z.object({
  id,
  /** `scatter`: small fish breaking the surface and fleeing in every direction from something below. */
  kind: z.enum(['shadow', 'jump', 'swirl', 'follow', 'takes', 'scatter']),
  zone: id,
  /** World conditions, usually some of his spawn's: any group, all holding. None: any time, all year. */
  when: z.array(z.array(WorldCond).min(1)).optional(),
  /** What the player must have done first: any group, all holding. */
  after: z.array(z.array(Cond).min(1)).optional(),
  /** Chance per minute of fishing in view of the zone; for a follow, per minute of retrieve through it; for a take, per minute of fight there. */
  perMinute: z.number().positive().max(1),
  /** A follow that comes from water closed to fishing (`Zone.noFishing`), and stops dead at the line it may not be fished past. */
  stops: z.literal(true).optional(),
  /** The castaway's words the first time, on a thought card. */
  first: z.array(z.string().min(5)).min(1),
  /** The clue this sign teaches, only if that condition of his held when it happened. */
  teaches: z.enum(CLUE_DIMENSIONS).optional(),
  /** The castaway's words when it teaches: the clue, in their voice. */
  taught: z.string().min(10).optional(),
});

/** One stage of a legend's fight (improvement spec 12.4): how he fights until his strength falls below `until`. */
export const LegendPhase = z.object({
  archetype: z.enum(ARCHETYPES),
  /** On to the next phase when his strength falls below this share. The last phase runs to the end. */
  until: z.number().min(0).max(1),
  /** Cover he makes for in this phase, whatever the water: it must be steered off. */
  cover: Structure.optional(),
  /** A second wind: his strength comes back to this share as the phase begins. */
  energy: z.number().min(0).max(1).optional(),
  /** Said on the water as the phase begins. */
  say: z.string().optional(),
});

export const Legendary = z.object({
  id,
  speciesId: id,
  /** A legend, or a named fish: one or two conditions, one person's story, an ordinary fight, no duel. */
  tier: z.enum(LEGEND_TIERS).default('legend'),
  name: z.string(),
  lore: z.string(),
  lengthCm: z.number(),
  /** What marks him out from his kind, for his painting. */
  visualNotes: z.string().optional(),
  /** His flesh, whatever his kind's share: the Ghost is always white. */
  flesh: z.enum(['white', 'red']).optional(),
  /** His line on the other castaway's list, in his hand (improvement spec 13.1). Reading it, the castaway has heard of him. */
  list: z.object({
    order: z.number().int().min(1),
    line: z.string().min(10),
    /** Under the rule: a fish he only heard of and never chased. Above it, the fish that beat him. */
    heard: z.boolean().default(false),
    /** Too faint to read until this flag is set: a line nobody could make out until a phone's camera did. */
    faint: z.string().optional(),
  }).optional(),
  /** Regions whose people know him and talk about him; his spawn's region when not given. */
  regions: z.array(id).min(1).optional(),
  /** Empty `phases`, `months` or `rig`: that is no condition of his, and any will do. */
  spawn: z.object({
    locationId: id,
    zone: id,
    phases: z.array(z.enum(PHASES)),
    months: z.array(z.number().int().min(0).max(11)),
    rig: z.array(z.string()),
    moon: z.array(z.number()).optional(),
    /** His moon is only his best (decisions entry 196): at any other his chance is cut (`balance.legends.offMoonMult`). Without this it is a must. */
    moonBest: z.literal(true).optional(),
    /** The tide he is at his best on: at any other his chance is cut (`balance.legends.offTideMult`), never nothing. */
    tide: z.array(z.enum(WATER)).min(1).optional(),
  }),
  /**
   * `sourceQuestId` says who gives it: an errand's id, `museum:<region>` (the wing's letter), `letter:<id>`,
   * `page:<id>` (the other castaway's page) or `person:<id>` (one of their remarks or topics).
   */
  clues: z.array(z.object({ dimension: z.enum(CLUE_DIMENSIONS), text: z.string(), sourceQuestId: z.string() })),
  /** Legendaries fight on far longer than their kind; pullMult makes one pull harder than its kind would at that size. */
  fight: z.object({
    staminaMult: z.number().positive(),
    pullMult: z.number().positive().optional(),
    /** The duel in stages: a run, jumps, a dive for cover, a second wind. */
    phases: z.array(LegendPhase).optional(),
  }).optional(),
  signs: z.array(Sign).default([]),
  /** The castaway's words for what happens with him. */
  story: z.object({
    /** After each loss, in turn, what was seen of him; the last one repeats. */
    lost: z.array(z.array(said(5)).min(1)).min(1),
    /** On the landing card, first time: what is seen of him as he comes in, like an old tag in his back. */
    landed: z.string().min(10).optional(),
    /** On the landing card: his story either way. A protected kind goes back, so it has no keeping. */
    keep: z.string().min(10).optional(),
    release: z.string().min(10),
    /** Thought after each choice. */
    kept: z.array(said(5)).min(1).optional(),
    released: z.array(said(5)).min(1),
    /** Landed again, after he was let go. */
    again: z.array(said(5)).min(1),
  }).optional(),
});

/**
 * Conditions a catch errand may add (Alaska, research/alaska/fishing.md section 8), on top of its own:
 * `alone`, with no companion aboard; `countOver`, on a day a run's posted count (yesterday's) is over a figure;
 * `method`, how it was taken; `daysOpen`, within so many days of its zone's season opening; `when`, while the world
 * allows (a weekday, the small hours); `withinH`, within so many hours of taking the errand; `zoneId`, in that zone;
 * `minKg`, at least that heavy; `inEvent`, caught in a water event while it lasted; `kept`, counted when kept, not
 * when landed; `flesh`, kept and cleaned, and found white (or red).
 * And the reef's (decisions entry 196): `maxCm`, no longer than that; `apart`, two at one place with at least so many
 * hours between them, of two kinds where the goal is `distinct`; `seenFirst`, of a kind the player saw on the same
 * visit in water nobody may fish (`Zone.noFishing`).
 */
const CatchMore = {
  alone: z.boolean().optional(),
  countOver: z.object({ run: id, over: z.number().positive() }).optional(),
  method: z.enum(METHODS).optional(),
  daysOpen: z.number().int().positive().optional(),
  when: z.array(z.array(WorldCond).min(1)).optional(),
  withinH: z.number().positive().optional(),
  zoneId: id.optional(),
  minKg: z.number().positive().optional(),
  inEvent: z.boolean().optional(),
  kept: z.boolean().optional(),
  flesh: z.enum(['white', 'red']).optional(),
  maxCm: z.number().positive().optional(),
  apart: z.number().positive().max(24).optional(),
  seenFirst: z.literal(true).optional(),
};

const QuestGoal = z.discriminatedUnion('type', [
  /**
   * `with`: only fish landed with that person in the boat (a companion here now). `lure` and `rod`: on that
   * lure, or that rod. `distinctZones`: each one from a zone not yet counted.
   */
  z.object({
    type: z.literal('catch'), speciesId: id, count: z.number().int().positive().default(1), minCm: z.number().optional(), phase: z.enum(PHASES).optional(), locationId: id.optional(),
    with: id.optional(), lure: id.optional(), rod: id.optional(), distinctZones: z.boolean().optional(),
    /** One on each of these baits: a bet settled. The count is the number of baits. */
    eachBait: z.array(id).min(2).optional(),
    /** Keep exactly this many in one local day, and no more: one over, and it starts again the next day (decisions entry 196). In place of `count`. */
    limit: z.number().int().min(2).optional(),
    ...CatchMore,
  }),
  /** `moon`: only on these moons (0 new to 4 full and back), as a legend's spawn has them. `grade` is the least, `maxGrade` the most. */
  z.object({
    type: z.literal('catchAny'), count: z.number().int().positive(), distinct: z.boolean().default(false), locationId: id.optional(), regionId: id.optional(), phase: z.enum(PHASES).optional(),
    grade: z.enum(GRADES).optional(), maxGrade: z.enum(GRADES).optional(), moon: z.array(z.number().int().min(0).max(7)).min(1).optional(), with: id.optional(),
    lure: id.optional(), rod: id.optional(), speciesIds: z.array(id).min(1).optional(),
    ...CatchMore,
  }),
  z.object({ type: z.literal('deliver'), item: id, qty: z.number().int().positive() }),
  /** With `to`, the fish goes to another person: it changes hands when the player next opens them, and the errand's `handover` scene plays there. */
  z.object({
    type: z.literal('deliverFish'), speciesId: id.optional(), count: z.number().int().positive(), minCm: z.number().optional(), to: id.optional(),
    /** At least this many kinds among them. */ kinds: z.number().int().min(2).optional(),
    /** By weight instead of by count: kept fish of these kinds (any, if not given) weighing this much in all. A box to fly home. */
    kg: z.number().positive().optional(), speciesIds: z.array(id).min(1).optional(),
    /** Each worth this many coins at market now, or less. */ maxCoins: z.number().int().positive().optional(),
    /** Only shown: the fish stays the player's. */ giveBack: z.literal(true).optional(),
  }),
  /** Fish put back: of one kind, or with `undersize`, under their legal size (`Region.sizes`), of that kind or any. */
  z.object({ type: z.literal('release'), speciesId: id.optional(), count: z.number().int().positive(), undersize: z.literal(true).optional() }),
  z.object({ type: z.literal('have'), item: id }),
  /** With `with`, that person aboard (a companion there); with `stay`, so many real minutes there in one visit, with the game open. */
  z.object({ type: z.literal('visit'), locationId: id, with: id.optional(), stay: z.number().int().positive().max(30).optional() }),
  /**
   * Animals seen while the errand runs (decisions entry 196): tapped in the water, or for a named `legend`, a sign of
   * him witnessed. One is enough, unless it asks for a number of `kinds`, or of different `days`. `speciesIds`: which
   * count. `oneVisit`: all in one visit to a place. `noCast`: the same, and a cast starts it over.
   */
  z.object({
    type: z.literal('seen'), speciesIds: z.array(id).min(1).optional(), legend: id.optional(), kinds: z.number().int().min(2).optional(), days: z.number().int().min(2).optional(),
    locationId: id.optional(), zoneId: id.optional(), oneVisit: z.literal(true).optional(), noCast: z.literal(true).optional(),
  }),
  /** Fish landed with a predator that gives warning (`Taker.warnS`) coming up behind them. */
  z.object({ type: z.literal('escaped'), count: z.number().int().positive().default(1), takerId: id.optional(), locationId: id.optional() }),
  /** Lines of a region's blackboard held at once; with `back`, the one its rival has taken back, won again. */
  z.object({ type: z.literal('board'), regionId: id, count: z.number().int().positive().default(1), back: z.literal(true).optional() }),
  /**
   * A question to answer in a talk (decisions entry 196). `tell` is the button that opens the scene, which asks one
   * question. It needs a right answer, unless `any` answer will do. A wrong one costs nothing.
   */
  z.object({ type: z.literal('answer'), tell: z.string().min(3), scene: z.lazy(() => Scene), any: z.literal(true).optional() }),
  /**
   * Questions made from the player's own field guide, each with three answers (decisions entry 196). `words` has a
   * line for each sort of question, with {fish} in it: how long their best was, where they have caught one, what it
   * took. `right` and `wrong` are said to an answer; `wrong` may have {answer}, the one it should have been. Fewer
   * than `toWin` right is a loss, and there is another quiz the next day; `later` is said to anyone asking before then.
   */
  z.object({
    type: z.literal('quiz'), tell: z.string().min(3), questions: z.number().int().min(2).max(10), toWin: z.number().int().positive(),
    open: z.lazy(() => Scene),
    words: z.object({ long: z.array(z.string().min(10)).min(1), where: z.array(z.string().min(10)).min(1), bait: z.array(z.string().min(10)).min(1) }).strict(),
    right: z.array(z.string().min(2)).min(1), wrong: z.array(z.string().min(2)).min(1),
    lost: z.lazy(() => Scene), later: z.string().min(5),
  }),
  /**
   * Specimens given to the museum, in person or preserved where they were caught.
   * With `speciesId`, that kind is in the museum; with `regionId`, that many kinds
   * of its wing are. Both count what was given before the errand.
   */
  z.object({ type: z.literal('donate'), count: z.number().int().positive(), speciesId: id.optional(), regionId: id.optional() }),
  /** Fresh fish sold at a market while the errand runs; with `sameDay`, only fish caught that same local day. */
  z.object({ type: z.literal('sell'), count: z.number().int().positive(), sameDay: z.boolean().optional() }),
  /** Orders filled from a town's board while the errand runs. */
  z.object({ type: z.literal('orders'), count: z.number().int().positive() }),
  /** Fish lost on the line (not missed bites) while the errand runs. */
  z.object({ type: z.literal('lose'), count: z.number().int().positive(), locationId: id.optional(), minCm: z.number().optional() }),
  /** The player has asked another person about a topic. */
  z.object({ type: z.literal('heard'), personId: id, topic: id }),
  /** Fish taken off the line by a predator (`takerId`, or any) while the errand runs; `with` as for `catch`. */
  z.object({ type: z.literal('taken'), count: z.number().int().positive().default(1), takerId: id.optional(), with: id.optional() }),
  /** Every one of these kinds landed within one local day, while the errand runs. */
  z.object({ type: z.literal('slam'), speciesIds: z.array(id).min(2) }),
  /** Water events seen while the errand runs: every sighting counts, not only the first. */
  z.object({ type: z.literal('sight'), count: z.number().int().positive(), kind: z.string().optional(), eventId: id.optional(), locationId: id.optional() }),
  /** Rubbish brought up on the line while the errand runs, in a region or anywhere. */
  z.object({ type: z.literal('junk'), count: z.number().int().positive(), regionId: id.optional() }),
  /** Coins put toward something, paid on handing in. */
  z.object({ type: z.literal('pay'), coins: z.number().int().positive() }),
  /** Made by hand from a recipe while the errand runs, and handed over on reporting. Bought or old ones do not count. */
  z.object({ type: z.literal('craft'), item: id, qty: z.number().int().positive() }),
  /** Lines of the other castaway's list with the player's pencil under them: a fish on it landed, or hooked and lost. */
  z.object({ type: z.literal('list'), count: z.number().int().positive() }),
  /** Zones fished with a fish finder aboard, each counted once: reading the water. */
  z.object({ type: z.literal('scan'), count: z.number().int().positive(), locationId: id.optional() }),
  /** A legend or named fish landed, now or before. */
  z.object({ type: z.literal('legend'), id }),
]);

const Reward = z.object({
  coins: z.number().optional(),
  items: z.array(z.object({ item: id, qty: z.number().int().positive() })).optional(),
  rumours: z.array(id).optional(),
  recipes: z.array(id).optional(),
  flags: z.array(z.string()).optional(),
  /** Legendary clues, as "<legendary id>:<dimension>". */
  clues: z.array(z.string()).optional(),
});

/**
 * One beat of a scene. `say` is spoken: by the scene's person, or by `who` (a
 * person's id, or "me" for the castaway). A spoken beat may carry a rumour or a
 * clue, stamped into the field guide or the legend's checklist as it is said.
 * `think` is the castaway's own thought.
 */
/** Speakers that are not people: the castaway, and somebody not named. */
export const SPEAKERS = ['me', 'stranger'];

/** What is said to an answer: words of the scene's person, or a short run of beats that carry nothing. */
export const Reply = z.union([
  z.string().min(1).transform((say): { say?: string; think?: string; who?: string }[] => [{ say }]),
  z.array(z.object({ say: z.string().min(1).optional(), think: z.string().min(1).optional(), who: z.string().optional() }).strict()
    .refine((b) => !!b.say !== !!b.think, 'a beat is either said or thought').refine((b) => !b.think || !b.who, 'a thought has no speaker')).min(1),
]);

/**
 * A question to the player (decisions entry 196): answers to pick, and what is said to each. An answer is right if it
 * says so, or if the tide at `at` (the speaker's own place, if not given) is going the way it says; within
 * `balance.errands.turnMin` minutes of a high or a low, either way is right, and `turn` is said if it is given.
 * `wrong` is said to a tide answer that is not right. `flag` is set by picking it.
 */
export const Ask = z.object({
  answers: z.array(z.object({
    text: z.string().min(1),
    reply: Reply,
    right: z.literal(true).optional(),
    tide: z.enum(['rising', 'falling']).optional(),
    wrong: Reply.optional(),
    flag: z.string().min(1).optional(),
  }).strict().refine((a) => !(a.right && a.tide), 'an answer is right by itself or by the tide, not both')
    .refine((a) => !!a.tide === !!a.wrong, 'an answer that goes by the tide needs "wrong", what is said when it is not so, and no other does')).min(2).max(4),
  at: id.optional(),
  turn: Reply.optional(),
}).strict();

export const Beat = z.object({
  say: z.string().min(1).optional(),
  think: z.string().min(1).optional(),
  who: z.string().optional(),
  rumour: id.optional(),
  /** "<legend>:<dimension>". */
  clue: z.string().optional(),
  /** What is said is a question, and the player picks an answer to it before the scene goes on. */
  ask: Ask.optional(),
}).refine((b) => !!b.say !== !!b.think, 'a beat is either said or thought')
  .refine((b) => !b.think || (!b.who && !b.rumour && !b.clue && !b.ask), 'a thought has no speaker, rumour, clue or question')
  .refine((b) => !b.ask || b.who !== 'me', 'the castaway answers questions, and asks none of themselves')
  .refine((b) => !(b.rumour && b.clue), 'a beat carries a rumour or a clue, not both');

/** A short run of beats, tapped through. A plain string is a scene of one spoken beat. */
export const Scene = z.union([z.string().min(1).transform((say): Beat[] => [{ say }]), z.array(Beat).min(1)]);

/** Something a person says because of what has happened. Asked "What's new?", they say the highest priority that holds and has not been heard (decisions entry 135). */
export const Remark = z.object({
  id,
  /** Any one group holding is enough; every condition in it must hold. */
  when: z.array(z.array(Cond)).min(1),
  /** Not while any one of these groups holds: a remark the story has moved past. */
  unless: z.array(z.array(Cond)).optional(),
  scene: Scene,
  /** Said once (the default), or again on a later day while it holds. */
  once: z.boolean().default(true),
  priority: z.number().default(0),
});

/** Something the player can ask a person about, once its condition holds. */
export const Topic = z.object({
  id,
  label: z.string(),
  when: z.array(z.array(Cond)).default([[]]),
  scene: Scene,
  /** One short line when asked again. */
  again: z.string().optional(),
  /** Given the first time the scene is heard. Its rumours and clues are said in the scene. */
  reward: Reward.optional(),
});

/**
 * A person's word of the day: their line all day, from the first time the player
 * opens them each local day (decisions entry 135). Templates are filled from the
 * place and the day; a slot that cannot be filled rules its template out.
 * Slots: {moon} (new, thin, half, fat, full),
 * {fish} and {place} (a kind the player has caught, in season here now, and where),
 * {phase} (morning, day, evening, night), and with `count`, each counted run's slot.
 */
export const Daily = z.object({
  /** On the big tides, around the new and the full moon. */
  big: z.array(z.string().min(10)).min(1).optional(),
  /** On the small tides, around the half moons. */
  small: z.array(z.string().min(10)).min(1).optional(),
  /** On a river, by where the water stands this month: used instead of the tides. */
  water: z.object({
    rising: z.array(z.string().min(10)).min(1),
    high: z.array(z.string().min(10)).min(1),
    falling: z.array(z.string().min(10)).min(1),
    low: z.array(z.string().min(10)).min(1),
  }).optional(),
  /**
   * The count (Alaska): read on the days a counted run passed the sonar yesterday, instead of the tides. Each counted
   * run fills its slot ({kings}, {reds}) with yesterday's figure; a template whose slot's run is out is ruled out.
   */
  count: z.array(z.string().min(10)).min(1).optional(),
  /** Said before a rumour not yet heard, on the days he has one. The rumour's own words follow. */
  rumour: z.array(said(10)).min(1),
  /** One day in this many carries a rumour. */
  rumourEvery: z.number().int().min(2).default(3),
}).refine((d) => !!d.water || (!!d.big && !!d.small), { message: 'a daily word needs big and small tide lines, or water lines' });

export const Quest = z.object({
  id,
  personId: id,
  order: z.number().int(),
  title: z.string(),
  offer: Scene,
  goal: QuestGoal,
  progressText: z.string(),
  /**
   * Offered only once this holds (any one group, all of it), when the chain has reached it: for an errand
   * whose offer rests on something done elsewhere in town. Until then the person has nothing to ask.
   */
  when: z.array(z.array(Cond).min(1)).min(1).optional(),
  /** Spoken on handing in. Every rumour and clue the errand gives is said in a beat. */
  done: Scene,
  /** For a fish taken to another person (`deliverFish` with `to`): what is said when it changes hands, by that person unless a beat says who. */
  handover: Scene.optional(),
  reward: Reward,
});

export const Person = z.object({
  id,
  locationId: id,
  name: z.string(),
  role: z.string(),
  glyph: z.string(),
  /** Detail for the portrait prompt only; never shown in the game. */
  visualNotes: z.string().min(10).optional(),
  /** Where the face's centre sits in the portrait, as fractions across and down, when it is not where most are. */
  portraitFocus: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  /** Played the first time the player opens this person. */
  meet: Scene,
  /** One line at the top when there is nothing new to say. */
  idle: z.array(said(1)).min(1),
  /** The line at the top when an errand is ready to hand in. */
  ready: z.string().optional(),
  daily: Daily.optional(),
  remarks: z.array(Remark).default([]),
  topics: z.array(Topic).default([]),
});

/**
 * What a companion can react to while the player fishes (spec section 11.5):
 * arrive, wait, cast:long, bite:missed, land, land:new, land:<grade>,
 * land:<species id>, lost, lost:<snapped|pulled|spooled|cut>, taken,
 * event:<water event kind>, event:<water event id> (said before the kind's
 * line, for an event that needs its own words), legend. A legend's own:
 * legend:<id> as he is hooked, land:<id> as he comes in, lost:<id> as he goes.
 */
export const COMPANION_CUES = /^(arrive|wait|cast:long|bite:missed|land|land:new|land:(small|large|trophy|record)|land:[a-z0-9-]+|lost|lost:[a-z0-9-]+|taken|event:[a-z0-9-]+|legend|legend:[a-z0-9-]+)$/;

/**
 * A person who keeps the player company in a fishing scene, speaking in short
 * bubbles at the bottom that never block a tap. At most one line every forty
 * seconds, and none mid-fight except as it starts or ends.
 */
export const Companion = z.object({
  id,
  personId: id,
  locationId: id,
  /** Only while fishing these zones; all of them when not given. */
  zones: z.array(id).optional(),
  phases: z.array(z.enum(PHASES)).optional(),
  /** Any one group, all holding. None: whenever they are there. */
  when: z.array(z.array(Cond).min(1)).optional(),
  /** Lines by cue: one is picked at random, avoiding the last few said. */
  lines: z.record(z.string().regex(COMPANION_CUES, 'unknown companion cue'), z.array(said(2)).min(1)),
});

/** A written message, delivered as a card the next time the player is in any town, and kept in the log. */
export const Letter = z.object({
  id,
  from: id,
  when: z.array(z.array(Cond)).min(1),
  scene: Scene,
  reward: Reward.optional(),
  /** Days in the post: it arrives this long after its conditions first hold (seen from a town). */
  after: z.number().positive().optional(),
});

/**
 * The two lists (`content/lists.json`, decisions entry 196; there need be no such file). `own` is the castaway's: lines
 * that need not be fish, each written once `written` holds and marked once a `marks` does, the first of them that holds
 * winning. `hand` is the number of someone else's handwriting, for a line they wrote. The other castaway's list is made
 * from the legends (`Legendary.list`); `faintUntil` is when it stops saying there are lines too faint to read.
 */
export const Lists = z.object({
  own: z.object({
    title: z.string().min(3),
    lines: z.array(z.object({
      id,
      text: z.string().min(5),
      hand: z.number().int().min(1).max(5).optional(),
      written: When,
      marks: z.array(z.object({ when: When, text: z.string().min(3) }).strict()).default([]),
    }).strict()).min(1),
  }).strict().optional(),
  faintUntil: When.optional(),
}).strict();

export const Shop = z.object({
  id,
  locationId: id,
  name: z.string(),
  keeper: id.optional(),
  stock: z.array(z.object({
    item: id,
    price: z.number().positive(),
    /** Hidden until this flag is set. */
    requiresFlag: z.string().optional(),
    /** On show once the flag holds, but not for sale until the player owns this item. */
    requiresItem: id.optional(),
    /** On show, but not for sale until this errand is done. */
    requiresQuest: id.optional(),
    /** What the keeper says while `requiresItem` or `requiresQuest` holds the item back. */
    lockedNote: z.string().optional(),
    /** Why this shop charges differently from another shop selling the same item. */
    priceNote: z.string().optional(),
    once: z.boolean().optional(),
  })),
});

/** How far a cruising fish sees the bait at one moment of a cast (decisions entry 131). */
const SightReach = z.object({
  /** Up to this many of the fish's own body lengths… */
  lengths: z.number(),
  /** …and no further than this much of the screen's width… */
  screen: z.number(),
  /** …but never less than this many lengths: a bait landed one to three lengths ahead always works (spec section 4). */
  keepLengths: z.number().default(0),
  /** The chance a fish that sees it comes. */
  chance: z.number(),
});

export const Balance = z.object({
  rarityWeights: z.object({ common: z.number(), uncommon: z.number(), rare: z.number(), epic: z.number() }),
  phases: z.object({ dawnBeforeMin: z.number(), dawnAfterMin: z.number(), duskBeforeMin: z.number(), duskAfterMin: z.number() }),
  bite: z.object({
    waitMinS: z.number(), waitMaxS: z.number(), referenceWeight: z.number(),
    nibblesMin: z.number(), nibblesMax: z.number(),
    hookWindowMinS: z.number(), hookWindowMaxS: z.number(),
    overmatchedBiteMult: z.number(), missKeepBaitChance: z.number(),
    lureStrikePerS: z.number(), darkWindowMult: z.number(),
  }),
  /** Sight casting (spec section 4, decisions entry 131). */
  sight: z.object({
    /** As the bait lands, while it waits, and as a lure comes back. */
    landing: SightReach, waiting: SightReach, retrieve: SightReach,
    /** A fish coming to the bait gives up once it has had the time to swim the gap straight, and this many seconds more… */
    chaseSlackS: z.number(),
    /** …or once the bait is this many of its lengths further off than the closest it came: a lure outpacing it. */
    outpacedLengths: z.number(),
    /** Other bites and a lure's own strikes wait only while a fish is this many seconds from the bait. */
    holdS: z.number(),
  }),
  /** A line let down a hole (`Zone.hole`, decisions entry 153): the cast distance it counts as, for the fight and for how long a lure is worked, and the seconds it takes to go down. */
  hole: z.object({ depth: z.number().gt(0).max(1), dropS: z.number().positive() }),
  power: z.object({
    autoLandRatio: z.number(), pullExp: z.number(),
    /** Only fish this rare or commoner land on their own; anything rarer always fights, if briefly. */
    autoLandRarities: z.array(z.enum(RARITIES)).default(['common']),
  }),
  size: z.object({
    sigmaZ: z.number(), sigmaMin: z.number(), sigmaMax: z.number(),
    /** Bigger hooks and baits find bigger fish: how strongly their sizeShift moves the roll. */
    shiftMult: z.number().default(1),
    /** small, large and trophy are percentiles of the species' sizes; record is a fraction of the largest ever recorded. */
    grades: z.object({ small: z.number(), large: z.number(), trophy: z.number(), record: z.number() }),
  }),
  fight: z.object({
    greenAt: z.number(), yellowAt: z.number(), redAt: z.number(),
    snapS: z.number(), slackAt: z.number(), slackS: z.number(),
    reelSpeed: z.number(), runSpeed: z.number(), tensionRate: z.number(),
    reelBase: z.number(), reelForce: z.number(), idleForce: z.number(),
    drainBase: z.number(), drainTension: z.number(), tiredFloor: z.number(),
    autoLandS: z.number(),
    /**
     * A fresh fish holds its ground, and comes only as it tires: while its energy is above holdFrom the reel
     * gains at (1 - hold) of its speed, rising to full speed as energy falls to holdUntil. So stamina, not the
     * rod, sets how long a fight lasts.
     */
    hold: z.number().min(0).max(1).default(0.95),
    holdFrom: z.number().min(0).max(1).default(0.75),
    holdUntil: z.number().min(0).max(1).default(0.6),
    /** How hard a sliding thumb pulls the fish sideways, and how much that adds to the strain on the line. */
    steer: z.number().default(3),
    steerStrain: z.number().default(0.15),
    /** A fish further toward its cover than this (of the way to the edge) is in it, rubbing the line. */
    coverAt: z.number().default(0.78),
    /** Mean seconds of rubbing before the line parts: a fish in its cover cuts it with a chance of dt / coverS each step. */
    coverS: z.number().default(10),
    /** How hard a fresh fish drifts toward its cover, times the zone's pull. */
    coverDrift: z.number().default(1.4),
  }),
  economy: z.object({
    gradeMult: z.object({ small: z.number(), average: z.number(), large: z.number(), trophy: z.number(), record: z.number() }),
    smokedMult: z.number(), orderMult: z.array(z.number()).length(2), ordersPerDay: z.number(),
    tagPayment: z.number(),
    /**
     * What a fresh fish fetches as it ages (decisions entry 137). Full price for `freshHours` after it is caught,
     * `coolerHours` more while a cooler is carried; after that each `stepHours` takes the next of `stale`, and the
     * last holds for good, so a fish is never worth nothing. Smoked, salted and dried fish keep their price.
     */
    freshness: z.object({
      freshHours: z.number().positive(),
      coolerHours: z.number().min(0),
      stepHours: z.number().positive(),
      stale: z.array(z.number().gt(0).max(1)).min(1),
    }),
  }),
  camp: z.object({ smokeMin: z.number(), rackSlots: z.number(), cleanBones: z.number(), cleanBait: z.number() }),
  /** A town's smokehouse (`Hotspot.cure`, decisions entry 137): how many fish it takes at once, and how long they take. */
  smokehouse: z.object({ slots: z.number().int().positive(), hours: z.number().positive() }),
  bearing: z.object({ speciesNeeded: z.number() }),
  provisions: z.object({ fish: z.number(), species: z.number() }),
  trap: z.object({ catchesPerHour: z.number() }),
  /** Closed seasons: the most days in a row one may keep an errand from being done (checked by the validator, decisions entry 193). */
  closures: z.object({ errandWaitDays: z.number().int().positive() }),
  /** Errands (decisions entry 196). */
  errands: z.object({
    /** Within this many minutes of a high or a low, a question about the tide is right either way. */
    turnMin: z.number().min(0),
    /** The longest gap between two looks at the clock that still counts as staying, in seconds: any longer, and the game was shut. */
    stayGapS: z.number().positive(),
  }),
  /** The blackboard (`Region.blackboard`, decisions entry 196): how many lines held bring the rival back for one, how much longer he makes it, how close a closed season must be for him to leave a kind alone, and the hour morning starts. */
  blackboard: z.object({
    takeBackAt: z.number().int().positive(),
    takeBackCm: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    closingDays: z.number().int().min(0),
    morningHour: z.number().int().min(0).max(12),
  }),
  /** Legends and named fish: one draw for each cast fished in his water (decisions entry 146). */
  legends: z.object({
    /** His chance that cast at his best. A cast with a lure is over far sooner than one with bait, so it is worth less. */
    chance: z.object({ bait: z.number().gt(0).max(1), lure: z.number().gt(0).max(1), named: z.number().gt(0).max(1) }),
    /**
     * Outside his best months, and outside his best time of day, his chance is multiplied by each (improvement spec
     * 12.3, decisions entry 132). Never zero, so neither is ever the only time.
     */
    offSeasonMult: z.number().gt(0).max(1),
    offPhaseMult: z.number().gt(0).max(1),
    /** Off his best tide, where he has one (decisions entry 193). */
    offTideMult: z.number().gt(0).max(1),
    /** Off his best moon, where his moon is only his best (`moonBest`, decisions entry 196). */
    offMoonMult: z.number().gt(0).max(1),
    /** After this many casts without him, each further one adds `climb` to his chance, up to his chance at his best. */
    climbAfter: z.number().int().min(0),
    climb: z.number().gt(0).max(1),
    /** Out of his best time of day the climb is slower, by this much. */
    climbOffPhaseMult: z.number().gt(0).max(1),
    /** The most casts a save is credited with from before they were counted. */
    creditMax: z.number().int().min(0),
  }),
  /** Casts between one lesson and the next, so ideas arrive one at a time. */
  creelLimit: z.number(),
});

export type SourceRef = z.infer<typeof SourceRef>;
export type Species = z.infer<typeof Species>;
export type Occurrence = z.infer<typeof Occurrence>;
export type GatherNode = z.infer<typeof GatherNode>;
export type Hotspot = z.infer<typeof Hotspot>;
export type Zone = z.infer<typeof Zone>;
export type Structure = z.infer<typeof Structure>;
export type Closure = z.infer<typeof Closure>;
export type SizeLimit = z.infer<typeof SizeLimit>;
export type Blackboard = z.infer<typeof Blackboard>;
export type Lists = z.infer<typeof Lists>;
export type Ask = z.infer<typeof Ask>;
export type Reply = z.infer<typeof Reply>;
export type Days = z.infer<typeof Days>;
export type WaterEvent = z.infer<typeof WaterEvent>;
export type Run = z.infer<typeof Run>;
export type Taker = z.infer<typeof Taker>;
export type WorldCond = z.infer<typeof WorldCond>;
export type Sign = z.infer<typeof Sign>;
export type LegendPhase = z.infer<typeof LegendPhase>;
export type LegendStage = (typeof LEGEND_STAGES)[number];
export type LegendTier = (typeof LEGEND_TIERS)[number];
export type ClueDimension = (typeof CLUE_DIMENSIONS)[number];
export type Companion = z.infer<typeof Companion>;
export type Location = z.infer<typeof Location>;
export type Region = z.infer<typeof Region>;
export type Item = z.infer<typeof Item>;
export type Recipe = z.infer<typeof Recipe>;
export type Rumour = z.infer<typeof Rumour>;
export type Page = z.infer<typeof Page>;
export type Lesson = z.infer<typeof Lesson>;
export type Cond = z.infer<typeof Cond>;
export type WhenGroups = z.infer<typeof When>;
export type LessonTrigger = z.infer<typeof LessonTrigger>;
export type Thought = z.infer<typeof Thought>;
export type JunkTable = z.infer<typeof JunkTable>;
export type RigPreset = z.infer<typeof RigPreset>;
export type Legendary = z.infer<typeof Legendary>;
export type Quest = z.infer<typeof Quest>;
export type QuestGoal = z.infer<typeof QuestGoal>;
export type Reward = z.infer<typeof Reward>;
export type Person = z.infer<typeof Person>;
export type Beat = z.infer<typeof Beat>;
export type Scene = z.infer<typeof Scene>;
export type Remark = z.infer<typeof Remark>;
export type Topic = z.infer<typeof Topic>;
export type Daily = z.infer<typeof Daily>;

/** Every template in a daily word, by name: the tides, or the water levels. For checks that read them all. */
export function dailyTemplates(daily: Daily): [string, string[]][] {
  const out: [string, string[]][] = [];
  if (daily.big) out.push(['big', daily.big]);
  if (daily.small) out.push(['small', daily.small]);
  if (daily.count) out.push(['count', daily.count]);
  if (daily.water) for (const [level, list] of Object.entries(daily.water)) out.push([level, list]);
  return out;
}
export type Letter = z.infer<typeof Letter>;
export type Shop = z.infer<typeof Shop>;
export type Balance = z.infer<typeof Balance>;
export type Phase = (typeof PHASES)[number];
export type Method = (typeof METHODS)[number];
export type Rarity = (typeof RARITIES)[number];
export type WaterLevel = (typeof WATER)[number];
