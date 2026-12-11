import { ArrowRight, Headphones, Hash, MessageSquare } from 'lucide-react';

interface AuthLandingProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function AuthLanding({ onSignIn, loading, error }: AuthLandingProps) {
  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F5F7] grid lg:grid-cols-12">
      {/* Left editorial & auth column */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-14 border-r border-white/[0.07]">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/onde_logo_mark_1797027371847.jpg"
            alt="Onde"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-white/10"
          />
          <span className="font-display text-xl font-bold tracking-tight text-white">Onde</span>
        </div>

        <div className="my-12 space-y-8 max-w-md">
          <div className="space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              Des espaces pensés pour parler clair.
            </h1>
            <p className="text-[15.5px] leading-relaxed text-[#9CA3AF]">
              Serveurs structurés, salons thématiques, audio WebRTC en direct et messages privés — réunis dans une interface sobre et instantanée.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/[0.07]">
            <div className="flex items-start gap-3 pt-2">
              <Hash className="w-4 h-4 text-[#F97316] mt-1 shrink-0" />
              <p className="text-sm text-[#D1D5DB]">
                Salons textuels et annonces organisés par communauté avec réactions et messages épinglés.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Headphones className="w-4 h-4 text-[#F97316] mt-1 shrink-0" />
              <p className="text-sm text-[#D1D5DB]">
                Salons vocaux temps réel via WebRTC avec détection vocale et contrôles micro instantanés.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <MessageSquare className="w-4 h-4 text-[#F97316] mt-1 shrink-0" />
              <p className="text-sm text-[#D1D5DB]">
                Conversations directes privées et invitations sécurisées par code unique.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-[#F97316] hover:bg-[#FB923C] active:scale-[0.99] text-[#0B0D11] font-semibold text-sm transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316]"
            >
              <span>{loading ? 'Connexion en cours...' : 'Continuer avec Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {error && (
              <p className="text-sm text-rose-400" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-[#6B7280]">
          Onde · Messagerie communautaire temps réel
        </p>
      </div>

      {/* Right visual backdrop */}
      <div className="hidden lg:block lg:col-span-7 relative overflow-hidden bg-[#11141B]">
        <img
          src="/src/assets/images/onde_welcome_backdrop_1797027373176.jpg"
          alt="Studio acoustique Onde"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D11] via-[#0B0D11]/35 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 max-w-xl space-y-2">
          <p className="font-mono text-xs text-[#FDBA74] tracking-wide">
            Audio WebRTC · Salons persistants · Messagerie privée
          </p>
          <p className="font-display text-2xl font-semibold text-white leading-snug">
            Créez votre premier espace ou rejoignez les communautés ouvertes dès votre arrivée.
          </p>
        </div>
      </div>
    </div>
  );
}
