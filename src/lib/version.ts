export interface BuildInfo {
  version: string;
  buildDate: string;
  buildTime: string;
  commit?: string;
}

// This will be injected at build time
export const BUILD_INFO: BuildInfo = {
  version: process.env.NEXT_PUBLIC_APP_VERSION || 'dev',
  buildDate: new Date().toISOString().split('T')[0],
  buildTime: new Date().toISOString(),
};
