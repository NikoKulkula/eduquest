import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import NavigationBar from './components/NavigationBar';
import HomePage from './pages/HomePage';
import CurriculumPage from './pages/CurriculumPage';
import CharacterPage from './pages/CharacterPage';
import ForumPage from './pages/ForumPage';
import BudgetPage from './pages/BudgetPage';
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import AIAssistantPage from './pages/AIAssistantPage';
import CalendarPage from './pages/CalendarPage';
import ThemeProvider from './components/ThemeProvider';
import PrivateRoute from './components/PrivateRoute';
import { useAuthStore } from './store/authStore';

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <ThemeProvider>
      <Router>
        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 text-gray-900 dark:text-gray-100">
          <NavigationBar />
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/auth" element={isAuthenticated ? <Navigate to="/profile" /> : <AuthPage />} />

            {/* Protected Routes */}
            <Route path="/calendar" element={<PrivateRoute><CalendarPage /></PrivateRoute>} />
            <Route path="/curriculum" element={<PrivateRoute><CurriculumPage /></PrivateRoute>} />
            <Route path="/character" element={<PrivateRoute><CharacterPage /></PrivateRoute>} />
            <Route path="/forum" element={<PrivateRoute><ForumPage /></PrivateRoute>} />
            <Route path="/budget" element={<PrivateRoute><BudgetPage /></PrivateRoute>} />
            <Route path="/profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
            <Route path="/ai-assistant" element={<PrivateRoute><AIAssistantPage /></PrivateRoute>} />

            {/* Catch-all route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;