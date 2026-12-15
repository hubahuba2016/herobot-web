import { Calendar, FileText, MessageSquare } from 'lucide-react';
import { BotAvatar } from './BotAvatar';
import { DEFAULT_PERSONAS } from '../data/personas';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onContinueGuest?: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  onContinueGuest,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const atlas = DEFAULT_PERSONAS[0];

  return (
    <div className="min-h-screen w-full bg-[#F5F4F0] dark:bg-[#141517] text-[#18191B] dark:text-[#F1F0EC] flex flex-col">
      <header className="flex items-center justify-between gap-8 px-6 h-14 border-b border-[#E2E0DA] dark:border-[#2A2D33] bg-white dark:bg-[#191B1F]">
        <span className="text-lg font-display font-bold tracking-tight whitespace-nowrap shrink-0">
          Herobot Web
        </span>
        <span className="text-xs text-[#62605B] dark:text-[#9D9B95] whitespace-nowrap shrink-0">
          Google Docs · Google Calendar · itch.io Studio
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#EFECE5] dark:border-[#262930]">
            <BotAvatar persona={atlas} size="lg" />
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#62605B] dark:text-[#9D9B95]">
                Connect Workspace
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-balance">
                Sign in to use Herobot Web with Google Docs and Calendar
              </h1>
              <p className="text-sm text-[#52504B] dark:text-[#B9B6AE] leading-relaxed">
                Connect your Google account so Herobot can read and update your documents and schedule with your permission, or continue directly to AI chat.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] space-y-2">
              <FileText className="w-4 h-4 text-[#2563EB]" />
              <div className="text-sm font-semibold">Google Docs</div>
              <p className="text-xs text-[#62605B] dark:text-[#9D9B95] leading-relaxed">
                Browse, read, edit, and create documents directly or save chat drafts into Docs.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] space-y-2">
              <Calendar className="w-4 h-4 text-[#2563EB]" />
              <div className="text-sm font-semibold">Google Calendar</div>
              <p className="text-xs text-[#62605B] dark:text-[#9D9B95] leading-relaxed">
                Inspect upcoming events and confirm new or updated calendar blocks.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] space-y-2">
              <MessageSquare className="w-4 h-4 text-[#2563EB]" />
              <div className="text-sm font-semibold">AI Companion</div>
              <p className="text-xs text-[#62605B] dark:text-[#9D9B95] leading-relaxed">
                Ask Atlas, Pixel, Scribe, or Forge to summarize docs or plan your week.
              </p>
            </div>
          </div>

          {notice && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A1517] text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5] leading-relaxed break-words"
            >
              {notice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>

              {onContinueGuest && (
                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="px-4 py-2.5 rounded-full border border-[#DFDCD4] dark:border-[#2E323A] bg-white dark:bg-[#191B1F] hover:border-[#2563EB] text-xs font-medium text-[#18191B] dark:text-[#F1F0EC] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Continue to Chat Only
                </button>
              )}
            </div>

            <span className="text-xs text-[#62605B] dark:text-[#9D9B95]">
              Changes to Docs or Calendar always ask for confirmation first.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
