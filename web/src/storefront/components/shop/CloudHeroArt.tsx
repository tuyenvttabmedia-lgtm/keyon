import Image from "next/image";

const ART = {
  vps: { src: "/services/cloud-vps-hero.webp", alt: "Hệ thống máy chủ Cloud", width: 800, height: 922 },
  hosting: { src: "/services/hosting-hero.webp", alt: "Web Hosting cho website và email", width: 800, height: 901 },
} as const;

export function CloudHeroArt({ kind }: { kind: keyof typeof ART }) {
  const art = ART[kind];
  return (
    <div className="relative mx-auto flex h-44 w-full items-center justify-center sm:h-48 lg:h-64">
      <Image
        src={art.src}
        alt={art.alt}
        width={art.width}
        height={art.height}
        priority
        className="h-full w-auto max-w-full object-contain"
        sizes="(min-width: 1024px) 240px, 160px"
      />
    </div>
  );
}
