import { BlurRevealText } from "./BlurRevealText";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useMatch,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import { useQuery, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig, motion } from "motion/react";
import { Tooltip } from "radix-ui";
import { Toaster } from "sonner";
import {
  Search,
  X,
  Sun,
  Moon,
  ArrowLeft,
  ArrowUpLeft,
  ChevronRight,
  ChevronLeft,
  Images,
  CalendarDays,
  LayoutGrid,
  Grid3X3,
  ArrowDownWideNarrow,
  ChevronDown,
  Star,
  Monitor,
} from "lucide-react";
import {
  config as c,
  errors,
  client,
  query,
  date,
  quantity,
  type Album,
} from "./api";
import {
  State,
  Menu,
  Icon,
  Picture,
  Pages,
  Skeleton,
  usePreference,
  choices,
} from "./ui";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const Collection = lazy(() => import("./Collection"));
const sorts: Record<string, string> = {
  "time-desc": "الأحدث أولًا",
  "time-asc": "الأقدم أولًا",
  "name-asc": "الاسم تصاعديًا",
  "name-desc": "الاسم تنازليًا",
};
function Featured() {
  const { data } = useQuery(query("albums", { limit: 5 }));
  const [idx, set] = useState(0);
  if (!data) return <div className="hero pending" />;
  const albums = data.data,
    a = albums[idx] || albums[0];
  if (!a) return null;
  return (
    <section className="hero" aria-label="ألبومات مختارة">
      <Picture
        key={a.cover.thumbnailUrl}
        priority
        p={a.cover}
        alt={a.name}
        sizes="100vw"
      />
      <div className="intro" key={a.id}>
        <span className="eyebrow">
          <Star size={15} /> ألبوم مميّز
        </span>
        <h1>
          <BlurRevealText text={a.name} />
        </h1>
        <Meta a={a} />
        <Link className="explore" to={"/album/" + a.id}>
          استكشف الألبوم <ArrowLeft size={18} />
        </Link>
      </div>
      {albums.length > 1 && (
        <div className="arrows">
          <Icon
            name="الألبوم السابق"
            act={() => set((idx + albums.length - 1) % albums.length)}
          >
            <ChevronRight />
          </Icon>
          <Icon
            name="الألبوم التالي"
            act={() => set((idx + 1) % albums.length)}
          >
            <ChevronLeft />
          </Icon>
          <div className="lines">
            {albums.map((x, i) => (
              <button
                key={x.id}
                aria-label={x.name}
                aria-pressed={i === idx}
                onClick={() => set(i)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function Meta({ a }: { a: Album }) {
  return (
    <div className="meta">
      <Images />
      {quantity(a.imageCount)}
      <i />
      <CalendarDays />
      {date(a.modifiedAt)}
    </div>
  );
}
function Home({
  q,
  page,
  setPage,
}: {
  q: string;
  page: number;
  setPage: (v: number) => void;
}) {
  const [dense, set] = usePreference("cards", "normal");
  const [order, sort] = usePreference("albumsSort", "time-desc");
  const [key, dir] = order.split("-");
  const { data, error, refetch } = useQuery(
    query("albums", {
      search: q,
      page,
      limit: c.VITE_ALBUMS_PER_PAGE,
      sort: key,
      order: dir,
    }),
  );
  useEffect(() => {
    document.title = c.VITE_SITE_NAME;
  }, []);
  if (error) return <State error={error} retry={refetch} />;
  return (
    <>
      {c.VITE_ENABLE_FEATURED_ALBUM && !q && page === 1 && <Featured />}
      <div className="row section">
        <h2>
          {q ? "نتائج البحث" : "جميع الألبومات"}
          {data && <small>{data.meta.total}</small>}
        </h2>
        <div className="row tools">
          <Menu
            label="الترتيب"
            trigger={
              <>
                <ArrowDownWideNarrow />
                <span>{sorts[order]}</span>
                <ChevronDown size={14} />
              </>
            }
          >
            {choices(sorts, order, (v) => {
              sort(v);
              setPage(1);
            })}
          </Menu>
          <div className="seg">
            {[LayoutGrid, Grid3X3].map((I, i) => (
              <button
                aria-label={i ? "عرض مكثف" : "عرض مريح"}
                aria-pressed={(dense === "tight") === !!i}
                key={i}
                onClick={() => set(i ? "tight" : "normal")}
              >
                {(dense === "tight") === !!i && (
                  <motion.span layoutId="active" />
                )}
                <I />
              </button>
            ))}
          </div>
        </div>
      </div>
      {!data ? (
        <Skeleton />
      ) : !data.data.length ? (
        <State text={q ? "لم نجد ألبومات بهذا الاسم" : "لا توجد ألبومات بعد"} />
      ) : (
        <>
          <div className={"cards " + dense}>
            {data.data.map((a, i) => (
              <motion.article
                layout="position"
                transition={{ duration: 0.32 }}
                key={a.id}
              >
                <Link to={"/album/" + a.id}>
                  <div className="cover">
                    <Picture
                      p={a.cover}
                      key={a.cover.version}
                      sizes="(max-width:600px) 50vw,(max-width:1050px) 33vw,25vw"
                      priority={i === 0 && !c.VITE_ENABLE_FEATURED_ALBUM}
                    />
                    <span>
                      <ArrowUpLeft />
                    </span>
                  </div>
                  <h3>
                    <bdi>{a.name}</bdi>
                  </h3>
                  <Meta a={a} />
                </Link>
              </motion.article>
            ))}
          </div>
          <Pages page={page} max={data.meta.totalPages} set={setPage} />
        </>
      )}
    </>
  );
}
function App() {
  const album = useMatch("/album/:albumId"),
    viewer = useMatch("/album/:albumId/photo/:imageId");
  const id = (album || viewer)?.params.albumId;
  const loc = useLocation();
  const [params, change] = useSearchParams();
  const q = (params.get("q") || "").slice(0, 90),
    page = /^[1-9][0-9]{0,5}$/.test(params.get("page") || "")
      ? Number(params.get("page"))
      : 1;
  const [value, set] = useState(q),
    [mobile, show] = useState(false),
    [offline, network] = useState(!navigator.onLine);
  const [theme, pick] = usePreference("theme", c.VITE_DEFAULT_THEME);
  const input = useRef<HTMLInputElement>(null);
  const search = () => {
    show(true);
    input.current?.focus();
    requestAnimationFrame(() => input.current?.focus());
  };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    set(q);
    show(false);
    window.scrollTo(0, 0);
  }, [id]);
  useEffect(() => {
    set(q);
  }, [q]);
  useEffect(() => {
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = new URL(loc.pathname, c.VITE_SITE_URL).href;
    document.head.append(canonical);
    return () => canonical.remove();
  }, [loc.pathname]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !viewer) {
        e.preventDefault();
        search();
      }
    }
    const update = () => network(!navigator.onLine);
    const scroll = () =>
      document.body.classList.toggle("scrolled", scrollY > 10);
    window.addEventListener("keydown", key);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("scroll", scroll);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("scroll", scroll);
    };
  }, [viewer]);
  useEffect(() => {
    if (value === q || viewer) return;
    const timer = setTimeout(() => {
      change(value ? { q: value } : {}, { replace: true });
      window.scrollTo(0, 0);
    }, 300);
    return () => clearTimeout(timer);
  }, [value, q, change, viewer]);
  function setPage(v: number) {
    change({ ...(q ? { q } : {}), page: String(v) });
    window.scrollTo(0, 0);
  }
  const placeholder = id ? "البحث في الصور" : "البحث في الألبومات";
  return (
    <>
      <header>
        <div className="wrap row">
          <Link to="/" className="brand">
            <img src="/mark.svg" width="36" height="36" alt="" />
            {c.VITE_SITE_NAME}
          </Link>
          <div className="row actions">
            <div className={"search " + (mobile ? "shown" : "")}>
              <Search />
              <input
                ref={input}
                maxLength={90}
                placeholder={placeholder + "…"}
                aria-label={placeholder}
                value={value}
                onChange={(e) => set(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    set("");
                    show(false);
                    input.current?.blur();
                  }
                }}
              />
              {value || mobile ? (
                <Icon
                  name="مسح البحث"
                  act={() => {
                    set("");
                    show(false);
                  }}
                >
                  <X />
                </Icon>
              ) : (
                <kbd dir="ltr">Ctrl K</kbd>
              )}
            </div>
            <div className="onlyMobile">
              <Icon name="بحث" act={search}>
                <Search />
              </Icon>
            </div>
            <Menu
              label="المظهر"
              trigger={
                theme === "dark" ? (
                  <Moon />
                ) : theme === "light" ? (
                  <Sun />
                ) : (
                  <Monitor />
                )
              }
            >
              {choices(
                { dark: "داكن", light: "فاتح", system: "حسب النظام" },
                theme,
                pick,
              )}
            </Menu>
          </div>
        </div>
      </header>
      {offline && (
        <div role="alert" className="offline">
          أنت غير متصل بالإنترنت
        </div>
      )}
      <main className="wrap">
        <Suspense fallback={<Skeleton />}>
          {id ? (
            <Collection
              key={id}
              id={id}
              image={viewer?.params.imageId}
              {...{ q, page, setPage }}
            />
          ) : loc.pathname === "/" ? (
            <Home {...{ q, page, setPage }} />
          ) : (
            <State text="الصفحة غير موجودة" />
          )}
        </Suspense>
      </main>
      <Toaster dir="rtl" position="top-center" />
    </>
  );
}
class Boundary extends React.Component<{ children: React.ReactNode }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? (
      <State text="تعذّر فتح الصفحة" retry={() => location.reload()} />
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={400}>
        <QueryClientProvider client={client}>
          <BrowserRouter>
            {errors ? (
              <State text={"تحقّق من إعدادات المعرض " + errors} />
            ) : (
              <App />
            )}
          </BrowserRouter>
        </QueryClientProvider>
      </Tooltip.Provider>
    </MotionConfig>
  </Boundary>,
);
