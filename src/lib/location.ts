import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { offset } from '../core/geo';
import type { Fix } from '../core/types';
import { getSettings } from './settings';

/** Anything that produces position fixes and owns the clock they're stamped with. */
export interface LocationSource {
  kind: 'gps' | 'sim';
  start(onFix: (f: Fix) => void, onError: (msg: string) => void): void;
  stop(): void;
  now(): number;
}

const BgGeo = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');
export const isNative = () => Capacitor.isNativePlatform();

/**
 * Native GPS that keeps running with the screen off / phone in a pocket.
 * iOS: "location" background mode (blue status pill). Android: a foreground
 * service with a small "Run in progress" notification.
 */
export class NativeGpsSource implements LocationSource {
  kind = 'gps' as const;
  private id: string | null = null;
  private stopped = false;
  now = () => Date.now();
  start(onFix: (f: Fix) => void, onError: (msg: string) => void) {
    this.stopped = false;
    void (async () => {
      if (Capacitor.getPlatform() === 'android') {
        // Android 13+ needs this to show the tracking notification (no notification = no background GPS).
        try {
          const { LocalNotifications } = await import('@capacitor/local-notifications');
          const p = await LocalNotifications.checkPermissions();
          if (p.display !== 'granted') await LocalNotifications.requestPermissions();
        } catch { /* older Android: not needed */ }
      }
      const id = await BgGeo.addWatcher(
        { backgroundTitle: 'Run in progress', backgroundMessage: 'Chase is tracking your run. Tap to open.', requestPermissions: true, stale: false, distanceFilter: 0 },
        (loc, err) => {
          if (err) {
            onError(err.code === 'NOT_AUTHORIZED' ? 'Location permission is off. Allow it in Settings to track runs.' : 'Searching for GPS…');
            return;
          }
          if (loc) onFix({ t: loc.time ?? Date.now(), lat: loc.latitude, lon: loc.longitude, alt: loc.altitude, acc: loc.accuracy });
        },
      );
      if (this.stopped) void BgGeo.removeWatcher({ id }); else this.id = id;
    })().catch(() => onError('GPS is unavailable.'));
  }
  stop() {
    this.stopped = true;
    if (this.id) void BgGeo.removeWatcher({ id: this.id });
    this.id = null;
  }
}

export const openLocationSettings = () => BgGeo.openSettings();

export class GpsSource implements LocationSource {
  kind = 'gps' as const;
  private id: number | null = null;
  now = () => Date.now();
  start(onFix: (f: Fix) => void, onError: (msg: string) => void) {
    if (!('geolocation' in navigator)) { onError('This device has no GPS access.'); return; }
    this.id = navigator.geolocation.watchPosition(
      (p) => onFix({ t: p.timestamp || Date.now(), lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude, acc: p.coords.accuracy }),
      (e) => onError(e.code === e.PERMISSION_DENIED ? 'Location permission is off. Turn it on to track runs.' : 'Searching for GPS…'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }
  stop() { if (this.id != null) navigator.geolocation.clearWatch(this.id); this.id = null; }
}

/**
 * A pretend runner for trying the app on a couch (or a treadmill). It wanders a
 * gentle loop, with hills and GPS noise, at `pace` — and it can be nudged faster.
 * `scale` fast-forwards time for demos (?sim=10 in the URL).
 */
export class SimSource implements LocationSource {
  kind = 'sim' as const;
  private timer: number | null = null;
  private t0 = Date.now();
  private v0 = this.t0;
  private lat = 39.9526;
  private lon = -75.1652;
  private heading = Math.random() * Math.PI * 2;
  private dist = 0;
  /** Extra speed the "runner" is putting in (set by the UI during surges, or by hand). */
  boost = 0;
  stopped = false;
  constructor(readonly scale = 1) {}
  now = () => this.v0 + (Date.now() - this.t0) * this.scale;
  start(onFix: (f: Fix) => void) {
    this.t0 = Date.now();
    this.v0 = this.t0;
    let last = this.now();
    const step = () => {
      const now = this.now();
      const dt = (now - last) / 1000;
      last = now;
      const base = getSettings().simPace;
      const v = this.stopped ? 0 : base * (1 + this.boost) * (1 + 0.03 * Math.sin(now / 23000));
      this.heading += 0.004 * dt * Math.sin(now / 41000) + 0.002 * dt;
      [this.lat, this.lon] = offset(this.lat, this.lon, Math.cos(this.heading) * v * dt, Math.sin(this.heading) * v * dt);
      this.dist += v * dt;
      const n = () => (Math.random() - 0.5) * 2.4;
      const [nl, no] = offset(this.lat, this.lon, n(), n());
      onFix({ t: now, lat: nl, lon: no, alt: 20 + 12 * Math.sin(this.dist / 700) + Math.random(), acc: 4 + Math.random() * 3 });
    };
    step();
    this.timer = window.setInterval(step, 1000 / this.scale);
  }
  stop() { if (this.timer != null) clearInterval(this.timer); this.timer = null; }
}

export function simScale(): number {
  const m = location.search.match(/[?&]sim=(\d+)/) ?? location.hash.match(/[?&]sim=(\d+)/);
  return m ? Math.min(30, Math.max(1, Number(m[1]))) : 1;
}

/** Light-weight pre-run GPS watch so the Start screen can say "GPS ready". */
export type GpsStatus = { state: 'off' | 'searching' | 'poor' | 'good' | 'denied'; acc?: number; msg?: string };
export function watchGpsStatus(cb: (s: GpsStatus) => void): () => void {
  if (isNative()) {
    // Foreground-only watcher (no backgroundMessage) just to warm up GPS before Start.
    let id: string | null = null, dead = false;
    cb({ state: 'searching' });
    void BgGeo.addWatcher({ requestPermissions: true, stale: true }, (loc, err) => {
      if (err) cb(err.code === 'NOT_AUTHORIZED' ? { state: 'denied', msg: 'Location permission is off' } : { state: 'searching' });
      else if (loc) cb({ state: loc.accuracy <= 25 ? 'good' : 'poor', acc: Math.round(loc.accuracy) });
    }).then((w) => { if (dead) void BgGeo.removeWatcher({ id: w }); else id = w; }).catch(() => cb({ state: 'denied', msg: 'GPS unavailable' }));
    return () => { dead = true; if (id) void BgGeo.removeWatcher({ id }); };
  }
  if (!('geolocation' in navigator)) { cb({ state: 'denied', msg: 'No GPS on this device' }); return () => {}; }
  cb({ state: 'searching' });
  const id = navigator.geolocation.watchPosition(
    (p) => cb({ state: p.coords.accuracy <= 25 ? 'good' : 'poor', acc: Math.round(p.coords.accuracy) }),
    (e) => cb(e.code === e.PERMISSION_DENIED ? { state: 'denied', msg: 'Location permission is off' } : { state: 'searching' }),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
