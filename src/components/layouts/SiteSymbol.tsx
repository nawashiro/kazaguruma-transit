import Image from "next/image";

export default function SiteSymbol() {
  return (
    <Image
      src="/icon.svg"
      alt=""
      aria-hidden="true"
      width={82}
      height={82}
      unoptimized
      className="h-16 w-16"
    />
  );
}
