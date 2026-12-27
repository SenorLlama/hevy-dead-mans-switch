import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // The old address forwards to the new one, except for Hevy's webhook and the
  // timer: Hevy does not follow redirects.
  async redirects() {
    return [{
      source: '/:path((?!api/hevy/webhook|api/sweep).*)',
      has: [{ type: 'host', value: 'hevy-dead-mans-switch.vercel.app' }],
      destination: 'https://hevydeadmans.marvinguerra.com/:path',
      permanent: false,
    }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};
export default config;
