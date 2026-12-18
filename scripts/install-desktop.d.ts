export interface DesktopIntegrationOptions {
  home?: string;
  projectDir?: string;
  releaseDir?: string;
  xdgDataHome?: string;
  binDir?: string;
  appImagePath?: string;
  unpackedBinary?: string;
}

export function installDesktopIntegration(options?: DesktopIntegrationOptions): {
  desktopFilePath: string;
  launcherPath: string;
};
