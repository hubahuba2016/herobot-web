import { useState } from 'react';
import { MessageSquare, Pencil, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { BotPersona } from '../types/chat';
import { BotAvatar } from './BotAvatar';

interface PersonasViewProps {
  personas: BotPersona[];
  activePersonaId: string;
  onStartChatWithPersona: (personaId: string) => void;
  onSavePersona: (persona: BotPersona) => void;
  onDeletePersona: (personaId: string) => void;
  onResetDefaults: () => void;
}

export function PersonasView({
  personas,
  activePersonaId,
  onStartChatWithPersona,
  onSavePersona,
  onDeletePersona,
  onResetDefaults,
}: PersonasViewProps) {
  const [editing, setEditing] = useState<BotPersona | null>(null);

  const openCreateModal = () => {
    setEditing({
      id: `custom-${Date.now()}`,
      name: '',
      role: 'Custom Unit',
      description: '',
      accentHex: '#E84D24',
      systemInstruction:
        'You are a specialized AI companion inside Herobot Web. Be helpful, concise, and clear.',
      greeting: 'Custom unit online. How can we collaborate today?',
      starterPrompts: [
        'Introduce your capabilities in three bullet points',
        'Help me brainstorm a creative concept',
      ],
      isCustom: true,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    onSavePersona({
      ...editing,
      name: editing.name.trim(),
      role: editing.role.trim() || 'Assistant Unit',
      description: editing.description.trim() || 'Custom Herobot Web unit.',
      systemInstruction: editing.systemInstruction.trim(),
      greeting: editing.greeting.trim() || 'Ready for your prompt.',
      starterPrompts: editing.starterPrompts.filter((p) => p.trim().length > 0),
    });
    setEditing(null);
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-8 py-8 bg-[#F5F4F0] dark:bg-[#141517]">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-display font-semibold text-[#18191B] dark:text-white tracking-tight text-balance">
              Herobot Units & Personas
            </h1>
            <p className="text-sm text-[#52504B] dark:text-[#B9B6AE] max-w-2xl leading-relaxed">
              Customize each unit&apos;s system prompt and starter suggestions, or build your own persona before exporting your itch.io build.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFDCD4] dark:border-[#2E323A] bg-white dark:bg-[#1C1E22] text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E84D24] hover:bg-[#D1411B] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Unit</span>
            </button>
          </div>
        </div>

        {/* Persona Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {personas.map((persona) => {
            const isCurrent = persona.id === activePersonaId;
            return (
              <div
                key={persona.id}
                className={`p-5 rounded-2xl bg-white dark:bg-[#1C1E22] border transition-colors flex flex-col justify-between gap-4 ${
                  isCurrent
                    ? 'border-[#E84D24]'
                    : 'border-[#E2E0DA] dark:border-[#2A2D33]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <BotAvatar persona={persona} size="md" />
                      <div className="min-w-0">
                        <h2 className="text-lg font-display font-semibold text-[#18191B] dark:text-white truncate">
                          {persona.name}
                        </h2>
                        <div className="text-xs text-[#62605B] dark:text-[#9D9B95] truncate">
                          {persona.role}
                          {isCurrent ? ' · Active in chat' : ''}
                          {persona.isCustom ? ' · Custom' : ''}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-[#4A4843] dark:text-[#C5C3BC] leading-relaxed">
                    {persona.description}
                  </p>

                  <div className="pt-2 border-t border-[#EFECE5] dark:border-[#262930]">
                    <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95] mb-1">
                      System Prompt
                    </div>
                    <p className="text-xs font-mono text-[#52504B] dark:text-[#A9A69F] line-clamp-3 leading-relaxed">
                      {persona.systemInstruction}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing({ ...persona })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#4A4843] dark:text-[#C5C3BC] hover:text-[#18191B] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {persona.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeletePersona(persona.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1517] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartChatWithPersona(persona.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#18191B] dark:bg-[#2D3139] hover:bg-[#E84D24] dark:hover:bg-[#E84D24] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat with {persona.name}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit / Create Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E0DA] dark:border-[#2A2D33]">
              <h2 className="text-lg font-display font-semibold text-[#18191B] dark:text-white">
                {personas.some((p) => p.id === editing.id)
                  ? `Edit ${editing.name}`
                  : 'Create Herobot Unit'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                    Unit Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="e.g. Nova"
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                    Role
                  </label>
                  <input
                    type="text"
                    value={editing.role}
                    onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                    placeholder="e.g. Lore Keeper"
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  System Instruction
                </label>
                <textarea
                  rows={4}
                  required
                  value={editing.systemInstruction}
                  onChange={(e) =>
                    setEditing({ ...editing, systemInstruction: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm font-mono text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Greeting Message
                </label>
                <input
                  type="text"
                  value={editing.greeting}
                  onChange={(e) => setEditing({ ...editing, greeting: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] mb-1">
                  Starter Prompts (one per line)
                </label>
                <textarea
                  rows={3}
                  value={editing.starterPrompts.join('\n')}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      starterPrompts: e.target.value.split('\n'),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2E323A] text-sm text-[#18191B] dark:text-white focus:outline-none focus:border-[#E84D24]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E0DA] dark:border-[#2A2D33]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E84D24] hover:bg-[#D1411B] text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Unit</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
