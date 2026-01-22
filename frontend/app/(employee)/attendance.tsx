import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { Text, Button, Card, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

export default function EmployeeAttendance() {
  const [loading, setLoading] = useState(false);
  const [attendanceMarked, setAttendanceMarked] = useState(false);
  const [location, setLocation] = useState<any>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    checkAttendanceStatus();
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setPermissionGranted(true);
      } else {
        Alert.alert(
          'Permission Required',
          'Location permission is required to mark attendance'
        );
      }
    } catch (error) {
      console.error('Error requesting permission:', error);
    }
  };

  const checkAttendanceStatus = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/attendance/today`);
      setAttendanceMarked(response.data.marked || false);
    } catch (error) {
      console.error('Error checking attendance:', error);
    }
  };

  const getCurrentLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      return location;
    } catch (error) {
      console.error('Error getting location:', error);
      throw error;
    }
  };

  const markAttendance = async () => {
    if (!permissionGranted) {
      Alert.alert('Error', 'Location permission not granted');
      return;
    }

    setLoading(true);
    try {
      const currentLocation = await getCurrentLocation();
      const { latitude, longitude } = currentLocation.coords;

      await axios.post(`${BACKEND_URL}/api/attendance`, {
        location: {
          latitude,
          longitude,
          address: 'Location captured',
        },
      });

      setAttendanceMarked(true);
      setLocation(currentLocation.coords);
      Alert.alert('Success', 'Attendance marked successfully!');
    } catch (error: any) {
      console.error('Error marking attendance:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to mark attendance');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <MaterialCommunityIcons
            name={attendanceMarked ? 'check-circle' : 'calendar-clock'}
            size={80}
            color={attendanceMarked ? '#10b981' : '#f59e0b'}
          />
          <Text style={styles.title}>
            {attendanceMarked ? 'Attendance Marked!' : 'Mark Your Attendance'}
          </Text>
          <Text style={styles.subtitle}>
            {attendanceMarked
              ? 'You have successfully marked your attendance for today'
              : 'Tap the button below to mark your attendance'}
          </Text>

          {attendanceMarked && location && (
            <View style={styles.locationInfo}>
              <MaterialCommunityIcons name="map-marker" size={20} color="#6b7280" />
              <Text style={styles.locationText}>
                Lat: {location.latitude.toFixed(6)}, Long: {location.longitude.toFixed(6)}
              </Text>
            </View>
          )}

          {!attendanceMarked && (
            <Button
              mode="contained"
              onPress={markAttendance}
              loading={loading}
              disabled={loading || !permissionGranted}
              style={styles.button}
              icon="map-marker-check"
            >
              Mark Attendance
            </Button>
          )}
        </Card.Content>
      </Card>

      <Card style={styles.infoCard}>
        <Card.Content>
          <Text style={styles.infoTitle}>Attendance Policy</Text>
          <View style={styles.infoItem}>
            <MaterialCommunityIcons name="clock-outline" size={20} color="#3b82f6" />
            <Text style={styles.infoText}>Mark attendance once per day</Text>
          </View>
          <View style={styles.infoItem}>
            <MaterialCommunityIcons name="map-marker-radius" size={20} color="#3b82f6" />
            <Text style={styles.infoText}>Location is verified for authenticity</Text>
          </View>
          <View style={styles.infoItem}>
            <MaterialCommunityIcons name="shield-check" size={20} color="#3b82f6" />
            <Text style={styles.infoText}>Your location data is secure</Text>
          </View>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
    padding: 16,
  },
  card: {
    marginBottom: 16,
    elevation: 2,
  },
  cardContent: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    padding: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
  locationText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 8,
  },
  button: {
    marginTop: 24,
    paddingHorizontal: 32,
  },
  infoCard: {
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 12,
  },
});
