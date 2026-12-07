import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared accessible search input with leading search icon.
 */
export function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  sticky = false,
  className,
}) {
  return (
    <div
      className={cn(
        sticky &&
          "sticky top-17 z-20 bg-light-background/95 py-2 backdrop-blur-xs lg:top-16",
        className,
      )}
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-outline"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label={ariaLabel}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="min-h-11 w-full rounded-lg border border-light-outline-variant bg-light-surface pl-9 pr-3 text-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
        />
      </div>
    </div>
  );
}
