import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Text, Card, ActivityIndicator, Chip, FAB } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  phone?: string;
}

export default function AdminEmployees() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/users`);
      // Filter out admin users
      const nonAdmins = response.data.filter((user: Employee) => user.role !== 'admin');
      setEmployees(nonAdmins);
    } catch (error) {
      console.error('Error fetching employees:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchEmployees();
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'manager':
        return '#8b5cf6';
      case 'supervisor':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'manager':
        return 'account-tie';
      case 'supervisor':
        return 'account-supervisor';
      default:
        return 'account';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Team Members</Text>
          <Text style={styles.headerSubtitle}>{employees.length} employees</Text>
        </View>

        {employees.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="account-group-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>No employees yet</Text>
          </View>
        ) : (
          <View style={styles.employeesList}>
            {employees.map((employee) => (
              <Card key={employee.id} style={styles.employeeCard}>
                <Card.Content>
                  <View style={styles.employeeHeader}>
                    <View style={styles.avatarContainer}>
                      <MaterialCommunityIcons
                        name={getRoleIcon(employee.role)}
                        size={40}
                        color={getRoleColor(employee.role)}
                      />
                    </View>
                    <View style={styles.employeeInfo}>
                      <Text style={styles.employeeName}>{employee.name}</Text>
                      <Text style={styles.employeeEmail}>{employee.email}</Text>
                    </View>
                  </View>
                  <View style={styles.employeeDetails}>
                    <Chip
                      style={[styles.roleChip, { backgroundColor: getRoleColor(employee.role) }]}
                      textStyle={styles.roleText}
                    >
                      {employee.role}
                    </Chip>
                    {employee.department && (
                      <View style={styles.departmentContainer}>
                        <MaterialCommunityIcons name="office-building" size={16} color="#6b7280" />
                        <Text style={styles.departmentText}>{employee.department}</Text>
                      </View>
                    )}
                  </View>
                  {employee.phone && (
                    <View style={styles.phoneContainer}>
                      <MaterialCommunityIcons name="phone" size={16} color="#6b7280" />
                      <Text style={styles.phoneText}>{employee.phone}</Text>
                    </View>
                  )}
                </Card.Content>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 32,
    marginTop: 50,
  },
  emptyText: {
    fontSize: 16,
    color: '#9ca3af',
    marginTop: 16,
  },
  employeesList: {
    padding: 16,
  },
  employeeCard: {
    marginBottom: 16,
    elevation: 2,
  },
  employeeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  employeeInfo: {
    flex: 1,
  },
  employeeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  employeeEmail: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  employeeDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  roleChip: {
    marginRight: 12,
  },
  roleText: {
    color: '#ffffff',
    fontSize: 12,
  },
  departmentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  departmentText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 4,
  },
  phoneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 4,
  },
});
