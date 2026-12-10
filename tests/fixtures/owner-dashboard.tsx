import { MobileDashboard } from "@/components/owner/mobile-dashboard";
import { SetupCard } from "@/components/owner/mobile-dashboard-empty";

export default function DashboardFixture() {
  const vehicle = {
    id: "fixture-car",
    name: "Toyota Vios",
    selfDrive: true,
    withDriver: false,
    dailyRate: 1800,
    photoCount: 4,
    link: "https://example.com/c/fixture?src=share",
  };
  const issue = { kind: "credits", available: 0, minimum: 500 } as const;
  const base = {
    name: "Alex", now: new Date("2026-12-10T02:00:00Z"), today: "2026-12-10",
    deposits: 0, requests: 0, refunds: 0, reviews: 0, gross: 0, net: 0, rate: 0,
    chartMonths: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map(label => ({ label, amount: 0 })),
    credits: null, upcoming: [], recent: [], listingIssue: null, emptyListingIssue: null,
    emptyVehicle: vehicle, setup: null, fleet: { total: 1, active: 1 },
  };
  return <main className="mx-auto max-w-screen-sm px-4">
    <div data-testid="no-vehicles"><MobileDashboard {...base} emptyVehicle={null} fleet={{ total: 0, active: 0 }}
      setup={<SetupCard setup={{ qr: "review", credits: false }} />} /></div>
    <div data-testid="live"><MobileDashboard {...base} /></div>
    <div data-testid="hidden"><MobileDashboard {...base} emptyListingIssue={issue} listingIssue={issue} fleet={{ total: 1, active: 0 }} /></div>
    <div data-testid="normal"><MobileDashboard {...base} recent={[{
      id: "fixture-booking", reference: "KB-123", total_price: 1800, cancel_fee_amount: 0,
      status: "confirmed", customer: { full_name: "Taylor" }, car: { brand: "Toyota", model: "Vios" },
    }]} /></div>
  </main>;
}
