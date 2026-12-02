export function buildWhatsAppUrl(phone, template, customerName) {
  const digits = String(phone || '').replace(/\D/g, '');
  // Default to India (+91) if a 10-digit local number is entered
  const formattedPhone = digits.length === 10 ? `91${digits}` : digits;
  const safeName = (customerName || '').trim() || 'there';
  const personalizedText = String(template || '').replace(/\{name\}/gi, safeName);
  return `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(personalizedText)}`;
}

export function formatDisplayPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  return `+${digits}`;
}

export function isValidWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  const formatted = digits.length === 10 ? `91${digits}` : digits;
  return formatted.length >= 8 && formatted.length <= 15;
}
