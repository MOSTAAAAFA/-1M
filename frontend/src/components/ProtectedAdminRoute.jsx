import React, { useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import API_BASE from '../utils/api';
import { clearAuthToken } from '../utils/authFetch';

export default function ProtectedAdminRoute({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [serverError, setServerError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const verifyAuth = async () => {
      setIsLoading(true);
      setServerError('');

      // Quick check: if user explicitly marked as not admin, reject immediately
      const userStr = localStorage.getItem('user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user.isAdmin === false && user.role !== 'admin') {
            if (!cancelled) {
              setIsAuthenticated(false);
              setIsLoading(false);
            }
            return;
          }
        } catch (e) {
          // Invalid JSON, proceed to token verification
        }
      }

      try {
        // Verify token with backend (token is in httpOnly cookie)
        const response = await fetch(`${API_BASE}/admin/verify`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include', // Include httpOnly cookie
        });

        if (response.ok) {
          const data = await response.json();
          if (data.user && data.user.role === 'admin') {
            localStorage.setItem('isAdmin', 'true');
            if (!cancelled) setIsAuthenticated(true);
          } else {
            localStorage.removeItem('isAdmin');
            localStorage.removeItem('user');
            if (!cancelled) setIsAuthenticated(false);
          }
        } else if (response.status === 401 || response.status === 403) {
          // Token missing/invalid/expired: clear the local session
          localStorage.removeItem('user');
          localStorage.removeItem('isAdmin');
          clearAuthToken();
          if (!cancelled) setIsAuthenticated(false);
        } else if (response.status === 503) {
          // Database/backend problem: keep the session and let the admin retry
          if (!cancelled) {
            setServerError('The server cannot reach its database right now. Please try again in a minute.');
            setIsAuthenticated(false);
          }
        } else {
          if (!cancelled) {
            setServerError(`Admin verification failed (HTTP ${response.status}). Please try again.`);
            setIsAuthenticated(false);
          }
        }
      } catch (error) {
        console.error('Auth verification failed:', error);
        // Network error: do not destroy the session, offer a retry instead
        if (!cancelled) {
          setServerError('Cannot reach the server. Check your internet connection and try again.');
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    verifyAuth();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Loading state
  if (isLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#050507',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
        }}>
          <div style={{
            width: 60,
            height: 60,
            border: '4px solid rgba(201,168,76,0.2)',
            borderTop: '4px solid var(--gold)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}/>
          <p style={{
            color: 'var(--gold)',
            fontSize: 14,
            fontFamily: 'var(--font-ui)',
            letterSpacing: '2px',
          }}>
            VERIFYING ACCESS...
          </p>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // Backend/network problem: show a retry screen instead of a silent redirect
  if (!isAuthenticated && serverError) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#050507',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
      }}>
        <div style={{
          maxWidth: 460,
          textAlign: 'center',
          border: '1px solid rgba(201,168,76,0.25)',
          background: 'rgba(201,168,76,0.05)',
          padding: '36px 28px',
        }}>
          <p style={{
            color: 'var(--gold)',
            fontSize: 12,
            letterSpacing: '2px',
            marginBottom: 14,
            fontFamily: 'var(--font-ui)',
          }}>
            ADMIN ACCESS
          </p>
          <h2 style={{
            color: '#fff',
            fontSize: 20,
            marginBottom: 12,
            fontFamily: 'var(--font-display)',
          }}>
            Verification unavailable
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: 14, lineHeight: 1.6, marginBottom: 22 }}>
            {serverError}
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              style={{
                background: 'var(--gold)',
                color: '#050507',
                border: 'none',
                padding: '12px 22px',
                fontSize: 12,
                letterSpacing: '1.5px',
                cursor: 'pointer',
                fontFamily: 'var(--font-ui)',
              }}
            >
              TRY AGAIN
            </button>
            <Link
              to="/admin/login"
              style={{
                border: '1px solid rgba(201,168,76,0.4)',
                color: 'var(--gold)',
                padding: '12px 22px',
                fontSize: 12,
                letterSpacing: '1.5px',
                textDecoration: 'none',
                fontFamily: 'var(--font-ui)',
              }}
            >
              SIGN IN
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (isAuthenticated === false) {
    return <Navigate to="/admin/login" replace />;
  }

  // Authenticated
  return children;
}
