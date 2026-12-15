import {
  AlertTriangle,
  Ban,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import {
  AgreementTerms,
  FinancialSummary,
  LanguageCode,
  LenderShareLinkRecord,
  SealedEvidence,
} from '../../types';
import { formatRupees } from '../../utils/finance';
import { checkTextSafetyGuardrail } from '../../utils/guardrails';
import {
  createLenderShareLink,
  revokeLenderShareLink,
} from '../../utils/roomEvents';
import { AnimatedCheckmark } from '../AnimatedCheckmark';
import { SpeakButton } from '../SpeakButton';

interface ShareLenderTabProps {
  roomId: string;
  agreementId: string;
  workerName: string;
  employerName: string;
  workerLang: LanguageCode;
  terms: AgreementTerms;
  summary: FinancialSummary;
  sealed: SealedEvidence | null;
  isConfirmed: boolean;
  periodLabel: string;
  lenderLinks: LenderShareLinkRecord[];
  onLinkCreated: (link: LenderShareLinkRecord) => void;
  onRefreshLinks: () => Promise<void>;
  onOpenStatementToken: (token: string) => void;
}

const COPY = {
  en: {
    heading: 'Share Read-Only Statement with Lender (Optional)',
    subtitle:
      'Create a 7-day read-only verification link with an unguessable token. Phone numbers and ID numbers are never included.',
    recipientLabel: 'Lender or Institution Name',
    purposeLabel: 'Sharing Purpose',
    consentText:
      'I explicitly consent to share this read-only proof-of-earnings link. Phone numbers and personal IDs are excluded, and I can revoke it anytime.',
    createBtn: 'Create 7-Day Read-Only Link',
    creating: 'Creating link...',
    revokeBtn: 'Revoke Link',
    revokedLabel: 'Revoked',
    openBtn: 'Preview Statement',
    copyBtn: 'Copy Link',
    copied: 'Copied',
    viewsLabel: 'Views',
    expiresLabel: 'Expires',
    emptyLinks: 'No lender statement links created in this room yet.',
    privacyNote: 'Excluded automatically: phone numbers, Aadhaar, PAN, PINs, OTPs.',
    notice: 'No credit score. The lender decides.',
  },
  ta: {
    heading: 'கடன் வழங்குநருடன் பகிர்க (விருப்பம்)',
    subtitle:
      '7 நாட்கள் மட்டும் செல்லுபடியாகும், யூகிக்க முடியாத குறியீடு கொண்ட read-only இணைப்பை உருவாக்கவும். தொலைபேசி எண் மற்றும் அடையாள எண்கள் சேர்க்கப்படாது.',
    recipientLabel: 'நிறுவனம் அல்லது கடன் வழங்குநர் பெயர்',
    purposeLabel: 'பகிர்வு நோக்கம்',
    consentText:
      'இந்த read-only வருமானச் சான்று இணைப்பைப் பகிர நான் வெளிப்படையாக சம்மதிக்கிறேன். தொலைபேசி மற்றும் அடையாள எண்கள் இதில் இல்லை; எப்போது வேண்டுமானாலும் ரத்து செய்யலாம்.',
    createBtn: '7-நாள் Read-Only இணைப்பு உருவாக்கு',
    creating: 'உருவாக்கப்படுகிறது...',
    revokeBtn: 'இணைப்பை ரத்து செய்',
    revokedLabel: 'ரத்து செய்யப்பட்டது',
    openBtn: 'அறிக்கையைப் பார்',
    copyBtn: 'இணைப்பை நகலெடு',
    copied: 'நகலெடுக்கப்பட்டது',
    viewsLabel: 'பார்வைகள்',
    expiresLabel: 'காலாவதி',
    emptyLinks: 'இந்த அறையில் இன்னும் கடன் பகிர்வு இணைப்பு எதுவும் இல்லை.',
    privacyNote: 'தானாகவே நீக்கப்படும் விவரங்கள்: தொலைபேசி எண், ஆதார், பான், PIN, OTP.',
    notice: 'No credit score. The lender decides. (கடன் மதிப்பெண் இல்லை; கடன் வழங்குநரே முடிவு செய்வார்.)',
  },
  hi: {
    heading: 'ऋणदाता के साथ रीड-ओनली स्टेटमेंट साझा करें (वैकल्पिक)',
    subtitle:
      'बिना फ़ोन नंबर और आईडी नंबर के 7-दिन का रीड-ओनली लिंक बनाएं। आप इसे कभी भी रद्द कर सकते हैं।',
    recipientLabel: 'ऋणदाता या संस्था का नाम',
    purposeLabel: 'साझा करने का उद्देश्य',
    consentText:
      'मैं इस रीड-ओनली कमाई प्रमाण लिंक को साझा करने की स्पष्ट सहमति देता/देती हूँ। इसमें फ़ोन नंबर व आईडी शामिल नहीं हैं और मैं इसे कभी भी रद्द कर सकता/सकती हूँ।',
    createBtn: '7-दिन का रीड-ओनली लिंक बनाएं',
    creating: 'लिंक बन रहा है...',
    revokeBtn: 'लिंक रद्द करें',
    revokedLabel: 'रद्द किया गया',
    openBtn: 'स्टेटमेंट देखें',
    copyBtn: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया',
    viewsLabel: 'व्यूज़',
    expiresLabel: 'समाप्ति',
    emptyLinks: 'इस रूम में अभी तक कोई ऋणदाता लिंक नहीं बना है।',
    privacyNote: 'फ़ोन नंबर, आधार, पैन, पिन और ओटीपी पूरी तरह से हटाए जाते हैं।',
    notice: 'No credit score. The lender decides. (कोई क्रेडिट स्कोर नहीं। निर्णय ऋणदाता का।)',
  },
};

export function ShareLenderTab({
  roomId,
  agreementId,
  workerName,
  employerName,
  workerLang,
  terms,
  summary,
  sealed,
  isConfirmed,
  periodLabel,
  lenderLinks,
  onLinkCreated,
  onRefreshLinks,
  onOpenStatementToken,
}: ShareLenderTabProps) {
  const C =
    workerLang === 'ta' ? COPY.ta : workerLang === 'hi' ? COPY.hi : COPY.en;

  const [recipientLabel, setRecipientLabel] = useState(
    'Community Micro-Finance Cooperative'
  );
  const [purpose, setPurpose] = useState('Read-only earnings verification');
  const [consentTicked, setConsentTicked] = useState(false);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const verifiedStatus = sealed
    ? `Sealed (${sealed.assurance})`
    : isConfirmed
    ? 'Both Parties Confirmed'
    : 'Draft Record';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentTicked) return;
    const safety = checkTextSafetyGuardrail(
      `${recipientLabel} ${purpose}`,
      workerLang
    );
    if (!safety.safe) {
      setErrorMsg(
        safety.reason ||
          'Error: Vulgar, abusive, or harsh language is not allowed.'
      );
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const created = await createLenderShareLink({
        roomId,
        consentTicked,
        statement: {
          agreementId,
          workerName,
          employerName,
          workType: terms.workType || 'Work Agreement',
          place: terms.place || 'Worksite',
          periodLabel,
          confirmedDays: summary.confirmedDaysWorked,
          dailyRate: summary.dailyRate,
          totalEarned: summary.totalEarned,
          totalPaid: summary.totalSettled,
          remainingBalance: summary.remainingBalance,
          verifiedStatus,
          sha256Short: (sealed?.sha256Hash || `ZBN-${agreementId}`).slice(0, 16),
          purpose: purpose.trim() || 'Earnings verification',
          recipientLabel: recipientLabel.trim() || 'Lender',
          notice: 'No credit score. The lender decides.',
        },
      });
      if (created) {
        onLinkCreated(created);
        setConsentTicked(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create lender link.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (token: string) => {
    const ok = await revokeLenderShareLink(token, roomId);
    if (ok) {
      await onRefreshLinks();
    }
  };

  const copyUrl = async (token: string) => {
    const url = `${window.location.origin}/statement/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 1800);
    } catch {
      // ignore
    }
  };

  const spokenText =
    workerLang === 'ta'
      ? `${workerName} சம்மதம் அளித்தால் 7 நாட்கள் செல்லுபடியாகும் கடன் பகிர்வு இணைப்பு உருவாகும். தொலைபேசி எண் இதில் சேர்க்கப்படாது. கடன் மதிப்பெண் இல்லை.`
      : workerLang === 'hi'
      ? `${workerName} की स्पष्ट सहमति के बाद ही 7 दिन का रीड-ओनली लिंक बनता है। कोई क्रेडिट स्कोर नहीं है।`
      : `With ${workerName}'s explicit consent, Zubaan creates a 7-day read-only link without phone numbers or IDs. No credit score. The lender decides.`;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-xl font-extrabold text-stone-900">
              {C.heading}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">{C.subtitle}</p>
          </div>
          <SpeakButton
            text={spokenText}
            lang={workerLang}
            variant="primary"
            ariaLabel="Read lender sharing instructions aloud"
          />
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="lender-recipient"
                className="block text-xs font-bold text-stone-700 mb-1"
              >
                {C.recipientLabel}
              </label>
              <input
                id="lender-recipient"
                type="text"
                value={recipientLabel}
                onChange={(e) => setRecipientLabel(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-sm font-semibold text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="lender-purpose"
                className="block text-xs font-bold text-stone-700 mb-1"
              >
                {C.purposeLabel}
              </label>
              <input
                id="lender-purpose"
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-stone-300 px-3.5 text-sm font-semibold text-stone-900"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F4] p-3.5 text-xs text-stone-700 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{C.privacyNote}</span>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border-2 border-stone-200 bg-white p-3.5 cursor-pointer hover:border-emerald-600 transition-colors">
            <input
              type="checkbox"
              checked={consentTicked}
              onChange={(e) => setConsentTicked(e.target.checked)}
              className="mt-0.5 w-5 h-5 accent-emerald-700 shrink-0"
            />
            <span className="text-xs font-bold text-stone-900 leading-relaxed">
              {C.consentText}
            </span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-950 flex items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              <SpeakButton text={errorMsg} lang={workerLang} />
            </div>
          )}

          <button
            type="submit"
            disabled={!consentTicked || creating}
            className="w-full min-h-[52px] rounded-2xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Link2 className="w-4 h-4" />
            <span>{creating ? C.creating : C.createBtn}</span>
          </button>
        </form>

        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-950">
          {C.notice}
        </p>
      </section>

      {/* Created Links List */}
      <section className="rounded-3xl border border-stone-200 bg-white p-5 space-y-4">
        <h3 className="text-base font-extrabold text-stone-900">
          Active &amp; Revoked Lender Links ({lenderLinks.length})
        </h3>

        {lenderLinks.length === 0 ? (
          <div className="text-xs text-stone-500">{C.emptyLinks}</div>
        ) : (
          <div className="space-y-3">
            {lenderLinks.map((link) => {
              const expired = Date.now() > new Date(link.expiresAt).getTime();
              const disabled = link.revoked || expired;
              return (
                <div
                  key={link.token}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    disabled
                      ? 'border-stone-200 bg-stone-50 opacity-75'
                      : 'border-emerald-300 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        {!disabled && <AnimatedCheckmark size={14} tone="emerald" />}
                        <span className="text-sm font-extrabold text-stone-900">
                          {link.statement.recipientLabel}
                        </span>
                        <span className="text-xs font-bold text-stone-500">
                          · {link.statement.agreementId}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-stone-600 break-all">
                        /statement/{link.token} (length {link.token.length} chars)
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-stone-700">
                        <Eye className="w-3.5 h-3.5" />
                        <span>
                          {C.viewsLabel}: {link.viewCount}
                        </span>
                      </span>
                      <span className="text-stone-600">
                        {C.expiresLabel}:{' '}
                        {new Date(link.expiresAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-stone-700 tabular-nums">
                    Earned: {formatRupees(link.statement.totalEarned)} · Paid:{' '}
                    {formatRupees(link.statement.totalPaid)} · Balance:{' '}
                    {formatRupees(link.statement.remainingBalance)} · Phone/IDs excluded
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!disabled ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenStatementToken(link.token)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-stone-900 text-white text-xs font-extrabold flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{C.openBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyUrl(link.token)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs font-extrabold flex items-center gap-1.5"
                        >
                          {copiedToken === link.token ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              <span>{C.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{C.copyBtn}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevoke(link.token)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-red-300 bg-red-50 text-red-900 text-xs font-extrabold flex items-center gap-1.5"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{C.revokeBtn}</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-extrabold text-red-700">
                        {link.revoked ? C.revokedLabel : 'Expired'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
