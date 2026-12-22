'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { BranchPicker } from '@/components/brand/pickers';
import { Page } from '@/components/shell/page';
import { ServicePicker, StaffProfileFields, draftErrors, emptyDraft, type StaffDraft } from '@/components/staff/staff-form';
import { Button } from '@/components/ui/button';
import { CodeInput } from '@/components/ui/code-input';
import { Card } from '@/components/ui/display';
import { PhoneInput } from '@/components/ui/phone-input';
import { staffApi } from '@/lib/api/endpoints';
import { formatPhone } from '@/lib/format';
import { useActiveBrand } from '@/lib/hooks/brands';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * İşçi əlavə etmək: əvvəl nömrə SÜBUT olunur (kod işçinin telefonuna gedir,
 * o oxuyur), sonra kart yaradılır. Sübutsuz nömrə ilə heç nə yaranmır.
 */
export default function NewStaffPage() {
  const { t } = useI18n();
  const router = useRouter();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();

  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const [draft, setDraft] = useState<StaffDraft>(emptyDraft);
  const [services, setServices] = useState<number[]>([]);
  // BİR NEÇƏ FİLİAL (S2): hazırkı filial həmişə seçilidir, digərləri könüllü.
  const { brand, branches, several } = useActiveBrand();
  const [branchIds, setBranchIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const full = phone.length === 9 ? `+994${phone}` : null;

  // Nömrə yazılarkən ipucu — QƏRAR VERMİR, yalnız sahəni rəngləyir.
  const [debounced, setDebounced] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(full), 400);
    return () => clearTimeout(id);
  }, [full]);
  const lookup = useQuery({
    queryKey: ['staff-lookup', venueId, debounced],
    queryFn: () => staffApi.lookup(venueId, debounced!),
    enabled: !!debounced && !verificationId,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const send = async () => {
    if (!full) return;
    setSending(true);
    setCodeError(null);
    try {
      const result = await staffApi.verifyStart(venueId, full);
      setVerificationId(result.verification_id);
      setCooldown(result.resend_available_in ?? 60);
      setCode('');
      toast.success(t('codeSent'));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const confirm = async (value: string) => {
    if (!verificationId || value.length !== 4) return;
    setConfirming(true);
    setCodeError(null);
    try {
      await staffApi.verifyConfirm(verificationId, value);
      setVerified(true);
      setStep(2);
    } catch (error) {
      setCodeError(errorMessage(error, t('authInvalidOtp')));
      setCode('');
    } finally {
      setConfirming(false);
    }
  };

  const create = async () => {
    setSubmitted(true);
    const errors = draftErrors(draft, t);
    if (Object.values(errors).some(Boolean) || !full || !verificationId) return;
    setSaving(true);
    try {
      const staff = await staffApi.create({
        venue_id: venueId,
        first_name: draft.first.trim(),
        last_name: draft.last.trim(),
        title: draft.title.trim() || null,
        email: draft.email.trim() || null,
        bio: draft.bio.trim() || null,
        employment_type: draft.employment,
        phone: full,
        phone_verification_id: verificationId,
        photo_url: draft.photoPath ?? null,
        service_ids: services,
        is_active: true,
        ...(draft.roleId != null ? { venue_role_id: draft.roleId } : {}),
        ...(several && branchIds.some((id) => id !== venueId)
          ? { branch_venue_ids: Array.from(new Set([venueId, ...branchIds])) }
          : {}),
      });
      client.invalidateQueries({ queryKey: qk.staff(venueId) });
      if (brand) client.invalidateQueries({ queryKey: ['brand-people', brand.id] });
      toast.success(t('staffCreated'));
      router.replace(`/staff/${staff.id}`);
    } catch (error) {
      toast.error(errorMessage(error));
      const code = (error as { code?: string }).code;
      if (code === 'STAFF_PHONE_NOT_VERIFIED' || code === 'STAFF_PHONE_MISMATCH') {
        // Sübut vaxtı keçib — nömrəni yenidən təsdiqləmək lazımdır.
        setVerified(false);
        setVerificationId(null);
        setStep(1);
        toast.error(t('phoneVerificationExpired'));
      }
    } finally {
      setSaving(false);
    }
  };

  const hint =
    lookup.data?.status === 'already_here'
      ? { tone: 'text-orange', text: t('staffPhoneAlreadyHere') }
      : lookup.data?.status === 'works_elsewhere'
        ? { tone: 'text-on-info-soft', text: t('staffPhoneWorksElsewhere') }
        : lookup.data?.status === 'available'
          ? { tone: 'text-trend-up', text: t('staffPhoneAvailable') }
          : null;

  return (
    <Page back="/staff" title={t('addStaff')} width="narrow">
      <Steps step={step} />

      {step === 1 ? (
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-start gap-3 rounded-[12px] bg-info-soft p-4 text-on-info-soft">
            <ShieldCheck className="mt-0.5 size-5 shrink-0" />
            <p className="text-[13px] leading-relaxed">{t('staffPhoneVerifyHint')}</p>
          </div>

          <PhoneInput
            label={t('phoneNumber')}
            value={phone}
            onChange={(v) => {
              setPhone(v);
              setVerificationId(null);
              setVerified(false);
            }}
            disabled={!!verificationId}
            autoFocus
          />
          {hint && !verificationId && <p className={cn('mt-2 text-[12.5px] font-medium', hint.tone)}>{hint.text}</p>}

          {!verificationId ? (
            <Button className="mt-5" block size="lg" disabled={!full} loading={sending} onClick={send}>
              {t('sendCode')}
            </Button>
          ) : (
            <div className="mt-6 animate-fade-in">
              <p className="text-[15px] font-semibold text-strong">{t('webVerifyStaffPhone')}</p>
              <p className="mt-1 text-[13px] text-muted">{t('webVerifyStaffPhoneHint', { phone: formatPhone(full) })}</p>
              <div className="mt-4">
                <CodeInput value={code} onChange={setCode} onComplete={confirm} error={!!codeError} disabled={confirming} />
                {codeError && <p className="mt-2 text-[13px] text-red">{codeError}</p>}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button loading={confirming} disabled={code.length !== 4} onClick={() => confirm(code)}>
                  {t('confirmCode')}
                </Button>
                <Button variant="ghost" disabled={cooldown > 0 || sending} onClick={send}>
                  {cooldown > 0 ? t('resendCodeIn', { seconds: cooldown }) : t('resendCode')}
                </Button>
                <Button
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    setVerificationId(null);
                    setCode('');
                    toast.info(t('phoneVerificationCancelled'));
                  }}
                >
                  {t('cancelVerification')}
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="flex items-center gap-3 p-4">
            <CheckCircle2 className="size-5 text-trend-up" />
            <span className="flex-1 text-[14px] font-medium text-strong">{formatPhone(full)}</span>
            {verified && <span className="text-[12.5px] font-medium text-trend-up">{t('statusApproved')}</span>}
          </Card>
          <Card className="p-5 sm:p-6">
            <StaffProfileFields draft={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} submitted={submitted} />
          </Card>
          {several && (
            <Card className="p-5 sm:p-6">
              <p className="text-[15px] font-semibold text-strong">{t('brStaffBranches')}</p>
              <p className="mt-0.5 mb-3 text-[12.5px] text-subtle">{t('brNewStaffBranchesHint')}</p>
              <BranchPicker
                branches={branches}
                value={Array.from(new Set([venueId, ...branchIds]))}
                onChange={setBranchIds}
                locked={[venueId]}
              />
            </Card>
          )}
          <Card className="p-5 sm:p-6">
            <p className="mb-3 text-[15px] font-semibold text-strong">{t('services')}</p>
            <ServicePicker value={services} onChange={setServices} />
          </Card>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => router.push('/staff')}>
              {t('cancel')}
            </Button>
            <Button size="lg" loading={saving} onClick={create}>
              {t('addStaff')}
            </Button>
          </div>
        </div>
      )}
    </Page>
  );
}

function Steps({ step }: { step: 1 | 2 }) {
  const { t } = useI18n();
  return (
    <div className="mb-5">
      <p className="mb-2 text-[12.5px] font-medium text-subtle">{t('webStep', { current: step, total: 2 })}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {[1, 2].map((i) => (
          <span key={i} className={cn('h-1.5 rounded-full transition', i <= step ? 'bg-orange' : 'bg-tile-strong')} />
        ))}
      </div>
    </div>
  );
}
