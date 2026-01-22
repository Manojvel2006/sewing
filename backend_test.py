#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Sewing Management System
Tests all major API endpoints with proper authentication and data validation
"""

import requests
import json
import base64
from datetime import datetime, timedelta
import uuid

# Configuration
BASE_URL = "https://stitch-track-15.preview.emergentagent.com/api"
ADMIN_EMAIL = "admin@company.com"
ADMIN_PASSWORD = "Admin@123"

class BackendTester:
    def __init__(self):
        self.admin_token = None
        self.employee_token = None
        self.employee_id = None
        self.test_results = []
        
    def log_result(self, test_name, success, message, details=None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details or {}
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    def test_authentication_system(self):
        """Test JWT authentication system"""
        print("\n=== Testing Authentication System ===")
        
        # Test admin login
        try:
            login_data = {
                "email": ADMIN_EMAIL,
                "password": ADMIN_PASSWORD
            }
            response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.admin_token = data["access_token"]
                    self.log_result("Admin Login", True, "Admin login successful")
                    
                    # Verify token format and user data
                    user = data["user"]
                    if user["email"] == ADMIN_EMAIL and user["role"] == "admin":
                        self.log_result("Admin User Data", True, "Admin user data correct")
                    else:
                        self.log_result("Admin User Data", False, "Admin user data incorrect", user)
                else:
                    self.log_result("Admin Login", False, "Missing token or user in response", data)
            else:
                self.log_result("Admin Login", False, f"Login failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Admin Login", False, f"Login request failed: {str(e)}")
        
        # Test employee registration
        try:
            employee_data = {
                "email": "john.doe@company.com",
                "password": "Employee@123",
                "name": "John Doe",
                "role": "worker",
                "department": "Production",
                "phone": "+1234567890"
            }
            response = requests.post(f"{BASE_URL}/auth/register", json=employee_data)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.employee_token = data["access_token"]
                    self.employee_id = data["user"]["id"]
                    self.log_result("Employee Registration", True, "Employee registration successful")
                else:
                    self.log_result("Employee Registration", False, "Missing token or user in response", data)
            else:
                self.log_result("Employee Registration", False, f"Registration failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Employee Registration", False, f"Registration request failed: {str(e)}")
        
        # Test protected route with valid token
        if self.admin_token:
            try:
                headers = {"Authorization": f"Bearer {self.admin_token}"}
                response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
                
                if response.status_code == 200:
                    data = response.json()
                    if data["email"] == ADMIN_EMAIL:
                        self.log_result("JWT Token Validation", True, "Protected route access successful")
                    else:
                        self.log_result("JWT Token Validation", False, "Wrong user data returned", data)
                else:
                    self.log_result("JWT Token Validation", False, f"Protected route failed with status {response.status_code}", response.text)
            except Exception as e:
                self.log_result("JWT Token Validation", False, f"Protected route request failed: {str(e)}")
        
        # Test invalid token
        try:
            headers = {"Authorization": "Bearer invalid_token"}
            response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
            
            if response.status_code == 401:
                self.log_result("Invalid Token Handling", True, "Invalid token properly rejected")
            else:
                self.log_result("Invalid Token Handling", False, f"Invalid token not rejected, status: {response.status_code}")
        except Exception as e:
            self.log_result("Invalid Token Handling", False, f"Invalid token test failed: {str(e)}")
    
    def test_user_management_apis(self):
        """Test user management APIs (admin only)"""
        print("\n=== Testing User Management APIs ===")
        
        if not self.admin_token:
            self.log_result("User Management", False, "No admin token available for testing")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test get all users
        try:
            response = requests.get(f"{BASE_URL}/users", headers=headers)
            
            if response.status_code == 200:
                users = response.json()
                if isinstance(users, list) and len(users) >= 2:  # Admin + employee
                    self.log_result("Get All Users", True, f"Retrieved {len(users)} users")
                else:
                    self.log_result("Get All Users", False, "Unexpected users data", users)
            else:
                self.log_result("Get All Users", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Get All Users", False, f"Request failed: {str(e)}")
        
        # Test get specific user
        if self.employee_id:
            try:
                response = requests.get(f"{BASE_URL}/users/{self.employee_id}", headers=headers)
                
                if response.status_code == 200:
                    user = response.json()
                    if user["id"] == self.employee_id:
                        self.log_result("Get Specific User", True, "User retrieved successfully")
                    else:
                        self.log_result("Get Specific User", False, "Wrong user returned", user)
                else:
                    self.log_result("Get Specific User", False, f"Failed with status {response.status_code}", response.text)
            except Exception as e:
                self.log_result("Get Specific User", False, f"Request failed: {str(e)}")
        
        # Test employee access to admin endpoint (should fail)
        if self.employee_token:
            try:
                emp_headers = {"Authorization": f"Bearer {self.employee_token}"}
                response = requests.get(f"{BASE_URL}/users", headers=emp_headers)
                
                if response.status_code == 403:
                    self.log_result("Role-based Access Control", True, "Employee properly denied admin access")
                else:
                    self.log_result("Role-based Access Control", False, f"Employee access not properly restricted, status: {response.status_code}")
            except Exception as e:
                self.log_result("Role-based Access Control", False, f"Request failed: {str(e)}")
    
    def test_task_management_apis(self):
        """Test task management APIs"""
        print("\n=== Testing Task Management APIs ===")
        
        if not self.admin_token or not self.employee_token or not self.employee_id:
            self.log_result("Task Management", False, "Missing required tokens or employee ID")
            return
        
        admin_headers = {"Authorization": f"Bearer {self.admin_token}"}
        employee_headers = {"Authorization": f"Bearer {self.employee_token}"}
        task_id = None
        
        # Test create task (admin only)
        try:
            task_data = {
                "title": "Test Sewing Task",
                "description": "Complete sewing of 50 shirts",
                "assigned_to": self.employee_id,
                "priority": "high",
                "deadline": (datetime.utcnow() + timedelta(days=7)).isoformat()
            }
            response = requests.post(f"{BASE_URL}/tasks", json=task_data, headers=admin_headers)
            
            if response.status_code == 200:
                task = response.json()
                task_id = task["id"]
                if task["title"] == task_data["title"] and task["assigned_to"] == self.employee_id:
                    self.log_result("Create Task", True, "Task created successfully")
                else:
                    self.log_result("Create Task", False, "Task data incorrect", task)
            else:
                self.log_result("Create Task", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Create Task", False, f"Request failed: {str(e)}")
        
        # Test get tasks (admin sees all, employee sees only assigned)
        try:
            # Admin view
            response = requests.get(f"{BASE_URL}/tasks", headers=admin_headers)
            if response.status_code == 200:
                admin_tasks = response.json()
                self.log_result("Get Tasks (Admin)", True, f"Admin retrieved {len(admin_tasks)} tasks")
            else:
                self.log_result("Get Tasks (Admin)", False, f"Failed with status {response.status_code}", response.text)
            
            # Employee view
            response = requests.get(f"{BASE_URL}/tasks", headers=employee_headers)
            if response.status_code == 200:
                employee_tasks = response.json()
                # Employee should only see tasks assigned to them
                assigned_tasks = [t for t in employee_tasks if t["assigned_to"] == self.employee_id]
                if len(assigned_tasks) == len(employee_tasks):
                    self.log_result("Get Tasks (Employee)", True, f"Employee retrieved {len(employee_tasks)} assigned tasks")
                else:
                    self.log_result("Get Tasks (Employee)", False, "Employee seeing unassigned tasks")
            else:
                self.log_result("Get Tasks (Employee)", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Get Tasks", False, f"Request failed: {str(e)}")
        
        # Test update task status
        if task_id:
            try:
                update_data = {"status": "in_progress"}
                response = requests.put(f"{BASE_URL}/tasks/{task_id}", json=update_data, headers=employee_headers)
                
                if response.status_code == 200:
                    task = response.json()
                    if task["status"] == "in_progress":
                        self.log_result("Update Task Status", True, "Task status updated successfully")
                    else:
                        self.log_result("Update Task Status", False, "Task status not updated", task)
                else:
                    self.log_result("Update Task Status", False, f"Failed with status {response.status_code}", response.text)
            except Exception as e:
                self.log_result("Update Task Status", False, f"Request failed: {str(e)}")
    
    def test_attendance_apis(self):
        """Test attendance APIs with GPS location"""
        print("\n=== Testing Attendance APIs ===")
        
        if not self.employee_token:
            self.log_result("Attendance APIs", False, "No employee token available")
            return
        
        headers = {"Authorization": f"Bearer {self.employee_token}"}
        
        # Test mark attendance
        try:
            attendance_data = {
                "location": {
                    "latitude": 40.7128,
                    "longitude": -74.0060,
                    "address": "New York, NY, USA"
                }
            }
            response = requests.post(f"{BASE_URL}/attendance", json=attendance_data, headers=headers)
            
            if response.status_code == 200:
                attendance = response.json()
                if "location" in attendance and attendance["location"]["latitude"] == 40.7128:
                    self.log_result("Mark Attendance", True, "Attendance marked successfully with GPS location")
                else:
                    self.log_result("Mark Attendance", False, "Attendance data incorrect", attendance)
            else:
                self.log_result("Mark Attendance", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Mark Attendance", False, f"Request failed: {str(e)}")
        
        # Test duplicate attendance prevention
        try:
            attendance_data = {
                "location": {
                    "latitude": 40.7128,
                    "longitude": -74.0060,
                    "address": "New York, NY, USA"
                }
            }
            response = requests.post(f"{BASE_URL}/attendance", json=attendance_data, headers=headers)
            
            if response.status_code == 400:
                self.log_result("Duplicate Attendance Prevention", True, "Duplicate attendance properly prevented")
            else:
                self.log_result("Duplicate Attendance Prevention", False, f"Duplicate not prevented, status: {response.status_code}")
        except Exception as e:
            self.log_result("Duplicate Attendance Prevention", False, f"Request failed: {str(e)}")
        
        # Test get attendance
        try:
            response = requests.get(f"{BASE_URL}/attendance", headers=headers)
            
            if response.status_code == 200:
                attendance_list = response.json()
                if isinstance(attendance_list, list) and len(attendance_list) > 0:
                    self.log_result("Get Attendance", True, f"Retrieved {len(attendance_list)} attendance records")
                else:
                    self.log_result("Get Attendance", False, "No attendance records found")
            else:
                self.log_result("Get Attendance", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Get Attendance", False, f"Request failed: {str(e)}")
        
        # Test today's attendance check
        try:
            response = requests.get(f"{BASE_URL}/attendance/today", headers=headers)
            
            if response.status_code == 200:
                today_data = response.json()
                if "marked" in today_data and today_data["marked"] == True:
                    self.log_result("Today's Attendance Check", True, "Today's attendance properly tracked")
                else:
                    self.log_result("Today's Attendance Check", False, "Today's attendance not properly tracked", today_data)
            else:
                self.log_result("Today's Attendance Check", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Today's Attendance Check", False, f"Request failed: {str(e)}")
    
    def test_issue_reporting_apis(self):
        """Test issue reporting APIs with base64 image handling"""
        print("\n=== Testing Issue Reporting APIs ===")
        
        if not self.employee_token or not self.admin_token:
            self.log_result("Issue Reporting APIs", False, "Missing required tokens")
            return
        
        employee_headers = {"Authorization": f"Bearer {self.employee_token}"}
        admin_headers = {"Authorization": f"Bearer {self.admin_token}"}
        issue_id = None
        
        # Create a small test image in base64
        test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
        
        # Test report issue with image
        try:
            issue_data = {
                "machine_name": "Sewing Machine #5",
                "description": "Machine making unusual noise and thread keeps breaking",
                "image_base64": test_image_b64
            }
            response = requests.post(f"{BASE_URL}/issues", json=issue_data, headers=employee_headers)
            
            if response.status_code == 200:
                issue = response.json()
                issue_id = issue["id"]
                if issue["machine_name"] == issue_data["machine_name"] and issue["image_base64"] == test_image_b64:
                    self.log_result("Report Issue with Image", True, "Issue reported successfully with base64 image")
                else:
                    self.log_result("Report Issue with Image", False, "Issue data incorrect", issue)
            else:
                self.log_result("Report Issue with Image", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Report Issue with Image", False, f"Request failed: {str(e)}")
        
        # Test report issue without image
        try:
            issue_data = {
                "machine_name": "Cutting Table #2",
                "description": "Table surface is damaged and needs repair"
            }
            response = requests.post(f"{BASE_URL}/issues", json=issue_data, headers=employee_headers)
            
            if response.status_code == 200:
                issue = response.json()
                if issue["machine_name"] == issue_data["machine_name"] and issue["image_base64"] is None:
                    self.log_result("Report Issue without Image", True, "Issue reported successfully without image")
                else:
                    self.log_result("Report Issue without Image", False, "Issue data incorrect", issue)
            else:
                self.log_result("Report Issue without Image", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Report Issue without Image", False, f"Request failed: {str(e)}")
        
        # Test get issues (role-based)
        try:
            # Employee view (only their issues)
            response = requests.get(f"{BASE_URL}/issues", headers=employee_headers)
            if response.status_code == 200:
                employee_issues = response.json()
                self.log_result("Get Issues (Employee)", True, f"Employee retrieved {len(employee_issues)} issues")
            else:
                self.log_result("Get Issues (Employee)", False, f"Failed with status {response.status_code}", response.text)
            
            # Admin view (all issues)
            response = requests.get(f"{BASE_URL}/issues", headers=admin_headers)
            if response.status_code == 200:
                admin_issues = response.json()
                if len(admin_issues) >= len(employee_issues):
                    self.log_result("Get Issues (Admin)", True, f"Admin retrieved {len(admin_issues)} issues")
                else:
                    self.log_result("Get Issues (Admin)", False, "Admin seeing fewer issues than employee")
            else:
                self.log_result("Get Issues (Admin)", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Get Issues", False, f"Request failed: {str(e)}")
        
        # Test update issue status (admin only)
        if issue_id:
            try:
                update_data = {"status": "in_progress"}
                response = requests.put(f"{BASE_URL}/issues/{issue_id}", json=update_data, headers=admin_headers)
                
                if response.status_code == 200:
                    issue = response.json()
                    if issue["status"] == "in_progress":
                        self.log_result("Update Issue Status", True, "Issue status updated successfully")
                    else:
                        self.log_result("Update Issue Status", False, "Issue status not updated", issue)
                else:
                    self.log_result("Update Issue Status", False, f"Failed with status {response.status_code}", response.text)
            except Exception as e:
                self.log_result("Update Issue Status", False, f"Request failed: {str(e)}")
    
    def test_dashboard_stats_api(self):
        """Test dashboard statistics API"""
        print("\n=== Testing Dashboard Stats API ===")
        
        if not self.admin_token:
            self.log_result("Dashboard Stats API", False, "No admin token available")
            return
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        try:
            response = requests.get(f"{BASE_URL}/dashboard/stats", headers=headers)
            
            if response.status_code == 200:
                stats = response.json()
                required_fields = ["total_employees", "attendance_rate", "active_tasks", "open_issues", "today_attendance"]
                
                if all(field in stats for field in required_fields):
                    # Validate data types
                    if (isinstance(stats["total_employees"], int) and 
                        isinstance(stats["attendance_rate"], (int, float)) and
                        isinstance(stats["active_tasks"], int) and
                        isinstance(stats["open_issues"], int) and
                        isinstance(stats["today_attendance"], int)):
                        self.log_result("Dashboard Stats API", True, f"Dashboard stats retrieved successfully: {stats}")
                    else:
                        self.log_result("Dashboard Stats API", False, "Invalid data types in stats", stats)
                else:
                    self.log_result("Dashboard Stats API", False, "Missing required fields in stats", stats)
            else:
                self.log_result("Dashboard Stats API", False, f"Failed with status {response.status_code}", response.text)
        except Exception as e:
            self.log_result("Dashboard Stats API", False, f"Request failed: {str(e)}")
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Comprehensive Backend API Testing")
        print(f"Backend URL: {BASE_URL}")
        
        # Run tests in order of priority
        self.test_authentication_system()
        self.test_user_management_apis()
        self.test_task_management_apis()
        self.test_attendance_apis()
        self.test_issue_reporting_apis()
        self.test_dashboard_stats_api()
        
        # Summary
        print("\n" + "="*60)
        print("📊 TEST SUMMARY")
        print("="*60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        failed = len(self.test_results) - passed
        
        print(f"Total Tests: {len(self.test_results)}")
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        print(f"Success Rate: {(passed/len(self.test_results)*100):.1f}%")
        
        if failed > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"   ❌ {result['test']}: {result['message']}")
        
        return passed, failed

if __name__ == "__main__":
    tester = BackendTester()
    passed, failed = tester.run_all_tests()
    
    if failed == 0:
        print("\n🎉 All tests passed! Backend is working correctly.")
    else:
        print(f"\n⚠️  {failed} test(s) failed. Please check the issues above.")