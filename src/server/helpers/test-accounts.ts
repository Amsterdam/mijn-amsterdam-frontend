import { capitalizeFirstLetter } from '../../universal/helpers/text.ts';
import { uniqueArray } from '../../universal/helpers/utils.ts';
import type { AuthProfile } from '../auth/auth-types.ts';
import { getFromEnv, getValueMapFromEnv } from './env.ts';

export type TestUserData<TAccount = TestUserAccount> = {
  tableHeaders: TableHeader[];
  accounts: TAccount[];
  lastUpdatedAt?: string;
};
type TableHeader = {
  displayName: string;
  // Maps to a property of TestUserAccount, e.q. key: 'foo'; { ->  foo: 'data' }.
  key: string;
};

export type TestUserAccount = {
  username: string;
  profileId: string;
  brpBsn: string;
  mokum: string;
  hasChildren: string;
  partnerName: string;
  isOlderThan18: string;
  hasParents: string;
  hasVertrokkenOnbekendWaarheen: string;
  isAdresInOnderzoek: string;
} & OptionalTestUserAccountProperties;

export type OptionalTestUserAccountProperties = Record<
  string,
  string | boolean
>;

export type TestUsers = Record<string, AuthProfile['id']>;
type TestAccountEnvKey = 'MA_TEST_ACCOUNTS' | 'MA_TEST_ACCOUNTS_EH';

export async function fetchTestAccountOverviewFile(
  envKey: `${TestAccountEnvKey}_OVERVIEW_URL`
): Promise<TestUserData> {
  let url = getFromEnv(envKey, true, true);

  if (!url) {
    throw new Error(`${envKey} is not set in the environment variables.`);
  }

  try {
    url = new URL(url).toString();
  } catch (error) {
    throw new Error(`${envKey} is not a valid URL: ${url}. Error: ${error}`);
  }

  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(
      `Failed to fetch ${envKey} (${res.status} ${res.statusText}) from ${url}`
    );
  }

  return (await res.json()) as TestUserData;
}

export function getTestAccountsBaseFromEnv(
  envKey: TestAccountEnvKey
): TestUserData {
  const envMap = getValueMapFromEnv(envKey);
  const profileType = envKey === 'MA_TEST_ACCOUNTS' ? 'private' : 'commercial';
  return getTestAccountsBaseFromEnvMap(envMap, profileType);
}

export function getTestAccountsBaseFromEnvMap(
  envMap: Map<string, string>,
  profileType: AuthProfile['profileType']
): TestUserData {
  const testAccountsFromEnv = Array.from(envMap.entries());

  const accounts = testAccountsFromEnv.map(([username, profileId]) => {
    return {
      username,
      profileId,
    } as TestUserAccount;
  });

  return {
    tableHeaders: [
      { displayName: 'Gebruikersnaam', key: 'username' },
      {
        displayName: profileType === 'private' ? 'BSN' : 'KVK',
        key: 'profileId',
      },
    ],
    accounts,
  };
}

export function mergeWithDynamicTableHeaders<
  TAccount extends Pick<TestUserAccount, 'username' | 'profileId'>,
>(accountData: TestUserData<TAccount>): TestUserData['tableHeaders'] {
  const tableHeaders = accountData.tableHeaders;
  const accounts = accountData.accounts;

  // Dynamically add any extra properties that are present in the accounts to the tableHeaders.
  tableHeaders.push(
    // Get all the properties
    ...uniqueArray(accounts.flatMap((account) => Object.keys(account)))
      // Filter out any properties that are already in the tableHeaders
      .filter((key) => !tableHeaders.some((header) => header.key === key))
      .map((key) => ({
        key,
        displayName: capitalizeFirstLetter(key),
      }))
  );

  return tableHeaders;
}
