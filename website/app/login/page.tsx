import { redirect } from "next/navigation";

// Demo mode: skip the login form entirely.
export default function LoginPage() {
  redirect("/home");
}
