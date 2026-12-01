import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import Spinner from "./components/ui/Spinner";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const DestinationDetailPage = lazy(() => import("./pages/DestinationDetailPage"));
const Planner = lazy(() => import("./pages/Planner"));
const ItineraryResult = lazy(() => import("./pages/ItineraryResult"));
const AssistantPage = lazy(() => import("./pages/AssistantPage"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const TripDetailPage = lazy(() => import("./pages/TripDetailPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const BusinessDashboardPage = lazy(() => import("./pages/BusinessDashboardPage"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner size="lg" label="Loading page..." />
    </div>
  );
}

export default function App() {
  return (
    <Layout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/destinations/:id" element={<DestinationDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route path="/planner" element={<Planner />} />
          <Route path="/itinerary" element={<ItineraryResult />} />
          <Route path="/assistant" element={<AssistantPage />} />

          <Route
            path="/trips"
            element={
              <ProtectedRoute allowedRoles={["tourist"]}>
                <MyTrips />
              </ProtectedRoute>
            }
          />
          <Route path="/my-trips" element={<Navigate to="/trips" replace />} />
          <Route
            path="/trips/:id"
            element={
              <ProtectedRoute allowedRoles={["tourist"]}>
                <TripDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/business"
            element={
              <ProtectedRoute allowedRoles={["business_owner"]}>
                <BusinessDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
