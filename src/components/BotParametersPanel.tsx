import { useState } from 'react';
import {
  Brain,
  Globe,
  Link2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { createBotParameters } from '../data/personas';
import type {
  BotModelId,
  BotParameters,
  CreativityStyle,
  FormattingStyle,
  ResponseLengthStyle,
  ThinkingDepth,
  ToneStyle,
} from '../types/chat';

interface BotParametersPanelProps {
  parameters: BotParameters;
  onChange: (next: BotParameters) => void;
  onResetDefaults?: () => void;
  compact?: boolean;
}

type ParamSection = 'model' | 'behavior' | 'tools' | 'memory';

const PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<BotParameters>;
}> = [
  {
    id: 'fast',
    label: 'Fast Chat',
    patch: {
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: 'LOW',
      temperature: 0.7,
      responseLength: 'concise',
      proactivity: 55,
    },
  },
  {
    id: 'deep',
    label: 'Deep Reasoner',
    patch: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'HIGH',
      temperature: 0.4,
      responseLength: 'detailed',
      technicalDepth: 85,
    },
  },
  {
    id: 'creative',
    label: 'Creative Writer',
    patch: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'MEDIUM',
      temperature: 1.2,
      topP: 0.98,
      tone: 'literary',
      creativityStyle: 'imaginative',
      humorLevel: 45,
      responseLength: 'detailed',
    },
  },
  {
    id: 'coder',
    label: 'Strict Coder',
    patch: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'HIGH',
      temperature: 0.2,
      topK: 20,
      tone: 'direct',
      creativityStyle: 'factual',
      formattingStyle: 'code-first',
      technicalDepth: 95,
      humorLevel: 10,
      proactivity: 35,
    },
  },
  {
    id: 'research',
    label: 'Web Researcher',
    patch: {
      model: 'gemini-4-hydrogen',
      thinkingLevel: 'MEDIUM',
      enableGoogleSearch: true,
      enableUrlContext: true,
      tone: 'analytical',
      creativityStyle: 'factual',
      responseLength: 'detailed',
    },
  },
];

function SliderRow({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#18191B] dark:text-[#F1F0EC]">
            {label}
          </div>
          {hint && (
            <div className="text-[11px] text-[#62605B] dark:text-[#9D9B95]">{hint}</div>
          )}
        </div>
        <span className="text-xs font-mono tabular-nums font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#2563EB] cursor-pointer"
      />
    </div>
  );
}

function ToggleRow({
  icon,
  label,
  description,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E2E0DA] dark:border-[#2A2D33] bg-[#F8F7F4] dark:bg-[#141517] cursor-pointer">
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="mt-0.5 text-[#2563EB] shrink-0">{icon}</span>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#18191B] dark:text-white">
            {label}
          </div>
          <div className="text-[11px] text-[#62605B] dark:text-[#9D9B95] leading-relaxed">
            {description}
          </div>
        </div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-[#2563EB] rounded cursor-pointer shrink-0"
      />
    </label>
  );
}

export function BotParametersPanel({
  parameters,
  onChange,
  onResetDefaults,
  compact = false,
}: BotParametersPanelProps) {
  const [section, setSection] = useState<ParamSection>('model');
  const [stopDraft, setStopDraft] = useState(parameters.stopSequences.join(', '));

  const update = <K extends keyof BotParameters>(key: K, val: BotParameters[K]) => {
    onChange({
      ...parameters,
      [key]: val,
    });
  };

  const applyPreset = (patch: Partial<BotParameters>) => {
    onChange(
      createBotParameters({
        ...parameters,
        ...patch,
      })
    );
  };

  return (
    <div className="space-y-4">
      {/* Quick Presets */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#62605B] dark:text-[#9D9B95]">
            Quick Presets
          </span>
          {onResetDefaults && (
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setStopDraft('');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#62605B] dark:text-[#9D9B95] hover:text-[#2563EB] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset parameters</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.patch)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] bg-white dark:bg-[#191B1F] hover:border-[#2563EB] text-[11px] font-medium text-[#18191B] dark:text-[#F1F0EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category Tabs */}
      <div
        className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-4'} gap-1 p-1 rounded-xl bg-[#EAE8E1] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33]`}
        role="tablist"
        aria-label="Bot parameter categories"
      >
        {(
          [
            { id: 'model', label: 'Model', icon: <Brain className="w-3.5 h-3.5" /> },
            { id: 'behavior', label: 'Voice & Tone', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
            { id: 'tools', label: 'Tools & Context', icon: <Wrench className="w-3.5 h-3.5" /> },
            { id: 'memory', label: 'Memory & Rules', icon: <Sparkles className="w-3.5 h-3.5" /> },
          ] as const
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#23262C] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section 1: Model & Sampling */}
      {section === 'model' && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC]">
              Model Engine
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'gemini-4-hydrogen' as BotModelId,
                    name: 'Gemini 4 Hydrogen',
                    note: 'Strong reasoning & tool calling',
                  },
                  {
                    id: 'gemini-3.5-flash-lite' as BotModelId,
                    name: 'Gemini 3.5 Flash Lite',
                    note: 'Ultra-fast sub-second chat',
                  },
                ] as const
              ).map((m) => {
                const selected = parameters.model === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => update('model', m.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#172554]/40'
                        : 'border-[#E2E0DA] dark:border-[#2E323A] bg-white dark:bg-[#191B1F]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#18191B] dark:text-white">
                      {m.name}
                    </div>
                    <div className="text-[11px] text-[#62605B] dark:text-[#9D9B95]">
                      {m.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#18191B] dark:text-[#F1F0EC]">
                Thinking Depth
              </label>
              <span className="text-[11px] text-[#62605B] dark:text-[#9D9B95]">
                {parameters.model === 'gemini-4-hydrogen'
                  ? 'Active on Gemini 4 Hydrogen'
                  : 'Used when switched to Gemini 4'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#EAE8E1] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33]">
              {(
                [
                  { id: 'LOW', label: 'Low' },
                  { id: 'MEDIUM', label: 'Medium' },
                  { id: 'HIGH', label: 'High' },
                  { id: 'XHIGH', label: 'Max' },
                ] as Array<{ id: ThinkingDepth; label: string }>
              ).map((opt) => {
                const active = parameters.thinkingLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update('thinkingLevel', opt.id)}
                    className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#23262C] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#62605B] dark:text-[#9D9B95] hover:text-[#18191B] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <SliderRow
            label="Temperature (Creativity)"
            hint={
              parameters.model === 'gemini-3.5-flash-lite'
                ? 'Direct sampling temperature (0.0 deterministic – 2.0 wild)'
                : 'Behaviorally calibrated creativity focus on Gemini 4'
            }
            value={parameters.temperature}
            min={0}
            max={2}
            step={0.05}
            onChange={(val) => update('temperature', val)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SliderRow
              label="Top-P (Nucleus)"
              hint="Probability mass threshold"
              value={parameters.topP}
              min={0.1}
              max={1}
              step={0.05}
              onChange={(val) => update('topP', val)}
            />
            <SliderRow
              label="Top-K (Vocabulary)"
              hint="Candidate token pool"
              value={parameters.topK}
              min={1}
              max={64}
              step={1}
              onChange={(val) => update('topK', val)}
            />
          </div>

          <SliderRow
            label="Max Output Tokens"
            hint={
              parameters.maxOutputTokens === 0
                ? 'Auto (unrestricted output length)'
                : 'Hard token ceiling (includes reasoning tokens on Gemini 4)'
            }
            value={parameters.maxOutputTokens}
            min={0}
            max={8192}
            step={256}
            unit={parameters.maxOutputTokens === 0 ? ' (Auto)' : ' tok'}
            onChange={(val) => update('maxOutputTokens', val)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Deterministic Seed (optional)
              </label>
              <input
                type="number"
                value={parameters.seed ?? ''}
                onChange={(e) => {
                  const v = e.target.value.trim();
                  update('seed', v === '' ? null : Number(v));
                }}
                placeholder="Random (blank)"
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono tabular-nums text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Stop Sequences (comma-separated)
              </label>
              <input
                type="text"
                value={stopDraft}
                onChange={(e) => {
                  setStopDraft(e.target.value);
                  const arr = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .slice(0, 5);
                  update('stopSequences', arr);
                }}
                placeholder="e.g. END, ---"
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Voice & Behavior */}
      {section === 'behavior' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Personality Tone
              </label>
              <select
                value={parameters.tone}
                onChange={(e) => update('tone', e.target.value as ToneStyle)}
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="warm">Warm & Encouraging</option>
                <option value="direct">Direct & Brisk</option>
                <option value="playful">Playful & Energetic</option>
                <option value="formal">Formal & Executive</option>
                <option value="literary">Literary & Expressive</option>
                <option value="analytical">Analytical & Objective</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Response Length
              </label>
              <select
                value={parameters.responseLength}
                onChange={(e) =>
                  update('responseLength', e.target.value as ResponseLengthStyle)
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="concise">Concise (Short & Fast)</option>
                <option value="balanced">Balanced</option>
                <option value="detailed">Detailed</option>
                <option value="exhaustive">Exhaustive Deep-Dive</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Creativity Style
              </label>
              <select
                value={parameters.creativityStyle}
                onChange={(e) =>
                  update('creativityStyle', e.target.value as CreativityStyle)
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="factual">Factual & Grounded</option>
                <option value="balanced">Balanced</option>
                <option value="imaginative">Imaginative</option>
                <option value="experimental">Experimental & Lateral</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
                Output Format
              </label>
              <select
                value={parameters.formattingStyle}
                onChange={(e) =>
                  update('formattingStyle', e.target.value as FormattingStyle)
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              >
                <option value="markdown">Rich Markdown</option>
                <option value="plain">Clean Plain Prose</option>
                <option value="bulleted">Bulleted Breakdown</option>
                <option value="code-first">Code-First Technical</option>
                <option value="json">Structured JSON</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
              Response Language
            </label>
            <input
              type="text"
              value={parameters.language}
              onChange={(e) => update('language', e.target.value)}
              placeholder="Auto (match user) or e.g. English, Japanese, Spanish"
              className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="space-y-3 pt-1">
            <SliderRow
              label="Empathy & Warmth"
              value={parameters.empathyLevel}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(val) => update('empathyLevel', val)}
            />
            <SliderRow
              label="Humor & Wit"
              value={parameters.humorLevel}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(val) => update('humorLevel', val)}
            />
            <SliderRow
              label="Technical Depth"
              value={parameters.technicalDepth}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(val) => update('technicalDepth', val)}
            />
            <SliderRow
              label="Proactivity (Follow-ups & Next Steps)"
              value={parameters.proactivity}
              min={0}
              max={100}
              step={5}
              unit="%"
              onChange={(val) => update('proactivity', val)}
            />
          </div>
        </div>
      )}

      {/* Section 3: Tools & Context */}
      {section === 'tools' && (
        <div className="space-y-3">
          <ToggleRow
            icon={<Wrench className="w-4 h-4" />}
            label="Google Docs & Calendar Tools"
            description="Allow this bot to inspect your Google Docs and upcoming events, and propose edits/events for confirmation."
            checked={parameters.enableWorkspaceTools}
            onChange={(val) => update('enableWorkspaceTools', val)}
          />
          <ToggleRow
            icon={<Globe className="w-4 h-4" />}
            label="Google Search Grounding"
            description="Ground replies in live Google Search results and display clickable source links beneath answers."
            checked={parameters.enableGoogleSearch}
            onChange={(val) => update('enableGoogleSearch', val)}
          />
          <ToggleRow
            icon={<Link2 className="w-4 h-4" />}
            label="URL Context Reader"
            description="Automatically inspect web page URLs you paste into your messages."
            checked={parameters.enableUrlContext}
            onChange={(val) => update('enableUrlContext', val)}
          />

          <div className="pt-2">
            <SliderRow
              label="Conversation Context Window"
              hint="Number of recent messages sent to the model each turn"
              value={parameters.contextWindowMessages}
              min={4}
              max={50}
              step={2}
              unit=" msgs"
              onChange={(val) => update('contextWindowMessages', val)}
            />
          </div>
        </div>
      )}

      {/* Section 4: Memory & Guardrails */}
      {section === 'memory' && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
              Persistent Bot Memory Notes
            </label>
            <textarea
              rows={3}
              value={parameters.memoryNotes}
              onChange={(e) => update('memoryNotes', e.target.value)}
              placeholder="Facts this unit should always remember (e.g. your project title, tech stack, preferences, timezone)..."
              className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] mb-1">
              Custom Rules & Guardrails
            </label>
            <textarea
              rows={3}
              value={parameters.customRules}
              onChange={(e) => update('customRules', e.target.value)}
              placeholder="Explicit rules (e.g. Never use buzzwords, always cite assumptions, end with a 1-line summary)..."
              className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-xs text-[#18191B] dark:text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
