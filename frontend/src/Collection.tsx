import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  lazy,
  Suspense,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { motion } from "motion/react";
import {
  ChevronLeft,
  Share2,
  Play,
  SlidersHorizontal,
  X,
  LayoutDashboard,
  ArrowDownWideNarrow,
  Grid2x2,
  Columns3,
} from "lucide-react";
import { config as c, date, query, quantity, type Photo } from "./api";
import {
  choices,
  Icon,
  Menu,
  Pages,
  Picture,
  Skeleton,
  State,
  usePreference,
  share,
} from "./ui";
const Viewer = lazy(() => import("./Viewer"));
const layouts = {
  justified: "صفوف متوازنة",
  masonry: "أعمدة حرة",
  grid: "شبكة موحّدة",
};
const densities = { compact: "صغير", comfortable: "متوسط", large: "كبير" };
const sorts = {
  "time-desc": "الأحدث أولًا",
  "time-asc": "الأقدم أولًا",
  "name-asc": "الاسم تصاعديًا",
  "name-desc": "الاسم تنازليًا",
  "fileSize-desc": "الأكبر حجمًا",
  "fileSize-asc": "الأصغر حجمًا",
};
// Keep one DOM order and stable keys across all three arrangements.
function arrange(
  items: Photo[],
  width: number,
  layout: string,
  density: string,
) {
  const target =
    (width < 600 ? 145 : 275) *
    (density === "compact" ? 0.68 : density === "large" ? 1.55 : 1);
  const gap = width < 600 ? 6 : 10;
  const cols = Math.max(1, Math.round(width / target)),
    size = (width + gap) / cols - gap;
  const heights = Array(cols).fill(0) as number[];
  let y = 0,
    sum = 0,
    start = 0;
  const rects: { right: number; top: number; width: number; height: number }[] =
    [];
  items.forEach((p, i) => {
    if (layout === "justified") {
      sum += p.aspectRatio;
      if (
        sum * target * 0.78 + (i - start) * gap >= width ||
        i === items.length - 1
      ) {
        const h = Math.min((width - gap * (i - start)) / sum, target * 1.22);
        let right = 0;
        for (let j = start; j <= i; j++) {
          const w = items[j].aspectRatio * h;
          rects.push({ top: y, right, width: w, height: h });
          right += w + gap;
        }
        y += h + gap;
        sum = 0;
        start = i + 1;
      }
    } else {
      const col = heights.indexOf(Math.min(...heights));
      const h = layout === "grid" ? size : size / p.aspectRatio;
      rects.push({
        right: col * (size + gap),
        top: heights[col],
        width: size,
        height: h,
      });
      heights[col] += gap + h;
    }
  });
  return { rects, height: Math.max(y, ...heights) };
}
export default function Collection({
  id,
  image,
  q,
  page,
  setPage,
}: {
  id: string;
  image?: string;
  q: string;
  page: number;
  setPage: (n: number) => void;
}) {
  const [layout, setLayout] = usePreference("layout", c.VITE_DEFAULT_LAYOUT);
  const [density, setDensity] = usePreference(
    "density",
    c.VITE_DEFAULT_DENSITY,
  );
  const [order, setOrder] = usePreference("order", "time-desc");
  const [sort, dir] = order.split("-");
  const filter = { sort, order: dir, search: q };
  const album = useQuery(query("album", { id }));
  const { data, error, refetch } = useQuery(
    query("images", {
      album: id,
      page,
      limit: c.VITE_IMAGES_PER_PAGE,
      ...filter,
    }),
  );
  const grid = useRef<HTMLDivElement>(null),
    anchor = useRef<[HTMLElement, number] | null>(null);
  const [width, resize] = useState(0);
  const loc = useLocation(),
    go = useNavigate();
  const root = "/album/" + id;
  const a = album.data?.data;
  useEffect(() => {
    if (a) document.title = a.name + " — " + c.VITE_SITE_NAME;
  }, [a]);
  useLayoutEffect(() => {
    if (!grid.current) return;
    const obs = new ResizeObserver(([e]) => resize(e.contentRect.width));
    obs.observe(grid.current);
    return () => obs.disconnect();
  }, [data, a]);
  function remember() {
    const el = Array.from(grid.current?.querySelectorAll("button") || []).find(
      (b) =>
        b.offsetTop + (grid.current?.getBoundingClientRect().top || 0) > 120,
    );
    if (el) anchor.current = [el, el.offsetTop];
  }
  useLayoutEffect(() => {
    if (anchor.current) {
      const [el, t] = anchor.current;
      if (scrollY > 200) window.scrollBy(0, el.offsetTop - t);
      anchor.current = null;
    }
  }, [layout, density]);
  if (album.error || error)
    return (
      <State
        error={album.error || error}
        retry={() => {
          album.refetch();
          refetch();
        }}
      />
    );
  if (!a) return <Skeleton />;
  const cards = data?.data || [];
  const { rects, height } = arrange(cards, width || 800, layout, density);
  function open(p: Photo, play = false) {
    go(root + "/photo/" + p.id + loc.search, { state: { inside: true, play } });
  }
  const sortOptions = choices(sorts, order, (v) => {
    setOrder(v);
    setPage(1);
  });
  const layoutOptions = choices(layouts, layout, (v) => {
    remember();
    setLayout(v);
  });
  const densityOptions = choices(densities, density, (v) => {
    remember();
    setDensity(v);
  });
  const Layout =
    layout === "grid"
      ? Grid2x2
      : layout === "masonry"
        ? Columns3
        : LayoutDashboard;
  return (
    <>
      <nav className="crumb">
        <Link to="/">الألبومات</Link>
        <ChevronLeft size={16} />
        <bdi>{a.name}</bdi>
      </nav>
      <h1>
        <bdi>{a.name}</bdi>
      </h1>
      <p className="muted">
        {quantity(a.imageCount)}　·　{date(a.modifiedAt)}
      </p>
      <div className="bar row">
        <div className="desktop row">
          <Menu
            label="ترتيب الصور"
            trigger={
              <>
                <ArrowDownWideNarrow />
                {sorts[order as keyof typeof sorts]}
              </>
            }
          >
            {sortOptions}
          </Menu>
          <Menu
            label="طريقة العرض"
            trigger={
              <>
                <Layout />
                {layouts[layout as keyof typeof layouts]}
              </>
            }
          >
            {layoutOptions}
          </Menu>
          <div className="seg" aria-label="حجم الصور">
            {densityOptions}
          </div>
        </div>
        <Dialog.Root>
          <Dialog.Trigger className="onlyMobile pill">
            <SlidersHorizontal />
            العرض
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="shade" />
            <Dialog.Content className="sheet" aria-describedby={undefined}>
              <div className="row">
                <Dialog.Title>خيارات العرض</Dialog.Title>
                <Dialog.Close aria-label="إغلاق">
                  <X />
                </Dialog.Close>
              </div>
              <p>طريقة العرض</p>
              <div>{layoutOptions}</div>
              <p>حجم الصور</p>
              <div>{densityOptions}</div>
              <p>الترتيب</p>
              <div>{sortOptions}</div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div className="row gap-2">
          <Icon
            name="مشاركة الألبوم"
            act={() => share(new URL(root, c.VITE_SITE_URL).href)}
          >
            <Share2 />
          </Icon>
          {c.VITE_ENABLE_SLIDESHOW && cards.length > 0 && (
            <button className="pill" onClick={() => open(cards[0], true)}>
              <Play />
              عرض الشرائح
            </button>
          )}
        </div>
      </div>
      {q && data && <p className="muted pb-4">{quantity(data.meta.total)}</p>}
      {!data ? (
        <Skeleton />
      ) : !cards.length ? (
        <State text={q ? "لا توجد صور مطابقة" : "لا توجد صور في هذه الصفحة"} />
      ) : (
        <>
          <div ref={grid} className="gridbox" style={{ height }}>
            {width > 0 &&
              cards.map((p, i) => (
                <motion.button
                  key={p.id}
                  style={rects[i]}
                  layout
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => open(p)}
                >
                  <Picture
                    p={p}
                    priority={i < 3}
                    sizes={Math.ceil(rects[i].width) + "px"}
                  />
                </motion.button>
              ))}
          </div>
          <Pages page={page} max={data.meta.totalPages} set={setPage} />
        </>
      )}
      {image && (
        <Suspense fallback={<div className="shade" />}>
          <Viewer album={id} id={image} filter={filter} />
        </Suspense>
      )}
    </>
  );
}
