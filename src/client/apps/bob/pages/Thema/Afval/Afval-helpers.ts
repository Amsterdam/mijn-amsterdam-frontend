import type { LatLngBoundsLiteral, LatLngLiteral } from 'leaflet';

import type { AfvalFractionCode } from '../../../../../../server/services/afval/afval.types.ts';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
} from '../../../../../../universal/config/myarea-datasets.ts';
import {
  featureToggle as buurtFeatureToggle,
  routeConfig as buurtRouteConfig,
} from '../../../../../components/MyArea/MyArea-thema-config.ts';
import {
  AFVALCONTAINERS_MAP_LAYER_IDS,
  AFVALCONTAINERS_MAP_LAYERS,
  links,
} from './Afval-thema-config.ts';

type ContainersMapOptions = {
  bbox?: LatLngBoundsLiteral;
  center?: LatLngLiteral | null;
  filtersQueryParam?: string;
  fractionCode?: AfvalFractionCode;
};

export function getContainersMapUrl(options: ContainersMapOptions = {}) {
  return buurtFeatureToggle.active
    ? getBuurtContainersUrl(options)
    : getExternalContainersUrl(options);
}

function getBuurtContainersUrl({
  bbox,
  filtersQueryParam,
}: ContainersMapOptions) {
  const params = ['datasetIds=["afvalcontainers"]'];

  if (!bbox) {
    params.push('zoom=14');
  }
  if (filtersQueryParam) {
    params.push(`filters=${filtersQueryParam}`);
  }
  if (bbox) {
    params.push(`bbox=[[${bbox[0]}],[${bbox[1]}]]`);
  }

  return `${buurtRouteConfig.themaPage.path}?${params.join('&')}`;
}

function getExternalContainersUrl({
  bbox,
  center,
  fractionCode,
}: ContainersMapOptions) {
  if (bbox) {
    const [[south, west], [north, east]] = bbox;
    return `${links.AFVALCONTAINERS_KAART}#${south}/${west}/${north}/${east}/brt`;
  }

  const fractionLayerIds =
    fractionCode && AFVALCONTAINERS_MAP_LAYERS[fractionCode];
  const layerIds = fractionLayerIds ?? AFVALCONTAINERS_MAP_LAYER_IDS;

  if (center) {
    const { lat, lng } = center;
    return `${links.AFVALCONTAINERS_KAART}#16/${lat}/${lng}/brt/${layerIds}///${lat},${lng}`;
  }

  if (fractionLayerIds) {
    return `${links.AFVALCONTAINERS_KAART}#12/${DEFAULT_LAT}/${DEFAULT_LNG}/brt/${layerIds}//`;
  }

  return links.AFVALCONTAINERS_KAART;
}
