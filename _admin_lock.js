// Admin hard-lock helper — ONLY the owner email can ever be admin.
export function isOwnerEmail(email) {
  return String(email || "").toLowerCase() === "ebowepa734@gmail.com";
}
export function hardLockRole(email, role) {
  let r = role || "customer";
  if (r === "admin" && !isOwnerEmail(email)) r = "customer";
  if (isOwnerEmail(email)) r = "admin";
  return r;
}
