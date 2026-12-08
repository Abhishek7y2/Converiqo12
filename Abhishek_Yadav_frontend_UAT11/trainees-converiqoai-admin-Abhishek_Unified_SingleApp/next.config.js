const path = require('path');
const { loadEnvConfig } = require('@next/env');

// Ensure .env.local / .env are loaded before next.config reads NEXT_PUBLIC_* (rewrites + client bundle)
loadEnvConfig(path.join(__dirname));

const requiredPublicEnv = [
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_WHATSAPP_API_URL',
  'NEXT_PUBLIC_TELEGRAM_API_URL',
  'NEXT_PUBLIC_INSTAGRAM_API_URL',
  'NEXT_PUBLIC_AGENT_PORTAL_URL',
  'NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL',
  'NEXT_PUBLIC_CONVERIQO_URL',
  'NEXT_PUBLIC_CONVERIQO_PRIVACY_URL',
  'NEXT_PUBLIC_PRIVACY_POLICY_URL',
  'NEXT_PUBLIC_POWERED_BY_URL',
  'NEXT_PUBLIC_BOT_AVATAR_URL',
  'NEXT_PUBLIC_S3_BASE_URL',
  'NEXT_PUBLIC_S3_BUCKET_NAME',
  'NEXT_PUBLIC_S3_REGION',
];

const missingPublicEnv = requiredPublicEnv.filter((key) => !(process.env[key] || '').trim());
if (missingPublicEnv.length > 0) {
  console.warn(
    `[next.config] Missing NEXT_PUBLIC_* in env (set in .env.local): ${missingPublicEnv.join(', ')}`
  );
}

/** Force public URL vars into the client bundle (enterprise: values only from .env) */
const publicEnvFromDotenv = Object.fromEntries(
  requiredPublicEnv.map((key) => [key, process.env[key] || ''])
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },

  // Explicitly inject URL env into client + server (source: .env.local via loadEnvConfig)
  env: publicEnvFromDotenv,

  // Performance optimizations
  compress: true,
  poweredByHeader: false,

  // Enable experimental features for better performance
  experimental: {
    cpus: 1,
    workerThreads: false,
    optimizePackageImports: ['sharp', '@heroicons/react'],
    // optimizeCss: true, // Disabled due to build issues with critters
    webVitalsAttribution: ['CLS', 'LCP', 'FCP', 'FID', 'TTFB'],
  },

  // Reduce source map generation to prevent __nextjs_original-stack-frames loop
  productionBrowserSourceMaps: false,

  images: {
    // Enable optimization for better performance
    unoptimized: false,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ragchatbot-bucket.s3.amazonaws.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.iconscout.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.seeklogo.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.jsdelivr.net',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.worldvectorlogo.com',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'registry.npmmirror.com',
        pathname: '/**',
      },
    ],
    domains: ['localhost'],
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    loader: 'default',
    path: '/_next/image',
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000, // 1 year
  },

  webpack(config, { dev, isServer, nextRuntime }) {
    if (dev) {
      config.cache = false;
    }

    config.resolve = config.resolve || {};
    config.resolve.symlinks = false;

    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });

    // Edge runtime (middleware) strictly forbids dynamic code generation from strings (eval).
    // In dev mode, Next.js / Webpack's EvalSourceMapDevToolPlugin wraps modules in eval(),
    // triggering "EvalError: Code generation from strings disallowed for this context".
    if (nextRuntime === 'edge' || config.name === 'edge-server') {
      config.devtool = false;
      if (Array.isArray(config.plugins)) {
        config.plugins = config.plugins.filter(
          (plugin) =>
            !plugin?.constructor?.name?.includes('EvalSourceMapDevToolPlugin') &&
            !plugin?.constructor?.name?.includes('EvalDevTool')
        );
      }
    }

    // Handle @google/genai package - ensure it's only loaded on client side
    if (isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('@google/genai');
      }
    }

    return config;
  },

  async redirects() {
    return [
      {
        source: '/agents',
        destination: '/voice/agents',
        permanent: false,
      },
      {
        source: '/agents/new',
        destination: '/voice/agents/new',
        permanent: false,
      },
      {
        source: '/agents/:id',
        destination: '/voice/agents/:id',
        permanent: false,
      },
      {
        source: '/playground',
        destination: '/voice/playground',
        permanent: false,
      },
    ];
  },

  async rewrites() {
    const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
    const agentPortalUrl = (process.env.NEXT_PUBLIC_AGENT_PORTAL_URL || backendOrigin).replace(/\/+$/, '');
    return [
      {
        source: '/api/v1/tenants',
        destination: `${agentPortalUrl}/api/v1/tenants/`,
      },
      {
        source: '/api/v1/tenants/:path*',
        destination: `${agentPortalUrl}/api/v1/tenants/:path*`,
      },
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
      {
        source: '/appointment/:path*',
        destination: `${backendOrigin}/appointment/:path*`,
      },
      // Knowledge Hub (Website Sources, Gibberish, ingest) — same-origin so httpOnly auth cookies work
      {
        source: '/api/knowledge/:path*',
        destination: `${backendOrigin}/api/knowledge/:path*`,
      },
    ];
  },

  // Add headers for security and dev/prod cache control
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production';

    const baseHeaders = [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'microphone=*',
          },
          ...(isDev
            ? [
                {
                  key: 'Cache-Control',
                  value: 'no-store, no-cache, must-revalidate',
                },
              ]
            : []),
        ],
      },
    ];

    if (isDev) {
      return baseHeaders;
    }

    return [
      ...baseHeaders,
      {
        source: '/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // Cache optimized images
      {
        source: '/_next/image',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
      // Cache assets served from public/ subfolders
      {
        source: '/images/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/icons/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/logo/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/video-thumb/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/grid-image/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/product/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/user/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/country/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/error/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/task/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/favicon.ico',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
