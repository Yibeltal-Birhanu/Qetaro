import Image from "next/image";

export function BrandLogo({ width = 126 }: { width?: number }) {
  return (
    <Image
      src="/terahub.svg"
      alt="TeraHub"
      width={width}
      height={Math.round((width * 220) / 835)}
      className="h-auto max-w-full"
      unoptimized
    />
  );
}
