import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import SetupAccount from './pages/SetupAccount';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import Candidates from './pages/Candidates';
import Attendance from './pages/Attendance';
import Leave from './pages/Leave';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/setup-account" element={<SetupAccount />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<Dashboard />} />
              <Route
                path="employees"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'hr']}>
                    <Employees />
                  </ProtectedRoute>
                }
              />
              <Route
                path="candidates"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'hr']}>
                    <Candidates />
                  </ProtectedRoute>
                }
              />
              <Route path="attendance" element={<Attendance />} />
              <Route path="leave" element={<Leave />} />
              <Route path="" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
            <Route path="/" element={<Navigate to="/login" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
