import type { LatLngBoundsLiteral } from 'leaflet';
import { afterEach, describe, expect, it } from 'vitest';

import { featureToggle } from '../../../../../components/MyArea/MyArea-thema-config.ts';
import { getContainersMapUrl } from './Afval-helpers.ts';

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
});
