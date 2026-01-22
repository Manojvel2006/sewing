import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput, Button, Card, ActivityIndicator, Chip } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Issue {
  id: string;
  machine_name: string;
  description: string;
  status: string;
  created_at: string;
}

export default function EmployeeIssues() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [machineName, setMachineName] = useState('');
  const [description, setDescription] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);

  useEffect(() => {
    fetchIssues();
    requestPermissions();
  }, []);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is required to upload issue photos');
    }
  };

  const fetchIssues = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/issues`);
      setIssues(response.data);
    } catch (error) {
      console.error('Error fetching issues:', error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setImageBase64(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to capture image');
    }
  };

  const submitIssue = async () => {
    if (!machineName || !description) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      await axios.post(`${BACKEND_URL}/api/issues`, {
        machine_name: machineName,
        description,
        image_base64: imageBase64,
      });

      Alert.alert('Success', 'Issue reported successfully!');
      setMachineName('');
      setDescription('');
      setImageBase64(null);
      setShowForm(false);
      fetchIssues();
    } catch (error: any) {
      console.error('Error submitting issue:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to report issue');
    } finally {
      setSubmitting(false);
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

  if (showForm) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView style={styles.formContainer} keyboardShouldPersistTaps="handled">
          <Card style={styles.formCard}>
            <Card.Content>
              <Text style={styles.formTitle}>Report Machine Issue</Text>

              <TextInput
                label="Machine Name"
                value={machineName}
                onChangeText={setMachineName}
                mode="outlined"
                style={styles.input}
              />

              <TextInput
                label="Description"
                value={description}
                onChangeText={setDescription}
                mode="outlined"
                multiline
                numberOfLines={4}
                style={styles.input}
              />

              <Button
                mode="outlined"
                onPress={pickImage}
                icon="camera"
                style={styles.imageButton}
              >
                {imageBase64 ? 'Change Photo' : 'Add Photo'}
              </Button>

              {imageBase64 && (
                <View style={styles.imagePreview}>
                  <MaterialCommunityIcons name="check-circle" size={24} color="#10b981" />
                  <Text style={styles.imagePreviewText}>Photo attached</Text>
                </View>
              )}

              <View style={styles.buttonRow}>
                <Button
                  mode="outlined"
                  onPress={() => setShowForm(false)}
                  style={styles.cancelButton}
                >
                  Cancel
                </Button>
                <Button
                  mode="contained"
                  onPress={submitIssue}
                  loading={submitting}
                  disabled={submitting}
                  style={styles.submitButton}
                >
                  Submit
                </Button>
              </View>
            </Card.Content>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Button
          mode="contained"
          onPress={() => setShowForm(true)}
          icon="plus"
          style={styles.addButton}
        >
          Report Issue
        </Button>
      </View>

      <ScrollView style={styles.listContainer}>
        {issues.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="alert-circle-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>No issues reported yet</Text>
          </View>
        ) : (
          issues.map((issue) => (
            <Card key={issue.id} style={styles.issueCard}>
              <Card.Content>
                <View style={styles.issueHeader}>
                  <Text style={styles.machineName}>{issue.machine_name}</Text>
                  <Chip
                    style={{ backgroundColor: getStatusColor(issue.status) }}
                    textStyle={styles.statusText}
                  >
                    {issue.status.replace('_', ' ')}
                  </Chip>
                </View>
                <Text style={styles.issueDescription}>{issue.description}</Text>
                <Text style={styles.issueDate}>
                  {new Date(issue.created_at).toLocaleString()}
                </Text>
              </Card.Content>
            </Card>
          ))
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
  addButton: {
    width: '100%',
  },
  listContainer: {
    flex: 1,
    padding: 16,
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
  issueCard: {
    marginBottom: 16,
    elevation: 2,
  },
  issueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  machineName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    flex: 1,
  },
  statusText: {
    color: '#ffffff',
    fontSize: 12,
  },
  issueDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  issueDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  formContainer: {
    flex: 1,
    padding: 16,
  },
  formCard: {
    elevation: 2,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  input: {
    marginBottom: 16,
    backgroundColor: '#ffffff',
  },
  imageButton: {
    marginBottom: 16,
  },
  imagePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    marginBottom: 16,
  },
  imagePreviewText: {
    fontSize: 14,
    color: '#10b981',
    marginLeft: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    marginRight: 8,
  },
  submitButton: {
    flex: 1,
    marginLeft: 8,
  },
});
