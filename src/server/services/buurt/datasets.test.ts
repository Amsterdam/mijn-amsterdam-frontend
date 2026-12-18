import nock from 'nock';

import type { DatasetConfig } from './datasets.ts';
import {
  datasetEndpoints,
  fetchMeldingenBuurt,
  transformMeldingenBuurtResponse,
} from './datasets.ts';

describe('Custom dataset tranformations', () => {
  test('fetchMeldingenBuurt:success', async () => {
    const baseUrl =
      'https://api.meldingen.amsterdam.nl/signals/v1/public/signals';
    const api = nock(baseUrl);
    const url = new URL(
      `${baseUrl}/geography?bbox=4.705770%2C52.256977%2C5.106206%2C52.467268&geopage=1`
    );
    const urlPage1 = url.toString();

    url.searchParams.set('geopage', '2');
    const urlPage2 = url.toString();

    url.searchParams.set('geopage', '3');
    const urlPage3 = url.toString();

    for (const url of [urlPage1, urlPage2, urlPage3]) {
      const page = parseInt(url.slice(-1), 10);
      const path = url.replace(baseUrl, '');

      api.get(path).reply(
        200,
        {
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [4.70881306808498, 52.2612733394801],
              },
              properties: {
                category: {
                  name: 'Feature ' + page,
                  slug: 'feature-' + page,
                  parent: {
                    name: 'AllFeatures',
                    slug: 'all-features',
                  },
                },
                created_at: `2023-09-1${page}T07:33:24.695448+00:00`,
              },
            },
          ],
        },
        page !== 3
          ? {
              link: `<${baseUrl}/geography?bbox=4.705770%2C52.256977%2C5.106206%2C52.467268&geopage=${
                page + 1
              }>; rel="next"`,
            }
          : undefined
      );
    }

    const datasetConfig = {
      idKeyList: 'ma_melding_id',
    } as DatasetConfig;

    const response = await fetchMeldingenBuurt({
      url: urlPage1,
      transformResponse: (responseData, headers) => {
        return transformMeldingenBuurtResponse(
          'mock-dataset',
          datasetConfig,
          responseData,
          headers
        );
      },
    });

    expect(response.content?.length).toBe(3);
    expect(response.content?.[0].properties.id).toBe(
      'feature-1-202309110733246954480000'
    );
    expect(response.content?.[1].properties.id).toBe(
      'feature-2-202309120733246954480000'
    );
    expect(response.content?.[2].properties.id).toBe(
      'feature-3-202309130733246954480000'
    );
  });

  test('fetchMeldingenBuurt:partial-error', async () => {
    const baseUrl = 'https://api.meldingen.amsterdam.nl';
    const api = nock(baseUrl);

    api.get('/signals/v1/public/signals/geography').reply(
      200,
      {
        features: [],
      },
      {
        link: `<${baseUrl}/signals/v1/public/signals/geography?geopage=2>; rel="next"`,
      }
    );
    api.get('/signals/v1/public/signals/geography?geopage=2').reply(500);

    const datasetConfig = {
      idKeyList: 'ma_melding_id',
    } as DatasetConfig;

    const response = await fetchMeldingenBuurt({
      url: `${baseUrl}/signals/v1/public/signals/geography`,
      transformResponse: (responseData, headers) => {
        return transformMeldingenBuurtResponse(
          'mock-dataset',
          datasetConfig,
          responseData,
          headers
        );
      },
    });

    expect(response).toStrictEqual({
      content: null,
      message: 'Failed to fetch meldingen buurt data',
      status: 'ERROR',
    });
  });

  describe('Sport v2 dataset endpoints', () => {
    it('uses the v2 tables and filters combined indoor locations by type', () => {
      const getListUrl = (endpoint: DatasetConfig) =>
        typeof endpoint.listUrl === 'function'
          ? endpoint.listUrl(endpoint)
          : endpoint.listUrl;

      for (const endpoint of [
        datasetEndpoints.sportaanbieder,
        datasetEndpoints.sportpark,
        datasetEndpoints.sportveld,
        datasetEndpoints.gymzaal,
        datasetEndpoints.sportzaal,
        datasetEndpoints.sporthal,
        datasetEndpoints.speeltoestellen,
        datasetEndpoints.speelplekken,
      ]) {
        expect(getListUrl(endpoint)).toContain('/v1/sport/v2/');
        expect(endpoint.detailUrl).toContain('/v1/sport/v2/');
      }

      expect(
        new URL(getListUrl(datasetEndpoints.gymzaal)).searchParams.get('type')
      ).toBe('Gymzaal');
      expect(
        new URL(getListUrl(datasetEndpoints.sportzaal)).searchParams.get('type')
      ).toBe('Sportzaal');
      expect(
        new URL(getListUrl(datasetEndpoints.sporthal)).searchParams.get('type')
      ).toBe('Sporthal');
    });
  });

  test('fetchMeldingenBuurt:error', async () => {
    const baseUrl =
      'https://api.meldingen.amsterdam.nl/signals/v1/public/signals';
    const api = nock(baseUrl);
    const url = new URL(
      `${baseUrl}/geography?bbox=4.705770%2C52.256977%2C5.106206%2C52.467268&geopage=1`
    );
    const urlPage1 = url.toString();
    const path = urlPage1.replace(baseUrl, '');

    const datasetConfig = {
      idKeyList: 'ma_melding_id',
    } as DatasetConfig;

    const requestData = () =>
      fetchMeldingenBuurt({
        url: urlPage1,
        transformResponse: (responseData, headers) => {
          return transformMeldingenBuurtResponse(
            'mock-dataset',
            datasetConfig,
            responseData,
            headers
          );
        },
      });

    api.get(path).reply(200, {});
    const response = await requestData();

    expect(response.content).toStrictEqual([]);

    api.get(path).replyWithError('not available');
    expect(await requestData()).toStrictEqual({
      content: null,
      message: 'Failed to fetch meldingen buurt data',
      status: 'ERROR',
    });

    api.get(path).reply(500);

    expect(await requestData()).toStrictEqual({
      content: null,
      message: 'Failed to fetch meldingen buurt data',
      status: 'ERROR',
    });
  });
});
