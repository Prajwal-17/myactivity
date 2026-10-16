import type { NextConfig } from 'next';
import { expoDevOrigins } from './scripts/expo-dev-origins.ts';

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    'myactivity-dev-tunnel.prajwal.sh',
    ...(process.env.MYACTIVITY_LOCAL_DEV === '1' ? [] : expoDevOrigins()).map(
      (origin) => new URL(origin).hostname,
    ),
  ],
};

export default nextConfig;
