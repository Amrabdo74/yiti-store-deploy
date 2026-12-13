import { redirect } from "next/navigation";

export const instant = false;

/** The old admin's own address for this screen; the screen itself lives at the route below. */
export default function Page() {
  redirect("/admin/stock-units");
}
