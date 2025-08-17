// app/driver.js
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { Button, StyleSheet, Text, View } from "react-native";
import { supabase } from "../src/lib/supabase";

export default function DriverScreen() {
  const [status, setStatus] = useState("Idle");
  const intervalRef = useRef(null);

  const startSharing = async () => {
    let { status: permStatus } = await Location.requestForegroundPermissionsAsync();
    if (permStatus !== "granted") {
      setStatus("Permission denied");
      return;
    }

    setStatus("Sharing...");

    // Clear old interval if running
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(async () => {
      try {
        let loc = await Location.getCurrentPositionAsync({});
        const { latitude, longitude } = loc.coords;

       const { data, error } = await supabase
  .from("locations")
  .insert({
    bus_id: "47b531fd-5683-4ad6-92ce-d59b88dae3be", // replace with a real uuid from your buses table
    lat: latitude,
    lng: longitude,
  })
  .select(); // 👈 forces Supabase to return the inserted row

if (error) {
  console.error("Supabase insert error:", error.message);
} else {
  console.log("Inserted location:", data);
}

        if (error) {
          console.error("Supabase insert error:", error.message);
          setStatus("Error sending location");
        } else {
          console.log("Inserted location:", data);
          setStatus(`Last sent: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        }
      } catch (err) {
        console.error("Location fetch error:", err);
        setStatus("Location error");
      }
    }, 5000);
  };

  // Cleanup when component unmounts
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Driver App</Text>
      <Button title="Start Sharing Location" onPress={startSharing} />
      <Text>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 20, marginBottom: 20 },
});
