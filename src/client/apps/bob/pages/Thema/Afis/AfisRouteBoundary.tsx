import type { ReactNode } from 'react';

import {
  matchPath,
  Navigate,
  useLocation,
  useSearchParams,
} from 'react-router';

import { NotFound } from '../../NotFound/NotFound.tsx';
import {
  AFIS_VESTIGING_NEXT_PARAM,
  afisVestigingRoutePatterns,
  getAfisPathWithinThema,
  getAfisVestigingPath,
  sanitizeAfisNextPath,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisVestigingSelection } from './AfisVestigingSelection.tsx';
import { useAfisVestigingenData } from './useAfisVestiging.hook.tsx';

/**
 * Resolves legacy deep links, selection and invalid vestigingen for both AFIS URL families.
 */
export function AfisRouteBoundary({ children }: { children: ReactNode }) {
  const {
    AFIS,
    vestigingen,
    vestigingParam,
    isVestigingNotFound,
    hasMultipleDebiteurnummers,
    overviewPath,
  } = useAfisVestigingenData();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (isVestigingNotFound) {
    return <NotFound />;
  }

  const isWithinBetaalVoorkeuren = !!matchPath(
    { path: afisVestigingRoutePatterns.betaalVoorkeuren, end: false },
    location.pathname
  );

  if (hasMultipleDebiteurnummers && isWithinBetaalVoorkeuren) {
    return <Navigate replace to={overviewPath} />;
  }

  if (!vestigingen.length || vestigingParam) {
    return children;
  }

  const pathWithinThema = getAfisPathWithinThema(location.pathname);
  const isOverview = pathWithinThema === '' || pathWithinThema === '/';

  if (!isOverview) {
    const destination = `${pathWithinThema ?? ''}${location.search}`;
    const selectionParams = new URLSearchParams({
      [AFIS_VESTIGING_NEXT_PARAM]: destination,
    });
    return (
      <Navigate replace to={`${themaConfig.route.path}?${selectionParams}`} />
    );
  }

  if (AFIS.status !== 'OK') {
    return children;
  }

  const next = sanitizeAfisNextPath(
    searchParams.get(AFIS_VESTIGING_NEXT_PARAM)
  );

  if (vestigingen.length === 1) {
    const destination = getAfisVestigingPath(
      `${themaConfig.route.path}${next ?? ''}`,
      vestigingen[0].id
    );
    return <Navigate replace to={destination} />;
  }

  return <AfisVestigingSelection next={next} />;
}
