import type { ReactNode } from 'react';

import { Navigate, useLocation, useSearchParams } from 'react-router';

import { NotFound } from '../../NotFound/NotFound.tsx';
import {
  AFIS_VESTIGING_NEXT_PARAM,
  getAfisPathWithinThema,
  getAfisVestigingPath,
  sanitizeAfisNextPath,
  themaConfig,
} from './Afis-thema-config.ts';
import { AfisVestigingSelection } from './AfisVestigingSelection.tsx';
import { useAfisVestigingContext } from './useAfisVestiging.hook.tsx';

/**
 * Resolves legacy deep links, selection and invalid vestigingen for both AFIS URL families.
 */
export function AfisRouteBoundary({ children }: { children: ReactNode }) {
  const { AFIS, vestigingen, vestigingParam, isVestigingNotFound } =
    useAfisVestigingContext();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (isVestigingNotFound) {
    return <NotFound />;
  }

  if (vestigingen.length && !vestigingParam) {
    const pathWithinThema = getAfisPathWithinThema(location.pathname);
    const isOverview = pathWithinThema === '' || pathWithinThema === '/';
    if (!isOverview) {
      const next = `${pathWithinThema ?? ''}${location.search}`;
      return (
        <Navigate
          replace
          to={`${themaConfig.route.path}?${new URLSearchParams({ [AFIS_VESTIGING_NEXT_PARAM]: next })}`}
        />
      );
    }

    if (AFIS.status === 'OK') {
      const next = sanitizeAfisNextPath(
        searchParams.get(AFIS_VESTIGING_NEXT_PARAM)
      );
      if (vestigingen.length === 1) {
        return (
          <Navigate
            replace
            to={getAfisVestigingPath(
              `${themaConfig.route.path}${next ?? ''}`,
              vestigingen[0].id
            )}
          />
        );
      }
      return <AfisVestigingSelection next={next} />;
    }
  }

  return children;
}
