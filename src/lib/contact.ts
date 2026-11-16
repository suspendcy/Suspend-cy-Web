/** Kontak resmi agensi (tampil di halaman publik & portal). Ubah lewat env tanpa menyentuh kode. */
export const AGENCY_EMAIL = process.env.NEXT_PUBLIC_AGENCY_EMAIL || "suspendcy@gmail.com";
export const AGENCY_WA = (process.env.NEXT_PUBLIC_AGENCY_WA || "6281216261880").replace(/\D/g, "").replace(/^0/, "62");
export const waHref = (text: string) => `https://wa.me/${AGENCY_WA}?text=${encodeURIComponent(text)}`;
export const mailHref = (subject: string) => `mailto:${AGENCY_EMAIL}?subject=${encodeURIComponent(subject)}`;
export const waDisplay = () => "+" + AGENCY_WA.replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, "$1 $2-$3-$4");
