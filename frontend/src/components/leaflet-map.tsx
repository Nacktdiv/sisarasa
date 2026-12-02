import { useEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

const NativeWebView = WebView as unknown as ComponentType<
  WebViewProps & { ref?: RefObject<WebView | null> }
>;

import { BUYER_3D_ICON_URI, DRIVER_3D_ICON_URI, MERCHANT_3D_ICON_URI } from '@/components/map-icons';
import { Colors, Radius } from '@/constants/theme';
import {
  fetchEffectiveRoadRoute,
  formatRoadRouteEta,
  resolveDeliveryWaypoints,
  type RoadRouteResult,
} from '@/lib/routing';

export interface MapCoordinatePoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface LeafletMapProps {
  merchant?: MapCoordinatePoint | null;
  buyer?: MapCoordinatePoint | null;
  driver?: MapCoordinatePoint | null;
  deliveryStatus?: string | null;
  interactivePin?: boolean;
  onSelectLocation?: (lat: number, lng: number) => void;
  height?: number;
}

/**
 * Renders an OpenStreetMap Leaflet.js map with open-source 3D markers and cached OSRM road routes.
 * Coordinate updates flow via postMessage/injectJavaScript so the map does not reload or flicker.
 */
export function LeafletMap({
  merchant = null,
  buyer = null,
  driver = null,
  deliveryStatus = null,
  interactivePin = false,
  onSelectLocation,
  height = 260,
}: LeafletMapProps) {
  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [roadRoute, setRoadRoute] = useState<RoadRouteResult | null>(null);
  const initialCenter = useMemo(() => {
    const first = driver ?? merchant ?? buyer ?? { lat: -7.817, lng: 112.011 };
    return { lat: first.lat, lng: first.lng };
    // Intentionally freeze initial HTML center so prop updates flow via JS bridge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const waypoints = resolveDeliveryWaypoints({
      merchant,
      buyer,
      driver,
      deliveryStatus,
    });

    if (waypoints.length < 2) {
      setRoadRoute(null);
      return;
    }

    const controller = new AbortController();
    void fetchEffectiveRoadRoute(waypoints, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setRoadRoute(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [
    merchant?.lat,
    merchant?.lng,
    buyer?.lat,
    buyer?.lng,
    driver?.lat,
    driver?.lng,
    deliveryStatus,
  ]);

  const statePayload = useMemo(
    () => ({
      merchant,
      buyer,
      driver,
      interactivePin,
      routeCoordinates: roadRoute?.coordinates ?? null,
      routeIsRoad: Boolean(roadRoute?.isRoadRoute),
    }),
    [merchant, buyer, driver, interactivePin, roadRoute],
  );

  const html = useMemo(() => {
    const initialJson = JSON.stringify({
      center: initialCenter,
      icons: {
        merchant: MERCHANT_3D_ICON_URI,
        buyer: BUYER_3D_ICON_URI,
        driver: DRIVER_3D_ICON_URI,
      },
      state: statePayload,
    });

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #FFF8F5; font-family: system-ui, sans-serif; }
    .leaflet-popup-content-wrapper { border-radius: 12px; font-size: 12px; font-weight: 600; color: #221A15; }
    .marker-3d { filter: drop-shadow(0 4px 6px rgba(34, 26, 21, 0.32)); transition: transform 0.25s ease; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var boot = ${initialJson};
      var map = L.map('map', { zoomControl: true }).setView([boot.center.lat, boot.center.lng], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      var icons = {
        merchant: L.icon({ iconUrl: boot.icons.merchant, iconSize: [40, 40], iconAnchor: [20, 36], popupAnchor: [0, -32], className: 'marker-3d' }),
        buyer: L.icon({ iconUrl: boot.icons.buyer, iconSize: [40, 40], iconAnchor: [20, 36], popupAnchor: [0, -32], className: 'marker-3d' }),
        driver: L.icon({ iconUrl: boot.icons.driver, iconSize: [46, 46], iconAnchor: [23, 38], popupAnchor: [0, -34], className: 'marker-3d' })
      };

      var markers = { merchant: null, buyer: null, driver: null };
      var routeLine = null;
      var hasFitted = false;
      var currentState = boot.state;

      function emitPin(lat, lng) {
        var msg = JSON.stringify({ type: 'pinSelected', lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, '*');
        }
      }

      function upsertMarker(key, point, draggable) {
        if (!point || typeof point.lat !== 'number' || typeof point.lng !== 'number') {
          if (markers[key]) {
            map.removeLayer(markers[key]);
            markers[key] = null;
          }
          return;
        }
        var latLng = [point.lat, point.lng];
        if (!markers[key]) {
          markers[key] = L.marker(latLng, { icon: icons[key], draggable: Boolean(draggable) }).addTo(map);
          if (draggable) {
            markers[key].on('dragend', function (ev) {
              var pos = ev.target.getLatLng();
              emitPin(pos.lat, pos.lng);
            });
          }
        } else {
          markers[key].setLatLng(latLng);
        }
        if (point.label) {
          markers[key].bindPopup(point.label);
        }
      }

      window.sisarasaUpdateMap = function (nextState) {
        currentState = nextState || currentState;
        upsertMarker('merchant', currentState.merchant, false);
        upsertMarker('buyer', currentState.buyer, Boolean(currentState.interactivePin));
        upsertMarker('driver', currentState.driver, false);

        var path = [];
        if (currentState.merchant) path.push([currentState.merchant.lat, currentState.merchant.lng]);
        if (currentState.driver) path.push([currentState.driver.lat, currentState.driver.lng]);
        if (currentState.buyer) path.push([currentState.buyer.lat, currentState.buyer.lng]);

        if (routeLine) {
          map.removeLayer(routeLine);
          routeLine = null;
        }
        var drawCoords = Array.isArray(currentState.routeCoordinates) && currentState.routeCoordinates.length >= 2
          ? currentState.routeCoordinates
          : path;
        if (drawCoords.length >= 2) {
          var isRoad = Boolean(currentState.routeIsRoad);
          routeLine = L.polyline(drawCoords, {
            color: '#9E432A',
            weight: isRoad ? 5 : 4,
            dashArray: isRoad ? null : '8, 8',
            opacity: isRoad ? 0.92 : 0.72
          }).addTo(map);
        }

        if (!hasFitted && drawCoords.length > 0) {
          if (drawCoords.length === 1) {
            map.setView(drawCoords[0], 15);
          } else {
            map.fitBounds(L.latLngBounds(drawCoords), { padding: [38, 38], maxZoom: 16 });
          }
          hasFitted = true;
        }
      };

      map.on('click', function (ev) {
        if (!currentState.interactivePin) return;
        emitPin(ev.latlng.lat, ev.latlng.lng);
      });

      window.addEventListener('message', function (event) {
        try {
          var parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (parsed && parsed.type === 'sisarasaUpdateMap') {
            window.sisarasaUpdateMap(parsed.payload);
          }
        } catch (e) {}
      });

      window.sisarasaUpdateMap(boot.state);
    })();
  </script>
</body>
</html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCenter]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ type: 'sisarasaUpdateMap', payload: statePayload }),
        '*',
      );
      return;
    }

    webViewRef.current?.injectJavaScript(
      `window.sisarasaUpdateMap(${JSON.stringify(statePayload)}); true;`,
    );
  }, [statePayload]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !onSelectLocation) {
      return;
    }

    const listener = (event: MessageEvent) => {
      try {
        const parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (parsed?.type === 'pinSelected' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
          onSelectLocation(parsed.lat, parsed.lng);
        }
      } catch {
        // Ignore unrelated window messages.
      }
    };

    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [onSelectLocation]);

  const handleNativeMessage = (event: WebViewMessageEvent) => {
    if (!onSelectLocation) {
      return;
    }
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        lat?: number;
        lng?: number;
      };
      if (parsed.type === 'pinSelected' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        onSelectLocation(parsed.lat, parsed.lng);
      }
    } catch {
      // Ignore invalid messages from WebView.
    }
  };

  const roadEtaText = useMemo(() => formatRoadRouteEta(roadRoute), [roadRoute]);

  return (
    <View style={[styles.wrapper, { height, borderColor: Colors.light.border }]}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          title="Peta Pengantaran SisaRasa"
          srcDoc={html}
          style={styles.iframe}
        />
      ) : (
        <NativeWebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html }}
          javaScriptEnabled
          domStorageEnabled
          onMessage={handleNativeMessage}
          style={styles.webview}
        />
      )}
      {roadEtaText && (
        <View pointerEvents="none" style={styles.etaBadge}>
          <Text style={styles.etaBadgeText}>{roadEtaText}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    position: 'relative',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: Colors.light.background,
  },
  etaBadge: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(255, 248, 245, 0.94)',
    borderColor: '#E5DCD5',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  etaBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#221A15',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  iframe: {
    width: '100%',
    height: '100%',
    borderWidth: 0,
  },
});
