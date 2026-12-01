// What a person does at Vodiy Print (Xodimlar → «Lavozim»; 2026-12-01, the
// owner: «ishlab chiqarish deb belgilanganda sotuv managerlariga oid
// ro'yxatda ularni ismi ko'rinmasin»). Only «Sotuv menejeri» shows up in the
// sales lists (Sotuv bo'limi's manager pickers, calls, the Bosh sahifa
// table …). Staff without a position keep the old rule — linked to a
// Managerlar record or allowed to edit leads — until the owner picks one.
export type StaffPosition = "sales" | "production" | "designer" | "printer" | "other";

export const STAFF_POSITIONS: { key: StaffPosition; label: string }[] = [
  { key: "sales", label: "Sotuv menejeri" },
  { key: "production", label: "Ishlab chiqarish menejeri" },
  { key: "designer", label: "Dizayner" },
  { key: "printer", label: "Pechatnik / usta" },
  { key: "other", label: "Boshqa" },
];

export const positionLabel = (p: string | null | undefined) => STAFF_POSITIONS.find((x) => x.key === p)?.label || "";

type SellerLike = {
  position?: string | null;
  report_manager_id?: string | null;
  permissions?: { leads?: { edit?: boolean } } | null;
};

export function isSeller(s: SellerLike): boolean {
  if (s.position) return s.position === "sales";
  return !!(s.report_manager_id || s.permissions?.leads?.edit);
}
