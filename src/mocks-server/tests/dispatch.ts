import express, { type Request } from 'express';
import { vi } from 'vitest';

import { RequestMock, ResponseMock } from '../../testing/utils.ts';
import { registerRoutes } from '../route-registry.ts';
import type { MockRouteDefinition } from '../types.ts';

export function dispatch(
  routes: MockRouteDefinition[],
  url: string,
  request: Partial<Pick<Request, 'body' | 'method' | 'query'>> = {}
) {
  const app = express();
  app.disable('x-powered-by');
  registerRoutes(app, routes);

  const req = Object.assign(RequestMock.new().setUrl(url), {
    method: 'GET',
    ...request,
  });
  const res = ResponseMock.new();
  const next = vi.fn();
  app(req, res, next);

  return { res, next };
}
