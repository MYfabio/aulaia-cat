import { Butlleti, metadataButlleti } from "../../../../components/Butlleti";

export const metadata = metadataButlleti("es");
export const dynamic = "force-dynamic";

export default function Page({ searchParams }) {
  return <Butlleti lang="es" searchParams={searchParams} />;
}
