// @ts-check

/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  compiler: {
    removeConsole: process.env.NODE_ENV !== "development",
  },
  experimental: {
    agentUpgrade: false,
  },
  reactCompiler: true,
  reactStrictMode: true,
  turbopack: {},
};

module.exports = nextConfig;
