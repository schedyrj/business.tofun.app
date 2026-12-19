'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpRight, BadgeCheck, Building2, Clock, Info, Landmark, Lock, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { NotAvailable, useMoney } from '@/components/referral/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { Input } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { isApiError } from '@/lib/api/client';
import { paymentsApi, referralApi } from '@/lib/api/endpoints';
import { dayMonthShort, dayMonthTime } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useAccess, useInviteEarn, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Wallet, WalletEntry } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function WalletPage() {
  const { t } = useI18n();
  const fmt = useMoney();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const { enabled, canEditPayout } = useInviteEarn();
  const { isOwner, can } = useAccess();
  const feesVisible = isOwner || can('payments.manage');
  const [tab, setTab] = useState<'bonuses' | 'fees'>('bonuses');
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);

  const wallet = useQuery({ queryKey: qk.wallet(venueId), queryFn: () => referralApi.wallet(venueId), enabled });
  const refresh = () => {
    client.invalidateQueries({ queryKey: qk.wallet(venueId) });
    client.invalidateQueries({ queryKey: qk.walletHistory(venueId) });
    client.invalidateQueries({ queryKey: qk.referralHub(venueId) });
  };

  const cancel = useMutation({
    mutationFn: (id: number) => referralApi.cancelWithdrawal(venueId, id),
    onSuccess: () => {
      toast.success(t('inviteWithdrawalCancelled'));
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!enabled) {
    return (
      <Page back="/referral" title={t('inviteWallet')} width="narrow">
        <NotAvailable />
      </Page>
    );
  }

  const w = wallet.data;
  const min = w ? fmt(w.min_withdrawal) : '';
  const account = w?.payout_account;
  const accountLabel = account ? [account.bank_name, `•• ${account.iban_last4}`].filter(Boolean).join(' ') : '';

  const blockedText = (data: Wallet) => {
    switch (data.withdraw_blocked_reason) {
      case 'WITHDRAWAL_IN_PROGRESS':
        return t('inviteBlockedInProgress');
      case 'PAYOUT_ACCOUNT_REQUIRED':
        return t('inviteNoBankAccount', { min: fmt(data.min_withdrawal) });
      default:
        return t('inviteBlockedBelowMin', { min: fmt(data.min_withdrawal) });
    }
  };

  return (
    <Page back="/referral" title={t('inviteWallet')} width="narrow">
      {wallet.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : wallet.isError || !w ? (
        isApiError(wallet.error, 'FEATURE_DISABLED') ? (
          <NotAvailable />
        ) : (
          <ErrorState title={t('inviteWalletNotLoaded')} onRetry={() => wallet.refetch()} />
        )
      ) : (
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <p className="text-[13px] font-medium text-subtle">{t('inviteBonusBalance')}</p>
            <p className="mt-1 text-[32px] leading-none font-bold tracking-tight text-strong">
              {fmt(w.balance.available, 2)}
              <span className="ml-2 text-[14px] font-medium text-subtle">{t('inviteAvailableWord')}</span>
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-divider pt-4">
              <Figure label={t('invitePendingLabel')} value={fmt(w.balance.pending, 2)} />
              <Figure label={t('inviteEarned')} value={fmt(w.balance.earned, 2)} />
              <Figure label={t('inviteUsed')} value={fmt(w.balance.used, 2)} />
            </div>
          </Card>

          {w.open_withdrawal && (
            <Card
              className={cn(
                'flex flex-wrap items-start gap-3 p-4',
                w.open_withdrawal.status === 'processing' ? 'bg-info-soft' : 'bg-notice-soft',
              )}
            >
              <Clock className={cn('mt-0.5 size-5 shrink-0', w.open_withdrawal.status === 'processing' ? 'text-on-info-soft' : 'text-orange')} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-strong">
                  {w.open_withdrawal.status === 'processing'
                    ? t('inviteWithdrawalProcessing', { amount: fmt(w.open_withdrawal.amount, 2) })
                    : t('inviteWithdrawalRequested', { amount: fmt(w.open_withdrawal.amount, 2) })}
                </p>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  {w.open_withdrawal.status === 'processing' ? t('inviteWithdrawalProcessingHint') : t('inviteWithdrawalHint')}
                </p>
              </div>
              {w.open_withdrawal.status === 'requested' && (
                <Button
                  variant="outline"
                  size="sm"
                  loading={cancel.isPending}
                  onClick={async () => {
                    const ok = await confirm({
                      title: t('inviteCancelWithdrawalTitle'),
                      message: t('inviteCancelWithdrawalBody'),
                      confirmLabel: t('inviteCancelWithdrawal'),
                    });
                    if (ok) cancel.mutate(w.open_withdrawal!.id);
                  }}
                >
                  {t('inviteCancelWithdrawal')}
                </Button>
              )}
            </Card>
          )}

          <Card className="divide-y divide-divider overflow-hidden">
            <button
              type="button"
              onClick={() => (w.can_withdraw ? setWithdrawOpen(true) : toast.info(blockedText(w)))}
              className={cn('flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-tile sm:px-5', !w.can_withdraw && account && 'opacity-60')}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-on-success-soft">
                <ArrowDownToLine className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-medium text-strong">{t('inviteWithdrawTitle')}</span>
                <span className="block truncate text-[12.5px] text-subtle">
                  {account
                    ? t('inviteWithdrawAccount', { account: accountLabel, min })
                    : canEditPayout
                      ? t('inviteNoBankAccount', { min })
                      : t('inviteNoBankAccountOwner', { min })}
                </span>
              </span>
              <span className="text-[13px] font-semibold text-primary">{t('inviteWithdraw')}</span>
            </button>
            <button
              type="button"
              onClick={() => (canEditPayout ? setBankOpen(true) : toast.info(t('inviteBankOwnerOnly')))}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-tile sm:px-5"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tile text-strong">
                <Landmark className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-medium text-strong">{t('inviteBankAccount')}</span>
                <span className="flex items-center gap-1 truncate text-[12.5px] text-subtle">
                  {account ? (
                    <>
                      {account.verified && <BadgeCheck className="size-3.5 text-trend-up" />}
                      {account.iban_masked} · {account.verified ? t('inviteBankVerified') : t('inviteBankNotVerified')}
                    </>
                  ) : canEditPayout ? (
                    t('inviteBankAdd')
                  ) : (
                    t('inviteBankOwnerOnlyShort')
                  )}
                </span>
              </span>
              {canEditPayout ? (
                <span className="text-[13px] font-semibold text-primary">{account ? t('edit') : t('inviteBankAdd')}</span>
              ) : (
                <Lock className="size-4 text-faint" />
              )}
            </button>
          </Card>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-strong">{t('inviteHistory')}</h2>
              {feesVisible && (
                <Segmented
                  size="sm"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: 'bonuses', label: t('inviteTabBonuses') },
                    { value: 'fees', label: t('inviteTabFees') },
                  ]}
                />
              )}
            </div>
            {tab === 'bonuses' || !feesVisible ? <BonusHistory /> : <FeeHistory />}
          </section>
        </div>
      )}

      {w && (
        <WithdrawModal
          open={withdrawOpen}
          onClose={() => setWithdrawOpen(false)}
          wallet={w}
          accountLabel={accountLabel}
          onDone={refresh}
        />
      )}
      <BankModal open={bankOpen} onClose={() => setBankOpen(false)} wallet={w} onDone={refresh} />
    </Page>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[12px] text-subtle">{label}</p>
      <p className="text-[15px] font-semibold text-strong">{value}</p>
    </div>
  );
}

function BonusHistory() {
  const { t, intl } = useI18n();
  const fmt = useMoney();
  const venueId = useVenueId();
  const list = useInfiniteQuery({
    queryKey: qk.walletHistory(venueId),
    queryFn: ({ pageParam }) => referralApi.history(venueId, { per_page: 30, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  const title = (e: WalletEntry) => {
    switch (e.kind) {
      case 'business_bonus':
        return e.name ? t('inviteEntryBusinessBonus', { name: e.name }) : t('inviteEntryBusinessBonusLabel');
      case 'withdrawal':
        return t('inviteEntryWithdrawal');
      case 'withdrawal_reversal':
        return t('inviteEntryReversal');
      case 'expiry':
        return t('inviteEntryExpiry');
      case 'adjustment':
        return e.title ?? t('inviteEntryAdjustment');
      default:
        return e.title ?? t('inviteEntryOther');
    }
  };
  const subtitle = (e: WalletEntry) => {
    if (e.status === 'pending' && e.available_at) return t('inviteOnHoldUntil', { date: dayMonthShort(e.available_at, intl) });
    const wd: Record<string, string> = {
      requested: t('inviteWdRequested'),
      processing: t('inviteWdProcessing'),
      paid: t('inviteWdPaid'),
      rejected: t('inviteWdRejected'),
      cancelled: t('inviteWdCancelled'),
    };
    const parts = [dayMonthTime(e.created_at, intl)];
    if (e.withdrawal_status && wd[e.withdrawal_status]) parts.push(wd[e.withdrawal_status]);
    return parts.join(' · ');
  };

  if (list.isLoading) return <Skeleton className="h-48 rounded-2xl" />;
  if (list.isError) return <ErrorState title={t('inviteHistoryNotLoaded')} onRetry={() => list.refetch()} />;
  if (!items.length) return <EmptyState icon={Receipt} title={t('inviteHistoryEmpty')} />;

  return (
    <>
      <Card className="divide-y divide-divider overflow-hidden">
        {items.map((e) => (
          <div key={e.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full',
                e.amount >= 0 ? 'bg-success-soft text-on-success-soft' : 'bg-tile text-muted',
              )}
            >
              {e.amount >= 0 ? <Building2 className="size-4" /> : <ArrowUpRight className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-strong">{title(e)}</p>
              <p className="truncate text-[12px] text-subtle">{subtitle(e)}</p>
            </div>
            <span className={cn('text-[14px] font-semibold', e.status === 'pending' ? 'text-subtle' : e.amount >= 0 ? 'text-trend-up' : 'text-strong')}>
              {e.amount >= 0 ? '+' : ''}
              {fmt(e.amount, 2)}
            </span>
          </div>
        ))}
      </Card>
      {list.hasNextPage && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {t('webLoadMore')}
          </Button>
        </div>
      )}
    </>
  );
}

/** Məlumat üçündür: cərimələr bonus balansına girmir və buradan çıxarılmır. */
function FeeHistory() {
  const { t, intl } = useI18n();
  const fmt = useMoney();
  const venueId = useVenueId();
  const list = useInfiniteQuery({
    queryKey: qk.payments(venueId, 'fees'),
    queryFn: ({ pageParam }) => paymentsApi.list(venueId, { kind: 'fee', per_page: 30, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-3">
      <div className="flex gap-3 rounded-[12px] bg-info-soft p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-on-info-soft" />
        <div className="text-[12.5px] text-strong">
          <p className="font-semibold">{t('inviteFeesNoteTitle')}</p>
          <p className="mt-0.5 text-muted">{t('inviteFeesNoteBody')}</p>
          <Link href="/payments" className="mt-1.5 inline-block font-semibold text-primary hover:underline">
            {t('inviteFeesOpenPayments')}
          </Link>
        </div>
      </div>
      {list.isLoading ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : list.isError ? (
        <ErrorState title={t('inviteFeesNotLoaded')} onRetry={() => list.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={Receipt} title={t('inviteFeesEmpty')} subtitle={t('inviteFeesEmptyHint')} />
      ) : (
        <Card className="divide-y divide-divider overflow-hidden">
          {items.map((p) => (
            <Link key={p.id} href={`/payments/${p.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-tile sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-strong">
                  {(p.kind === 'no_show_fee' ? t('inviteEntryNoShowFee') : t('inviteEntryLateCancelFee')) +
                    (p.customer_name ? ` · ${p.customer_name}` : '')}
                </p>
                <p className="text-[12px] text-subtle">{dayMonthTime(p.occurred_at, intl)}</p>
              </div>
              <span className="text-[14px] font-semibold text-strong">{fmt(p.amount, 2)}</span>
            </Link>
          ))}
        </Card>
      )}
      {list.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {t('webLoadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}

function WithdrawModal({
  open,
  onClose,
  wallet,
  accountLabel,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  wallet: Wallet;
  accountLabel: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const fmt = useMoney();
  const venueId = useVenueId();
  const errorMessage = useErrorMessage();
  const available = wallet.balance.available;
  const [value, setValue] = useState(String(available));
  const [error, setError] = useState<string | null>(null);
  const amount = Number(value.replace(',', '.'));

  const submit = useMutation({
    mutationFn: () => referralApi.withdraw(venueId, amount === available ? undefined : amount),
    onSuccess: () => {
      toast.success(t('inviteWithdrawRequested'));
      onDone();
      onClose();
    },
    onError: (e) => {
      if (isApiError(e, 'WITHDRAWAL_ABOVE_BALANCE')) return setError(t('inviteAboveBalance'));
      if (isApiError(e, 'WITHDRAWAL_BELOW_MINIMUM')) return setError(t('inviteBlockedBelowMin', { min: fmt(wallet.min_withdrawal) }));
      toast.error(errorMessage(e));
    },
  });

  const go = () => {
    if (!amount || amount <= 0) return setError(t('inviteAmountInvalid'));
    if (amount > available) return setError(t('inviteAboveBalance'));
    if (amount < wallet.min_withdrawal) return setError(t('inviteBlockedBelowMin', { min: fmt(wallet.min_withdrawal) }));
    submit.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('inviteWithdrawTitle')}
      size="sm"
      footer={
        <Button block size="lg" loading={submit.isPending} onClick={go}>
          {t('inviteWithdrawConfirm', { amount: amount > 0 ? fmt(amount, 2) : '' })}
        </Button>
      }
    >
      <p className="mb-3 text-[13px] text-muted">{t('inviteWithdrawAvailable', { amount: fmt(available, 2) })}</p>
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <Input
            label={t('amount')}
            inputMode="decimal"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.replace(/[^\d.,]/g, ''));
              setError(null);
            }}
            error={error}
          />
        </div>
        <Button variant="secondary" className="mt-[26px] h-12" onClick={() => setValue(String(available))}>
          {t('inviteWithdrawAll')}
        </Button>
      </div>
      <p className="mt-3 text-[12.5px] text-subtle">{t('inviteWithdrawTo', { account: accountLabel })}</p>
    </Modal>
  );
}

function BankModal({ open, onClose, wallet, onDone }: { open: boolean; onClose: () => void; wallet?: Wallet; onDone: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const errorMessage = useErrorMessage();
  const [iban, setIban] = useState('');
  const [bank, setBank] = useState(wallet?.payout_account?.bank_name ?? '');
  const [holder, setHolder] = useState(wallet?.payout_account?.holder ?? '');
  const [error, setError] = useState<string | null>(null);
  const locked = wallet?.open_withdrawal != null;
  const clean = iban.replace(/\s/g, '').toUpperCase();

  const save = useMutation({
    mutationFn: () => referralApi.savePayout(venueId, { iban: clean, bank_name: bank.trim() || undefined, holder: holder.trim() || undefined }),
    onSuccess: () => {
      toast.success(t('inviteBankSaved'));
      onDone();
      onClose();
      setIban('');
    },
    onError: (e) => {
      if (isApiError(e, 'IBAN_INVALID')) return setError(t('inviteIbanInvalid'));
      if (isApiError(e, 'WITHDRAWAL_IN_PROGRESS')) return setError(t('inviteIbanLocked'));
      toast.error(errorMessage(e));
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('inviteBankAccount')}
      footer={
        <Button
          block
          size="lg"
          loading={save.isPending}
          disabled={locked}
          onClick={() => {
            if (!/^AZ\d{2}[A-Z0-9]{24}$/.test(clean)) return setError(t('inviteIbanInvalid'));
            save.mutate();
          }}
        >
          {t('save')}
        </Button>
      }
    >
      <div className="space-y-4">
        {locked && <p className="rounded-[10px] bg-notice-soft px-3.5 py-2.5 text-[12.5px] font-medium text-orange">{t('inviteIbanLocked')}</p>}
        <Input
          label={t('iban')}
          placeholder={wallet?.payout_account?.iban_masked || t('inviteIbanHint')}
          value={iban}
          maxLength={34}
          className="font-mono uppercase"
          onChange={(e) => {
            setIban(e.target.value);
            setError(null);
          }}
          error={error}
          disabled={locked}
        />
        <Input label={t('inviteBankName')} placeholder={t('inviteBankNameHint')} value={bank} onChange={(e) => setBank(e.target.value)} disabled={locked} />
        <Input label={t('inviteHolder')} placeholder={t('inviteHolderHint')} value={holder} onChange={(e) => setHolder(e.target.value)} disabled={locked} />
        <p className="text-[12.5px] text-subtle">{t('inviteBankSheetNote')}</p>
      </div>
    </Modal>
  );
}
