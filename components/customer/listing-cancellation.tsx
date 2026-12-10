import { cancellationPreview, cancellationRule, formatCutoff, refundMoney, refundOwnerCopy } from "@/lib/cancellation";

export function ListingCancellation({ start, hours, percent, pickupHour, reservation, withDriver, pickup }: {
  start?: string; hours: number; percent: number; pickupHour: number; reservation: number; withDriver?: boolean; pickup?: string;
}) {
  const { deadline, fee, refund } = cancellationPreview({
    start, pickupTime: withDriver ? pickup : undefined, pickupHour: withDriver ? undefined : pickupHour, hours, reservation, percent,
  });
  return <div className="space-y-2 text-sm">
    <p>{deadline ? `Free cancellation until ${formatCutoff(deadline.toISOString())}` : `Free cancellation until ${hours} hours before pickup`}</p>
    <p>{cancellationRule(hours, percent)} If the owner cancels, the verified down payment is refunded in full.</p>
    {reservation > 0 && <p>On an estimated down payment of {refundMoney(reservation)}, a late cancellation would keep {refundMoney(fee)} and refund {refundMoney(refund)}.</p>}
    <p>{refundOwnerCopy}</p>
  </div>;
}
