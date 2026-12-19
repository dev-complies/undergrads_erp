import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  collapsed?: boolean;
  className?: string;
}

/**
 * Official UnderGrads Media monogram paired with UnderGrads OS wordmark.
 */
export function BrandMark({ collapsed = false, className }: BrandMarkProps) {
  return (
    <div className={cn("flex items-center gap-3 select-none", className)}>
      <Image
        src="/brand/ug-monogram.png"
        alt="UnderGrads Media"
        width={40}
        height={52}
        className="h-11 w-auto shrink-0 object-contain scale-125"
        priority
      />
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[13px] font-semibold tracking-tight text-foreground">
            UnderGrads OS
          </span>
          <span className="text-[10px] text-subtle-foreground mt-0.5">
            Agency ERP
          </span>
        </div>
      )}
    </div>
  );
}
