import Image from "next/image";
import Link from "next/link";
export function Brand({ home = "/" }: { home?: string }) {
  return (
    <Link href={home} aria-label="Mon Mono, accueil">
      <Image
        unoptimized
        src="/monmono/logo.png"
        width={156}
        height={31}
        alt="Mon Mono"
      />
    </Link>
  );
}
