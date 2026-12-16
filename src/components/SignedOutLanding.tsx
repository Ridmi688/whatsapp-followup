import { ArrowRight, Check, FileSpreadsheet, Image as ImageIcon, Send } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            SheetCast
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#permissions" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Permissions
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isSigningIn ? 'Connecting...' : 'Connect Google'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-teal-800 mb-3 tracking-wide">
              Google Sheets · WhatsApp Text &amp; Image Broadcast
            </p>
            <h1
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] mb-5"
              style={{ textWrap: 'balance' }}
            >
              Send text and images from your Google Sheet to every number at once
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
              Connect your Google account to browse spreadsheets, map your Name, WhatsApp Number,
              and Sector columns, attach a campaign image, and broadcast personalized messages to
              your entire list in a single run.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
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

              <span className="text-xs text-slate-500">
                Read-only access to Google Sheets &amp; Drive spreadsheet names
              </span>
            </div>

            {notice && (
              <div
                role="alert"
                className="p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800 max-w-xl"
              >
                {notice}
              </div>
            )}

            <div
              id="permissions"
              className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-600"
            >
              <div className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                <span>Reads your Google Sheets strictly with your permission</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                <span>Supports WhatsApp Cloud API &amp; instant WhatsApp Web queue</span>
              </div>
            </div>
          </div>

          <div
            id="workflow"
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Campaign Workflow
              </h2>
              <p className="text-sm text-slate-500 mb-6">
                Four structured steps from spreadsheet rows to verified WhatsApp delivery.
              </p>

              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      01. Select Google Sheet or CSV
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Pick any spreadsheet from your Google Drive or paste its URL. Auto-maps Name,
                      WhatsApp Number, Sector, and custom columns.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      02. Compose Message &amp; Attach Image
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Write once using variables like {'{{name}}'} and {'{{sector}}'}, attach a
                      JPG, PNG, or WebP flyer, and preview the live WhatsApp card.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0">
                    <Send className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      03. Broadcast to All Selected Numbers
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Dispatch automatically via WhatsApp Cloud API with live per-number status, or
                      step through an instant WhatsApp Web queue with one-click image copy.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>Google Sheets API v4 · WhatsApp Cloud API v21</span>
              <span className="inline-flex items-center gap-1 font-medium text-teal-800">
                Sign in to begin <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
