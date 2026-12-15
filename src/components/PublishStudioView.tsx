import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Package,
  Terminal,
} from 'lucide-react';
import type { ViewportPreset } from '../types/chat';
import { getApiBaseUrl, getExportItchUrl, setCustomApiBaseUrl } from '../utils/api';

interface PublishStudioViewProps {
  viewportPreset: ViewportPreset;
  onChangeViewportPreset: (preset: ViewportPreset) => void;
  onExportBundle: () => void;
  isExporting: boolean;
  exportError: string | null;
}

const ITCH_DESCRIPTION_TEMPLATE = `Herobot Web is an interactive AI companion studio built for the browser.

Features:
- Switch between four specialized robot units (Atlas, Pixel, Scribe, and Forge) or craft your own custom persona
- Real-time streaming responses with adjustable reasoning depth (Fast, Balanced, Deep)
- Persistent local conversation history saved right in your browser
- Light and dark studio themes with optional tactile audio cues

Controls:
- Enter: Send message
- Shift + Enter: Insert newline
- Click any starter prompt to begin immediately`;

function renderCoverPngAndDownload(): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1260;
  canvas.height = 708;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm alabaster studio backdrop
  ctx.fillStyle = '#F5F4F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural grid lines
  ctx.strokeStyle = '#E5E2D9';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Desk surface
  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(0, 520, canvas.width, 188);
  ctx.strokeStyle = '#D5D0C3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(canvas.width, 520);
  ctx.stroke();

  // Tactile Robot Companion on left
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#18191B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(140, 175, 290, 260, 46);
  ctx.fill();
  ctx.stroke();

  // Antenna
  ctx.beginPath();
  ctx.moveTo(285, 175);
  ctx.lineTo(285, 118);
  ctx.stroke();
  ctx.fillStyle = '#E84D24';
  ctx.beginPath();
  ctx.arc(285, 108, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Faceplate
  ctx.fillStyle = '#18191B';
  ctx.beginPath();
  ctx.roundRect(178, 220, 214, 130, 24);
  ctx.fill();

  // Glowing vermilion eyes + smile
  ctx.fillStyle = '#E84D24';
  ctx.beginPath();
  ctx.roundRect(222, 260, 34, 34, 10);
  ctx.roundRect(314, 260, 34, 34, 10);
  ctx.fill();

  ctx.strokeStyle = '#E84D24';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(285, 296, 26, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Pedestal base
  ctx.fillStyle = '#D8D4CA';
  ctx.strokeStyle = '#18191B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(205, 435, 160, 85, 16);
  ctx.fill();
  ctx.stroke();

  // Title typography on right
  ctx.fillStyle = '#E84D24';
  ctx.font = '600 26px sans-serif';
  ctx.fillText('AI COMPANION STUDIO · HTML5', 520, 250);

  ctx.fillStyle = '#18191B';
  ctx.font = '700 88px sans-serif';
  ctx.fillText('Herobot Web', 520, 348);

  ctx.fillStyle = '#52504B';
  ctx.font = '400 30px sans-serif';
  ctx.fillText('4 Units · Streaming Replies · Custom Prompts', 520, 412);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'herobot-web-itch-cover.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, 'image/png');
}

export function PublishStudioView({
  viewportPreset,
  onChangeViewportPreset,
  onExportBundle,
  isExporting,
  exportError,
}: PublishStudioViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [endpointInput, setEndpointInput] = useState(() => getApiBaseUrl());
  const [endpointSaved, setEndpointSaved] = useState(false);

  const butlerCommand = 'butler push herobot-web-itch.zip yourname/herobot-web:html5';

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSaveEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomApiBaseUrl(endpointInput);
    setEndpointSaved(true);
    setTimeout(() => setEndpointSaved(false), 2000);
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
              onClick={onExportBundle}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E84D24] hover:bg-[#D1411B] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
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

        {/* Cover Art + Viewport Frame Tester */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden flex flex-col">
            <div className="aspect-video w-full bg-[#F5F4F0] dark:bg-[#191B1F] border-b border-[#E2E0DA] dark:border-[#2A2D33] overflow-hidden">
              <svg
                viewBox="0 0 1260 708"
                className="w-full h-full"
                role="img"
                aria-label="Herobot Web itch.io storefront cover preview"
              >
                <rect width="1260" height="708" fill="#F5F4F0" />
                <g stroke="#E5E2D9" strokeWidth="1">
                  <line x1="180" y1="0" x2="180" y2="708" />
                  <line x1="360" y1="0" x2="360" y2="708" />
                  <line x1="540" y1="0" x2="540" y2="708" />
                  <line x1="720" y1="0" x2="720" y2="708" />
                  <line x1="900" y1="0" x2="900" y2="708" />
                  <line x1="1080" y1="0" x2="1080" y2="708" />
                  <line x1="0" y1="177" x2="1260" y2="177" />
                  <line x1="0" y1="354" x2="1260" y2="354" />
                  <line x1="0" y1="520" x2="1260" y2="520" />
                </g>
                <rect x="0" y="520" width="1260" height="188" fill="#EAE6DC" />
                <line x1="0" y1="520" x2="1260" y2="520" stroke="#D5D0C3" strokeWidth="2" />
                <line x1="285" y1="175" x2="285" y2="118" stroke="#18191B" strokeWidth="6" strokeLinecap="round" />
                <circle cx="285" cy="106" r="16" fill="#E84D24" stroke="#18191B" strokeWidth="5" />
                <rect x="140" y="175" width="290" height="260" rx="46" fill="#FFFFFF" stroke="#18191B" strokeWidth="5" />
                <rect x="178" y="220" width="214" height="130" rx="24" fill="#18191B" />
                <rect x="222" y="260" width="34" height="34" rx="10" fill="#E84D24" />
                <rect x="314" y="260" width="34" height="34" rx="10" fill="#E84D24" />
                <path d="M254 316 Q285 340 316 316" fill="none" stroke="#E84D24" strokeWidth="7" strokeLinecap="round" />
                <rect x="205" y="435" width="160" height="85" rx="16" fill="#D8D4CA" stroke="#18191B" strokeWidth="5" />
                <text x="520" y="250" fill="#E84D24" fontSize="24" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
                  AI COMPANION STUDIO · HTML5
                </text>
                <text x="520" y="348" fill="#18191B" fontSize="86" fontWeight="700" fontFamily="Bricolage Grotesque, sans-serif">
                  Herobot Web
                </text>
                <text x="520" y="410" fill="#52504B" fontSize="28" fontFamily="Plus Jakarta Sans, sans-serif">
                  4 Units · Streaming Replies · Custom Prompts
                </text>
              </svg>
            </div>
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-display font-semibold text-[#18191B] dark:text-white">
                  Storefront Cover Image
                </h2>
                <p className="text-xs text-[#62605B] dark:text-[#9D9B95] mt-0.5 tabular-nums">
                  1260 × 708 px · 16:9 PNG for itch.io Project Cover
                </p>
              </div>
              <button
                type="button"
                onClick={renderCoverPngAndDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] hover:border-[#C5C1B7] dark:hover:border-[#444954] text-xs font-medium text-[#18191B] dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Cover PNG</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-5 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#18191B] dark:text-white">
                <Monitor className="w-4 h-4 text-[#E84D24]" />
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
                          ? 'border-[#E84D24] bg-[#E84D24]/5 dark:bg-[#E84D24]/10'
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
                href={getExportItchUrl()}
                download="herobot-web-itch.zip"
                className="inline-flex items-center gap-1 font-medium text-[#E84D24] hover:underline"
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
                <Terminal className="w-4 h-4 text-[#E84D24]" />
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
                Custom Backend Origin (Optional for self-hosted itch.io embeds)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={endpointInput}
                  onChange={(e) => setEndpointInput(e.target.value)}
                  placeholder="https://your-herobot-server.example.com"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#18191B] dark:bg-[#2D3139] hover:bg-[#E84D24] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {endpointSaved ? 'Saved' : 'Apply'}
                </button>
              </div>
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
