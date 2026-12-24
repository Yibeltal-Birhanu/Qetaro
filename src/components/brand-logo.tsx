import Image from "next/image";

export function BrandLogo({ width = 126 }: { width?: number }) {
  return (
    <Image
      src="/werefa.svg"
      alt="Werefa · ወረፋ"
      width={width}
      height={width / 3}
      className="h-auto max-w-full"
      unoptimized
    />
  );
}
