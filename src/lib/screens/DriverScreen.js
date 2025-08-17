import React, { useEffect, useState, useRef } from 'react';
import { View, Text, Button, Alert, ActivityIndicator, FlatList, TouchableOpacity } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { useKeepAwake } from 'expo-keep-awake';
import { supabase } from '../lib/supabase';

const TASK_NAME = 'DRIVER_BACKGROUND_GPS';

export default function DriverScreen() {
  useKeepAwake();

  const [buses, setBuses] = useState([]);
  const [selectedBus, setSelectedBus] = useState(null);
  const [isTrackingFg, setIsTrackingFg] = useState(false);
  const [isTrackingBg, setIsTrackingBg] = useState(false);
  const [loading, setLoading] = useState(true);
  const fgTimerRef = useRef(null);

  // Load buses
  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data, error } = await supabase.from('buses').select('id, bus_number');
      if (error) Alert.alert('Error', error.message);
      if (mounted && data) setBuses(data);
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, []);

  // ----- OPTION A: Foreground tracking (Expo Go compatible) -----
  const startForegroundTracking = async () => {
    if (!selectedBus) return Alert.alert('Pick a bus', 'Please select a bus to start tracking.');

    // Request permissions
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission required', 'Location permission is required.');
    }

    // Optional high accuracy toggle
    await Location.enableNetworkProviderAsync().catch(() => {});

    setIsTrackingFg(true);

    // Poll every ~5s while app is open
    fgTimerRef.current = setInterval(async () => {
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude, longitude, speed, heading } = loc.coords;

        // Insert a row in `locations` table (Phase 1 schema)
        const { error } = await supabase.from('locations').insert({
          bus_id: selectedBus.id,
          lat: latitude,
          lng: longitude,
        });

        if (error) console.log('Insert error:', error.message);
      } catch (e) {
        console.log('Location error', e);
      }
    }, 5000);
  };

  const stopForegroundTracking = () => {
    if (fgTimerRef.current) clearInterval(fgTimerRef.current);
    setIsTrackingFg(false);
  };

  // ----- OPTION B: Background tracking (needs custom dev client) -----
  const startBackgroundTracking = async () => {
    if (!selectedBus) return Alert.alert('Pick a bus', 'Please select a bus to start tracking.');

    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return Alert.alert('Permission required', 'Foreground location permission is required.');
    }
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      return Alert.alert('Permission required', 'Background location permission is required.');
    }

    const hasStarted = await Location.hasStartedLocationUpdatesAsync(TASK_NAME);
    if (!hasStarted) {
      await Location.startLocationUpdatesAsync(TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 5000,          // ~5 seconds
        distanceInterval: 0,         // report based on time, not distance
        // Android foreground service notification
        foregroundService: {
          notificationTitle: 'Bus Tracking',
          notificationBody: `Sending location for ${selectedBus.bus_number}`,
        },
        pausesUpdatesAutomatically: false, // iOS: keep updating
        showsBackgroundLocationIndicator: true, // iOS: blue bar indicator
      });
    }
    setIsTrackingBg(true);
    Alert.alert('Background tracking active', 'You can lock the screen, updates will continue.');
  };

  const stopBackgroundTracking = async () => {
    const started = await Location.hasStartedLocationUpdatesAsync(TASK_NAME);
    if (started) await Location.stopLocationUpdatesAsync(TASK_NAME);
    setIsTrackingBg(false);
  };

  // UI
  if (loading) {
    return (
      <View style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
        <ActivityIndicator />
        <Text style={{ textAlign: 'center', marginTop: 8 }}>Loading buses…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '600' }}>Driver Mode</Text>
      <Text>Select your bus:</Text>

      <FlatList
        data={buses}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={async () => {
  setSelectedBus(item);
  const SecureStore = (await import('expo-secure-store')).default;
  await SecureStore.setItemAsync('driver.bus.selected', JSON.stringify(item));
}}

            style={{
              padding: 12,
              borderWidth: 1,
              borderColor: selectedBus?.id === item.id ? 'black' : '#ccc',
              borderRadius: 8,
              marginBottom: 8,
            }}
          >
            <Text>{item.bus_number}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text>No buses found. Add some in Supabase.</Text>}
      />

      {selectedBus && <Text>Selected: {selectedBus.bus_number}</Text>}

      {/* Foreground controls */}
      {!isTrackingFg ? (
        <Button title="Start (Foreground - Expo Go OK)" onPress={startForegroundTracking} />
      ) : (
        <Button title="Stop (Foreground)" onPress={stopForegroundTracking} />
      )}

      {/* Background controls */}
      {!isTrackingBg ? (
        <Button title="Start (Background - Needs Dev Client)" onPress={startBackgroundTracking} />
      ) : (
        <Button title="Stop (Background)" onPress={stopBackgroundTracking} />
      )}
    </View>
  );
}

/**
 * BACKGROUND TASK HANDLER
 * This file is imported by App.js (so the task is registered once)
 * It will run even when app is minimized/locked (with custom dev client).
 */
TaskManager.defineTask(TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.log('Task error:', error);
    return;
  }
  const { locations } = data || {};
  try {
    // We don’t know the selected bus here in the background handler.
    // Workaround: store it in memory with SecureStore when user hits "Start".
    // We'll read from SecureStore here.
    const { default: * as SecureStore } = await import('expo-secure-store');

    const busJson = await SecureStore.getItemAsync('driver.bus.selected');
    if (!busJson) return;
    const bus = JSON.parse(busJson);

    for (const loc of locations || []) {
      const { latitude, longitude } = loc.coords;
      const { error: insertError } = await supabase.from('locations').insert({
        bus_id: bus.id,
        lat: latitude,
        lng: longitude,
      });
      if (insertError) console.log('Insert error:', insertError.message);
    }
  } catch (e) {
    console.log('BG handler error', e);
  }
});
