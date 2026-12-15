import { Butlleti, metadataButlleti } from "../../../components/Butlleti";

export const metadata = metadataButlleti("ca");
export const dynamic = "force-dynamic";

export default function Page({ searchParams }) {
  return <Butlleti lang="ca" searchParams={searchParams} />;
}
