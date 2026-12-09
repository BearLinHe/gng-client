export function getDeliveryWeekWindowPeriod(deliveryDate: string | null | undefined) {
  if (!deliveryDate) return null;
  const start = new Date(`${deliveryDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return null;
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return `${start.getUTCMonth() + 1}/${start.getUTCDate()}-${end.getUTCMonth() + 1}/${end.getUTCDate()}`;
}
