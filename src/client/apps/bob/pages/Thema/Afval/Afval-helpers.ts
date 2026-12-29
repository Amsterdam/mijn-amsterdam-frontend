import type { LatLngBoundsLiteral, LatLngLiteral } from 'leaflet';

import {
  featureToggle as buurtFeatureToggle,
  routeConfig as buurtRouteConfig,
} from '../../../../../components/MyArea/MyArea-thema-config.ts';
import { AFVALCONTAINERS_MAP_LAYER_IDS, links } from './Afval-thema-config.ts';

type ContainersMapOptions = {
  bbox?: LatLngBoundsLiteral;
  center?: LatLngLiteral | null;
  filtersQueryParam?: string;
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

function getExternalContainersUrl({ bbox, center }: ContainersMapOptions) {
  if (bbox) {
    const [[south, west], [north, east]] = bbox;
    return `${links.AFVALCONTAINERS_KAART}#${south}/${west}/${north}/${east}/brt`;
  }

  if (center) {
    const { lat, lng } = center;
    return `${links.AFVALCONTAINERS_KAART}#16/${lat}/${lng}/brt/${AFVALCONTAINERS_MAP_LAYER_IDS}///${lat},${lng}`;
  }

  return links.AFVALCONTAINERS_KAART;
}
