/**
 * Curated drug-checking services in DE/AT/CH.
 * Addresses and opening hours can change; always verify details on the linked provider website.
 */

export type Country = "DE" | "AT" | "CH" | "EU";

export interface DrugCheckSite {
  id: string;
  name: string;
  city: string;
  cityEn?: string;
  country: Country;
  type: "stationär" | "mobil" | "anonym-versand" | "festival";
  hours?: string;
  hoursEn?: string;
  address?: string;
  url: string;
  description: string;
  descriptionEn: string;
  free: boolean;
  /** Provider publishes or returns results online. */
  remoteResults?: boolean;
}

export const DRUG_CHECK_SITES: DrugCheckSite[] = [
  {
    id: "drugchecking-berlin",
    name: "drugchecking.berlin (Modellprojekt)",
    city: "Berlin",
    country: "DE",
    type: "stationär",
    hours: "Termine über Webseite",
    hoursEn: "Appointments via website",
    url: "https://drugchecking.berlin/",
    description:
      "Drug-Checking-Angebot in Berlin mit Laboranalyse und Beratung. Details zu Terminen und Annahmestellen stehen auf der Projektwebseite.",
    descriptionEn:
      "Drug-checking service in Berlin offering laboratory analysis and counselling. Appointment and sample drop-off details are published on the project website.",
    free: true,
    remoteResults: true,
  },
  {
    id: "saferparty-saarbruecken",
    name: "drogenhilfe.de Saar — Drugchecking-Konsultation",
    city: "Saarbrücken",
    country: "DE",
    type: "stationär",
    url: "https://www.drogenhilfe.de/",
    description:
      "Beratung und niedrigschwellige Angebote; aktuelle Testmöglichkeiten vorab prüfen.",
    descriptionEn:
      "Counselling and low-threshold support; check the current testing options with the provider before visiting.",
    free: true,
  },
  {
    id: "evenrave",
    name: "Eve & Rave — Berlin/Münster",
    city: "Berlin/Münster",
    country: "DE",
    type: "mobil",
    url: "https://eve-rave.net/",
    description:
      "Harm-Reduction-Informationen und Szeneberatung. Aktuelle Vor-Ort-Testangebote bitte direkt beim Projekt prüfen.",
    descriptionEn:
      "Harm-reduction information and peer support. Check the project directly for any current on-site testing services.",
    free: true,
  },
  {
    id: "alice-frankfurt",
    name: "Alice-Project Frankfurt",
    city: "Frankfurt",
    country: "DE",
    type: "festival",
    url: "https://alice-project.de/",
    description:
      "Party- und Festival-Outreach mit Beratung und Harm-Reduction-Angeboten. Aktuelle Einsätze auf der Projektwebseite prüfen.",
    descriptionEn:
      "Party and festival outreach with counselling and harm-reduction services. Check the project website for current deployments.",
    free: true,
  },
  {
    id: "checkit-wien",
    name: "checkit! Wien (Suchthilfe Wien)",
    city: "Wien",
    cityEn: "Vienna",
    country: "AT",
    type: "stationär",
    hours: "Termine und aktuelle Zeiten über Webseite",
    hoursEn: "Appointments and current hours via website",
    address: "Gumpendorfer Straße 8, 1060 Wien",
    url: "https://checkit.wien/",
    description:
      "Laborbasiertes Drug Checking, Beratung und aktuelle Warnungen in Wien; zusätzlich mobile Angebote bei ausgewählten Events.",
    descriptionEn:
      "Laboratory-based drug checking, counselling and current warnings in Vienna, plus mobile services at selected events.",
    free: true,
    remoteResults: true,
  },
  {
    id: "checkit-mobil",
    name: "checkit! Mobil",
    city: "Österreichweit",
    cityEn: "Austria",
    country: "AT",
    type: "festival",
    url: "https://checkit.wien/",
    description:
      "Mobile Drug-Checking- und Beratungsangebote von checkit! bei ausgewählten Veranstaltungen.",
    descriptionEn:
      "Mobile drug-checking and counselling services from checkit! at selected events.",
    free: true,
  },
  {
    id: "saferparty-zh",
    name: "Saferparty / DIZ Zürich",
    city: "Zürich",
    cityEn: "Zurich",
    country: "CH",
    type: "stationär",
    hours: "Termine und aktuelle Zeiten online",
    hoursEn: "Appointments and current hours online",
    url: "https://saferparty.ch/",
    description:
      "Drug Checking und Beratung in Zürich; aktuelle Termine, Warnungen und mobile Angebote werden online veröffentlicht.",
    descriptionEn:
      "Drug checking and counselling in Zurich; current appointments, warnings and mobile services are published online.",
    free: true,
    remoteResults: true,
  },
  {
    id: "drogeninfo-be",
    name: "DIB / Contact — Bern",
    city: "Bern",
    country: "CH",
    type: "stationär",
    url: "https://www.contactmail.ch/dib/",
    description:
      "Drogeninformation und Beratung in Bern mit Drug-Checking-Angeboten; aktuelle Termine vorab online prüfen.",
    descriptionEn:
      "Drug information and counselling in Bern with drug-checking services; verify current appointments online before visiting.",
    free: true,
    remoteResults: true,
  },
  {
    id: "nuit-blanche-bs",
    name: "Nuit Blanche / DROP-IN — Basel",
    city: "Basel",
    country: "CH",
    type: "stationär",
    url: "https://www.nuit-blanche-help.ch/",
    description:
      "Harm-Reduction- und Beratungsangebot in Basel. Aktuelle Drug-Checking-Termine und Standorte bitte beim Anbieter prüfen.",
    descriptionEn:
      "Harm-reduction and counselling service in Basel. Check the provider for current drug-checking dates and locations.",
    free: true,
  },
  {
    id: "raveitsafe-ge",
    name: "Rave it Safe — Genf",
    city: "Genf",
    cityEn: "Geneva",
    country: "CH",
    type: "mobil",
    url: "https://nuit-blanche-help.ch/",
    description:
      "Harm-Reduction- und Nightlife-Outreach in Genf; aktuelle Angebote und Einsätze beim Projekt prüfen.",
    descriptionEn:
      "Harm-reduction and nightlife outreach in Geneva; check the project for current services and events.",
    free: true,
  },
  {
    id: "energy-control",
    name: "Energy Control International",
    city: "Spanien / Versand",
    cityEn: "Spain / mail-in",
    country: "EU",
    type: "anonym-versand",
    url: "https://energycontrol-international.org/drug-testing-service/",
    description:
      "Internationaler Labor-Testservice mit Einsendung von Proben. Kosten, Annahmebedingungen und Laufzeiten direkt beim Anbieter prüfen.",
    descriptionEn:
      "International laboratory testing service accepting mailed samples. Check current pricing, eligibility and turnaround times with the provider.",
    free: false,
    remoteResults: true,
  },
];

export const COUNTRY_LABEL: Record<Country, string> = {
  DE: "Deutschland",
  AT: "Österreich",
  CH: "Schweiz",
  EU: "Europa / Versand",
};

export const COUNTRY_LABEL_EN: Record<Country, string> = {
  DE: "Germany",
  AT: "Austria",
  CH: "Switzerland",
  EU: "Europe / mail-in",
};

export const SITE_TYPE_LABEL: Record<DrugCheckSite["type"], string> = {
  stationär: "Stationär",
  mobil: "Mobil",
  "anonym-versand": "Anonym per Versand",
  festival: "Festival-Outreach",
};

export const SITE_TYPE_LABEL_EN: Record<DrugCheckSite["type"], string> = {
  stationär: "Stationary",
  mobil: "Mobile",
  "anonym-versand": "Anonymous mail-in",
  festival: "Festival outreach",
};
