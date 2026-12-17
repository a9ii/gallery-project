import { useState, type ReactNode } from "react";
import { Tooltip, Popover } from "radix-ui";
import { toast } from "sonner";
import { CameraOff, ImageOff, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { problem, thumb, type Photo } from "./api";
export function Icon({
  name,
  children,
  act,
}: {
  name: string;
  children: ReactNode;
  act: () => void;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="icon"
          aria-label={name}
          onClick={act}
        >
          {children}
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tip" sideOffset={6}>
          {name}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function Menu({
  label,
  trigger,
  children,
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className="menuBtn" aria-label={label}>
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          dir="rtl"
          className="pop"
          sideOffset={7}
          collisionPadding={12}
          aria-label={label}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function choices(
  options: Record<string, string>,
  current: string,
  set: (v: string) => void,
) {
  return Object.entries(options).map(([k, v]) => (
    <button key={k} aria-pressed={k === current} onClick={() => set(k)}>
      {v}
    </button>
  ));
}
export function usePreference(
  key: string,
  d: string,
): [string, (s: string) => void] {
  const [v, set] = useState(() => {
    try {
      return localStorage.getItem(key) || d;
    } catch {
      return d;
    }
  });
  return [
    v,
    (s) => {
      set(s);
      try {
        localStorage.setItem(key, s);
      } catch {
        /* private browsing */
      }
    },
  ];
}
export async function share(url: string, copy = false) {
  try {
    if (!copy && navigator.share)
      await navigator.share({ url, title: document.title });
    else {
      await navigator.clipboard.writeText(url);
      toast.success("نُسخ الرابط");
    }
  } catch (e) {
    if ((e as Error).name !== "AbortError")
      toast.error("تعذّرت المشاركة، انسخ الرابط من المتصفح");
  }
}
export function State({
  error,
  retry,
  text,
}: {
  error?: Error | null;
  retry?: () => void;
  text?: string;
}) {
  return (
    <div className="state" role="status">
      <CameraOff size={32} />
      {text || (error ? problem(error) : "لا توجد صور هنا بعد")}
      {retry && (
        <button className="pill" onClick={retry}>
          إعادة المحاولة
        </button>
      )}
      <a href="/">العودة إلى الألبومات</a>
    </div>
  );
}
export function Picture({
  p,
  sizes,
  priority = false,
  alt,
}: {
  p: Photo;
  sizes: string;
  priority?: boolean;
  alt?: string;
}) {
  const [bad, set] = useState(false);
  return bad ? (
    <span className="fail">
      <ImageOff /> تعذّر تحميل الصورة
    </span>
  ) : (
    <img
      width={p.width}
      height={p.height}
      alt={alt ?? p.name}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      sizes={sizes}
      src={p.thumbnailUrl}
      srcSet={[160, 320, 520, 640, 960, 1280, 1600, 2000]
        .map((w) => thumb(p, w) + " " + w + "w")
        .join(",")}
      onError={() => set(true)}
      onLoad={(e) => e.currentTarget.classList.add("loaded")}
    />
  );
}
export function Pages({
  page,
  max,
  set,
}: {
  page: number;
  max: number;
  set: (n: number) => void;
}) {
  return max > 1 ? (
    <nav className="pages">
      <button
        aria-label="الصفحة السابقة"
        disabled={page <= 1}
        onClick={() => set(page - 1)}
      >
        <ChevronRight />
      </button>
      <bdi>
        {page} / {max}
      </bdi>
      <button
        aria-label="الصفحة التالية"
        disabled={page >= max}
        onClick={() => set(page + 1)}
      >
        <ChevronLeft />
      </button>
    </nav>
  ) : null;
}
export function Skeleton() {
  return (
    <div className="skeleton" aria-label="جارٍ التحميل" role="status">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}
