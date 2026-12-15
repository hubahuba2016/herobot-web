import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Monitor,
  Package,
  Terminal,
} from 'lucide-react';
import { ITCH_COVER_IMAGE } from '../data/personas';
import type { ViewportPreset } from '../types/chat';
import {
  getApiBaseUrl,
  getExportItchUrl,
  isAiStudioPreviewUrl,
  setCustomApiBaseUrl,
  testBackendHealth,
} from '../utils/api';

interface PublishStudioViewProps {
  viewportPreset: ViewportPreset;
  onChangeViewportPreset: (preset: ViewportPreset) => void;
  onExportBundle: (customOrigin?: string) => void;
  isExporting: boolean;
  exportError: string | null;
}

const ITCH_DESCRIPTION_TEMPLATE = `Herobot Web — Your Cobalt-Blue AI Companion Studio in the Browser

Meet four specialized robot units—Atlas, Pixel, Scribe, and Forge—built for brainstorming, game design, creative writing, coding, and everyday planning right inside an HTML5 web app.

Key Features:
• Four Distinct Robot Units: Chat with Atlas (General Companion), Pixel (Indie Game & itch.io Producer), Scribe (Narrative & Dialogue Engine), and Forge (Code & Architecture Mentor)—or build your own custom bots.
• 23 Live Bot Parameters: Tune model engine, thinking depth, temperature, Top-P, Top-K, max tokens, seed, stop sequences, tone, response length, creativity, formatting, language, empathy, humor, technical depth, proactivity, memory notes, and custom rules.
• Google Docs & Calendar Integration: Browse, read, and draft Google Docs or inspect upcoming Google Calendar events—with explicit confirmation before any edit or deletion.
• Live Grounding Tools: Toggle Google Search grounding (with clickable source links) and URL reading per bot.
• Light & Dark Studio Themes: Crisp cobalt-blue interface with optional tactile UI sound cues and persistent conversation threads.

Controls:
• Enter — Send message
• Shift + Enter — Insert new line
• Click any starter prompt or open Parameters to customize a bot mid-chat

Source Code (GitHub):
https://github.com/hubahuba2016/herobot-web`;

export function PublishStudioView({
  viewportPreset,
  onChangeViewportPreset,
  onExportBundle,
  isExporting,
  exportError,
}: PublishStudioViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [coverError, setCoverError] = useState(false);
  const [endpointInput, setEndpointInput] = useState(() => getApiBaseUrl());
  const [endpointSaved, setEndpointSaved] = useState(false);
  const [healthStatus, setHealthStatus] = useState<{
    checking: boolean;
    ok?: boolean;
    message?: string;
  }>({ checking: false });

  const currentOrigin =
    endpointInput.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const isPreviewOrigin = isAiStudioPreviewUrl(currentOrigin);

  const butlerCommand = 'butler push herobot-web-itch.zip yourname/herobot-web:html5';

  const copyText = (key: string, text: string) => {
    const finish = () => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(finish)
        .catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand('copy');
          } catch {
            // ignore
          }
          ta.remove();
          finish();
        });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      ta.remove();
      finish();
    }
  };

  const handleSaveEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomApiBaseUrl(endpointInput);
    setEndpointSaved(true);
    setHealthStatus({ checking: false });
    setTimeout(() => setEndpointSaved(false), 2000);
  };

  const handleTestEndpoint = async () => {
    setCustomApiBaseUrl(endpointInput);
    setHealthStatus({ checking: true });
    const result = await testBackendHealth(endpointInput);
    setHealthStatus({
      checking: false,
      ok: result.ok,
      message: result.message,
    });
  };

  const handleDownloadCover = () => {
    const link = document.createElement('a');
    link.href = ITCH_COVER_IMAGE;
    link.download = 'herobot-web-itch-cover.jpg';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-8 bg-[#F5F4F0] dark:bg-[#141517]">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-display font-semibold text-[#18191B] dark:text-white tracking-tight text-balance">
              itch.io Publish Studio
            </h1>
            <p className="text-sm text-[#52504B] dark:text-[#B9B6AE] max-w-2xl leading-relaxed">
              Package Herobot Web as a self-contained HTML5 ZIP with relative asset paths, test embed dimensions, and upload directly to itch.io.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onExportBundle(endpointInput)}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Package className="w-4 h-4" />
              <span>{isExporting ? 'Packaging ZIP...' : 'Download itch.io ZIP'}</span>
            </button>
          </div>
        </div>

        {exportError && (
          <div className="p-4 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A1517] text-sm text-[#991B1B] dark:text-[#FCA5A5]">
            {exportError}
          </div>
        )}

        {isPreviewOrigin && (
          <div className="p-4 rounded-2xl border border-[#FCD34D] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#2A2112] text-sm text-[#92400E] dark:text-[#FDE68A] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706] dark:text-[#FBBF24]" />
            <div className="space-y-1 leading-relaxed">
              <div className="font-semibold">
                AI Studio preview URLs block cross-origin itch.io chat requests
              </div>
              <p className="text-xs sm:text-[13px] opacity-90">
                Preview domains (<span className="font-mono">ais-dev-*</span> /{' '}
                <span className="font-mono">ais-pre-*</span>) redirect external{' '}
                <span className="font-mono">html-classic.itch.zone</span> requests to a Google cookie check, causing <span className="font-mono">CORS Failed</span>. To make chat work live on itch.io, deploy Herobot Web publicly (via AI Studio Deploy to Cloud Run or your own Node host), paste that public URL in <strong>Custom Backend Origin</strong> below, click <strong>Apply</strong>, and re-download the ZIP (or export directly from the deployed public URL).
              </p>
            </div>
          </div>
        )}

        {/* Cover Art + Viewport Frame Tester */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden flex flex-col">
            <div className="aspect-video w-full bg-[#EAE8E1] dark:bg-[#23252A] border-b border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden">
              {!coverError ? (
                <img
                  src={ITCH_COVER_IMAGE}
                  alt="Herobot Web itch.io storefront cover artwork"
                  referrerPolicy="no-referrer"
                  onError={() => setCoverError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#62605B] dark:text-[#9D9B95]">
                  <ImageIcon className="w-8 h-8" />
                  <span className="text-xs font-medium">Herobot Web Cover Artwork</span>
                </div>
              )}
            </div>
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-display font-semibold text-[#18191B] dark:text-white">
                  Storefront Cover Image
                </h2>
                <p className="text-xs text-[#62605B] dark:text-[#9D9B95] mt-0.5 tabular-nums">
                  16:9 Landscape · Ready for itch.io Project Cover
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCover}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] hover:border-[#C5C1B7] dark:hover:border-[#444954] text-xs font-medium text-[#18191B] dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Cover JPG</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-5 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#18191B] dark:text-white">
                <Monitor className="w-4 h-4 text-[#2563EB]" />
                <h2 className="text-base font-display font-semibold">
                  Embed Frame Preview
                </h2>
              </div>
              <p className="text-xs text-[#52504B] dark:text-[#B9B6AE] leading-relaxed">
                Constrain the live workspace window to standard itch.io HTML5 iframe sizes to inspect layout fit before uploading.
              </p>

              <div className="grid grid-cols-1 gap-2 pt-1">
                {(
                  [
                    {
                      id: 'responsive',
                      title: 'Full Responsive',
                      detail: 'Fills browser viewport',
                    },
                    {
                      id: '1280x720',
                      title: '1280 × 720',
                      detail: 'Recommended HD itch.io embed',
                    },
                    {
                      id: '960x540',
                      title: '960 × 540',
                      detail: 'Compact classic itch.io embed',
                    },
                  ] as const
                ).map((opt) => {
                  const active = viewportPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeViewportPreset(opt.id)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB]/5 dark:bg-[#2563EB]/10'
                          : 'border-[#E2E0DA] dark:border-[#2A2D33] hover:bg-[#F8F7F4] dark:hover:bg-[#23262C]'
                      }`}
                    >
                      <span className="text-sm font-medium text-[#18191B] dark:text-white tabular-nums">
                        {opt.title}
                      </span>
                      <span className="text-xs text-[#62605B] dark:text-[#9D9B95]">
                        {opt.detail}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EFECE5] dark:border-[#262930] flex items-center justify-between gap-2 text-xs text-[#62605B] dark:text-[#9D9B95]">
              <span>Direct bundle URL</span>
              <a
                href={getExportItchUrl(endpointInput)}
                download="herobot-web-itch.zip"
                className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
              >
                <span>/api/export-itch</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Recommended itch.io Upload Settings Table */}
        <div className="rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
            <h2 className="text-base font-display font-semibold text-[#18191B] dark:text-white">
              Recommended itch.io Project Settings
            </h2>
          </div>
          <div className="divide-y divide-[#EFECE5] dark:divide-[#262930] text-sm">
            {[
              { field: 'Kind of project', value: 'HTML' },
              {
                field: 'Embed ZIP file',
                value: 'herobot-web-itch.zip (Check "This file will be played in the browser")',
              },
              { field: 'Viewport dimensions', value: '1280 × 720 px (or 960 × 540 px)' },
              { field: 'Frame options', value: 'Enable "Mobile friendly" & "Fullscreen button"' },
              { field: 'Orientation', value: 'Landscape or Automatic' },
            ].map((row) => (
              <div
                key={row.field}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4"
              >
                <span className="font-medium text-[#52504B] dark:text-[#B9B6AE]">
                  {row.field}
                </span>
                <span className="font-mono text-xs sm:text-[13px] text-[#18191B] dark:text-white tabular-nums">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Butler CLI & Storefront Description */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#18191B] dark:text-white">
                <Terminal className="w-4 h-4 text-[#2563EB]" />
                <h2 className="text-base font-display font-semibold">
                  itch.io Butler CLI Upload
                </h2>
              </div>
              <button
                type="button"
                onClick={() => copyText('butler', butlerCommand)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
              >
                {copiedKey === 'butler' ? (
                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'butler' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] font-mono text-xs text-[#18191B] dark:text-[#EBEAE6] overflow-x-auto">
              <code>{butlerCommand}</code>
            </pre>

            <form onSubmit={handleSaveEndpoint} className="pt-2 space-y-2">
              <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE]">
                Custom Backend Origin (Baked into exported itch.io ZIP &amp; live requests)
              </label>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  type="url"
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  placeholder="https://herobot-web-xxxx.run.app"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => void handleTestEndpoint()}
                  disabled={healthStatus.checking}
                  className="px-3 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] hover:border-[#2563EB] text-xs font-medium text-[#18191B] dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {healthStatus.checking ? 'Testing...' : 'Test'}
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#18191B] dark:bg-[#2D3139] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {endpointSaved ? 'Saved' : 'Apply'}
                </button>
              </div>
              {healthStatus.message && (
                <div
                  className={`text-xs leading-relaxed ${
                    healthStatus.ok
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                  }`}
                >
                  {healthStatus.message}
                </div>
              )}
            </form>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-[#18191B] dark:text-white">
                itch.io Description Copy
              </h2>
              <button
                type="button"
                onClick={() => copyText('desc', ITCH_DESCRIPTION_TEMPLATE)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
              >
                {copiedKey === 'desc' ? (
                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'desc' ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] font-sans text-xs text-[#45433E] dark:text-[#C5C3BC] whitespace-pre-wrap leading-relaxed">
              {ITCH_DESCRIPTION_TEMPLATE}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
