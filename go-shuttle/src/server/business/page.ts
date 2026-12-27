import 'server-only';
import { redirect } from '@/i18n/navigation';
import { requirePage } from '../auth/guard';
import { companyCan, type CompanyPermission } from '../auth/permissions';

/** Guard for business portal pages: company membership, activation and permission. */
export async function requireCompanyPage(locale: string, permission?: CompanyPermission) {
  const session = await requirePage(locale, 'business.access');
  const company = session.user.company;
  if (!company || company.status !== 'active' || (permission && !companyCan(company.role, permission))) redirect({ href: '/business', locale: locale as 'de' });
  return { session, company: company! };
}
