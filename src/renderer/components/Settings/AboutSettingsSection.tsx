import React, { useEffect, useState } from 'react';
import type { AppInfo } from '../../../shared/types.js';
import { CopyableMonoChip, Spinner } from '../ui';
import { KnotLogo } from '../KnotLogo.js';

export const AboutSettingsSection: React.FC = () => {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        if (window.knotApi?.app?.getInfo) {
          const data = await window.knotApi.app.getInfo();
          if (!cancelled) setInfo(data);
        }
      } catch {
        // fallback cleanly below when mock doesn't expose app.getInfo
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const version = info?.version || '1.0.0';
  const license = info?.license || 'MIT';
  const repo = info?.repositoryUrl || 'https://github.com/axonel/knot';

  return (
    <div className="space-y-6" data-testid="settings-section-about">
      <div className="flex items-center gap-3">
        <KnotLogo showText={false} size={32} />
        <div>
          <h2 className="text-[18px] font-semibold text-fg leading-snug">
            {info?.name || 'Knot'}
          </h2>
          <p className="text-[13px] text-fg-secondary">
            Desktop workspace for coordinating local AI agents safely.
          </p>
        </div>
      </div>

      {loading && !info ? (
        <div className="flex items-center gap-2 text-[12px] text-fg-secondary py-2">
          <Spinner size={14} />
          <span>Reading runtime build details…</span>
        </div>
      ) : null}

      <div className="border-t border-b border-border-subtle divide-y divide-border-subtle text-[13px]">
        <div className="py-3 flex items-center justify-between gap-4">
          <span className="text-fg-secondary">Version</span>
          <span className="font-mono text-fg tabular-nums">v{version}</span>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <span className="text-fg-secondary">License</span>
          <span className="text-fg">{license}</span>
        </div>

        <div className="py-3 flex items-center justify-between gap-4">
          <span className="text-fg-secondary">Repository</span>
          <span className="font-mono text-[12px] text-fg truncate max-w-[320px]">{repo}</span>
        </div>

        {info && (
          <>
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-fg-secondary">Runtime versions</span>
              <span className="font-mono text-[12px] text-fg-secondary tabular-nums">
                Electron {info.electronVersion} · Node {info.nodeVersion} · Chromium {info.chromeVersion}
              </span>
            </div>

            {info.sqliteVersion && (
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-fg-secondary">SQLite engine</span>
                <span className="font-mono text-[12px] text-fg-secondary tabular-nums">
                  {info.sqliteVersion} (WAL enabled)
                </span>
              </div>
            )}

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-fg-secondary">Platform</span>
              <span className="font-mono text-[12px] text-fg-secondary">
                {info.platform} / {info.arch}
              </span>
            </div>

            {info.dbPath && (
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-fg-secondary">Local database</span>
                <CopyableMonoChip value={info.dbPath} maxWidthClass="max-w-[300px]" />
              </div>
            )}
          </>
        )}
      </div>

      <div className="space-y-1.5 text-[12px] text-fg-secondary">
        <div className="font-medium text-fg">Open-source components</div>
        <p className="leading-relaxed">
          Built with Electron, React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Chokidar, and node:sqlite.
        </p>
      </div>
    </div>
  );
};
