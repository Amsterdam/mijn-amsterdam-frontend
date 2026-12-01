import type {
  LeveringsVormTransformed,
  ZorgnedAanvraagTransformed,
} from '../zorgned/zorgned-types.ts';

export const MA_ACTIE_VALUES = [
  'reparatieverzoek',
  'pgb-reparatieverzoek',
  'stopzetten',
  'stopzetten-tijdelijk',
  'stopzetten-niet-via-formulier',
] as const;

export const MA_CATEGORIE_VALUES = [
  '',
  'A-LLV',
  'B-WMO',
  'C-01',
  'C-02',
  'C-03',
  'D-01',
  'D-02',
  'D-03',
  'D-04',
  'D-05',
  'D-06',
  'D-08',
  'E-01',
  'Vraag bij klant',
] as const;

export type maActie = (typeof MA_ACTIE_VALUES)[number];

export type JzdVoorzieningActiesConfig = {
  productIdentificatie: string;
  voorzieningsoortCode: string;
  leveringsVorm: LeveringsVormTransformed;
  maActies: maActie[];
  maCategorie: string;
};

export type WithMaApiProps<T> = {
  maCategorie: string[];
  maActies: maActie[];
  maProductgroep: string;
  maActieUrls:
    | Record<string, string>
    | Record<string, (voorziening: T) => string>;
};

export type VoorzieningActiePropsFrontend = {
  maActieUrls: Record<string, string>;
  maActies: maActie[];
  leverancier: string | null;
  maCategorie: string[];
};

export type WithMaApiPropsAssignments<T> = {
  [Key in keyof WithMaApiProps<T>]:
    | WithMaApiProps<T>[Key]
    | MaApiPropAssignFN<T, Key, WithMaApiProps<T>[Key]>;
};
export type ZorgnedAanvraagTransformedWithMaApiProps =
  ZorgnedAanvraagTransformed &
    Partial<WithMaApiProps<ZorgnedAanvraagTransformed>>;

export type MaApiPropAssignFN<T, K, V> = (voorziening: T, key: K) => V;
export type MaApiPropMatchFN<T> = (voorziening: T) => boolean;
export type VoorzieningKey<T> = Exclude<keyof T, 'link' | 'documenten'>;
export type VoorzieningValue<T> = T[VoorzieningKey<T>];

/**
 * The MatchConfig MUST return true for all defined keys when using include.every or exclude.every.
 * The MatchConfig MUST return true for at least one defined key when using include.some or exclude.some.
 */
export type MatchConfig<T> = Partial<
  Record<
    VoorzieningKey<T>,
    VoorzieningValue<T> | VoorzieningValue<T>[] | MaApiPropMatchFN<T>
  >
>;

export type JzdApiConfig<T extends object = ZorgnedAanvraagTransformed> = {
  assign: Prettify<Partial<WithMaApiPropsAssignments<T>>>;
  // Includes if every match config returns true. e.g. assert(foo === 'bar' && baz === 'qux')
  'include.every'?: MatchConfig<T>;
  // Includes if some match config returns true. e.g. assert(foo === 'bar' || baz === 'qux')
  'include.some'?: MatchConfig<T>;
  // Excludes if every match config returns true. e.g. assert(foo === 'bar' && baz === 'qux')
  'exclude.every'?: MatchConfig<T>;
  // Excludes if some match config returns true. e.g. assert(foo === 'bar' || baz === 'qux')
  'exclude.some'?: MatchConfig<T>;
};
