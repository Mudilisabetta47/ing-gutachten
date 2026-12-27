/** Central role → permission matrix. Every API route and page checks against this. */
export type Role = 'customer' | 'business' | 'driver' | 'dispatcher' | 'admin';
export type CompanyRole = 'owner' | 'approver' | 'booker' | 'traveller';

export type Permission =
  | 'account.access'
  | 'business.access'
  | 'driver.access'
  | 'ops.access'
  | 'ops.dispatch'
  | 'ops.bookings'
  | 'ops.fleet'
  | 'ops.drivers'
  | 'ops.support'
  | 'ops.companies'
  | 'ops.pricing'
  | 'ops.finance'
  | 'ops.content'
  | 'ops.users'
  | 'ops.audit';

const DISPATCHER: Permission[] = ['ops.access', 'ops.dispatch', 'ops.bookings', 'ops.fleet', 'ops.drivers', 'ops.support'];

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  customer: ['account.access'],
  business: ['account.access', 'business.access'],
  driver: ['driver.access'],
  dispatcher: DISPATCHER,
  admin: [...DISPATCHER, 'ops.companies', 'ops.pricing', 'ops.finance', 'ops.content', 'ops.users', 'ops.audit'],
};

export const can = (role: Role, permission: Permission) => ROLE_PERMISSIONS[role].includes(permission);

export const isStaff = (role: Role) => role === 'admin' || role === 'dispatcher';

export type CompanyPermission =
  | 'book'
  | 'book.withoutApproval'
  | 'bookings.viewAll'
  | 'bookings.approve'
  | 'employees.manage'
  | 'members.manage'
  | 'costcenters.manage'
  | 'invoices.view'
  | 'statistics.view'
  | 'apikeys.manage';

const COMPANY_PERMISSIONS: Record<CompanyRole, CompanyPermission[]> = {
  owner: [
    'book',
    'book.withoutApproval',
    'bookings.viewAll',
    'bookings.approve',
    'employees.manage',
    'members.manage',
    'costcenters.manage',
    'invoices.view',
    'statistics.view',
    'apikeys.manage',
  ],
  approver: ['book', 'book.withoutApproval', 'bookings.viewAll', 'bookings.approve', 'employees.manage', 'invoices.view', 'statistics.view'],
  booker: ['book', 'book.withoutApproval', 'employees.manage'],
  traveller: ['book'],
};

export const companyCan = (role: CompanyRole, permission: CompanyPermission) => COMPANY_PERMISSIONS[role].includes(permission);
