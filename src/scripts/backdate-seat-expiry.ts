/**
 * Script to backdate a seat's expiry for demoing the "expired seat" state
 * without waiting out its real term.
 */
import { updateSeatById } from "@/features/seats/db";

export const backdateSeatExpiry = async (seatId: string) => {
  await updateSeatById(seatId, { expiresAt: new Date(Date.now() - 1000) });
  console.log(`Seat ${seatId} backdated to expired.`);
};
