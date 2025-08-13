// app/map.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, Dimensions } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import Slider from '@react-native-community/slider';
import { db } from '../firebase';
import { ref, get } from 'firebase/database';

interface ChildLocation {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export default function MapScreen() {
  const [childLocation, setChildLocation] = useState<ChildLocation | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [lastFetch, setLastFetch] = useState<string | null>(null);
  const [region, setRegion] = useState<Region | null>(null);

  const fetchLocationData = async () => {
    try {
      const locationRef = ref(db, 'child_location/current');
      const snapshot = await get(locationRef);

      if (snapshot.exists()) {
        const data = snapshot.val();
        const newLocation = {
          latitude: data.latitude,
          longitude: data.longitude,
          timestamp: data.timestamp
        };

        setChildLocation(newLocation);
        setRegion({
          latitude: newLocation.latitude,
          longitude: newLocation.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01
        });
        setLastUpdate(new Date(data.timestamp).toLocaleTimeString());
        setLastFetch(new Date().toLocaleTimeString());
      } else {
        if (loading) {
          Alert.alert('No Location Data', 'No location data available for your child.');
        }
      }
    } catch (error) {
      console.error('Firebase read error:', error);
      Alert.alert('Error', 'Failed to retrieve location data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocationData();
    const interval = setInterval(fetchLocationData, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleZoomChange = (value: number) => {
    if (region) {
      setRegion({
        ...region,
        latitudeDelta: value,
        longitudeDelta: value
      });
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading location...</Text>
      </View>
    );
  }

  if (!childLocation || !region) {
    return (
      <View style={styles.noDataContainer}>
        <Text style={styles.noDataText}>No location data available</Text>
        <Text style={styles.noDataSubtext}>
          Make sure your child's device is connected and location sharing is enabled.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView style={styles.map} region={region} onRegionChangeComplete={setRegion}>
        <Marker
          coordinate={{
            latitude: childLocation.latitude,
            longitude: childLocation.longitude,
          }}
          title="Child's Location"
          description={`Last updated: ${lastUpdate}`}
          pinColor="#FF3B30"
        />
      </MapView>

      <Slider
        style={styles.slider}
        minimumValue={0.002}
        maximumValue={0.2}
        value={region.latitudeDelta}
        step={0.002}
        onValueChange={handleZoomChange}
        minimumTrackTintColor="#1EB1FC"
        maximumTrackTintColor="#000000"
      />

      <View style={styles.infoContainer}>
        <View style={styles.statusRow}>
          <Text style={styles.statusText}>Auto-Update (1 min)</Text>
          <Text style={styles.lastUpdateText}>Data: {lastUpdate}</Text>
        </View>
        <Text style={styles.fetchInfoText}>Last Checked: {lastFetch}</Text>
        <Text style={styles.coordinatesText}>
          📍 {childLocation.latitude.toFixed(6)}, {childLocation.longitude.toFixed(6)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa',
  },
  loadingText: { marginTop: 10, fontSize: 16, color: '#666' },
  map: { flex: 1, width: Dimensions.get('window').width, height: Dimensions.get('window').height },
  slider: {
    position: 'absolute',
    bottom: 140,
    left: 20,
    right: 20,
    zIndex: 999
  },
  infoContainer: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'white',
    padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, elevation: 5,
  },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  statusText: { fontSize: 14, color: '#FF9500', fontWeight: 'bold' },
  lastUpdateText: { fontSize: 12, color: '#666' },
  fetchInfoText: { fontSize: 12, color: '#888', fontStyle: 'italic', marginBottom: 10 },
  coordinatesText: { fontSize: 12, color: '#888', fontFamily: 'monospace', textAlign: 'center' },
  noDataContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa', padding: 20
  },
  noDataText: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  noDataSubtext: { fontSize: 14, color: '#666', textAlign: 'center', lineHeight: 20 },
});
