import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import RequireRole from './components/RequireRole';

// الصفحة الرئيسية وتسجيل الدخول
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';

// بوابة الطالب (Student Portal)
import StudentDashboard from './pages/StudentDashboard';
import StudentSchedule from './pages/StudentSchedule';
import StudyPlanTree from './pages/StudyPlanTree';
import StudentExams from './pages/StudentExams';
import StudentProfile from './pages/StudentProfile';
import StudentNotifications from './pages/StudentNotifications';
import HonorBoard from './pages/HonorBoard';
import StudentCourseCatalog from './pages/StudentCourseCatalog';

// بوابة الدكتور (Doctor Portal)
import DoctorDashboard from './pages/DoctorDashboard';
import DoctorSchedule from './pages/DoctorSchedule';

// بوابة الكلية (Admin Portal)
import CourseCatalog from './pages/CourseCatalog';
import CourseAndNoticeAdmin from './pages/CourseAndNoticeAdmin';
import ExamSchedulerAdmin from './pages/ExamSchedulerAdmin';
import FacultyManagement from './pages/FacultyManagement';
import HonorBoardAdmin from './pages/HonorBoardAdmin';
import SemesterManagement from './pages/SemesterManagement';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* الصفحة الرئيسية للموقع */}
          <Route path="/" element={<LandingPage />} />

          {/* صفحة تسجيل الدخول */}
          <Route path="/login" element={<Login />} />

          {/* --- مسارات الطالب --- */}
          <Route
            path="/student/dashboard"
            element={
              <RequireRole role="STUDENT">
                <StudentDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/student/create-schedule"
            element={
              <RequireRole role="STUDENT">
                <StudentSchedule />
              </RequireRole>
            }
          />
          <Route
            path="/student/plan-tree"
            element={
              <RequireRole role="STUDENT">
                <StudyPlanTree />
              </RequireRole>
            }
          />
          <Route
            path="/student/exams"
            element={
              <RequireRole role="STUDENT">
                <StudentExams />
              </RequireRole>
            }
          />
          <Route
            path="/student/notifications"
            element={
              <RequireRole role="STUDENT">
                <StudentNotifications />
              </RequireRole>
            }
          />
          <Route
            path="/student/honor-board"
            element={
              <RequireRole role="STUDENT">
                <HonorBoard />
              </RequireRole>
            }
          />
          <Route
            path="/student/catalog"
            element={
              <RequireRole role="STUDENT">
                <StudentCourseCatalog />
              </RequireRole>
            }
          />

          {/* --- مسارات الدكتور --- */}
          <Route
            path="/doctor/dashboard"
            element={
              <RequireRole role="INSTRUCTOR">
                <DoctorDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/doctor/schedule"
            element={
              <RequireRole role="INSTRUCTOR">
                <DoctorSchedule />
              </RequireRole>
            }
          />

          {/* --- مسارات الكلية --- */}
          <Route
            path="/admin"
            element={
              <RequireRole role="ADMIN">
                <Navigate to="/admin/faculty" replace />
              </RequireRole>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RequireRole role="ADMIN">
                <Navigate to="/admin/faculty" replace />
              </RequireRole>
            }
          />
          <Route
            path="/admin/faculty"
            element={
              <RequireRole role="ADMIN">
                <FacultyManagement />
              </RequireRole>
            }
          />
          <Route
            path="/admin/notices-records"
            element={
              <RequireRole role="ADMIN">
                <CourseAndNoticeAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/predict-exams"
            element={
              <RequireRole role="ADMIN">
                <ExamSchedulerAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/catalog"
            element={
              <RequireRole role="ADMIN">
                <CourseCatalog />
              </RequireRole>
            }
          />
          <Route
            path="/admin/honor-board"
            element={
              <RequireRole role="ADMIN">
                <HonorBoardAdmin />
              </RequireRole>
            }
          />
          <Route
            path="/admin/semester"
            element={
              <RequireRole role="ADMIN">
                <SemesterManagement />
              </RequireRole>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}