'use client';

import { Pill } from '@/components/ui/display';
import type { MessageKey } from '@/lib/i18n/provider';
import { useT } from '@/lib/i18n/provider';
import type { AccessStatus, Staff } from '@/lib/types';
import { personName } from '@/lib/utils';

export const POSITION_KEYS: MessageKey[] = [
  'positionBarber',
  'positionHairdresser',
  'positionColourist',
  'positionManicurist',
  'positionPedicurist',
  'positionBeautician',
  'positionCosmetologist',
  'positionMakeupArtist',
  'positionLashArtist',
  'positionBrowArtist',
  'positionMassageTherapist',
  'positionEpilationSpecialist',
  'positionTattooArtist',
  'positionDermatologist',
  'positionDentist',
  'positionDoctor',
  'positionNurse',
  'positionTrainer',
  'positionManager',
  'positionAdministrator',
  'positionReceptionist',
];

export const EMPLOYMENT: { value: string; label: MessageKey }[] = [
  { value: 'full_time', label: 'employmentFullTime' },
  { value: 'part_time', label: 'employmentPartTime' },
  { value: 'freelance', label: 'employmentFreelance' },
];

export const LEAVE_TYPES: { value: string; label: MessageKey }[] = [
  { value: 'vacation', label: 'leaveVacation' },
  { value: 'sick', label: 'leaveSick' },
  { value: 'training', label: 'leaveTraining' },
  { value: 'unpaid', label: 'leaveUnpaid' },
  { value: 'other', label: 'leaveOther' },
];

export function staffName(s: Pick<Staff, 'fname' | 'lname'>) {
  return personName(s.fname, s.lname);
}

export function StaffStatusPill({ staff }: { staff: Staff }) {
  const t = useT();
  if (!staff.is_active) return <Pill tone="neutral">{t('statusInactive')}</Pill>;
  switch (staff.status) {
    case 'working_today':
      return (
        <Pill tone="success" dot>
          {t('statusWorkingToday')}
        </Pill>
      );
    case 'on_leave':
      return (
        <Pill tone="warning" dot>
          {t('statusOnLeave')}
        </Pill>
      );
    default:
      return (
        <Pill tone="neutral" dot>
          {t('statusOffToday')}
        </Pill>
      );
  }
}

const ACCESS: Partial<Record<AccessStatus, { label: MessageKey; tone: 'success' | 'warning' | 'neutral' }>> = {
  verifying: { label: 'accessAwaitingCode', tone: 'warning' },
  invited: { label: 'accessAwaitingSignup', tone: 'warning' },
  accepted: { label: 'accessGranted', tone: 'success' },
  ended: { label: 'accessEnded', tone: 'neutral' },
  declined: { label: 'accessDeclined', tone: 'neutral' },
};

export function AccessPill({ status }: { status?: AccessStatus }) {
  const t = useT();
  const config = status ? ACCESS[status] : undefined;
  if (!config) return null;
  return <Pill tone={config.tone}>{t(config.label)}</Pill>;
}

/** Sluq tərcümə olunur; tanınmayan (biznesin öz rolu) olduğu kimi qalır. */
export function roleTitle(t: ReturnType<typeof useT>, key: string) {
  switch (key) {
    case 'owner':
      return t('roleOwner');
    case 'manager':
      return t('roleManager');
    case 'staff':
    case 'receptionist':
      return t('roleStaff');
    default:
      return key;
  }
}
