export interface PromoCodeValidation {
  valid: boolean;
  discountPercentage: number | null;
  discountAmount: number | null;
  code: string;
  error?: string;
}
