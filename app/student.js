// app/student.js
import { useEffect, useRef, useState } from "react";
import { Dimensions, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, UrlTile } from "react-native-maps";
import { supabase } from "../src/lib/supabase";

export default function StudentScreen() {
  const [locations, setLocations] = useState([]);
  const mapRef = useRef(null);

  const fetchLatest = async () => {
    const { data, error } = await supabase.rpc("latest_bus_locations");
    if (error) {
      console.error("Fetch error:", error.message);
    } else {
      setLocations(data || []);
    }
  };

  useEffect(() => {
    fetchLatest();

    const channel = supabase
      .channel("locations-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "locations" },
        fetchLatest
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && locations.length > 0) {
      mapRef.current.fitToCoordinates(
        locations.map((bus) => ({
          latitude: Number(bus.lat),
          longitude: Number(bus.lng),
        })),
        {
          edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
          animated: true,
        }
      );
    }
  }, [locations]);

  if (locations.length === 0) {
    return (
      <View style={styles.center}>
        <Text>No bus locations yet 🚍</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
   <MapView
  ref={mapRef}
  style={{ flex: 1 }}
  provider={null}     // 🚨 disables Google Maps provider
  mapType="none"      // 🚨 ensures no Google fallback
>
  <UrlTile
    urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    maximumZ={19}
  />

  {locations.map((bus) => (
    <Marker
      key={bus.bus_id}
      coordinate={{
        latitude: Number(bus.lat),
        longitude: Number(bus.lng),
      }}
      title={`Bus ${bus.bus_id}`}
      description={`Last update: ${new Date(bus.recorded_at).toLocaleTimeString()}`}
    />
  ))}
</MapView>




    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: {
    width: Dimensions.get("window").width,
    height: Dimensions.get("window").height,
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
