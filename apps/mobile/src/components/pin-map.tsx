import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import MapView, { type Region } from 'react-native-maps';
import { Icon } from './ui';
import { color } from '@/theme';

export interface Point {
  lat: number;
  lng: number;
}

/** Without a Google key an Android build would crash on opening the map, so it is left out there. */
export const mapWorks =
  Platform.OS === 'ios' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  !!Constants.expoConfig?.extra?.hasAndroidMap;

const NEAR = { latitudeDelta: 0.012, longitudeDelta: 0.012 };

const same = (a: Point, b: Point) => Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng) < 0.0002;

/** The pin stays in the middle and the map moves under it. */
export function PinMap({ at, onMove }: { at: Point; onMove: (at: Point) => void }) {
  const map = useRef<MapView>(null);
  const last = useRef(at);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // A map that is still loading ignores being moved.
    if (!ready) return;
    // Only when the place was chosen elsewhere, not when it follows the finger.
    if (same(last.current, at)) return;
    last.current = at;
    map.current?.animateToRegion({ latitude: at.lat, longitude: at.lng, ...NEAR }, 500);
  }, [at, ready]);
  const settled = (region: Region, detail?: { isGesture?: boolean }) => {
    if (detail && detail.isGesture === false) return;
    const now = { lat: region.latitude, lng: region.longitude };
    // iPhones do not say who moved the map. Stopping where we sent it was not the person.
    if (same(last.current, now)) return;
    last.current = now;
    onMove(now);
  };
  return (
    <View style={{ flex: 1 }}>
      <MapView
        ref={map}
        style={{ flex: 1 }}
        initialRegion={{ latitude: at.lat, longitude: at.lng, ...NEAR }}
        onMapReady={() => setReady(true)}
        onRegionChangeComplete={settled}
        showsUserLocation
        toolbarEnabled={false}
        pitchEnabled={false}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 44,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="pin" size={52} tone={color.deep} />
      </View>
    </View>
  );
}
