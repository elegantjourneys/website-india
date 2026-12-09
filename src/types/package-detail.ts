export interface FlightSegmentDetail {
  direction: "onward" | "return";
  legOrder: number;
  airline: string;
  flightNo: string;
  fromLabel: string;
  toLabel: string;
  timeLabel: string;
  depTime: string;
  depTz: string;
  arrTime: string;
  arrTz: string;
  note?: string | null;
  legOffsetDays?: number;
  appliesOnDates?: string[] | null;
  airlineCode?: string;
  airlineLogo?: string | null;
}

export interface HotelDetail {
  location: string;
  nights: number;
  name: string;
  star: number;
  roomType: string;
  meal: string;
  image: string;
  url?: string | null;
}

export interface PlanDetail {
  code: string;
  name: string;
  tagline: string;
  badge?: string | null;
  isDefault: boolean;
  includesFlights: boolean;
  includesStay: boolean;
  sightseeing: string[];
  extras: string[];
  compareRows: Record<string, string>;
  inclusions: string[];
  exclusions: string[];
  hotels?: HotelDetail[] | null;
  itinerary?: { day: number; title: string; activities: string[] }[] | null;
  priceDeltaByDate: Record<string, Record<string, number>>; // date -> pax_type -> delta
  defaultDelta: number;
}

export interface DepartureDateDetail {
  date: string;
  status: string;
  seatsLeft: number;
  totalSeats: number;
  pricePerPerson: number;
  paxPricing: Record<string, number>;
}

export interface PickupOptionDetail {
  cityCode: string;
  cityLabel: string;
  addOnPrice: number;
  isDefault: boolean;
  note?: string | null;
  transferType?: string | null;
  airline?: string | null;
  onwardFlightNo?: string | null;
  onwardDep?: string | null;
  onwardArr?: string | null;
  returnFlightNo?: string | null;
  returnDep?: string | null;
  returnArr?: string | null;
  addOnPriceRules?: { from: string; price: number }[] | null;
}

export interface ConnectingCabDetail {
  city: string;
  cityKey: string;
  hub: string;
  hubAirport: string;
  oneWayHatchback: number;
  oneWaySedan: number;
  oneWayXl: number;
  bothWaysHatchback: number;
  bothWaysSedan: number;
  bothWaysXl: number;
  bothWaysSedanSingle?: number | null;
  bothWaysXlSingle?: number | null;
}

export interface AddonDetail {
  code: string;
  title: string;
  pricePerPerson: number;
  inclusions: string[];
  subtitle?: string | null;
  type: string;
}

export interface PriceComparisonDetail {
  flightsMarketPrice: number;
  hotelsMarketPrice: number;
  sightseeingMarketPrice: number;
  totalMarketPrice: number;
  packagePrice: number;
  totalSavings: number;
  savingsPercent: number;
}

export interface ExpertDetail {
  name: string;
  roleTitle: string;
  phone: string;
  email: string;
  image: string;
}

export interface ItineraryDayDetail {
  day: number;
  title: string;
  activities: string[];
}

export interface PaymentCancellationDetail {
  paymentTerms: string[];
  cancellationPolicy: string[];
  refundPolicy?: string[];
}

export interface PackageDetailData {
  showOnFront?: boolean | null;
  removedFromLive?: boolean | null;
  removedFromLiveAt?: string | null;
  heroImageLocked?: boolean | null;
  paymentCancellationLocked?: boolean | null;
  fdCode?: string;
  heroTitle?: string;
  heroDurationLine?: string;
  heroHighlights?: { icon: string; label: string }[];
  nights?: number;
  whyFlights?: { icon: string; text: string }[];
  minPax?: number;
  childWbLabel?: string;
  childWobLabel?: string;
  plans: PlanDetail[];
  flightSegments: FlightSegmentDetail[];
  hotels: HotelDetail[];
  departureDates: DepartureDateDetail[];
  pickupOptions: PickupOptionDetail[];
  connectingCabHub?: string | null;
  connectingCabs?: ConnectingCabDetail[];
  addons: AddonDetail[];
  sightseeingList: string[];
  inclusions: string[];
  exclusions: string[];
  priceComparison: PriceComparisonDetail | null;
  expert: ExpertDetail | null;
  itineraryDays: ItineraryDayDetail[];
  paymentCancellation?: PaymentCancellationDetail | null;
  termsConditions?: string[];
}
