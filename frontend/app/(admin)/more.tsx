import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, Card, List, Divider, Button } from 'react-native-paper';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function AdminMore() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.profileCard}>
        <Card.Content style={styles.profileContent}>
          <View style={styles.avatar}>
            <MaterialCommunityIcons name="shield-account" size={80} color="#3b82f6" />
          </View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.roleContainer}>
            <MaterialCommunityIcons name="shield-star" size={20} color="#8b5cf6" />
            <Text style={styles.role}>ADMIN</Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.menuCard}>
        <Card.Content>
          <Text style={styles.sectionTitle}>Management</Text>
          <Divider style={styles.divider} />
          
          <List.Item
            title="Inventory Management"
            description="Manage materials and stock"
            left={(props) => <List.Icon {...props} icon="package-variant" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          
          <List.Item
            title="Schedule Management"
            description="Manage employee schedules"
            left={(props) => <List.Icon {...props} icon="calendar-clock" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          
          <List.Item
            title="Announcements"
            description="Post company-wide announcements"
            left={(props) => <List.Icon {...props} icon="bullhorn" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
        </Card.Content>
      </Card>

      <Card style={styles.menuCard}>
        <Card.Content>
          <Text style={styles.sectionTitle}>Reports & Analytics</Text>
          <Divider style={styles.divider} />
          
          <List.Item
            title="Attendance Reports"
            description="View attendance statistics"
            left={(props) => <List.Icon {...props} icon="chart-line" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          
          <List.Item
            title="Productivity Reports"
            description="Task completion metrics"
            left={(props) => <List.Icon {...props} icon="chart-bar" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          
          <List.Item
            title="Location Tracking"
            description="Real-time employee locations"
            left={(props) => <List.Icon {...props} icon="map-marker-radius" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
        </Card.Content>
      </Card>

      <Card style={styles.menuCard}>
        <Card.Content>
          <Text style={styles.sectionTitle}>Resources</Text>
          <Divider style={styles.divider} />
          
          <List.Item
            title="Training Resources"
            description="Manage training materials"
            left={(props) => <List.Icon {...props} icon="book-open-variant" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        onPress={handleLogout}
        icon="logout"
        style={styles.logoutButton}
        buttonColor="#ef4444"
      >
        Logout
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  profileCard: {
    margin: 16,
    elevation: 2,
  },
  profileContent: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  avatar: {
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  email: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  roleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#ede9fe',
    borderRadius: 20,
  },
  role: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#8b5cf6',
    marginLeft: 8,
  },
  menuCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  divider: {
    marginBottom: 8,
  },
  logoutButton: {
    margin: 16,
    marginTop: 8,
  },
});
