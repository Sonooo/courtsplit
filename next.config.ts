const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const config = {
  basePath,
  ...(basePath && {
    output: "export",
    trailingSlash: true,
    images: { unoptimized: true },
  }),
  devIndicators: false,
  turbopack: { root: process.cwd() },
  // Give each production build a separate offline cache.
  env: { NEXT_PUBLIC_SHELL_VERSION: String(Date.now()) },
};

export default config;
