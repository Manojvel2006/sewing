import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Dimensions } from 'react-native';
import { Text, Card, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');
const cardWidth = (width - 48) / 2;

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    total_employees: 0,
    attendance_rate: 0,
    active_tasks: 0,
    open_issues: 0,
    today_attendance: 0,
  });

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/dashboard/stats`);
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>Admin Dashboard</Text>
        <Text style={styles.subGreeting}>Sewing Management Overview</Text>
      </View>

      <View style={styles.statsGrid}>
        <Card style={[styles.statCard, { width: cardWidth }]}>
          <Card.Content style={styles.statContent}>
            <MaterialCommunityIcons name="account-group" size={40} color="#3b82f6" />
            <Text style={styles.statValue}>{stats.total_employees}</Text>
            <Text style={styles.statLabel}>Total Employees</Text>
          </Card.Content>
        </Card>

        <Card style={[styles.statCard, { width: cardWidth }]}>
          <Card.Content style={styles.statContent}>
            <MaterialCommunityIcons name="calendar-check" size={40} color="#10b981" />
            <Text style={styles.statValue}>{stats.attendance_rate}%</Text>
            <Text style={styles.statLabel}>Attendance Rate</Text>
          </Card.Content>
        </Card>

        <Card style={[styles.statCard, { width: cardWidth }]}>
          <Card.Content style={styles.statContent}>
            <MaterialCommunityIcons name="clipboard-list" size={40} color="#f59e0b" />
            <Text style={styles.statValue}>{stats.active_tasks}</Text>
            <Text style={styles.statLabel}>Active Tasks</Text>
          </Card.Content>
        </Card>

        <Card style={[styles.statCard, { width: cardWidth }]}>
          <Card.Content style={styles.statContent}>
            <MaterialCommunityIcons name="alert-circle" size={40} color="#ef4444" />
            <Text style={styles.statValue}>{stats.open_issues}</Text>
            <Text style={styles.statLabel}>Open Issues</Text>
          </Card.Content>
        </Card>
      </View>

      <Card style={styles.attendanceCard}>
        <Card.Content>
          <Text style={styles.cardTitle}>Today's Attendance</Text>
          <View style={styles.attendanceRow}>
            <View style={styles.attendanceItem}>
              <MaterialCommunityIcons name="account-check" size={48} color="#10b981" />
              <Text style={styles.attendanceValue}>{stats.today_attendance}</Text>
              <Text style={styles.attendanceLabel}>Present</Text>
            </View>
            <View style={styles.attendanceItem}>
              <MaterialCommunityIcons name="account-remove" size={48} color="#ef4444" />
              <Text style={styles.attendanceValue}>
                {stats.total_employees - stats.today_attendance}
              </Text>
              <Text style={styles.attendanceLabel}>Absent</Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <Card style={styles.actionCard}>
          <Card.Content style={styles.actionContent}>
            <MaterialCommunityIcons name="account-plus" size={24} color="#3b82f6" />
            <Text style={styles.actionText}>Add Employee</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color="#9ca3af" />
          </Card.Content>
        </Card>
        <Card style={styles.actionCard}>
          <Card.Content style={styles.actionContent}>
            <MaterialCommunityIcons name="clipboard-plus" size={24} color="#3b82f6" />
            <Text style={styles.actionText}>Create Task</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color="#9ca3af" />
          </Card.Content>
        </Card>
        <Card style={styles.actionCard}>
          <Card.Content style={styles.actionContent}>
            <MaterialCommunityIcons name="package-variant" size={24} color="#3b82f6" />
            <Text style={styles.actionText}>Manage Inventory</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color="#9ca3af" />
          </Card.Content>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 24,
    backgroundColor: '#3b82f6',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  subGreeting: {
    fontSize: 14,
    color: '#dbeafe',
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    marginTop: -24,
    gap: 16,
  },
  statCard: {
    elevation: 2,
    backgroundColor: '#ffffff',
  },
  statContent: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  attendanceCard: {
    margin: 16,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  attendanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  attendanceItem: {
    alignItems: 'center',
  },
  attendanceValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  attendanceLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  quickActions: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  actionCard: {
    marginBottom: 12,
    elevation: 2,
  },
  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  actionText: {
    fontSize: 16,
    color: '#1f2937',
    marginLeft: 16,
    flex: 1,
  },
});
