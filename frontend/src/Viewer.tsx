import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  TransformWrapper,
  TransformComponent,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { Dialog, Tooltip } from "radix-ui";
import { toast } from "sonner";
import {
  X,
  LoaderCircle,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Download,
  Info,
  Link,
  Share2,
  Play,
  Pause,
} from "lucide-react";
import { config as c, query, date, problem, thumb } from "./api";
import { Icon, share } from "./ui";
export default function Viewer({
  album,
  id,
  filter,
}: {
  album: string;
  id: string;
  filter: Record<string, string>;
}) {
  const loc = useLocation(),
    go = useNavigate(),
    root = "/album/" + album;
  const { data, error, refetch } = useQuery(
    query("image-info", { album, id, ...filter }),
  );
  const [play, toggle] = useState(!!loc.state?.play && c.VITE_ENABLE_SLIDESHOW);
  const [secs, interval] = useState(5),
    [info, panel] = useState(false),
    [zoom, high] = useState(false);
  const [visible, show] = useState(true),
    [full, fullscreen] = useState(false),
    [bad, failed] = useState(false);
  const ref = useRef<ReactZoomPanPinchRef>(null),
    start = useRef<number | null>(null),
    timer = useRef(0);
  const [trigger] = useState(() => document.activeElement as HTMLElement);
  const p = data?.data,
    m = data?.meta;
  // Keep the choice across photos, but never opt the next viewing session into large transfers.
  const [hd, setHd] = useState(false);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; ok: boolean }>();
  const automatic = zoom || p?.mimeType === "image/gif";
  const original = !!p && (hd || automatic);
  const requestKey = p?.originalUrl + ":" + attempt;
  const ready = original && result?.key === requestKey && result.ok;
  const unavailable = original && result?.key === requestKey && !result.ok;
  const loading = original && !ready && !unavailable;
  const qualityLabel = unavailable
    ? "إعادة تحميل الأصل"
    : hd
      ? "العودة إلى المعاينة"
      : "عرض بالدقة الأصلية";
  function changeQuality() {
    wake();
    if (unavailable) {
      retry((n) => n + 1);
      setHd(true);
    } else {
      if (!hd) toggle(false);
      else if (zoom) ref.current?.resetTransform();
      setHd(!hd);
    }
  }
  function close() {
    if (loc.state?.inside && history.state?.idx > 0) go(-1);
    else go(root + loc.search, { replace: true });
  }
  function move(step: number) {
    if (m && m.total > 1)
      go(root + "/photo/" + (step === 1 ? m.next : m.prev).id + loc.search, {
        replace: true,
        state: loc.state,
      });
  }
  function wake() {
    show(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => show(false), 3300);
  }
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector(".viewer")!.requestFullscreen();
    } catch {
      toast.error("ملء الشاشة غير متاح في هذا المتصفح");
    }
  }
  useEffect(() => {
    const update = () => fullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);
  useEffect(() => {
    setResult(undefined);
    high(false);
    failed(false);
    wake();
  }, [id]);
  useEffect(() => {
    if (!m || m.total === 1) return;
    const images = [m.next, m.prev].map((n) => {
      const img = new Image();
      img.src = n.previewUrl;
      return img;
    });
    return () => images.forEach((x) => x.removeAttribute("src"));
  }, [m]);
  useEffect(() => {
    const tick =
      play && m && !loading ? window.setTimeout(() => move(1), secs * 1000) : 0;
    return () => clearTimeout(tick);
  }, [play, secs, id, m, loading]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement).closest("select")
      )
        return;
      const k = e.key.toLowerCase();
      if (k === " " && (e.target as HTMLElement).closest("button,select,a"))
        return;
      if (k === "arrowleft") move(1);
      else if (k === "arrowright") move(-1);
      else if (k === "f") expand();
      else if (k === "z") {
        if (zoom) ref.current?.resetTransform();
        else ref.current?.zoomIn(1);
      } else if (k === " " && c.VITE_ENABLE_SLIDESHOW) toggle(!play);
      else return;
      e.preventDefault();
      wake();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.fullscreenElement) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    window.addEventListener("keydown", escape, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("keydown", key);
    };
  });
  const link = new URL(root + "/photo/" + id, c.VITE_SITE_URL).href;
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            trigger?.focus({ preventScroll: true });
          }}
          className={"viewer " + (!visible && !info && !loading ? "quiet" : "")}
          onPointerMove={wake}
          onPointerDown={wake}
          onKeyDown={wake}
        >
          <Dialog.Title className="sr-only">
            {p?.name || "عارض الصور"}
          </Dialog.Title>
          {error ? (
            <div className="state">
              {problem(error)}
              <button onClick={() => refetch()}>إعادة المحاولة</button>
            </div>
          ) : !p || !m ? (
            <div role="status">جارٍ التحميل…</div>
          ) : (
            <>
              <div
                className="stage"
                onTouchStart={(e) =>
                  (start.current =
                    e.touches.length === 1 && !zoom
                      ? e.touches[0].clientX
                      : null)
                }
                onTouchEnd={(e) => {
                  if (start.current !== null && !zoom) {
                    const d = start.current - e.changedTouches[0].clientX;
                    if (Math.abs(d) > 55) move(d > 0 ? 1 : -1);
                  }
                  start.current = null;
                }}
              >
                <TransformWrapper
                  key={id}
                  ref={ref}
                  maxScale={8}
                  minScale={1}
                  doubleClick={{ mode: "toggle", step: 1.5 }}
                  onTransform={(_, s) => {
                    high(s.scale > 1.01);
                    if (s.scale > 1.01) toggle(false);
                  }}
                >
                  <TransformComponent
                    wrapperStyle={{ width: "100%", height: "100%" }}
                    contentStyle={{ width: "100%", height: "100%" }}
                  >
                    <img
                      className="layer"
                      alt=""
                      hidden={ready}
                      src={thumb(p, 520)}
                    />
                    <img
                      className="layer sharp"
                      key={p.previewUrl}
                      hidden={ready}
                      alt={ready ? "" : p.name}
                      src={p.previewUrl}
                      onLoad={(e) => e.currentTarget.classList.add("loaded")}
                      onError={() => failed(true)}
                    />
                    {original && (
                      <img
                        key={requestKey}
                        className={
                          "layer original" + (ready ? "" : " invisible")
                        }
                        alt={ready ? p.name : ""}
                        src={p.originalUrl}
                        fetchPriority="high"
                        onLoad={() => setResult({ key: requestKey, ok: true })}
                        onError={() =>
                          setResult({ key: requestKey, ok: false })
                        }
                      />
                    )}
                  </TransformComponent>
                </TransformWrapper>
              </div>
              {unavailable ? (
                <div className="failed quality-error" role="alert">
                  تعذّر تحميل الأصل
                  <button onClick={changeQuality}>إعادة المحاولة</button>
                  {hd && (
                    <button
                      onClick={() => {
                        setHd(false);
                        ref.current?.resetTransform();
                      }}
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              ) : (
                bad &&
                !ready &&
                !loading && <span className="failed">تعذّر تحميل المعاينة</span>
              )}
              <span role="status" className="sr-only">
                {loading
                  ? "جارٍ تحميل الصورة الأصلية"
                  : ready
                    ? "تُعرض الصورة الأصلية"
                    : ""}
              </span>
              <bdi className="counter control">
                {m.index + 1} / {m.total}
              </bdi>
              {m.total > 1 && (
                <>
                  <div className="next control">
                    <Icon name="التالية" act={() => move(1)}>
                      <ChevronLeft />
                    </Icon>
                  </div>
                  <div className="prev control">
                    <Icon name="السابقة" act={() => move(-1)}>
                      <ChevronRight />
                    </Icon>
                  </div>
                </>
              )}
              <div className="dock control">
                <Icon name="تكبير" act={() => ref.current?.zoomIn(0.5)}>
                  <ZoomIn />
                </Icon>
                <Icon name="تصغير" act={() => ref.current?.zoomOut(0.5)}>
                  <ZoomOut />
                </Icon>
                <Icon
                  name="إعادة الضبط"
                  act={() => ref.current?.resetTransform()}
                >
                  <RotateCcw />
                </Icon>
                {c.VITE_ENABLE_SLIDESHOW && m.total > 1 && (
                  <>
                    <Icon
                      name={play ? "إيقاف" : "تشغيل"}
                      act={() => toggle(!play)}
                    >
                      {play ? <Pause /> : <Play />}
                    </Icon>
                    <select
                      aria-label="مدة الشريحة بالثواني"
                      value={secs}
                      onChange={(e) => interval(+e.target.value)}
                    >
                      {[3, 5, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} ث
                        </option>
                      ))}
                    </select>
                  </>
                )}
                {document.fullscreenEnabled && (
                  <Icon
                    name={full ? "إنهاء ملء الشاشة" : "ملء الشاشة"}
                    act={expand}
                  >
                    {full ? <Minimize /> : <Maximize />}
                  </Icon>
                )}
                <Icon name="معلومات الصورة" act={() => panel(!info)}>
                  <Info />
                </Icon>
              </div>
              <div className="sharing control">
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      type="button"
                      className="quality"
                      aria-label="الدقة الأصلية"
                      aria-pressed={hd}
                      aria-busy={loading}
                      data-ready={ready && hd}
                      onClick={changeQuality}
                    >
                      {loading ? (
                        <LoaderCircle className="animate-spin" />
                      ) : unavailable ? (
                        <RefreshCw />
                      ) : (
                        <span>HD</span>
                      )}
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content
                      className="tip"
                      side="bottom"
                      sideOffset={8}
                    >
                      {loading ? "جارٍ تحميل الأصل" : qualityLabel} ·{" "}
                      <bdi dir="ltr">
                        {p.width} × {p.height}
                      </bdi>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
                {c.VITE_ENABLE_DOWNLOAD && (
                  <a
                    className="icon"
                    aria-label="تحميل الصورة الأصلية"
                    href={p.downloadUrl}
                  >
                    <Download />
                  </a>
                )}
                <Icon name="مشاركة الصورة" act={() => share(link)}>
                  <Share2 />
                </Icon>
                <Icon name="نسخ الرابط" act={() => share(link, true)}>
                  <Link />
                </Icon>
              </div>
              {info && (
                <aside>
                  <bdi>{p.name}</bdi>
                  <p>
                    {loading
                      ? "جارٍ تحميل الأصل"
                      : ready
                        ? "الدقة الأصلية"
                        : "معاينة"}
                  </p>
                  <p dir="ltr">
                    {p.width} × {p.height} · {(p.fileSize / 1048576).toFixed(2)}{" "}
                    MB
                  </p>
                  {date(p.modifiedAt)} · {p.mimeType.slice(6)}
                </aside>
              )}
            </>
          )}
          <div className="close control">
            <Icon name="إغلاق" act={close}>
              <X />
            </Icon>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
