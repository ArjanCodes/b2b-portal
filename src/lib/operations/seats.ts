import { Seat } from "@prisma/client";
import { updateSeatById } from "../crud/seats";

export async function assignSingleSeat({
  seatToBeAssigned,
  existingSeats,
}: {
  seatToBeAssigned: {
    name: string;
    email: string;
  };
  existingSeats: Seat[];
}) {
  const existingSeat = existingSeats.find(
    (seat) => seat.email === seatToBeAssigned.email,
  );

  if (existingSeat) {
    throw new Error("Seat already assigned");
  }

  const availableSeats = existingSeats.filter(
    (seat) => !seat.email && !seat.assignedAt,
  );

  const emptySeat = availableSeats.pop();

  if (!emptySeat) {
    throw new Error("No available seats");
  }

  const updatedSeat = await updateSeatById(emptySeat.id, {
    name: seatToBeAssigned.name,
    email: seatToBeAssigned.email,
    assignedAt: new Date(),
  });

  return updatedSeat;
}

export async function assignMultipleSeats({
  seatsToBeAssigned,
  existingSeats,
}: {
  seatsToBeAssigned: {
    name: string;
    email: string;
  }[];
  existingSeats: Seat[];
}) {
  const availableSeats = existingSeats.filter((seat) => {
    const isAlreadyAssigned = seat.email && seat.assignedAt;

    const isToBeAssigned = seatsToBeAssigned.some(
      (toBeAssigned) => toBeAssigned.email === seat.email,
    );

    return !isAlreadyAssigned && !isToBeAssigned;
  });

  if (availableSeats.length <= 0) {
    throw new Error("All seats are already assigned");
  }

  // Remove seats that are already assigned
  seatsToBeAssigned = seatsToBeAssigned.filter((toBeAssigned) => {
    return !existingSeats.some(
      (seat) => seat.email === toBeAssigned.email && seat.assignedAt,
    );
  });

  if (seatsToBeAssigned.length > availableSeats.length) {
    throw new Error("Not enough available seats");
  }

  let updatedSeats: Seat[] = [];

  for (const seat of seatsToBeAssigned) {
    const emptySeat = availableSeats.pop();
    if (!emptySeat) {
      throw new Error("No available seats");
    }
    const updatedSeat = await updateSeatById(emptySeat.id, {
      name: seat.name,
      email: seat.email,
      assignedAt: new Date(),
    });

    updatedSeats.push(updatedSeat);
  }

  return updatedSeats;
}
