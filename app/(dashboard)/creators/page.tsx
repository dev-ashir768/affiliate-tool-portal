import { redirect } from "next/navigation";

/** Creators CRM lives under Creator Search → Lists & CRM. */
export default function CreatorsPage() {
  redirect("/discover?tab=lists");
}
