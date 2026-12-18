import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Threats from './pages/Threats';
import Hotels from './pages/Hotels';
import LiveMap from './pages/LiveMap';
import Profile from './pages/Profile';
import Users from './pages/Users';
import MobileUsers from './pages/MobileUsers';
import Places from './pages/Places';
import Categories from './pages/Categories';

function ProtectedRoute({ children }) {
  const { admin, booting } = useAuth();

  if (booting) {
    return (
      <div className="boot">
        <div className="spinner" />
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#ffffff',
              color: '#17201d',
              borderRadius: '12px',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.12)',
              fontSize: '13px',
              fontWeight: 500,
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/threats" element={<Threats />} />
            <Route path="/hotels" element={<Hotels />} />
            <Route path="/places" element={<Places />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/live-map" element={<LiveMap />} />
            <Route path="/users" element={<Users />} />
            <Route path="/mobile-users" element={<MobileUsers />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
