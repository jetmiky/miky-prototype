export const DEMO_ROLE_COOKIE = 'mike_demo_role';
export const DEMO_ROLES = ['SUB-PWK', 'KEU-SATKER'] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];
export const DEFAULT_DEMO_ROLE: DemoRole = 'SUB-PWK';

export const DEMO_ROLE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
};

export function isDemoRole(value: unknown): value is DemoRole {
  return typeof value === 'string' && DEMO_ROLES.some((role) => role === value);
}

export function getDemoRoleLabel(role: DemoRole): string {
  return role === 'SUB-PWK' ? 'Subbag Perencanaan & Wilayah' : 'Keuangan Satker';
}
