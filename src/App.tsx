import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import NavigationBar from './components/NavigationBar';
import ChatWidget from './components/AIAssistant/ChatWidget';
import HomePage from './pages/HomePage';
import CurriculumPage from './pages/CurriculumPage';
import CharacterPage from './pages/CharacterPage';
import BudgetPage from './pages/BudgetPage';
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import AIAssistantPage from './pages/AIAssistantPage';
import CalendarPage from './pages/CalendarPage';
import ReviewsPage from './pages/ReviewsPage';
import ThemeProvider from './components/ThemeProvider';
import PrivateRoute from './components/PrivateRoute';
import { useAuthStore } from './store/authStore';

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <ThemeProvider>
      <Router>
        <div className="min-h-screen">
          <NavigationBar />
          <main>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/auth" element={isAuthenticated ? <Navigate to="/profile" /> : <AuthPage />} />

            {/* Protected Routes */}
            <Route path="/calendar" element={<PrivateRoute><CalendarPage /></PrivateRoute>} />
            <Route path="/curriculum" element={<PrivateRoute><CurriculumPage /></PrivateRoute>} />
            <Route path="/reviews" element={<PrivateRoute><ReviewsPage /></PrivateRoute>} />
            <Route path="/character" element={<PrivateRoute><CharacterPage /></PrivateRoute>} />
            <Route path="/budget" element={<PrivateRoute><BudgetPage /></PrivateRoute>} />
            <Route path="/profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
            <Route path="/ai-assistant" element={<PrivateRoute><AIAssistantPage /></PrivateRoute>} />

            {/* Catch-all route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </main>
          {isAuthenticated && <ChatWidget />}
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;