import { imageHosts } from './image-hosts.config.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  productionBrowserSourceMaps: true,
  distDir: process.env.DIST_DIR || '.next',
  serverExternalPackages: ['@sparticuz/chromium', 'pdfkit'],
  outputFileTracingIncludes: {
    '/api/bureau-report-pdf': ['./node_modules/@sparticuz/chromium/bin/**/*'],
    '/api/score/download': ['./node_modules/@sparticuz/chromium/bin/**/*', './public/assets/brand-preview/credittrust-loop-gradient-concept.png'],
    '/api/admin-score-report-pdf': ['./node_modules/@sparticuz/chromium/bin/**/*', './public/assets/brand-preview/credittrust-loop-gradient-concept.png'],
  },

  typescript: {
    ignoreBuildErrors: true,
  },

  eslint: {
    ignoreDuringBuilds: true,
  },

  images: {
    remotePatterns: imageHosts,
    minimumCacheTTL: 60,
  },

  async redirects() {
  return [
    // Removed: redirect from / to /partner-dashboard — / is now the login page
  ];
}
};
export default nextConfig;
