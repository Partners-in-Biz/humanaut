export function homeOfficePercent(homeM2: number, officeM2: number): number | null {
  if (!(homeM2 > 0) || officeM2 < 0) return null;
  if (officeM2 > homeM2) return null;
  return (officeM2 / homeM2) * 100;
}
