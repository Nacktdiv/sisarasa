import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { fetchEffectiveRoadRoute, resolveDeliveryWaypoints } from '@/lib/routing';

export interface ActiveDeliveryMapItem {
    id: number;
    qr_token: string;
    store_name: string;
    merchant_lat: number;
    merchant_lng: number;
    buyer_lat: number | null;
    buyer_lng: number | null;
    driver_lat: number | null;
    driver_lng: number | null;
    delivery_status: string | null;
    food_condition_note: string | null;
}

interface DeliveryMapProps {
    deliveries: ActiveDeliveryMapItem[];
    heightClass?: string;
}

/**
 * Renders a full Leaflet.js OpenStreetMap monitor with open-source 3D markers for active deliveries.
 */
export default function DeliveryMap({
    deliveries,
    heightClass = 'h-80',
}: DeliveryMapProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const layerGroupRef = useRef<L.LayerGroup | null>(null);

    useEffect(() => {
        if (!containerRef.current || mapRef.current) {
            return;
        }

        const map = L.map(containerRef.current).setView([-7.817, 112.011], 14);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap',
        }).addTo(map);

        const group = L.layerGroup().addTo(map);
        mapRef.current = map;
        layerGroupRef.current = group;

        return () => {
            map.remove();
            mapRef.current = null;
            layerGroupRef.current = null;
        };
    }, []);

    useEffect(() => {
        const map = mapRef.current;
        const group = layerGroupRef.current;
        if (!map || !group) {
            return;
        }

        group.clearLayers();

        const merchantIcon = L.icon({
            iconUrl: '/images/map/merchant-3d.png',
            iconSize: [36, 36],
            iconAnchor: [18, 32],
        });
        const driverIcon = L.icon({
            iconUrl: '/images/map/driver-3d.png',
            iconSize: [42, 42],
            iconAnchor: [21, 34],
        });
        const buyerIcon = L.icon({
            iconUrl: '/images/map/buyer-3d.png',
            iconSize: [36, 36],
            iconAnchor: [18, 32],
        });

        const bounds: L.LatLngExpression[] = [];
        const controller = new AbortController();

        deliveries.forEach((item) => {
            const mPos: L.LatLngExpression = [item.merchant_lat, item.merchant_lng];
            L.marker(mPos, { icon: merchantIcon })
                .bindPopup(`<b>${item.store_name}</b><br/>Token: ${item.qr_token}`)
                .addTo(group);
            bounds.push(mPos);

            if (item.driver_lat !== null && item.driver_lng !== null) {
                const dPos: L.LatLngExpression = [item.driver_lat, item.driver_lng];
                L.marker(dPos, { icon: driverIcon })
                    .bindPopup(
                        `<b>Kurir (${item.qr_token})</b><br/>Status: ${item.delivery_status ?? '-'}<br/>${item.food_condition_note ?? ''}`,
                    )
                    .addTo(group);
                bounds.push(dPos);
            }

            if (item.buyer_lat !== null && item.buyer_lng !== null) {
                const bPos: L.LatLngExpression = [item.buyer_lat, item.buyer_lng];
                L.marker(bPos, { icon: buyerIcon })
                    .bindPopup(`<b>Tujuan Pembeli</b><br/>${item.qr_token}`)
                    .addTo(group);
                bounds.push(bPos);
            }

            const waypoints = resolveDeliveryWaypoints({
                merchant: { lat: item.merchant_lat, lng: item.merchant_lng },
                driver:
                    item.driver_lat !== null && item.driver_lng !== null
                        ? { lat: item.driver_lat, lng: item.driver_lng }
                        : null,
                buyer:
                    item.buyer_lat !== null && item.buyer_lng !== null
                        ? { lat: item.buyer_lat, lng: item.buyer_lng }
                        : null,
                deliveryStatus: item.delivery_status,
            });

            if (waypoints.length >= 2) {
                void fetchEffectiveRoadRoute(waypoints, controller.signal).then((route) => {
                    if (controller.signal.aborted || !layerGroupRef.current) {
                        return;
                    }
                    L.polyline(route.coordinates, {
                        color: '#9E432A',
                        weight: route.isRoadRoute ? 4 : 3,
                        dashArray: route.isRoadRoute ? undefined : '6, 6',
                        opacity: route.isRoadRoute ? 0.9 : 0.72,
                    }).addTo(layerGroupRef.current);
                });
            }
        });

        if (bounds.length === 1) {
            map.setView(bounds[0], 15);
        } else if (bounds.length > 1) {
            map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 15 });
        }

        return () => {
            controller.abort();
        };
    }, [deliveries]);

    return (
        <div
            ref={containerRef}
            className={`w-full overflow-hidden rounded-2xl border border-outline-variant bg-surface-container ${heightClass}`}
        />
    );
}
