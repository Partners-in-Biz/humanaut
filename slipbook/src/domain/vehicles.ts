export function vehicleListLabel(input: {
  nickname?: string | null;
  registration: string;
}): string {
  const nick = input.nickname?.trim();
  if (nick) return `${nick} · ${input.registration}`;
  return input.registration;
}

export function vehicleSubtitle(input: {
  make?: string | null;
  model?: string | null;
}): string | null {
  const parts = [input.make?.trim(), input.model?.trim()].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}
