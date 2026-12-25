/**
 * The twelve animals of the trial's pools (decisions entry 145), each with one true line. They are looked at and never
 * taken. All live in shallow reef water in Queensland, and `from` says where that and the line come from; the pages
 * marked "summary" were read only as a search engine's summary, since they refuse automated reading.
 */
import type { PoolAnimal } from '../../sim/pools';

export const POOL_IDS = ['sand', 'coral', 'deep', 'outer'] as const;
export type PoolId = (typeof POOL_IDS)[number];
export const POOL_NAME: Record<PoolId, string> = { sand: 'Sand pool', coral: 'Coral pool', deep: 'Deep pool', outer: 'Outer pool' };

export interface Animal extends PoolAnimal<PoolId> {
  name: string;
  line: string;
  from: string[];
  /** Seconds of stillness before it comes out. */
  after: number;
  /** A shy one goes back in whenever you move along the pool. A bold one hides only when you arrive. */
  shy: boolean;
  /**
   * How it hides. `stays`: it can't, and is always in sight. `shuts`: closes up where it sits. `ledge`: in under a rock.
   * `burrow`: down a hole. `sand`: under the sand. `swims`: off behind a rock.
   */
  hides: 'stays' | 'shuts' | 'ledge' | 'burrow' | 'sand' | 'swims';
  /** It looks like the bottom, and the player has to look twice. */
  hidden?: boolean;
  /** Length across the screen, and height over length. */
  size: number;
  tall: number;
}

const ANY = { day: 1, night: 1 };
const BY_DAY = { day: 1, night: 0.15 };
const BY_NIGHT = { day: 0.15, night: 1 };

export const ANIMALS: readonly Animal[] = [
  {
    id: 'lollyfish', name: 'Lollyfish', home: 'sand', ...ANY, chance: 1, after: 0, shy: false, hides: 'stays', size: 0.38, tall: 0.34,
    line: 'A sea cucumber. It wears a coat of sand, so it looks like more of the bottom.',
    from: ['https://en.wikipedia.org/wiki/Holothuria_atra', 'https://www.sealifebase.se/summary/Holothuria-atra.html'],
  },
  {
    id: 'triggerfish', name: 'Picasso triggerfish', home: 'sand', ...BY_DAY, chance: 1, after: 1.6, shy: false, hides: 'swims', size: 0.32, tall: 0.5,
    line: 'It sleeps lying on its side, and makes a whirring noise when it is alarmed.',
    from: ['https://www.fishbase.se/summary/Rhinecanthus-aculeatus.html'],
  },
  {
    id: 'cone', name: 'Textile cone', home: 'sand', ...BY_NIGHT, chance: 1, after: 4, shy: true, hides: 'sand', size: 0.27, tall: 0.5,
    line: 'A snail that lies under the sand all day and hunts at night, with a venomous dart like a tiny harpoon.',
    from: ['https://en.wikipedia.org/wiki/Conus_textile', 'https://www.sealifebase.se/summary/Conus-textile.html'],
  },
  {
    id: 'clam', name: 'Small giant clam', home: 'coral', ...BY_DAY, chance: 1, after: 1.8, shy: false, hides: 'shuts', size: 0.34, tall: 0.6,
    line: 'It has rows of tiny eyes along its edge, and pulls itself shut when something passes over.',
    from: ['https://www.sealifebase.se/summary/Tridacna-maxima.html', 'https://en.wikipedia.org/wiki/Maxima_clam', 'https://www.mdpi.com/2079-7737/15/4/363 (summary)', 'Stasek 1966, https://archive.org/download/occasionalpapers58cali (summary)'],
  },
  {
    id: 'hermit', name: 'White-spotted hermit crab', home: 'coral', ...ANY, chance: 1, after: 2.2, shy: false, hides: 'shuts', size: 0.34, tall: 0.62,
    line: 'It lives in a shell some snail left behind, and will squabble with other crabs over a good one.',
    from: ['https://www.sealifebase.se/summary/Dardanus-megistos.html', 'https://biodiversity.org.au/afd/taxa/Cancer_megistos (summary)', 'https://museum.wa.gov.au/online-collections/node/76267 (summary)'],
  },
  {
    id: 'brittle', name: 'Brittle star', home: 'coral', ...ANY, chance: 1, after: 2.8, shy: true, hides: 'ledge', size: 0.5, tall: 0.55,
    line: 'It hides while the sea is in. As the water drops it reaches its arms out and sweeps up food.',
    from: ['https://en.wikipedia.org/wiki/Ophiocoma_scolopendrina', 'https://www.sealifebase.se/summary/Ophiocoma-scolopendrina.html', 'https://biodiversity.org.au/afd/taxa/Ophiocoma_molaris (summary)'],
  },
  {
    id: 'octopus', name: 'Day octopus', home: 'deep', ...BY_DAY, chance: 0.9, after: 5.2, shy: true, hides: 'ledge', size: 0.46, tall: 0.6,
    line: 'It hunts by day, and changes its colour and pattern to match whatever is under it.',
    from: ['https://en.wikipedia.org/wiki/Octopus_cyanea', 'https://www.sealifebase.se/summary/Octopus-cyanea.html', 'https://australian.museum/learn/news/blog/news-from-lirs-octopus-pair-at-lizard-island/ (summary)'],
  },
  {
    id: 'epaulette', name: 'Epaulette shark', home: 'deep', ...BY_NIGHT, chance: 1, after: 3.2, shy: true, hides: 'ledge', size: 0.66, tall: 0.3,
    line: 'It walks on its fins, and can last the night in a pool with hardly any air left in the water.',
    from: ['https://en.wikipedia.org/wiki/Epaulette_shark', 'https://australian.museum/learn/animals/fishes/epaulette-shark-hemiscyllium-ocellatum/'],
  },
  {
    id: 'stonefish', name: 'Reef stonefish', home: 'deep', ...ANY, chance: 0.6, after: 0, shy: false, hides: 'stays', hidden: true, size: 0.36, tall: 0.55,
    line: 'The most venomous fish there is. It lies as still as a rock until something swims past its mouth.',
    from: ['https://www.fishbase.se/summary/Synanceia-verrucosa.html', 'https://australian.museum/learn/animals/fishes/reef-stonefish-synanceia-verrucosa-bloch-schneider-1801/'],
  },
  {
    id: 'star', name: 'Blue sea star', home: 'outer', ...ANY, chance: 1, after: 0, shy: false, hides: 'stays', size: 0.36, tall: 0.8,
    line: 'It crawls along at about eight centimetres a minute.',
    from: ['https://en.wikipedia.org/wiki/Linckia_laevigata', 'https://www.sealifebase.se/summary/Linckia-laevigata.html', 'https://www.surg.org.au/species/linckia-laevigata-linnaeus-1758/ (summary)'],
  },
  {
    id: 'mantis', name: 'Peacock mantis shrimp', home: 'outer', ...BY_DAY, chance: 0.9, after: 4.6, shy: true, hides: 'burrow', size: 0.4, tall: 0.45,
    line: 'It hits its prey with the fastest punch ever recorded in an animal.',
    from: ['https://en.wikipedia.org/wiki/Odontodactylus_scyllarus', 'https://www.sealifebase.se/summary/Odontodactylus-scyllarus.html', 'https://collections.qm.qld.gov.au/topics/240/peacock-mantis-shrimp (summary)'],
  },
  {
    id: 'moray', name: 'Starry moray', home: 'outer', ...BY_NIGHT, chance: 1, after: 3.6, shy: true, hides: 'ledge', size: 0.58, tall: 0.4,
    line: 'It hunts crabs after dark, and has been seen leaving the water to eat one.',
    from: ['https://www.fishbase.se/summary/Echidna-nebulosa.html', 'https://en.wikipedia.org/wiki/Snowflake_moray', 'https://fishesofaustralia.net.au/home/species/3089 (summary)', 'https://aquarium.org/animals/snowflake-moray/ (summary)'],
  },
];

export const animal = (id: string): Animal => ANIMALS.find((a) => a.id === id)!;

/** Where and when it is likeliest, for its blank in the notebook. */
export function likeliest(a: Animal): string {
  return `${POOL_NAME[a.home]}${a.day === a.night ? '' : a.day > a.night ? ', by day' : ', after dark'}`;
}
