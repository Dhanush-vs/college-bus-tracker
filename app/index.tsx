// app/index.tsx
import { useRouter } from "expo-router";
import { Button, StyleSheet, View } from "react-native";

export default function Index() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Button title="👩‍🎓 Student App" onPress={() => router.push("/student")} />
      <Button title="🚌 Driver App" onPress={() => router.push("/driver")} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center", 
    gap: 20, 
    backgroundColor: "#f5f5f5" 
  },
});
