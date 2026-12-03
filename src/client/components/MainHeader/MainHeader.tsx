import React from 'react';

import { Icon, PageHeader } from '@amsterdam/design-system-react';
import { CloseIcon, SearchIcon } from '@amsterdam/design-system-react-icons';
import classNames from 'classnames';
import { useLocation, useNavigate } from 'react-router';

import { IS_PRODUCTION } from '../../../universal/config/env.ts';
import { LOGOUT_URL } from '../../apps/bob/config/api.ts';
import { DashboardRoute } from '../../apps/bob/pages/Dashboard/Dashboard-routes.ts';
import { SearchPageRoute } from '../../apps/bob/pages/Search/Search-routes.ts';
import { themaConfig } from '../../apps/bob/pages/Thema/Profile/Profile-thema-config.ts';
import { useSmallScreen } from '../../hooks/media.hook.ts';
import { useProfileTypeValue } from '../../hooks/useProfileType.ts';
import { MainMenu } from '../MainMenu/MainMenu.tsx';
import { MaLink, MaRouterLink } from '../MaLink/MaLink.tsx';
import { Search } from '../Search/Search.tsx';
import {
  useDisplayLiveSearch,
  useSearchOnPage,
  useSearchStore,
} from '../Search/useSearch.tsx';
import { TestDataToggle } from '../TestDataList/TestDataToggle.tsx';
import { EnvLabel } from './EnvLabel.tsx';
import styles from './MainHeader.module.scss';
import { useMainHeaderControl } from './useMainHeaderControl.hook.ts';

export const AmsMainMenuClassname = 'ma-main-header';

type MainHeaderSecondaryLinksProps = {
  linkClassName: string;
  wrapInListElement: boolean;
};

type ProfileData = {
  displayName: string;
  title: string;
  path: string;
};

export function MainHeaderSecondaryLinks({
  linkClassName,
  wrapInListElement = false,
}: MainHeaderSecondaryLinksProps) {
  const Wrap = wrapInListElement ? 'li' : React.Fragment;
  const profileType = useProfileTypeValue();

  const profileData: ProfileData =
    profileType === 'private'
      ? {
          displayName: themaConfig.BRP.title,
          title: 'Ga naar persoonlijke gegevens',
          path: themaConfig.BRP.route.path,
        }
      : {
          displayName: themaConfig.KVK.title,
          title: 'Ga naar zakelijke gegevens',
          path: themaConfig.KVK.route.path,
        };

  return (
    <>
      <Wrap>
        <MaRouterLink
          maVariant="noUnderline"
          href={profileData.path}
          className={linkClassName}
          title={profileData.title}
        >
          <span className={styles.ProfileNameInner}>
            {profileData.displayName}
          </span>
        </MaRouterLink>
      </Wrap>
      <Wrap>
        <MaLink
          maVariant="noUnderline"
          href={LOGOUT_URL}
          className={linkClassName}
          rel="noopener noreferrer"
        >
          Uitloggen
        </MaLink>
      </Wrap>
    </>
  );
}

function MainHeaderLinks() {
  const { isSearchActive, setSearchActive } = useSearchStore();
  const isDisplayLiveSearch = useDisplayLiveSearch();
  const isPhoneScreen = useSmallScreen();
  const label = isSearchActive ? 'Zoeken sluiten' : 'Zoeken';
  return (
    <>
      {!isPhoneScreen && (
        <MainHeaderSecondaryLinks
          wrapInListElement
          linkClassName={`ams-button ams-button--tertiary ${styles.MainHeaderSecondaryLink}`}
        />
      )}
      {isDisplayLiveSearch && (
        <li>
          <MaLink
            maVariant="noUnderline"
            className={classNames(
              'ams-button',
              'ams-button--tertiary',
              styles.MainHeaderSecondaryLink,
              isSearchActive && styles.SearchButtonActive
            )}
            onClick={(e) => {
              e.preventDefault();
              setSearchActive(!isSearchActive);
            }}
            href={SearchPageRoute.route}
          >
            {!isPhoneScreen ? label : ''}
            <Icon svg={isSearchActive ? CloseIcon : SearchIcon} />
          </MaLink>
        </li>
      )}
    </>
  );
}

function MainHeaderSearch() {
  const { isSearchActive, setSearchActive, isDisplayLiveSearch } =
    useSearchOnPage();

  return (
    isDisplayLiveSearch &&
    isSearchActive && (
      <div className={styles.SearchBarWrap}>
        <Search
          onFinish={() => setSearchActive(false)}
          className={styles.SearchBar}
          inPage={true}
        />
      </div>
    )
  );
}

type MainHeaderMenuOverlayProps = {
  isMainMenuOpen: boolean;
  headerHeight: number;
  closeMenuAndSearch: () => void;
};

function MainHeaderMenuOverlay({
  isMainMenuOpen,
  headerHeight,
  closeMenuAndSearch,
}: MainHeaderMenuOverlayProps) {
  return (
    isMainMenuOpen &&
    headerHeight !== 0 && (
      <div
        onClick={closeMenuAndSearch}
        style={{ top: headerHeight }}
        className={styles.MainMenuOverlay}
      />
    )
  );
}

export interface MainHeaderProps {
  isAuthenticated?: boolean;
}

export function MainHeader({ isAuthenticated = false }: MainHeaderProps) {
  const {
    ref,
    isMainMenuOpen,
    isSearchActive,
    closeMenuAndSearch,
    headerHeight,
  } = useMainHeaderControl();
  const navigate = useNavigate();
  const location = useLocation();
  const isPhoneScreen = useSmallScreen();
  return (
    <>
      <PageHeader
        ref={ref}
        className={AmsMainMenuClassname}
        logoLink={DashboardRoute.route}
        logoAccessibleName="Logo van de gemeente Amsterdam"
        logoLinkTitle="Ga naar de homepage van Mijn Amsterdam"
        logoLinkComponent={function LogoLinkComponent({ children, ...props }) {
          return (
            <div className={styles.Branding}>
              <a
                {...props}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  navigate(DashboardRoute.route);
                  if (
                    (isSearchActive || isMainMenuOpen) &&
                    location.pathname === DashboardRoute.route
                  ) {
                    closeMenuAndSearch();
                  }
                }}
              >
                {children}
              </a>
              {!IS_PRODUCTION && (
                <div
                  className={styles.EnvironmentTools}
                  role="group"
                  aria-label="Testomgeving"
                >
                  <EnvLabel showProfileName={isAuthenticated} />
                  {isAuthenticated && !isPhoneScreen && (
                    <TestDataToggle className={styles.TestDataToggle} />
                  )}
                </div>
              )}
            </div>
          );
        }}
        brandName="Mijn Amsterdam"
        menuItems={isAuthenticated && <MainHeaderLinks />}
        menuButtonText="Menu"
      >
        {isAuthenticated && <MainMenu />}
      </PageHeader>
      <MainHeaderMenuOverlay
        isMainMenuOpen={isMainMenuOpen}
        closeMenuAndSearch={closeMenuAndSearch}
        headerHeight={headerHeight}
      />
      {isAuthenticated && <MainHeaderSearch />}
    </>
  );
}
