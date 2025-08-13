// app/geofence.tsx - Complete Geofencing Screen
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Pressable, 
  Alert, 
  Dimensions, 
  TextInput,
  ScrollView,
  Modal
} from 'react-native';
import MapView, { Marker, Circle, Region } from 'react-native-maps';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../firebase';
import { ref, set, get, push } from 'firebase/database';

interface Geofence {
  id: string;
  name: string;
  center: {
    latitude: number;
    longitude: number;
  };
  radius: number;
  isActive: boolean;
  createdAt: number;
}

export default function GeofenceScreen() {
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCenter, setSelectedCenter] = useState<{latitude: number, longitude: number} | null>(null);
  const [radius, setRadius] = useState(100);
  const [geofenceName, setGeofenceName] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  const [region, setRegion] = useState<Region>({
    latitude: 14.5995, // Manila default
    longitude: 120.9842,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });

  // Load existing geofences
  useEffect(() => {
    loadGeofences();
  }, []);

  const loadGeofences = async () => {
    try {
      const geofencesRef = ref(db, 'geofences');
      const snapshot = await get(geofencesRef);
      
      if (snapshot.exists()) {
        const data = snapshot.val();
        const geofenceArray = Object.keys(data).map(key => ({
          id: key,
          ...data[key]
        }));
        setGeofences(geofenceArray);
      }
    } catch (error) {
      console.error('Error loading geofences:', error);
      Alert.alert('Error', 'Failed to load geofences');
    }
  };

  const handleMapPress = (e: any) => {
    if (isCreating) {
      setSelectedCenter(e.nativeEvent.coordinate);
    }
  };

  const startCreating = () => {
    setIsCreating(true);
    setSelectedCenter(null);
    setRadius(100);
    setGeofenceName('');
  };

  const cancelCreating = () => {
    setIsCreating(false);
    setSelectedCenter(null);
    setGeofenceName('');
  };

  const saveGeofence = async () => {
    if (!selectedCenter) {
      Alert.alert('Error', 'Please select a location on the map');
      return;
    }

    if (!geofenceName.trim()) {
      setShowNameModal(true);
      return;
    }

    try {
      const geofencesRef = ref(db, 'geofences');
      const newGeofenceRef = push(geofencesRef);
      
      const newGeofence: Omit<Geofence, 'id'> = {
        name: geofenceName.trim(),
        center: selectedCenter,
        radius: radius,
        isActive: true,
        createdAt: Date.now()
      };

      await set(newGeofenceRef, newGeofence);
      
      Alert.alert('Success', 'Geofence created successfully!');
      setIsCreating(false);
      setSelectedCenter(null);
      setGeofenceName('');
      loadGeofences();
    } catch (error) {
      console.error('Error saving geofence:', error);
      Alert.alert('Error', 'Failed to save geofence');
    }
  };

  const toggleGeofence = async (geofenceId: string, currentState: boolean) => {
    try {
      const geofenceRef = ref(db, `geofences/${geofenceId}/isActive`);
      await set(geofenceRef, !currentState);
      loadGeofences();
    } catch (error) {
      console.error('Error toggling geofence:', error);
      Alert.alert('Error', 'Failed to update geofence');
    }
  };

  const deleteGeofence = (geofenceId: string, name: string) => {
    Alert.alert(
      'Delete Geofence',
      `Are you sure you want to delete "${name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              const geofenceRef = ref(db, `geofences/${geofenceId}`);
              await set(geofenceRef, null);
              loadGeofences();
            } catch (error) {
              console.error('Error deleting geofence:', error);
              Alert.alert('Error', 'Failed to delete geofence');
            }
          }
        }
      ]
    );
  };

  const handleSaveWithName = async () => {
    if (!geofenceName.trim()) {
      Alert.alert('Error', 'Please enter a name for the geofence');
      return;
    }
    setShowNameModal(false);
    await saveGeofence();
  };

  return (
    <View style={styles.container}>
      {/* Map Section */}
      <View style={styles.mapContainer}>
        <MapView
          style={styles.map}
          region={region}
          onRegionChangeComplete={setRegion}
          onPress={handleMapPress}
          showsUserLocation={true}
        >
          {/* Existing geofences */}
          {geofences.map((geofence) => (
            <React.Fragment key={geofence.id}>
              <Marker
                coordinate={geofence.center}
                title={geofence.name}
                description={`${geofence.radius}m radius`}
                pinColor={geofence.isActive ? '#007AFF' : '#FF3B30'}
              />
              <Circle
                center={geofence.center}
                radius={geofence.radius}
                strokeColor={geofence.isActive ? 'rgba(0, 122, 255, 0.5)' : 'rgba(255, 59, 48, 0.5)'}
                fillColor={geofence.isActive ? 'rgba(0, 122, 255, 0.1)' : 'rgba(255, 59, 48, 0.1)'}
                strokeWidth={2}
              />
            </React.Fragment>
          ))}
          
          {/* New geofence being created */}
          {isCreating && selectedCenter && (
            <>
              <Marker coordinate={selectedCenter} pinColor="#FF9500" />
              <Circle
                center={selectedCenter}
                radius={radius}
                strokeColor="rgba(255, 149, 0, 0.5)"
                fillColor="rgba(255, 149, 0, 0.1)"
                strokeWidth={2}
              />
            </>
          )}
        </MapView>

        {/* Map Overlay Instructions */}
        {isCreating && !selectedCenter && (
          <View style={styles.instructionOverlay}>
            <Text style={styles.instructionText}>Tap on the map to set geofence location</Text>
          </View>
        )}
      </View>

      {/* Controls Section */}
      <View style={styles.controlsContainer}>
        {!isCreating ? (
          /* List of Geofences */
          <ScrollView style={styles.geofenceList} showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <Text style={styles.sectionTitle}>Safe Zones ({geofences.length})</Text>
              <Pressable style={styles.addButton} onPress={startCreating}>
                <Ionicons name="add" size={24} color="white" />
              </Pressable>
            </View>

            {geofences.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="shield-outline" size={48} color="#C7C7CC" />
                <Text style={styles.emptyText}>No safe zones created</Text>
                <Text style={styles.emptySubtext}>Tap + to create your first safe zone</Text>
              </View>
            ) : (
              geofences.map((geofence) => (
                <View key={geofence.id} style={styles.geofenceItem}>
                  <View style={styles.geofenceInfo}>
                    <View style={styles.geofenceHeader}>
                      <Text style={styles.geofenceName}>{geofence.name}</Text>
                      <View style={[
                        styles.statusBadge,
                        { backgroundColor: geofence.isActive ? '#34C759' : '#FF3B30' }
                      ]}>
                        <Text style={styles.statusText}>
                          {geofence.isActive ? 'Active' : 'Inactive'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.geofenceDetails}>
                      Radius: {geofence.radius}m • Created: {new Date(geofence.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  
                  <View style={styles.geofenceActions}>
                    <Pressable
                      style={[styles.actionButton, { backgroundColor: geofence.isActive ? '#FF9500' : '#34C759' }]}
                      onPress={() => toggleGeofence(geofence.id, geofence.isActive)}
                    >
                      <Ionicons 
                        name={geofence.isActive ? 'pause' : 'play'} 
                        size={16} 
                        color="white" 
                      />
                    </Pressable>
                    
                    <Pressable
                      style={[styles.actionButton, { backgroundColor: '#FF3B30' }]}
                      onPress={() => deleteGeofence(geofence.id, geofence.name)}
                    >
                      <Ionicons name="trash" size={16} color="white" />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        ) : (
          /* Creation Controls */
          <View style={styles.creationControls}>
            <Text style={styles.creationTitle}>Create Safe Zone</Text>
            
            {selectedCenter && (
              <View style={styles.radiusControl}>
                <Text style={styles.radiusLabel}>Radius: {radius} meters</Text>
                <Slider
                  style={styles.slider}
                  minimumValue={50}
                  maximumValue={500}
                  step={10}
                  value={radius}
                  onValueChange={setRadius}
                  minimumTrackTintColor="#007AFF"
                  maximumTrackTintColor="#E5E5EA"
                  thumbTintColor="#007AFF"
                />
              </View>
            )}

            <View style={styles.buttonRow}>
              <Pressable style={styles.cancelButton} onPress={cancelCreating}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.saveButton, !selectedCenter && styles.disabledButton]} 
                onPress={() => setShowNameModal(true)}
                disabled={!selectedCenter}
              >
                <Text style={styles.saveButtonText}>Save</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {/* Name Input Modal */}
      <Modal
        visible={showNameModal}
        transparent={true}
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Name Your Safe Zone</Text>
            <TextInput
              style={styles.nameInput}
              placeholder="e.g., Home, School, Park"
              value={geofenceName}
              onChangeText={setGeofenceName}
              autoFocus={true}
              maxLength={50}
            />
            <View style={styles.modalButtons}>
              <Pressable 
                style={styles.modalCancelButton} 
                onPress={() => setShowNameModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.modalSaveButton} onPress={handleSaveWithName}>
                <Text style={styles.modalSaveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  mapContainer: {
    flex: 2,
  },
  map: {
    width: width,
    height: '100%',
  },
  instructionOverlay: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 12,
    borderRadius: 8,
  },
  instructionText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 16,
  },
  controlsContainer: {
    flex: 1,
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  addButton: {
    backgroundColor: '#007AFF',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  geofenceList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
  },
  geofenceItem: {
    flexDirection: 'row',
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  geofenceInfo: {
    flex: 1,
  },
  geofenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  geofenceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
  },
  geofenceDetails: {
    fontSize: 14,
    color: '#666',
  },
  geofenceActions: {
    flexDirection: 'row',
    marginLeft: 12,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  creationControls: {
    padding: 20,
  },
  creationTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  radiusControl: {
    marginBottom: 30,
  },
  radiusLabel: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 10,
    color: '#333',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#E5E5EA',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#C7C7CC',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    margin: 20,
    borderRadius: 12,
    padding: 24,
    width: width - 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#333',
  },
  nameInput: {
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#E5E5EA',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  modalSaveButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'white',
  },
});