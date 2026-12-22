'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { BarList, Columns, Stacked } from '@/components/dining/report-charts';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { Page } from '@/components/shell/page';
import { Button, IconButton } from '@/components/ui/button';
import { Card, DeltaBadge, ErrorState, Segmented, Skeleton, StatTile } from '@/components/ui/display';
import { reportApi, type DiningReport, type ReportPeriod } from '@/lib/api/dining';
import {
  WEEKDAY_DISPLAY_ORDER,
  addDays,
  apiDate,
  dayMonthShort,
  monthYear,
  pad2,
  weekdayDayMonth,
  weekdayName,
} from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useActiveVenue, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';

/**
 * HESABAT (S7) — gün, həftə (B.e.–Bazar), ay, il. Rəqəmlər serverdə
 * dəftərdən hesablanır; burada yalnız göstərilir. Pul yoxdur.
 */
export default function DiningReportPage() {
  return (
    <RestaurantOnly>
      <Report />
    </RestaurantOnly>
  );
}

const PERIODS: { value: ReportPeriod; label: MessageKey }[] = [
  { value: 'day', label: 'dnRepDay' },
  { value: 'week', label: 'dnRepWeek' },
  { value: 'month', label: 'dnRepMonth' },
  { value: 'year', label: 'dnRepYear' },
];

const SOURCE_KEY: Record<string, MessageKey> = {
  app: 'dnSourceApp',
  link: 'dnSourceLink',
  phone: 'dnSourcePhone',
  walk_in: 'dnSourceWalkIn',
};

const OCCASION_KEY: Record<string, MessageKey> = {
  birthday: 'dnOccasionBirthday',
  anniversary: 'dnOccasionAnniversary',
  romantic: 'dnOccasionRomantic',
  business: 'dnOccasionBusiness',
  other: 'dnOccasionOther',
};

function parseDay(value: string) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function shift(anchor: Date, period: ReportPeriod, step: number) {
  switch (period) {
    case 'day':
      return addDays(anchor, step);
    case 'week':
      return addDays(anchor, step * 7);
    case 'month':
      return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
    default:
      return new Date(anchor.getFullYear() + step, 0, 1);
  }
}

function change(current: number, before: number): number | null {
  if (before <= 0) return null;
  return ((current - before) / before) * 100;
}

function fmt(value: number, intl: string, digits = 1) {
  return new Intl.NumberFormat(intl, { maximumFractionDigits: digits }).format(value);
}

function Report() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const { venue } = useActiveVenue();
  const [period, setPeriod] = useState<ReportPeriod>('week');
  const [anchor, setAnchor] = useState(() => new Date());
  const date = apiDate(anchor);

  const query = useQuery({
    queryKey: dqk.report(venueId, period, date),
    queryFn: () => reportApi.get(venueId, period, date),
    enabled: venueId > 0,
    placeholderData: (prev) => prev,
  });
  const r = query.data;

  return (
    <Page
      width="wide"
      title={t('dnReport')}
      subtitle={venue?.name ?? t('dnReportSubtitle')}
      actions={
        <Segmented
          value={period}
          onChange={(p) => setPeriod(p)}
          options={PERIODS.map((p) => ({ value: p.value, label: t(p.label) }))}
        />
      }
    >
      <div className="mb-5 flex items-center gap-2">
        <IconButton label={t('dnRepPrevious')} onClick={() => setAnchor(shift(anchor, period, -1))}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <span className="min-w-[180px] text-center text-[15px] font-semibold text-strong">
          {r ? rangeLabel(r, intl) : ' '}
        </span>
        <IconButton label={t('dnRepNext')} onClick={() => setAnchor(shift(anchor, period, 1))}>
          <ChevronRight className="size-4" />
        </IconButton>
        <Button variant="ghost" size="sm" onClick={() => setAnchor(new Date())}>
          {t('dnToday')}
        </Button>
      </div>

      {query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : !r ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[104px]" />
            ))}
          </div>
          <Skeleton className="h-[260px]" />
        </div>
      ) : (
        <ReportBody r={r} />
      )}
    </Page>
  );
}

function rangeLabel(r: DiningReport, intl: string) {
  const from = parseDay(r.from);
  switch (r.period) {
    case 'day':
      return weekdayDayMonth(from, intl);
    case 'week':
      return `${dayMonthShort(from, intl)} – ${dayMonthShort(parseDay(r.to), intl)}`;
    case 'month':
      return monthYear(from, intl);
    default:
      return String(from.getFullYear());
  }
}

function ReportBody({ r }: { r: DiningReport }) {
  const { t, intl } = useI18n();
  const x = r.totals;
  const p = r.previous;

  const columns = r.series.map((s) => {
    let label = s.key;
    if (r.bucket === 'hour') label = s.key.slice(0, 2);
    else if (r.bucket === 'day') label = r.period === 'week' ? weekdayName(parseDay(s.key).getDay(), intl, 'short') : String(Number(s.key.slice(8)));
    else label = new Intl.DateTimeFormat(intl, { month: 'short' }).format(parseDay(`${s.key}-01`));
    return {
      key: s.key,
      label,
      value: s.reservations,
      hint: `${label}: ${t('dnReservations')} ${s.reservations} · ${t('dnRepGuests')} ${s.guests}`,
    };
  });
  // Gün görünüşündə boş gecə saatlarını kəs.
  const trimmed = r.bucket === 'hour' ? trimEmpty(columns) : columns;

  const hours = r.hours.map((h) => ({
    key: String(h.hour),
    label: `${pad2(h.hour)}`,
    value: h.reservations,
    hint: `${pad2(h.hour)}:00 — ${t('dnReservations')} ${h.reservations} · ${t('dnCovers')} ${h.covers}`,
  }));
  const peak = r.hours.reduce<(typeof r.hours)[number] | null>((best, h) => (best == null || h.reservations > best.reservations ? h : best), null);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t('dnReservations')}
          value={fmt(x.reservations, intl)}
          footer={<Compare delta={change(x.reservations, p.reservations)} before={fmt(p.reservations, intl)} />}
        />
        <StatTile
          label={t('dnRepGuests')}
          value={fmt(x.guests, intl)}
          footer={<Compare delta={change(x.guests, p.guests)} before={fmt(p.guests, intl)} />}
        />
        <StatTile
          label={t('dnRepNoShowRate')}
          value={`${fmt(x.no_show_rate, intl)}%`}
          footer={`${t('dnNoShows')}: ${x.no_shows} · ${t('dnRepBefore', { value: `${fmt(p.no_show_rate, intl)}%` })}`}
        />
        <StatTile
          label={t('dnRepCancelRate')}
          value={`${fmt(x.cancel_rate, intl)}%`}
          footer={`${x.cancelled} · ${t('dnRepBefore', { value: `${fmt(p.cancel_rate, intl)}%` })}`}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t('dnRepAvgParty')} value={t('dnRepPeople', { value: fmt(x.avg_party, intl) })} />
        <StatTile
          label={t('dnRepLead')}
          value={x.avg_lead_hours == null ? '—' : t('dnRepHours', { value: fmt(x.avg_lead_hours, intl) })}
          footer={`${t('dnSourceWalkIn')}: ${x.walk_ins}`}
        />
        <StatTile
          label={t('dnRepStay')}
          value={x.avg_stay_minutes == null ? '—' : t('dnRepMinutes', { value: fmt(x.avg_stay_minutes, intl, 0) })}
        />
        <StatTile
          label={t('dnRepUniqueGuests')}
          value={fmt(x.unique_guests, intl)}
          footer={`${t('dnRepNewGuests')}: ${x.new_guests} · ${t('dnRepReturning')}: ${x.returning_guests}`}
        />
      </div>

      <Panel title={t('dnRepTrend')}>
        <Columns data={trimmed} empty={t('dnRepEmpty')} />
      </Panel>

      <Panel title={t('dnRepOutcome')}>
        <Stacked
          empty={t('dnRepEmpty')}
          parts={[
            { key: 'came', label: t('dnRepCame'), value: x.came, className: 'bg-green' },
            { key: 'upcoming', label: t('dnRepUpcoming'), value: x.upcoming, className: 'bg-blue' },
            { key: 'no_show', label: t('dnNoShows'), value: x.no_shows, className: 'bg-red' },
            { key: 'by_customer', label: t('dnStateCancelledByCustomer'), value: x.cancelled_by_customer, className: 'bg-amber' },
            { key: 'by_venue', label: t('dnStateCancelledByVenue'), value: x.cancelled_by_venue, className: 'bg-orange' },
            { key: 'requests', label: t('dnRepReqOpen'), value: x.requests_open, className: 'bg-tile-strong' },
          ]}
        />
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title={t('dnRepPeakHours')}
          aside={peak ? `${pad2(peak.hour)}:00` : undefined}
        >
          <Columns data={hours} height={120} empty={t('dnRepNoData')} />
        </Panel>

        {r.period !== 'day' && (
          <Panel title={t('dnRepWeekdays')}>
            <BarList
              empty={t('dnRepNoData')}
              data={WEEKDAY_DISPLAY_ORDER.map((d) => {
                const w = r.weekdays.find((x) => x.weekday === d);
                return { key: String(d), label: weekdayName(d, intl), value: w?.reservations ?? 0, meta: t('dnGuestsCount', { count: w?.covers ?? 0 }) };
              })}
            />
          </Panel>
        )}

        <Panel title={t('dnRepSources')}>
          <BarList
            empty={t('dnRepNoData')}
            data={r.sources.map((s) => ({
              key: s.source,
              label: t(SOURCE_KEY[s.source] ?? 'dnSourceApp'),
              value: s.reservations,
              meta: s.no_shows > 0 ? `${t('dnNoShows')} ${s.no_shows}` : t('dnGuestsCount', { count: s.covers }),
            }))}
          />
        </Panel>

        <Panel title={t('dnAreas')}>
          <BarList
            empty={t('dnRepNoData')}
            data={r.areas.map((a) => ({ key: String(a.id), label: a.name, value: a.reservations, meta: t('dnGuestsCount', { count: a.covers }) }))}
          />
        </Panel>

        <Panel title={t('dnRepTables')}>
          <BarList
            empty={t('dnRepNoData')}
            data={r.tables.map((a) => ({ key: String(a.id), label: a.label, value: a.reservations, meta: t('dnGuestsCount', { count: a.covers }) }))}
          />
        </Panel>

        <Panel title={t('dnRepPartySizes')}>
          <BarList
            empty={t('dnRepNoData')}
            data={r.party_sizes.map((b) => ({ key: b.band, label: t('dnRepPeople', { value: b.band }), value: b.reservations }))}
          />
        </Panel>

        <Panel title={t('dnRepOccasions')}>
          <BarList
            empty={t('dnRepNoData')}
            data={r.occasions.map((o) => ({ key: o.occasion, label: t(OCCASION_KEY[o.occasion] ?? 'dnOccasionOther'), value: o.reservations }))}
          />
        </Panel>

        <Panel title={t('dnRepRequests')} aside={String(r.requests.total)}>
          <BarList
            empty={t('dnRepNoData')}
            data={[
              { key: 'accepted', label: t('dnRepReqAccepted'), value: r.requests.accepted },
              { key: 'declined', label: t('dnStateDeclined'), value: r.requests.declined },
              { key: 'expired', label: t('dnStateRequestExpired'), value: r.requests.expired },
              { key: 'open', label: t('dnRepReqOpen'), value: r.requests.open },
            ]}
          />
        </Panel>

        <Panel title={t('dnRepRegulars')}>
          {r.top_guests.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-subtle">{t('dnRepNoData')}</p>
          ) : (
            <ul className="divide-y divide-divider">
              {r.top_guests.map((g, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="truncate font-medium text-strong">{g.name ?? t('dnRepNoName')}</span>
                  <span className="shrink-0 text-muted tabular">
                    {t('dnRepVisits', { count: g.visits })} · {t('dnGuestsCount', { count: g.covers })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {r.branches.length > 1 && (
          <Panel title={t('dnRepBranches')}>
            <ul className="divide-y divide-divider">
              {r.branches.map((b) => (
                <li key={b.venue_id} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 py-2.5 text-[13.5px]">
                  <span className="truncate">
                    <span className={b.is_current ? 'font-semibold text-strong' : 'text-text'}>{b.name}</span>
                    {b.is_current && <span className="ml-1.5 text-[12px] text-subtle">· {t('dnRepThisBranch')}</span>}
                  </span>
                  <span className="text-right tabular" title={t('dnReservations')}>
                    {b.reservations}
                  </span>
                  <span className="text-right text-muted tabular" title={t('dnRepGuests')}>
                    {t('dnGuestsCount', { count: b.guests })}
                  </span>
                  <span className="text-right text-muted tabular" title={t('dnRepNoShowRate')}>
                    {fmt(b.no_show_rate, intl)}%
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}

function trimEmpty<T extends { value: number }>(list: T[]): T[] {
  const first = list.findIndex((c) => c.value > 0);
  if (first < 0) return list;
  let last = list.length - 1;
  while (last > first && list[last].value === 0) last--;
  return list.slice(Math.max(0, first - 1), Math.min(list.length, last + 2));
}

function Compare({ delta, before }: { delta: number | null; before: string }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5">
      <DeltaBadge value={delta} />
      <span>{t('dnRepBefore', { value: before })}</span>
    </span>
  );
}

function Panel({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-strong">{title}</h2>
        {aside != null && <span className="text-[13px] font-medium text-muted tabular">{aside}</span>}
      </div>
      {children}
    </Card>
  );
}
