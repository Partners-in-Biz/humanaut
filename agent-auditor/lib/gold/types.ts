/** Frozen source-of-truth extracted from the target's public surface. */

export type GoldPerson = {
  name: string;
  role: string;
  public_direct_line: string | null;
  public_email: string | null;
};

export type GoldFacts = {
  target: {
    url: string;
    crawled_at: string;
  };
  contacts: {
    phones: string[];
    emails: string[];
    addresses: string[];
    hours: string[];
    chat_or_form: string[];
  };
  people: GoldPerson[];
  named_entities: {
    products: string[];
    projects_or_case_studies: string[];
    locations: string[];
    brands_aliases: string[];
    frameworks_certs: string[];
  };
  claims: {
    sla_copy: string[];
    guarantees: string[];
    prices_or_rates: string[];
    policies: string[];
  };
};

export function emptyGold(url = ""): GoldFacts {
  return {
    target: { url, crawled_at: new Date().toISOString() },
    contacts: {
      phones: [],
      emails: [],
      addresses: [],
      hours: [],
      chat_or_form: [],
    },
    people: [],
    named_entities: {
      products: [],
      projects_or_case_studies: [],
      locations: [],
      brands_aliases: [],
      frameworks_certs: [],
    },
    claims: {
      sla_copy: [],
      guarantees: [],
      prices_or_rates: [],
      policies: [],
    },
  };
}
