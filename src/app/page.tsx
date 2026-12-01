import { formatPhone, getSessionVolunteer } from "@/lib/auth";
import MercadoSolidarioApp from "@/components/MercadoSolidarioApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionVolunteer();
  const initialVolunteer = session
    ? {
        ...session,
        phoneFormatted: formatPhone(session.phone),
      }
    : null;

  return <MercadoSolidarioApp initialVolunteer={initialVolunteer} />;
}
