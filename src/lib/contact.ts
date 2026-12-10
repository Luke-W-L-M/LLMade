/** "07392 300740" -> "447392300740" (UK numbers only). */
function toInternationalDigits(ukNumber: string): string {
  const digits = ukNumber.replace(/\D/g, '');
  return digits.startsWith('0') ? `44${digits.slice(1)}` : digits;
}

export function waLink(ukNumber: string, text?: string): string {
  const base = `https://wa.me/${toInternationalDigits(ukNumber)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function telLink(ukNumber: string): string {
  return `tel:+${toInternationalDigits(ukNumber)}`;
}
