import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import RoleGuard from './components/Auth/RoleGuard';
import PrivacyPolicy from './components/Auth/PrivacyPolicy';
import AdminLayout from './components/layout/AdminLayout';
import EnvironmentSwitcher from './components/EnvironmentSwitcher/EnvironmentSwitcher';


import DashboardOverview from './features/dashboard/DashboardOverview';
import MembersList from './features/members/MembersList';
import MinistriesList from './features/ministries/MinistriesList';
import EventsList from './features/events/EventsList';
import EventDetails from './features/events/EventDetails';
import SermonsList from './features/sermons/SermonsList';
import BiblePlans from './features/bible/BiblePlans';
import PrayerModeration from './features/prayer/PrayerModeration';
import SettingsLayout from './features/settings/SettingsLayout';
import FinanceLayout from './features/finance/FinanceLayout';
import SettingsProfile from './features/settings/SettingsProfile';
import SettingsUsersAndRoles from './features/settings/SettingsUsersAndRoles';
import MinistryDetails from './features/ministries/MinistryDetails';
import AttendanceDashboard from './features/attendance/AttendanceDashboard';
import TakeAttendance from './features/attendance/TakeAttendance';
import AnnouncementsList from './features/announcements/AnnouncementsList';
import ChurchesDashboard from './features/superadmin/ChurchesDashboard';
import PendingMembers from './features/superadmin/PendingMembers';
import PlatformLedgerHub from './features/superadmin/ledger/PlatformLedgerHub';
import ReportsDashboard from './features/reports/ReportsDashboard';
import SchedulesDashboard from './features/schedules/SchedulesDashboard';
import DiscipleshipPlans from './features/discipleship/DiscipleshipPlans';
import DiscipleshipPlanDetail from './features/discipleship/DiscipleshipPlanDetail';
import DiscipleshipGroupsPage from './features/discipleship/DiscipleshipGroupsPage';
import DiscipleshipGroupDetailPage from './features/discipleship/DiscipleshipGroupDetailPage';
import DiscipleshipGroupMaterialsPage from './features/discipleship/DiscipleshipGroupMaterialsPage';
import SongsList from './features/worship/SongsList';
import SetlistsList from './features/worship/SetlistsList';
import SetlistDetails from './features/worship/SetlistDetails';
import ImportSettingsPage from './features/worship/ImportSettingsPage';
import ImportSongPage from './features/worship/ImportSongPage';
import BibleLibraryDashboard from './screens/BibleLibrary/Dashboard';
import BibleImportFlow from './screens/BibleLibrary/ImportFlow';
import CommentaryLibraryDashboard from './screens/CommentaryLibrary/Dashboard';
import CommentaryImportFlow from './screens/CommentaryLibrary/ImportFlow';
import LandingPage from './screens/Landing/LandingPage';
import VerifyEmail from './components/Auth/VerifyEmail';
import ApprovalPending from './components/Auth/ApprovalPending';

function AppRoutes() {
  const { currentUser } = useAuth() || {};
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/approval-pending" element={<ApprovalPending />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
        
        {/* Admin Portal Routes */}
        <Route 
          path="/admin" 
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardOverview />} />
          
          <Route 
            path="members" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor']}>
                <MembersList />
              </RoleGuard>
            } 
          />
          <Route 
            path="ministries" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'secretary']}>
                <MinistriesList />
              </RoleGuard>
            } 
          />
          <Route 
            path="ministries/applications" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'secretary']}>
                <MinistriesList />
              </RoleGuard>
            } 
          />
          <Route 
            path="ministries/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader']}>
                <MinistryDetails />
              </RoleGuard>
            } 
          />
          <Route 
            path="schedules" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'member']}>
                <SchedulesDashboard />
              </RoleGuard>
            } 
          />
          <Route 
            path="attendance" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor']}>
                <AttendanceDashboard />
              </RoleGuard>
            } 
          />
          <Route 
            path="attendance/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor']}>
                <TakeAttendance />
              </RoleGuard>
            } 
          />
          <Route 
            path="announcements" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor']}>
                <AnnouncementsList />
              </RoleGuard>
            } 
          />
          <Route 
            path="churches" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <ChurchesDashboard />
              </RoleGuard>
            } 
          />
          <Route 
            path="reports" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'finance_admin']}>
                <ReportsDashboard />
              </RoleGuard>
            } 
          />
        
          <Route 
            path="events" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor']}>
                <EventsList />
              </RoleGuard>
            } 
          />
          <Route 
            path="events/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'secretary', 'pastor', 'member']}>
                <EventDetails />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="giving/*" 
            element={<Navigate to="/admin/finance/giving" replace />} 
          />
          
          <Route 
            path="expenses/*" 
            element={<Navigate to="/admin/finance/expenses" replace />} 
          />
          
          <Route 
            path="finance/*" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'finance_admin', 'pastor']}>
                <FinanceLayout />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="prayer"  
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'secretary', 'finance_admin', 'ministry_leader', 'member']}>
                <PrayerModeration />
              </RoleGuard>
            } 
          />

          <Route 
            path="sermons" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor']}>
                <SermonsList />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="worship/songs" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'secretary']}>
                <SongsList />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="worship/songs/import" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader']}>
                <ImportSongPage />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="worship/songs/import/settings" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin']}>
                <ImportSettingsPage />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="worship/setlists" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'member']}>
                <SetlistsList />
              </RoleGuard>
            } 
          />

          <Route 
            path="worship/setlists/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin', 'pastor', 'ministry_leader', 'member']}>
                <SetlistDetails />
              </RoleGuard>
            } 
          />

          <Route 
            path="bible" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <BiblePlans />
              </RoleGuard>
            } 
          />

          <Route 
            path="bible-library" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <BibleLibraryDashboard />
              </RoleGuard>
            } 
          />
          <Route 
            path="bible-library/import" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <BibleImportFlow />
              </RoleGuard>
            } 
          />

          <Route 
            path="commentary-library" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <CommentaryLibraryDashboard />
              </RoleGuard>
            } 
          />
          <Route 
            path="commentary-library/import" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <CommentaryImportFlow />
              </RoleGuard>
            } 
          />
          
          <Route 
            path="discipleship" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <Navigate to="/admin/discipleship/groups" replace />
              </RoleGuard>
            } 
          />
          <Route 
            path="discipleship/groups" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <DiscipleshipGroupsPage />
              </RoleGuard>
            } 
          />
          <Route 
            path="discipleship/groups/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <DiscipleshipGroupDetailPage />
              </RoleGuard>
            } 
          />
          <Route 
            path="discipleship/materials" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <DiscipleshipGroupMaterialsPage />
              </RoleGuard>
            } 
          />
          <Route 
            path="discipleship/plans" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <DiscipleshipPlans />
              </RoleGuard>
            } 
          />
          <Route 
            path="discipleship/plans/:id" 
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <DiscipleshipPlanDetail />
              </RoleGuard>
            } 
          />

          <Route 
            path="settings" 
            element={
              <RoleGuard allowedRoles={['super_admin', 'church_admin']}>
                <SettingsLayout />
              </RoleGuard>
            } 
          >
            <Route index element={<SettingsProfile />} />
            <Route 
              path="roles" 
              element={
                <RoleGuard allowedRoles={['super_admin', 'church_admin']}>
                  <SettingsProfile />
                </RoleGuard>
              } 
            />
            <Route 
              path="billing" 
              element={
                <RoleGuard allowedRoles={['super_admin', 'church_admin']}>
                  <SettingsProfile />
                </RoleGuard>
              } 
            />
          </Route>
        </Route>

        {/* Dedicated Super Admin Portal Route */}
        <Route
          path="/super-admin"
          element={
            <ProtectedRoute>
              <RoleGuard allowedRoles={['super_admin']}>
                <AdminLayout />
              </RoleGuard>
            </ProtectedRoute>
          }
        >
          <Route index element={<ChurchesDashboard />} />
          <Route path="churches" element={<ChurchesDashboard />} />
          <Route path="ledger" element={<PlatformLedgerHub />} />
          <Route path="pending-members" element={<PendingMembers />} />
          <Route path="bible" element={<BiblePlans />} />
          <Route path="settings/roles" element={<SettingsUsersAndRoles />} />
        </Route>

        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
      <EnvironmentSwitcher />
    </AuthProvider>
  );
}
