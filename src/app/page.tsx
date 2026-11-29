import { redirect } from "next/navigation";

// Temporary: the program list is the home page until M3 adds the landing page.
export default function Home() {
  redirect("/programs");
}
