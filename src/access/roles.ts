export type StaffRole = 'administrator' | 'editor' | 'reviewer' | 'author'

export function roleOf(req: { user?: unknown }): string | undefined {
  return (req.user as { role?: string } | null)?.role
}

export function hasRole(req: { user?: unknown }, roles: StaffRole[]): boolean {
  const role = roleOf(req)
  return Boolean(req.user && role && roles.includes(role as StaffRole))
}
