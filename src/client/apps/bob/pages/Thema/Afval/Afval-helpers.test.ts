import type { LatLngBoundsLiteral } from 'leaflet';
import { afterEach, describe, expect, it } from 'vitest';

import type { AfvalFractionCode } from '../../../../../../server/services/afval/afval.types.ts';
import { featureToggle } from '../../../../../components/MyArea/MyArea-thema-config.ts';
import { getContainersMapUrl } from './Afval-helpers.ts';
import { AFVALCONTAINERS_MAP_LAYERS } from './Afval-thema-config.ts';

const BBOX: LatLngBoundsLiteral = [
  [52.3178, 4.9616],
  [52.3301, 4.9891],
];

describe('getContainersMapUrl', () => {
  const originalActive = featureToggle.active;

  function setBuurtActive(active: boolean) {
    Object.assign(featureToggle, { active });
  }

  afterEach(() => setBuurtActive(originalActive));

  it('links to Mijn Buurt when it is enabled', () => {
    setBuurtActive(true);

    expect(getContainersMapUrl({ bbox: BBOX })).toBe(
      '/buurt?datasetIds=["afvalcontainers"]&bbox=[[52.3178,4.9616],[52.3301,4.9891]]'
    );
  });

  it('links to the city map when Mijn Buurt is disabled', () => {
    setBuurtActive(false);

    expect(getContainersMapUrl({ bbox: BBOX })).toBe(
      'https://kaart.amsterdam.nl/afvalcontainers#52.3178/4.9616/52.3301/4.9891/brt'
    );
  });

  it('opens the city map around an address', () => {
    setBuurtActive(false);

    expect(
      getContainersMapUrl({ center: { lat: 52.37322, lng: 4.8926 } })
    ).toBe(
      'https://kaart.amsterdam.nl/afvalcontainers#16/52.37322/4.8926/brt/12491,12492,12493,12495,13698,12497,12496///52.37322,4.8926'
    );
  });

  it('opens the whole city map without a location', () => {
    setBuurtActive(false);

    expect(getContainersMapUrl()).toBe(
      'https://kaart.amsterdam.nl/afvalcontainers'
    );
  });

  it.each(
    Object.entries(AFVALCONTAINERS_MAP_LAYERS) as Array<
      [AfvalFractionCode, string]
    >
  )('shows only the %s containers on the city map', (fractionCode, ids) => {
    setBuurtActive(false);

    expect(
      getContainersMapUrl({
        center: { lat: 52.37322, lng: 4.8926 },
        fractionCode,
      })
    ).toBe(
      `https://kaart.amsterdam.nl/afvalcontainers#16/52.37322/4.8926/brt/${ids}///52.37322,4.8926`
    );
  });

  it('keeps the fraction filter without a location', () => {
    setBuurtActive(false);

    expect(getContainersMapUrl({ fractionCode: 'Glas' })).toBe(
      'https://kaart.amsterdam.nl/afvalcontainers#12/52.3676842478192/4.90022569871861/brt/12492//'
    );
  });
});
