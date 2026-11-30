import { Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import DestinationDetailPage from "./pages/DestinationDetailPage";
import ExplorePage from "./pages/ExplorePage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import RegisterPage from "./pages/RegisterPage";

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
          element={
            <PlaceholderPage
              title="AI Personalized Trip Planner"
              stage="Coming in Stage 2"
              description="Configure your destination, budget, travel style, and interests to generate a day-by-day itinerary."
            />
          }
        />
        <Route
          path="/itinerary"
          element={
            <PlaceholderPage
              title="Generated Itinerary & Budget Breakdown"
              stage="Coming in Stage 2"
              description="View day-by-day activities, server-verified budget comparisons, and travel tips."
            />
          }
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
          path="/my-trips"
          element={
            <ProtectedRoute>
              <PlaceholderPage
                title="My Saved Trips Dashboard"
                stage="Coming in Stage 3"
                description="Review, manage, and delete your saved itineraries."
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trips/:id"
          element={
            <ProtectedRoute>
              <PlaceholderPage
                title="Saved Trip Details"
                stage="Coming in Stage 3"
                description="Inspect your saved trip itinerary and budget breakdown."
              />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}
