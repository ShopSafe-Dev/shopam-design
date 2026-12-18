/**
 * Server-only settings (route handlers). Never import this from client components.
 *
 * BACKEND_API_URL  Origin the Next.js proxy forwards /api/* and /staff/* to, no trailing slash.
 *                  Staging:    https://stag-api.shopsafeng.com
 *                  Production: your production API origin
 *                  Required. There is deliberately no default, so a site can never talk to the
 *                  other environment's backend by accident. When it is missing, every API call
 *                  answers 503 and the server log says why.
 */
import { NextResponse } from 'next/server';

export const BACKEND_API_URL: string = (process.env.BACKEND_API_URL || '').trim().replace(/\/+$/, '');

/** 503 response used by the proxies when BACKEND_API_URL is not set. */
export function backendNotConfigured(): NextResponse {
  console.error('BACKEND_API_URL is not set: the API proxy cannot forward requests. Add it in Amplify > Environment variables.');
  return NextResponse.json(
    { detail: 'The site is not configured correctly. Please try again later.', code: 'BACKEND_NOT_CONFIGURED' },
    { status: 503 }
  );
}
