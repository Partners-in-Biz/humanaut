export const CATEGORIES = [
  'travel_fuel',
  'vehicle_running',
  'parking_tolls',
  'client_entertainment',
  'meals_travel',
  'accommodation',
  'office_rent',
  'home_office_share',
  'utilities',
  'phone_internet',
  'software_subs',
  'stationery',
  'equipment',
  'marketing',
  'professional_fees',
  'bank_fees',
  'insurance',
  'training',
  'staff_contractors',
  'stock_materials',
  'delivery',
  'repairs',
  'licences',
  'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  travel_fuel: 'Travel / fuel',
  vehicle_running: 'Vehicle running',
  parking_tolls: 'Parking / tolls',
  client_entertainment: 'Client entertainment',
  meals_travel: 'Meals (travel)',
  accommodation: 'Accommodation',
  office_rent: 'Office rent',
  home_office_share: 'Home office share',
  utilities: 'Utilities',
  phone_internet: 'Phone / internet',
  software_subs: 'Software / subs',
  stationery: 'Stationery',
  equipment: 'Equipment',
  marketing: 'Marketing',
  professional_fees: 'Professional fees',
  bank_fees: 'Bank fees',
  insurance: 'Insurance',
  training: 'Training',
  staff_contractors: 'Staff / contractors',
  stock_materials: 'Stock / materials',
  delivery: 'Delivery',
  repairs: 'Repairs',
  licences: 'Licences',
  other: 'Other',
};

export const SOFT_NOTE_CATEGORIES: Category[] = [
  'client_entertainment',
  'home_office_share',
  'travel_fuel',
  'vehicle_running',
  'parking_tolls',
];

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function needsEntertainmentNote(category: Category): boolean {
  return category === 'client_entertainment';
}

/** Labels that match what the user has started typing. Empty query returns nothing. */
export function suggestCategories(query: string): { id: Category; label: string }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id] }))
    .filter((row) => row.label.toLowerCase().includes(q))
    .sort((a, b) => {
      const as = a.label.toLowerCase().startsWith(q) ? 0 : 1;
      const bs = b.label.toLowerCase().startsWith(q) ? 0 : 1;
      return as - bs || a.label.localeCompare(b.label);
    })
    .slice(0, 8);
}
