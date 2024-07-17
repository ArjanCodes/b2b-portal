import { Seat } from "@prisma/client";
import { updatedSeatById } from "../crud/seats";

export async function assignSingleSeat({
  seatToBeAssigned,
  availableSeats,
  seats,
}: {
  seatToBeAssigned: {
    name: string;
    email: string;
  };
  availableSeats: Seat[];
  seats: Seat[];
}) {
  const existingSeat = seats.find(
    (seat) => seat.email === seatToBeAssigned.email,
  );

  if (existingSeat) {
    throw new Error("Seat already assigned");
  }

  const emptySeat = availableSeats.pop();

  if (!emptySeat) {
    throw new Error("No available seats");
  }

  const updatedSeat = await updatedSeatById(emptySeat.id, {
    name: seatToBeAssigned.name,
    email: seatToBeAssigned.email,
    assignedAt: new Date(),
  });

  return updatedSeat;
}

export async function assignMultipleSeats({
  seatsToBeAssigned,
  availableSeats,
  seats,
}: {
  seatsToBeAssigned: {
    name: string;
    email: string;
  }[];
  availableSeats: Seat[];
  seats: Seat[];
}) {
  const newSeats = seats.filter(
    (seat) =>
      !seatsToBeAssigned.map((seat) => seat.email).includes(seat.email!),
  );

  const seatsToBeCreated = seatsToBeAssigned.filter(
    (seat) => !newSeats.map((seat) => seat.email).includes(seat.email),
  );

  if (newSeats.length <= 0) {
    throw new Error("All seats are already assigned");
  }

  if (seatsToBeCreated.length > availableSeats.length) {
    throw new Error("Not enough available seats");
  }

  let updatedSeats = [];

  for (const seat of seatsToBeCreated) {
    const emptySeat = availableSeats.pop();
    if (!emptySeat) {
      throw new Error("No available seats");
    }
    const updatedSeat = await updatedSeatById(emptySeat.id, {
      name: seat.name,
      email: seat.email,
      assignedAt: new Date(),
    });

    updatedSeats.push(updatedSeat);
  }

  return updatedSeats;
}
