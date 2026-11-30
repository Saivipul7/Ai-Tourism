import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DestinationDetailPage from "./pages/DestinationDetailPage";
import ExplorePage from "./pages/ExplorePage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import Planner from "./pages/Planner";
import ItineraryResult from "./pages/ItineraryResult";
import PlaceholderPage from "./pages/PlaceholderPage";
import RegisterPage from "./pages/RegisterPage";
import MyTrips from "./pages/MyTrips";
import TripDetailPage from "./pages/TripDetailPage";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/destinations/:id" element={<DestinationDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/planner"
          element={<Planner />}
        />
        <Route
          path="/itinerary"
          element={<ItineraryResult />}
        />
        <Route
          path="/assistant"
          element={
            <PlaceholderPage
              title="AI Travel Assistant"
              stage="Coming in Stage 3"
              description="Ask travel questions or request live revisions to your itinerary."
            />
          }
        />
        <Route
          path="/trips"
          element={
            <ProtectedRoute>
              <MyTrips />
            </ProtectedRoute>
          }
        />
        <Route path="/my-trips" element={<Navigate to="/trips" replace />} />
        <Route
          path="/trips/:id"
          element={
            <ProtectedRoute>
              <TripDetailPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}
