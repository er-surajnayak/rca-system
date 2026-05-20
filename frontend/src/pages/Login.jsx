import React, { useState } from 'react';
import { Shield, Key, Mail, Cpu, RefreshCw } from 'lucide-react';

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState('admin@aiops.io');
  const [password, setPassword] = useState('••••••••');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Mock authentication API call
    setTimeout(() => {
      if (email.trim() === '' || password.trim() === '') {
        setError('Please enter both email and password.');
        setLoading(false);
      } else {
        localStorage.setItem('isAuthenticated', 'true');
        if (rememberMe) {
          localStorage.setItem('savedEmail', email);
        } else {
          localStorage.removeItem('savedEmail');
        }
        onLoginSuccess();
      }
    }, 1200);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'var(--bg-base)',
      position: 'relative',
      overflow: 'hidden',
      padding: '20px',
    }}>
      {/* Background glow effects */}
      <div style={{
        position: 'absolute',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)',
        top: '-10%',
        left: '-10%',
        zIndex: 1,
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        width: '600px',
        height: '600px',
        background: 'radial-gradient(circle, rgba(6,182,212,0.1) 0%, transparent 70%)',
        bottom: '-10%',
        right: '-10%',
        zIndex: 1,
        pointerEvents: 'none',
      }} />

      {/* Floating abstract hardware elements */}
      <div style={{
        position: 'absolute',
        top: '20%',
        right: '15%',
        color: 'rgba(59,130,246,0.03)',
        zIndex: 1,
        animation: 'float 6s ease-in-out infinite',
        pointerEvents: 'none',
      }}>
        <Cpu size={120} />
      </div>

      {/* Form Container */}
      <div style={{
        width: '100%',
        maxWidth: '440px',
        padding: '40px 32px',
        borderRadius: 'var(--radius-xl)',
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.05)',
        boxShadow: 'var(--shadow-xl), 0 0 40px rgba(0,0,0,0.4)',
        zIndex: 10,
        position: 'relative',
        animation: 'fade-up 0.5s ease-out',
      }}>
        
        {/* Header logo/title */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-cyan))',
            boxShadow: 'var(--glow-blue)',
            color: '#fff',
            marginBottom: '16px',
          }}>
            <Shield size={24} />
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', marginBottom: '6px' }}>
            AIOps Command Center
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Sign in to access root cause & telemetry dashboard
          </p>
        </div>

        {error && (
          <div style={{
            padding: '12px 14px',
            marginBottom: '20px',
            backgroundColor: 'rgba(239,68,68,0.06)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 'var(--radius-sm)',
            color: '#fca5a5',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            animation: 'fade-in 0.2s ease-out',
          }}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Email input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Work Email
            </label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex' }}>
                <Mail size={16} />
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '12px 16px 12px 40px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(8,13,26,0.5)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: 'var(--text-primary)',
                  fontSize: '14px',
                  transition: 'all 0.2s',
                }}
              />
            </div>
          </div>

          {/* Password input */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Password
              </label>
              <a 
                href="#forgot" 
                onClick={(e) => { e.preventDefault(); alert('Demo environment: Please reload or type any credentials to bypass.'); }}
                style={{ fontSize: '11px', color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 500 }}
              >
                Forgot?
              </a>
            </div>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex' }}>
                <Key size={16} />
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your security token"
                required
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '12px 16px 12px 40px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(8,13,26,0.5)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: 'var(--text-primary)',
                  fontSize: '14px',
                  transition: 'all 0.2s',
                }}
              />
            </div>
          </div>

          {/* Remember me & Security warning */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={loading}
                style={{
                  accentColor: 'var(--accent-blue)',
                  cursor: 'pointer',
                  width: '14px',
                  height: '14px',
                }}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Remember session</span>
            </label>
          </div>

          {/* Sign In button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, var(--accent-blue), #2563eb)',
              border: 'none',
              color: '#fff',
              fontSize: '14px',
              fontWeight: 600,
              boxShadow: 'var(--glow-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              marginTop: '8px',
            }}
          >
            {loading ? (
              <>
                <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                Establishing secure channel...
              </>
            ) : (
              'Access Telemetry Panel'
            )}
          </button>
        </form>

        <div style={{
          marginTop: '32px',
          textAlign: 'center',
          fontSize: '11px',
          color: 'var(--text-dim)',
          fontFamily: 'var(--font-mono)',
        }}>
          SECURE CONNECTION · ISO 27001 COMPLIANT
        </div>
      </div>
    </div>
  );
}
