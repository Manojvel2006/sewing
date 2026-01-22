import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Image } from 'react-native';
import { Text, Card, ActivityIndicator, Chip, Button, Dialog, Portal } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Issue {
  id: string;
  machine_name: string;
  description: string;
  status: string;
  reporter_name: string;
  created_at: string;
  image_base64?: string;
}

export default function AdminIssues() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchIssues();
  }, []);

  const fetchIssues = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/issues`);
      setIssues(response.data);
    } catch (error) {
      console.error('Error fetching issues:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchIssues();
  };

  const updateIssueStatus = async (issueId: string, newStatus: string) => {
    setUpdating(true);
    try {
      await axios.put(`${BACKEND_URL}/api/issues/${issueId}`, {
        status: newStatus,
      });
      fetchIssues();
      setDialogVisible(false);
      setSelectedIssue(null);
    } catch (error) {
      console.error('Error updating issue:', error);
    } finally {
      setUpdating(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'resolved':
        return '#10b981';
      case 'in_progress':
        return '#f59e0b';
      default:
        return '#ef4444';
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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Machine Issues</Text>
        <Text style={styles.headerSubtitle}>{issues.length} total issues</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {issues.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="alert-circle-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>No issues reported yet</Text>
          </View>
        ) : (
          <View style={styles.issuesList}>
            {issues.map((issue) => (
              <Card
                key={issue.id}
                style={styles.issueCard}
                onPress={() => {
                  setSelectedIssue(issue);
                  setDialogVisible(true);
                }}
              >
                <Card.Content>
                  <View style={styles.issueHeader}>
                    <View style={styles.machineInfo}>
                      <MaterialCommunityIcons name="cog" size={24} color="#3b82f6" />
                      <Text style={styles.machineName}>{issue.machine_name}</Text>
                    </View>
                    <Chip
                      style={{ backgroundColor: getStatusColor(issue.status) }}
                      textStyle={styles.statusText}
                    >
                      {issue.status.replace('_', ' ')}
                    </Chip>
                  </View>
                  <Text style={styles.issueDescription}>{issue.description}</Text>
                  <View style={styles.issueFooter}>
                    <View style={styles.reporterInfo}>
                      <MaterialCommunityIcons name="account" size={16} color="#6b7280" />
                      <Text style={styles.reporterText}>{issue.reporter_name}</Text>
                    </View>
                    <Text style={styles.dateText}>
                      {new Date(issue.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                  {issue.image_base64 && (
                    <View style={styles.imageIndicator}>
                      <MaterialCommunityIcons name="image" size={16} color="#3b82f6" />
                      <Text style={styles.imageText}>Image attached</Text>
                    </View>
                  )}
                </Card.Content>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)}>
          <Dialog.Title>{selectedIssue?.machine_name}</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <Text style={styles.dialogLabel}>Description:</Text>
              <Text style={styles.dialogText}>{selectedIssue?.description}</Text>

              <Text style={styles.dialogLabel}>Reported by:</Text>
              <Text style={styles.dialogText}>{selectedIssue?.reporter_name}</Text>

              <Text style={styles.dialogLabel}>Status:</Text>
              <Chip
                style={[styles.dialogChip, { backgroundColor: getStatusColor(selectedIssue?.status || 'open') }]}
                textStyle={styles.statusText}
              >
                {selectedIssue?.status.replace('_', ' ')}
              </Chip>

              {selectedIssue?.image_base64 && (
                <View style={styles.imageContainer}>
                  <Text style={styles.dialogLabel}>Issue Image:</Text>
                  <Image
                    source={{ uri: selectedIssue.image_base64 }}
                    style={styles.issueImage}
                    resizeMode="contain"
                  />
                </View>
              )}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            {selectedIssue?.status !== 'resolved' && (
              <>
                {selectedIssue?.status === 'open' && (
                  <Button
                    onPress={() => updateIssueStatus(selectedIssue.id, 'in_progress')}
                    loading={updating}
                  >
                    Mark In Progress
                  </Button>
                )}
                <Button
                  onPress={() => updateIssueStatus(selectedIssue?.id || '', 'resolved')}
                  loading={updating}
                >
                  Mark Resolved
                </Button>
              </>
            )}
            <Button onPress={() => setDialogVisible(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  issuesList: {
    padding: 16,
  },
  issueCard: {
    marginBottom: 16,
    elevation: 2,
  },
  issueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  machineInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  machineName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginLeft: 8,
  },
  statusText: {
    color: '#ffffff',
    fontSize: 12,
  },
  issueDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  issueFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reporterInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reporterText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 4,
  },
  dateText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  imageIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    padding: 8,
    backgroundColor: '#dbeafe',
    borderRadius: 8,
  },
  imageText: {
    fontSize: 12,
    color: '#3b82f6',
    marginLeft: 4,
  },
  dialogContent: {
    padding: 24,
  },
  dialogLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 12,
    marginBottom: 4,
  },
  dialogText: {
    fontSize: 14,
    color: '#6b7280',
  },
  dialogChip: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  imageContainer: {
    marginTop: 12,
  },
  issueImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginTop: 8,
  },
});
