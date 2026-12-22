'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus, Loader2, LogOut, Pencil, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { LogoutDialog } from '@/components/auth/logout-dialog';
import { LocationField, type GeoPoint } from '@/components/brand/map-picker';
import { CategoryPicker, KindPicker, useCategoryLabel, useKindLabel } from '@/components/brand/pickers';
import { DocumentRow, LegalFormPicker, useDocLabel, type LocalFile } from '@/components/onboarding/documents';
import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { Checkbox, Input, Textarea } from '@/components/ui/field';
import type { BrandKind } from '@/lib/api/brands';
import {
  mediaApi,
  referralApi,
  AGREEMENTS,
  venueApi,
  verificationApi,
} from '@/lib/api/endpoints';
import { useKinds } from '@/lib/hooks/brands';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';
import { useVenueStore } from '@/stores/venue';

type Draft = {
  kind: BrandKind | null;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  /** Filialın qısa adı: "Nərimanov" (könüllü). */
  branchLabel: string;
  point: GeoPoint | null;
  /** Gözəllik — ToFun kateqoriya id-ləri, restoran — mətbəx kodları. */
  categories: string[];
  inviteCode: string;
  logo: LocalFile | null;
  photos: LocalFile[];
  legalForm: string | null;
  documents: Record<string, LocalFile>;
  accepted: boolean;
};

const EMPTY: Draft = {
  // Gözəllik salonu susmaqla seçilidir (İlkin) — restoran bir kliklə.
  kind: 'beauty',
  name: '',
  description: '',
  phone: '',
  email: '',
  address: '',
  branchLabel: '',
  point: null,
  categories: [],
  inviteCode: '',
  logo: null,
  photos: [],
  legalForm: null,
  documents: {},
  accepted: false,
};

const toLocal = (file: File): LocalFile => ({ file, name: file.name, size: file.size });

/**
 * İlk qeydiyyat — mobil `BusinessOnboardingFlow`: profil → sənədlər → yoxla və
 * imzala. Heç nə sona qədər göndərilmir: şəkil və sənəd açarları məkanın
 * id-sini daşıyır, məkan isə yalnız qeydiyyatla yaranır.
 */
export function OnboardingFlow() {
  const { t } = useI18n();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const setActive = useVenueStore((s) => s.setActiveVenueId);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const legalForms = useQuery({ queryKey: ['legal-forms'], queryFn: verificationApi.legalForms, staleTime: 10 * 60_000 });
  const activeForms = useMemo(() => (legalForms.data ?? []).filter((f) => f.is_active), [legalForms.data]);
  const form = activeForms.find((f) => f.code === draft.legalForm) ?? null;

  // Siyahı gələndə birinci aktiv forma seçilir (admin paneldəki sıra ilə).
  useEffect(() => {
    if (!draft.legalForm && activeForms[0]) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft((d) => ({ ...d, legalForm: activeForms[0].code }));
    }
  }, [activeForms, draft.legalForm]);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const missingDocs = (form?.documents ?? []).filter((d) => d.is_required && !draft.documents[d.code]).length;
  const profileValid =
    draft.kind !== null &&
    draft.name.trim().length >= 2 &&
    draft.address.trim().length >= 3 &&
    draft.point !== null &&
    // Restoranın mətbəxi qeydiyyatda soruşulmur — sonra "Restoran parametrləri"ndə.
    (draft.kind === 'restaurant' || draft.categories.length > 0);

  const next = () => {
    setSubmitted(true);
    if (step === 0 && !profileValid) return;
    setSubmitted(false);
    setStep((s) => Math.min(2, s + 1));
    window.scrollTo({ top: 0 });
  };

  /** Ardıcıllıq məcburidir: qeydiyyat → qalan hər şey (best effort). */
  const submit = async () => {
    setBusy(true);
    let failures = 0;
    let venueId = 0;
    try {
      const result = await verificationApi.register({
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        address: draft.address.trim(),
        phone: draft.phone.trim() || undefined,
        email: draft.email.trim() || undefined,
        legal_form: draft.legalForm ?? undefined,
        // NÖV, KATEQORİYA, FİLİAL (S1): server məkanı və ilk filialı birlikdə yaradır.
        vertical: draft.kind ?? 'beauty',
        categories: draft.categories,
        branch_label: draft.branchLabel.trim() || undefined,
        latitude: draft.point?.lat,
        longitude: draft.point?.lng,
      });
      venueId = Number(result?.venue_id ?? result?.id ?? 0);
      if (!venueId) throw new Error('registration returned no venue_id');
    } catch (error) {
      toast.error(errorMessage(error));
      // Məkan artıq yaranıbsa, ikinci dəfə yaratmamaq üçün siyahını yeniləyirik.
      client.invalidateQueries({ queryKey: qk.venues });
      setBusy(false);
      return;
    }

    const attempt = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch {
        failures++;
      }
    };

    if (draft.inviteCode.trim()) {
      // Rədd olunmuş kod uğursuzluq sayılmır — mobil kimi.
      await referralApi.claim(venueId, draft.inviteCode.trim(), 'code').catch(() => null);
    }
    if (draft.legalForm) await attempt(() => verificationApi.setLegalForm(venueId, draft.legalForm!));
    if (draft.logo) {
      await attempt(async () => {
        const media = await mediaApi.upload(draft.logo!.file, 'venue_logo', venueId);
        await venueApi.update(venueId, { logo_url: media.path });
      });
    }
    // Ardıcıl: `/storage/upload` dəqiqədə 60 sorğu ilə məhdudlaşdırılıb.
    for (const photo of draft.photos) {
      await attempt(async () => {
        const media = await mediaApi.upload(photo.file, 'venue_photo', venueId);
        await venueApi.addPhoto(venueId, media.path);
      });
    }
    for (const [kind, doc] of Object.entries(draft.documents)) {
      await attempt(async () => {
        const media = await mediaApi.upload(doc.file, 'business_document', venueId);
        await verificationApi.addDocument(venueId, {
          kind,
          file_path: media.path,
          original_name: media.original_name || doc.name,
          mime: media.mime,
          size_bytes: media.size,
        });
      });
    }
    // Məkan artıq var: yoxlamaya göndərmək alınmasa, doğrulama ekranından yenidən cəhd olunur.
    await verificationApi.submit(venueId).catch(() => null);

    if (failures) toast.warning(t('webSomeStepsFailed'), { duration: 8000 });
    else toast.success(t('verificationSubmittedHint'));
    setActive(venueId);
    client.invalidateQueries({ queryKey: ['brands'] });
    await client.invalidateQueries({ queryKey: qk.venues });
    setBusy(false);
  };

  const titles = [t('webOnboardingStep1'), t('webOnboardingStep2'), t('webOnboardingStep3')];
  const subtitles = [t('businessProfileSubtitle'), t('registrationDocumentsSubtitle'), t('reviewAndSignSubtitle')];

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-20 border-b border-divider bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <div className="flex items-center gap-2.5">
            <Image src="/images/logo.png" alt="" width={30} height={30} className="rounded-lg" />
            <span className="text-[15px] font-bold text-strong">ToFun Business</span>
          </div>
          <Button variant="ghost" size="sm" icon={<LogOut className="size-4" />} onClick={() => setLogoutOpen(true)}>
            {t('logout')}
          </Button>
        </div>
      </header>
      <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} />

      <main className="mx-auto max-w-3xl px-5 pt-8 pb-40">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-strong"
          >
            <ArrowLeft className="size-4" />
            {t('back')}
          </button>
        )}
        <p className="text-[12.5px] font-medium text-subtle">{t('stepOf', { current: step + 1, total: 3 })}</p>
        <div className="mt-2 mb-6 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-colors', i <= step ? 'bg-orange' : 'bg-tile-strong')} />
          ))}
        </div>
        <h1 className="text-[26px] font-bold tracking-tight text-strong">{titles[step]}</h1>
        <p className="mt-1.5 mb-7 text-[14px] text-muted">{subtitles[step]}</p>

        <div key={step} className="animate-fade-in">
          {step === 0 && <ProfileStep draft={draft} set={set} submitted={submitted} />}
          {step === 1 &&
            (legalForms.isLoading ? (
              <Skeleton className="h-72 rounded-2xl" />
            ) : legalForms.isError ? (
              <ErrorState title={t('somethingWentWrong')} onRetry={() => legalForms.refetch()} />
            ) : (
              <div className="space-y-6">
                <section>
                  <p className="mb-3 text-[14px] font-semibold text-strong">{t('webChooseLegalForm')}</p>
                  <LegalFormPicker
                    forms={activeForms}
                    value={draft.legalForm}
                    onChange={(code) => {
                      // Yeni siyahıda olmayan sənədlər atılır — heç kim istəməyən yerə yüklənməsin.
                      const allowed = new Set(activeForms.find((f) => f.code === code)?.documents.map((d) => d.code));
                      set({
                        legalForm: code,
                        documents: Object.fromEntries(Object.entries(draft.documents).filter(([k]) => allowed.has(k))),
                      });
                    }}
                  />
                </section>
                {form && (
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-[14px] font-semibold text-strong">{t('requiredDocuments')}</p>
                      <span className="text-[12.5px] text-subtle">
                        {t('uploadedCount', { done: Object.keys(draft.documents).length, total: form.documents.length })}
                      </span>
                    </div>
                    <p className="mb-3 text-[12.5px] text-subtle">{t('documentFormatsHint')}</p>
                    <ul className="space-y-2.5">
                      {form.documents.map((doc) => (
                        <DocumentRow
                          key={doc.code}
                          doc={doc}
                          local={draft.documents[doc.code]}
                          onPick={(file) => set({ documents: { ...draft.documents, [doc.code]: toLocal(file) } })}
                          onRemove={() => {
                            const rest = { ...draft.documents };
                            delete rest[doc.code];
                            set({ documents: rest });
                          }}
                        />
                      ))}
                    </ul>
                  </section>
                )}
                <p className="rounded-[12px] bg-tile px-4 py-3 text-[12.5px] text-muted">{t('settlementNotCollected')}</p>
              </div>
            ))}
          {step === 2 && <ReviewStep draft={draft} set={set} formLabel={form?.label ?? form?.code ?? '—'} goTo={setStep} />}
        </div>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-divider bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-end gap-3 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {step < 2 ? (
            <Button size="lg" className="min-w-40" onClick={next} disabled={step === 1 && !form}>
              {t('continueText')}
            </Button>
          ) : (
            <Button size="lg" className="min-w-48" loading={busy} disabled={missingDocs > 0 || !draft.accepted} onClick={submit}>
              {busy
                ? t('webCreatingBusiness')
                : missingDocs > 0
                  ? t('documentsRemaining', { count: missingDocs })
                  : !draft.accepted
                    ? t('webAcceptToContinue')
                    : t('signAndSubmit')}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

function ProfileStep({ draft, set, submitted }: { draft: Draft; set: (p: Partial<Draft>) => void; submitted: boolean }) {
  const { t } = useI18n();
  const kinds = useKinds();
  const kind = (kinds.data ?? []).find((k) => k.code === draft.kind) ?? null;
  const logoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const logoUrl = useMemo(() => (draft.logo ? URL.createObjectURL(draft.logo.file) : null), [draft.logo]);
  const photoUrls = useMemo(() => draft.photos.map((p) => URL.createObjectURL(p.file)), [draft.photos]);

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <p className="text-[14px] font-semibold text-strong">{t('brWhatKind')}</p>
        <p className="mt-0.5 mb-4 text-[12.5px] text-subtle">{t('brWhatKindHint')}</p>
        {kinds.isLoading ? (
          <Skeleton className="h-20" />
        ) : (
          <KindPicker
            kinds={kinds.data ?? []}
            value={draft.kind}
            // Növ dəyişəndə kateqoriyalar başqa siyahıdandır — sıfırlanır.
            onChange={(k) => set({ kind: k, categories: k === draft.kind ? draft.categories : [] })}
          />
        )}
        {submitted && !draft.kind && <p className="mt-2 text-[12px] text-red">{t('brPickKind')}</p>}
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => logoInput.current?.click()}
            className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-tile text-subtle hover:border-primary hover:text-primary"
            aria-label={t('logo')}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logoUrl ? <img src={logoUrl} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6" />}
          </button>
          <div>
            <p className="text-[14px] font-semibold text-strong">{t('logo')}</p>
            <p className="text-[12.5px] text-subtle">{t('logoHint')}</p>
          </div>
          <input
            ref={logoInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) set({ logo: toLocal(f) });
              e.target.value = '';
            }}
          />
        </div>
        <Input
          label={t('businessName')}
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
          error={submitted && draft.name.trim().length < 2 ? t('authNameTooShort') : null}
          maxLength={120}
        />
        <Textarea
          label={t('shortDescription')}
          optionalLabel={t('optional')}
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
          placeholder={t('describeYourBusiness')}
          rows={3}
          maxLength={2000}
        />
        <div>
          <p className="mb-3 text-[12.5px] text-subtle">{t('venueContactHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('phoneNumber')} optionalLabel={t('optional')} type="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />
            <Input label={t('emailAddress')} optionalLabel={t('optional')} type="email" value={draft.email} onChange={(e) => set({ email: e.target.value })} />
          </div>
        </div>
      </Card>

      {kind?.code === 'restaurant' && (
        <p className="rounded-[10px] bg-tile px-3.5 py-3 text-[13px] text-muted">{t('brRestaurantLaterHint')}</p>
      )}
      {kind && kind.code !== 'restaurant' && (
        <Card className="p-5 sm:p-6">
          <p className="text-[14px] font-semibold text-strong">{t('webTofunCategories')}</p>
          <p className="mt-0.5 mb-4 text-[12.5px] text-subtle">{t('webTofunCategoriesHint')}</p>
          <CategoryPicker
            kind={kind.code}
            catalogue={kind.categories}
            value={draft.categories}
            onChange={(categories) => set({ categories })}
            max={kind.max_categories}
          />
          {submitted && draft.categories.length === 0 && <p className="mt-2 text-[12px] text-red">{t('brPickCategory')}</p>}
        </Card>
      )}

      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <p className="text-[14px] font-semibold text-strong">{t('brFirstBranch')}</p>
          <p className="mt-0.5 text-[12.5px] text-subtle">{t('brFirstBranchHint')}</p>
        </div>
        <Input
          label={t('brBranchLabel')}
          optionalLabel={t('optional')}
          value={draft.branchLabel}
          onChange={(e) => set({ branchLabel: e.target.value })}
          placeholder={t('brBranchLabelHint')}
          maxLength={80}
        />
        <LocationField
          address={draft.address}
          onAddress={(address) => set({ address })}
          point={draft.point}
          onPoint={(point) => set({ point })}
          error={submitted && draft.address.trim().length < 3 ? t('requiredField') : null}
          pointError={submitted && !draft.point ? t('brPickPoint') : null}
        />
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-[14px] font-semibold text-strong">{t('coverAndGalleryPhotos')}</p>
          <Button size="sm" variant="outline" icon={<ImagePlus className="size-4" />} onClick={() => photoInput.current?.click()}>
            {t('addPhoto')}
          </Button>
        </div>
        <p className="mb-4 text-[12.5px] text-subtle">{t('coverPhotosHint')}</p>
        {draft.photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {draft.photos.map((p, i) => (
              <div key={`${p.name}-${i}`} className="group relative aspect-square overflow-hidden rounded-[12px] bg-tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrls[i]} alt="" className="size-full object-cover" />
                {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-overlay px-2 text-[10.5px] font-semibold text-white">{t('cover')}</span>}
                <button
                  type="button"
                  onClick={() => set({ photos: draft.photos.filter((_, j) => j !== i) })}
                  className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-overlay text-white"
                  aria-label={t('webRemove')}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <input
          ref={photoInput}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []).filter((f) => f.size <= 8 * 1024 * 1024);
            set({ photos: [...draft.photos, ...files.map(toLocal)] });
            e.target.value = '';
          }}
        />
      </Card>

      <Card className="p-5 sm:p-6">
        <InviteCodeField value={draft.inviteCode} onChange={(inviteCode) => set({ inviteCode })} />
      </Card>
    </div>
  );
}

function InviteCodeField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value.trim()), 500);
    return () => clearTimeout(id);
  }, [value]);
  const lookup = useQuery({
    queryKey: ['referral-code', debounced],
    queryFn: () => referralApi.lookup(debounced),
    enabled: debounced.length >= 4,
    retry: false,
    staleTime: 60_000,
  });

  const hint = !debounced
    ? t('inviteCodeOptional')
    : lookup.isFetching
      ? t('inviteCodeChecking')
      : lookup.data
        ? `✓ ${lookup.data.venue_name}`
        : lookup.isError
          ? t('inviteCodeNotFound')
          : t('inviteCodeOptional');

  return (
    <Input
      label={t('inviteCodeField')}
      optionalLabel={t('optional')}
      value={value}
      onChange={(e) => onChange(e.target.value.toUpperCase())}
      placeholder={t('inviteCodeHint')}
      hint={hint}
      trailing={lookup.isFetching ? <Loader2 className="size-4 animate-spin text-subtle" /> : undefined}
      maxLength={20}
    />
  );
}

function ReviewStep({
  draft,
  set,
  formLabel,
  goTo,
}: {
  draft: Draft;
  set: (p: Partial<Draft>) => void;
  formLabel: string;
  goTo: (step: number) => void;
}) {
  const { t } = useI18n();
  const docLabel = useDocLabel();
  const kindLabel = useKindLabel();
  const catLabel = useCategoryLabel();
  const kinds = useKinds();
  const catalogue = (kinds.data ?? []).find((k) => k.code === draft.kind)?.categories ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <ReviewHead title={t('profileAndLocation')} onEdit={() => goTo(0)} />
        <dl className="mt-3 grid gap-2 text-[13.5px]">
          {draft.kind && <Row label={t('brKind')} value={kindLabel(draft.kind)} />}
          <Row label={t('name')} value={draft.name} />
          {draft.categories.length > 0 && draft.kind && (
            <Row
              label={draft.kind === 'restaurant' ? t('dnCuisines') : t('webTofunCategories')}
              value={draft.categories.map((c) => catLabel(draft.kind!, c, catalogue.find((x) => x.code === c)?.name)).join(', ')}
            />
          )}
          {draft.branchLabel.trim() && <Row label={t('brBranchLabel')} value={draft.branchLabel.trim()} />}
          <Row label={t('address')} value={draft.address} />
          {draft.phone && <Row label={t('phone')} value={draft.phone} />}
          {draft.email && <Row label={t('email')} value={draft.email} />}
        </dl>
      </Card>
      <Card className="p-5">
        <ReviewHead title={t('documents')} onEdit={() => goTo(1)} />
        <dl className="mt-3 grid gap-2 text-[13.5px]">
          <Row label={t('type')} value={formLabel} />
          {Object.keys(draft.documents).map((code) => (
            <Row key={code} label={docLabel({ code })} value={t('uploaded')} />
          ))}
        </dl>
      </Card>
      <Card className="p-5">
        <p className="mb-3 text-[14px] font-semibold text-strong">{t('agreements')}</p>
        <ul className="divide-y divide-divider">
          {AGREEMENTS.map((a) => (
            <li key={a.slug} className="flex items-center justify-between py-2.5 text-[13.5px]">
              <span className="text-strong">{t(a.label)}</span>
              <a href={`/legal/${a.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                {t('read')}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-3 rounded-[12px] bg-tile p-2">
          <Checkbox checked={draft.accepted} onChange={(accepted) => set({ accepted })} label={t('acceptAgreements')} />
        </div>
      </Card>
    </div>
  );
}

function ReviewHead({ title, onEdit }: { title: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-[14px] font-semibold text-strong">{title}</p>
      <button type="button" onClick={onEdit} className="flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-tile hover:text-strong" aria-label="Edit">
        <Pencil className="size-4" />
      </button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-strong">{value}</dd>
    </div>
  );
}
