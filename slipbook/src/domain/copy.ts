/** Locked product copy. Do not invent cheerier variants. */

export const COPY = {
  disclaimer:
    'SlipBook is a digital logbook. It is not accounting software and not a substitute for an accountant or tax practitioner. It does not calculate tax, file returns, or decide what SARS will allow. You remain responsible for your records and for advice from a registered professional.',
  privacy:
    'SlipBook does not sell your information or your slips. Photos and logs stay on your device unless you are on a paid plan, in which case they are stored only to back up your account. We do not use receipts to advertise or to train public models.',
  savedOnThisPhone: 'Saved on this phone',
  savedAndBackedUp: 'Saved and backed up',
  savedBackupPending: 'Saved on this phone · backup pending',
  creditsOnlyPayForAi:
    'Credits only pay for AI reads. Cloud and the year pack stay on R99.',
  zeroReadsLeft:
    '0 reads left this month. Type the amount or buy 100 — R50.',
  poorPhoto: 'This slip may not be readable later. Retake?',
  duplicate: 'Looks like a duplicate. Save anyway?',
  slipDateDiff: (date: string) => `Slip says ${date}. Use slip date?`,
  sealed: (month: string, date: string) =>
    `${month} was sent ${date}. To change it, request a change.`,
  paywallYear: 'Unlock the year pack — R99 / month.',
  exampleRow: 'Example — delete me',
  logNextSlip: 'Log the next slip you get.',
  picker: (firstName: string) =>
    `Hi ${firstName}, which business are you working in today?`,
  vatHelp:
    'Compulsory VAT registration may apply if taxable supplies exceed R2.3 million in a 12-month period (from 1 April 2026). You may be able to register voluntarily above R120,000. SlipBook does not decide this for you.',
  softCategory:
    'Entertainment, home office, and vehicle costs are often partial or restricted. Confirm treatment with your accountant.',
  exportFooterFree:
    'SlipBook free export — current and previous month only. Not a complete year file.',
  additionalInformation: 'Additional information',
  logExpense: 'Log expense',
  logTrip: 'Log trip',
  export: 'Export',
  save: 'Save',
  retake: 'Retake',
  confirm: 'Confirm',
  skipThisMonth: 'Skip this month',
  packPreview: (slips: number, trips: number, assets: number, noPhoto: number) =>
    `Year pack will include: ${slips} slips, ${trips} trips, ${assets} assets, ${noPhoto} with no photo.`,
} as const;
