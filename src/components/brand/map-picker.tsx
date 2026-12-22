'use client';

import { useQuery } from '@tanstack/react-query';
import { Crosshair, Loader2, MapPin, Minus, Plus, Search } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Input } from '@/components/ui/field';
import { placesApi, type PlaceSuggestion } from '@/lib/api/brands';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export type GeoPoint = { lat: number; lng: number };

/** Bakı — heç nə seçilməyəndə xəritə buradan başlayır. */
const BAKU: GeoPoint = { lat: 40.4093, lng: 49.8671 };
const TILE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;

function project(p: GeoPoint, zoom: number) {
  const size = TILE * 2 ** zoom;
  const sin = Math.min(Math.max(Math.sin((p.lat * Math.PI) / 180), -0.9999), 0.9999);
  return {
    x: ((p.lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

function unproject(x: number, y: number, zoom: number): GeoPoint {
  const size = TILE * 2 ** zoom;
  const lng = (x / size) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / size;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 };
}

/**
 * Xəritədə yer seçimi — mobil `VenueLocationPickerPage`-in veb tayı.
 *
 * Sancaq ORTADADIR, xəritə onun altında sürüşür: nə görünürsə, o seçilir.
 * Kitabxana yoxdur — OpenStreetMap kafelləri və bir neçə sətir riyaziyyat;
 * Google açarı brauzerə çıxmır (ünvan axtarışı serverdən gedir).
 */
export function MapPicker({
  value,
  onChange,
  className,
}: {
  value: GeoPoint | null;
  onChange: (point: GeoPoint) => void;
  className?: string;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [center, setCenter] = useState<GeoPoint>(value ?? BAKU);
  const [zoom, setZoom] = useState(value ? 16 : 12);
  const [locating, setLocating] = useState(false);
  const drag = useRef<{ x: number; y: number; origin: { x: number; y: number }; moved: boolean } | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Kənardan gələn nöqtə (axtarış, "mənim yerim") xəritəni ora aparır.
  const last = useRef<string>('');
  useEffect(() => {
    if (!value) return;
    const key = `${value.lat.toFixed(6)},${value.lng.toFixed(6)}`;
    if (key === last.current) return;
    last.current = key;
    setCenter(value);
  }, [value]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const commit = useCallback((p: GeoPoint) => {
    last.current = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
    onChangeRef.current({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
  }, []);

  const zoomBy = useCallback(
    (delta: number) => {
      setZoom((z) => {
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + delta));
        return next;
      });
    },
    [],
  );

  // Təkər — səhifə sürüşməsin deyə passiv olmayan dinləyici.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const c = project(center, zoom);
  const left = c.x - size.w / 2;
  const top = c.y - size.h / 2;
  const n = 2 ** zoom;
  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  if (size.w > 0) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + size.w) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + size.h) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const wx = ((tx % n) + n) % n;
        tiles.push({
          key: `${zoom}/${tx}/${ty}`,
          src: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`,
          x: tx * TILE - left,
          y: ty * TILE - top,
        });
      }
    }
  }

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCenter(p);
        setZoom(17);
        commit(p);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className={cn('relative overflow-hidden rounded-[14px] border border-border bg-tile', className)}>
      <div
        ref={box}
        className="relative h-full min-h-[260px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, origin: project(center, zoom), moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
          d.moved = true;
          setCenter(unproject(d.origin.x - (e.clientX - d.x), d.origin.y - (e.clientY - d.y), zoom));
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          // Toxunmaq seçim deyil — yalnız sürüşdürülən xəritə yer seçir.
          if (d?.moved) commit(center);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onDoubleClick={() => zoomBy(1)}
        role="application"
        aria-label={t('brMapHint')}
      >
        {tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tile.key}
            src={tile.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute size-64 max-w-none"
            style={{ left: tile.x, top: tile.y }}
          />
        ))}
        <MapPin
          className="pointer-events-none absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-full fill-primary text-white drop-shadow-md"
          strokeWidth={1.6}
        />
        <span className="pointer-events-none absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/70" />
      </div>

      <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-[10px] border border-border bg-card shadow-button">
        <button type="button" onClick={() => zoomBy(1)} className="flex size-9 items-center justify-center text-strong hover:bg-tile" aria-label="+">
          <Plus className="size-4" />
        </button>
        <span className="h-px bg-divider" />
        <button type="button" onClick={() => zoomBy(-1)} className="flex size-9 items-center justify-center text-strong hover:bg-tile" aria-label="−">
          <Minus className="size-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={locate}
        className="absolute right-3 bottom-8 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[12.5px] font-semibold text-strong shadow-button hover:bg-tile"
      >
        {locating ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}
        {t('brMyLocation')}
      </button>
      <span className="absolute bottom-1 left-2 rounded bg-card/80 px-1 text-[10px] text-subtle">
        ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="hover:underline">
          OpenStreetMap
        </a>
      </span>
    </div>
  );
}

/**
 * Ünvan + xəritə: yazılan ünvan serverdən axtarılır (Google Places), seçilən
 * nəticə xəritəni ora aparır; sonra sancaq dəqiqləşdirilir.
 */
export function LocationField({
  address,
  onAddress,
  point,
  onPoint,
  error,
  pointError,
}: {
  address: string;
  onAddress: (address: string) => void;
  point: GeoPoint | null;
  onPoint: (point: GeoPoint) => void;
  error?: string | null;
  pointError?: string | null;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [resolving, setResolving] = useState(false);
  // Google sessiya jetonu: bir axtarış + seçim bir ödəniş sayılır (bax PlaceSearchService).
  const [session] = useState(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `web-${Math.random()}`));

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  const suggestions = useQuery({
    queryKey: ['places', debounced],
    queryFn: () => placesApi.suggest(debounced, session),
    enabled: debounced.length >= 3,
    staleTime: 60_000,
    retry: false,
  });

  const pick = async (s: PlaceSuggestion) => {
    setOpen(false);
    setResolving(true);
    try {
      const place = await placesApi.resolve(s.place_id, session);
      onPoint({ lat: place.latitude, lng: place.longitude });
      onAddress(place.address || [s.name, s.address].filter(Boolean).join(', '));
      setQuery('');
    } catch {
      // Axtarış alınmadısa sancağı əllə qoymaq yenə mümkündür.
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Input
          label={t('brSearchPlace')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t('brSearchPlaceHint')}
          leading={<Search className="size-4" />}
          trailing={suggestions.isFetching || resolving ? <Loader2 className="size-4 animate-spin text-subtle" /> : undefined}
        />
        {open && debounced.length >= 3 && (suggestions.data?.length ?? 0) > 0 && (
          <ul className="absolute top-full right-0 left-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-[12px] border border-border bg-card p-1 shadow-pop">
            {suggestions.data!.map((s) => (
              <li key={s.place_id}>
                <button
                  type="button"
                  onClick={() => pick(s)}
                  className="flex w-full items-start gap-2.5 rounded-[9px] px-2.5 py-2 text-left hover:bg-tile"
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-subtle" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium text-strong">{s.name}</span>
                    {s.address && <span className="block truncate text-[12px] text-subtle">{s.address}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <MapPicker value={point} onChange={onPoint} className="h-[300px]" />
      <p className={cn('text-[12px]', pointError ? 'text-red' : 'text-subtle')}>
        {pointError ?? (point ? t('brPointChosen') : t('brMapHint'))}
      </p>
      <Input label={t('address')} value={address} onChange={(e) => onAddress(e.target.value)} error={error} maxLength={500} />
    </div>
  );
}
