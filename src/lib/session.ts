import { cookies } from 'next/headers';

import {
  DEFAULT_DEMO_ROLE,
  DEMO_ROLE_COOKIE,
  DEMO_ROLE_COOKIE_OPTIONS,
  DEMO_ROLES,
  getDemoRoleLabel,
  isDemoRole,
} from './roles';
import type { DemoRole } from './roles';

export {
  DEFAULT_DEMO_ROLE,
  DEMO_ROLE_COOKIE,
  DEMO_ROLE_COOKIE_OPTIONS,
  DEMO_ROLES,
  getDemoRoleLabel,
  isDemoRole,
};
export type { DemoRole };

/**
 * Reads the active demo role from the HttpOnly cookie, falling back to SUB-PWK.
 */
export async function getDemoRole(): Promise<DemoRole> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEMO_ROLE_COOKIE)?.value;
    return isDemoRole(raw) ? raw : DEFAULT_DEMO_ROLE;
  } catch {
    return DEFAULT_DEMO_ROLE;
  }
}
