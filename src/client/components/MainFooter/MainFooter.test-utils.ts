import { bffApi } from '../../../testing/utils.ts';

export function mockFooterRequest(
  sections = [
    {
      title: 'Test Section',
      links: [{ label: 'Test Link', url: '/test' }],
    },
    {
      title: 'Another Section',
      links: [{ label: 'Test Link 2', url: '/test' }],
    },
  ]
) {
  bffApi.get('/services/footer').reply(200, {
    content: {
      sections,
      bottomLinks: [
        {
          label: 'Test Link 3',
          url: '/test',
        },
      ],
    },
    status: 'OK',
  });
}
