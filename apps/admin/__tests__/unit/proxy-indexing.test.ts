import assert from 'node:assert/strict';
import type { ClerkMiddlewareSessionAuthObject } from '@clerk/nextjs/server';
import { NextFetchEvent } from 'next/dist/server/web/spec-extension/fetch-event';
import { NextRequest, NextResponse, type NextMiddleware } from 'next/server';

type ProxyIdentity = Pick<
  ClerkMiddlewareSessionAuthObject,
  'orgId' | 'sessionClaims' | 'redirectToSignIn'
>;
type ProxyHandler = (
  readAuth: () => Promise<ProxyIdentity>,
  request: NextRequest
) => Promise<Response | undefined>;

let mockProxyHandler: ProxyHandler | undefined;
let adminProxy: NextMiddleware | undefined;
const mockAuth = jest.fn<Promise<ProxyIdentity>, []>();
const mockClerkRequestHandler = jest.fn<
  ReturnType<NextMiddleware>,
  Parameters<NextMiddleware>
>();

jest.mock('@clerk/nextjs/server', () => {
  const actual = jest.requireActual<typeof import('@clerk/nextjs/server')>(
    '@clerk/nextjs/server'
  );
  return {
    createRouteMatcher: actual.createRouteMatcher,
    clerkMiddleware: (handler: ProxyHandler) => {
      mockProxyHandler = handler;
      return mockClerkRequestHandler;
    },
  };
});

beforeAll(async () => {
  adminProxy = (await import('@/proxy')).default;
});

beforeEach(() => {
  jest.clearAllMocks();
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'production',
    LODGEFLOW_STAFF_ORG_ID: 'indexing_test_staff',
  };
  delete environment.TESTING_AUTH_BYPASS;
  delete environment.NEXT_PUBLIC_TESTING;
  jest.replaceProperty(process, 'env', environment);
  mockAuth.mockResolvedValue({
    orgId: null,
    sessionClaims: null,
    redirectToSignIn: () =>
      NextResponse.redirect('https://accounts.example.test/sign-in'),
  });
  mockClerkRequestHandler.mockImplementation(request => {
    assert(
      mockProxyHandler,
      'the real admin proxy callback must be registered'
    );
    return mockProxyHandler(mockAuth, request);
  });
});

afterEach(() => jest.restoreAllMocks());

async function runProxy({ route }: { route: string }) {
  assert(adminProxy, 'the admin proxy must be exported');
  const request = new NextRequest(`https://admin.lodgeflow.app${route}`);
  const event = new NextFetchEvent({
    request,
    page: '/proxy',
    context: undefined,
  });
  return { request, event, response: await adminProxy(request, event) };
}

test.each(['/robots.txt', '/robots.txt?check=indexing'])(
  'serves %s without invoking Clerk middleware',
  async route => {
    mockClerkRequestHandler.mockImplementation(() => {
      throw new Error('Clerk handshake must not run for robots.txt');
    });
    const { response } = await runProxy({ route });
    assert(response);
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(mockClerkRequestHandler).not.toHaveBeenCalled();
    expect(mockAuth).not.toHaveBeenCalled();
  }
);

test.each([
  '/bookings',
  '/api/settings',
  '/api/robots.txt',
  '/robots.txt/private',
  '/robots.txt-backup',
  '/robotsXtxt',
  '/sitemap.xml',
])('keeps anonymous requests to %s protected', async route => {
  const { request, event, response } = await runProxy({ route });
  assert(response);
  expect(mockClerkRequestHandler).toHaveBeenCalledWith(request, event);
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(
    'https://accounts.example.test/sign-in'
  );
  expect(mockAuth).toHaveBeenCalledTimes(1);
});

test.each(['/sign-in', '/sign-up'])(
  'preserves public authentication access at %s',
  async route => {
    const { request, event, response } = await runProxy({ route });
    expect(response).toBeUndefined();
    expect(mockClerkRequestHandler).toHaveBeenCalledWith(request, event);
    expect(mockAuth).not.toHaveBeenCalled();
  }
);
