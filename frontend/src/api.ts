import { z } from "zod/mini";
import { QueryClient } from "@tanstack/react-query";
const url = z.url({ protocol: /^https?$/ });
const count = z.coerce.number().check(z.int(), z.minimum(1), z.maximum(120));
const flag = z.pipe(
  z._default(z.enum(["true", "false"]), "true"),
  z.transform((x) => x === "true"),
);
const settings = z.object({
  VITE_API_BASE_URL: url,
  VITE_SITE_URL: z._default(url, location.origin),
  VITE_SITE_NAME: z._default(
    z.string().check(z.trim(), z.minLength(1)),
    "معرض الصور",
  ),
  VITE_DEFAULT_THEME: z._default(z.enum(["dark", "light", "system"]), "dark"),
  VITE_DEFAULT_LAYOUT: z._default(
    z.enum(["justified", "masonry", "grid"]),
    "justified",
  ),
  VITE_DEFAULT_DENSITY: z._default(
    z.enum(["compact", "comfortable", "large"]),
    "comfortable",
  ),
  VITE_IMAGES_PER_PAGE: z._default(count, 48),
  VITE_ALBUMS_PER_PAGE: z._default(count, 24),
  VITE_ENABLE_FEATURED_ALBUM: flag,
  VITE_ENABLE_DOWNLOAD: flag,
  VITE_ENABLE_SLIDESHOW: flag,
});
const parsed = settings.safeParse({
  ...import.meta.env,
  ...(window as Window & { galleryConfig?: object }).galleryConfig,
});
export const config = parsed.data!;
export const errors = parsed.error?.issues
  .map((x) => x.path.join("."))
  .join(", ");
const base = z.object({
  id: z.string(),
  name: z.string(),
  modifiedAt: z.string(),
});
const photo = z.extend(base, {
  width: z.number().check(z.positive()),
  height: z.number().check(z.positive()),
  mimeType: z.string(),
  fileSize: z.number(),
  thumbnailUrl: url,
  previewUrl: url,
  originalUrl: url,
  downloadUrl: url,
  version: z.string(),
  albumId: z.string(),
  aspectRatio: z.number(),
});
const album = z.extend(base, { imageCount: z.number(), cover: photo });
export type Photo = z.infer<typeof photo>;
export type Album = z.infer<typeof album>;
const meta = z.object({
  total: z.number(),
  totalPages: z.number(),
  page: z.number(),
  hasMore: z.boolean(),
});
const schemas = {
  albums: z.object({ data: z.array(album), meta }),
  images: z.object({ data: z.array(photo), meta }),
  album: z.object({ data: album }),
  "image-info": z.object({
    data: photo,
    meta: z.object({
      total: z.number(),
      index: z.number(),
      next: photo,
      prev: photo,
    }),
  }),
};
class Issue extends Error {
  status: number;
  constructor(status: number) {
    super(String(status));
    this.status = status;
  }
}
export const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      gcTime: 180000,
      retry: (n, e) => n < 2 && (!(e instanceof Issue) || e.status >= 500),
      retryDelay: (n) => 700 * 2 ** n,
    },
  },
});
export function query<T extends keyof typeof schemas>(
  action: T,
  params: Record<string, string | number> = {},
) {
  return {
    queryKey: [action, params],
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const first = window as Window & { galleryFirst?: Promise<unknown> };
      if (
        action === "albums" &&
        params.limit === 5 &&
        Object.keys(params).length === 1 &&
        first.galleryFirst
      ) {
        const pending = first.galleryFirst;
        delete first.galleryFirst;
        const result = await pending;
        if (result)
          return schemas[action].parse(result) as z.infer<(typeof schemas)[T]>;
      }
      const u = new URL(config.VITE_API_BASE_URL);
      u.searchParams.set("action", action);
      Object.entries(params).forEach(([k, v]) =>
        u.searchParams.set(k, String(v)),
      );
      const controller = new AbortController();
      const abort = () => controller.abort();
      signal.addEventListener("abort", abort);
      const timer = setTimeout(abort, 18000);
      try {
        const response = await fetch(u, { signal: controller.signal });
        if (!response.ok) throw new Issue(response.status);
        return schemas[action].parse(await response.json()) as z.infer<
          (typeof schemas)[T]
        >;
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
      }
    },
  };
}
export function problem(e: Error) {
  if (e.name === "AbortError") return "انتهت مهلة الاتصال";
  return (
    (
      {
        404: "لم نعد نجد ما تبحث عنه. ربما نُقل الملف أو حُذف.",
        429: "طلبات كثيرة. انتظر قليلًا ثم أعد المحاولة.",
        403: "تعذّر الوصول. تحقّق من النطاقات المسموح بها.",
        400: "رابط غير صالح",
      } as Record<string, string>
    )[e.message] || "تعذّر الاتصال بالمعرض"
  );
}
export function thumb(p: Photo, w: number) {
  const u = new URL(p.thumbnailUrl);
  u.searchParams.set("w", String(w));
  return u.href;
}
export const date = (s: string) =>
  new Intl.DateTimeFormat("ar-IQ-u-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(s));
export function quantity(n: number, albums = false) {
  const plural = new Intl.PluralRules("ar").select(n);
  const [one, two, few, many] = albums
    ? ["ألبوم", "ألبومان", "ألبومات", "ألبومًا"]
    : ["صورة", "صورتان", "صور", "صورة"];
  return plural === "one"
    ? one + " واحدة".repeat(+!albums)
    : plural === "two"
      ? two
      : n + " " + (plural === "few" ? few : plural === "many" ? many : one);
}
