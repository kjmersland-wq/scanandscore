/** Where a device's Pro comes from. Payment comes first: it does not run out, so it is what the page shows. */
export type ProSource = "paid" | "family" | "contribution";

export interface ProInputs {
  /** A Polar license key is activated on this device. */
  licensed: boolean;
  /** The family login was used on this device. */
  family: boolean;
  /** When the free Pro time from contributions ends, in milliseconds (0 for none). */
  contribUntil: number;
  now: number;
}

export function proSource({ licensed, family, contribUntil, now }: ProInputs): ProSource | null {
  if (licensed) return "paid";
  if (family) return "family";
  if (contribUntil > now) return "contribution";
  return null;
}
