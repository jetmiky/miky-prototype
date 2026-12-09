import type { NextConfig } from 'next';

interface WebpackConfigWithAlias {
  resolve?: {
    alias?: Record<string, string | false | Array<string>>;
  };
}

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  webpack: (config: WebpackConfigWithAlias): WebpackConfigWithAlias => {
    config.resolve = config.resolve ?? {};
    config.resolve.alias = {
      ...config.resolve.alias,
      'maplibre-gl': false,
    };
    return config;
  },
};

export default nextConfig;
