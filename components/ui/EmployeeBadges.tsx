import { ROLE_LABELS } from '@/lib/constants';

interface EmployeeBadgesProps {
  roles: readonly string[];
  isMinor?: boolean;
}

/** 직원 이름 옆의 직무·미성년자 뱃지 */
export default function EmployeeBadges({ roles, isMinor }: EmployeeBadgesProps) {
  return (
    <>
      {roles.length > 0 && (
        <span className="ui-employee-badge">{roles.map((role) => ROLE_LABELS[role] ?? role).join(' · ')}</span>
      )}
      {isMinor && <span className="ui-employee-badge ui-employee-badge--minor">미성년자</span>}
    </>
  );
}
