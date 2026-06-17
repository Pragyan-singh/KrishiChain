import React, { useState } from 'react';
import { useAuth, UserRole } from '../contexts/AuthContext';
import { useAccount, useConnect, useDisconnect } from 'wagmi';

interface RegisterProps {
  onSwitchToLogin: () => void;
}

export default function Register({ onSwitchToLogin }: RegisterProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('farmer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register, authError } = useAuth();
  const { address, isConnecting, isReconnecting } = useAccount();
  const { connect, connectors, error: connectError, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    if (!address) {
      setError('Please connect your wallet first');
      return;
    }

    setLoading(true);

    try {
      const success = await register(name, email, password, role, address);
      if (!success) {
        setError(authError || 'Registration failed. Please try again.');
      }
    } catch (err) {
      setError('An error occurred during registration');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (authError) setError(authError);
  }, [authError]);

  const roleDescriptions = {
    farmer: 'Grow crops, mint tokens, and list them on the marketplace',
    lender: 'Provide loans to farmers and earn interest on investments',
    buyer: 'Purchase crops from farmers and participate in the marketplace'
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#f8fafc',
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '2rem',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        width: '100%',
        maxWidth: '500px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ 
            fontSize: '2rem', 
            fontWeight: 'bold', 
            color: '#1f2937',
            margin: 0,
            marginBottom: '0.5rem'
          }}>
            Join KrishiChain
          </h1>
          <p style={{ color: '#6b7280', margin: 0 }}>
            Create your account to start trading agricultural assets
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: '500',
              color: '#374151'
            }}>
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                boxSizing: 'border-box'
              }}
              placeholder="Enter your full name"
            />
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: '500',
              color: '#374151'
            }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                boxSizing: 'border-box'
              }}
              placeholder="Enter your email"
            />
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: '500',
              color: '#374151'
            }}>
              Role
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {(['farmer', 'lender', 'buyer'] as UserRole[]).map((roleOption) => (
                <label
                  key={roleOption}
                  style={{
                    padding: '0.75rem',
                    border: role === roleOption ? '2px solid #3b82f6' : '1px solid #d1d5db',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    textAlign: 'center',
                    backgroundColor: role === roleOption ? '#eff6ff' : 'white',
                    textTransform: 'capitalize',
                    fontWeight: '500'
                  }}
                >
                  <input
                    type="radio"
                    name="role"
                    value={roleOption}
                    checked={role === roleOption}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    style={{ display: 'none' }}
                  />
                  {roleOption}
                </label>
              ))}
            </div>
            <p style={{ 
              fontSize: '0.875rem', 
              color: '#6b7280', 
              margin: '0.5rem 0 0 0',
              fontStyle: 'italic'
            }}>
              {roleDescriptions[role]}
            </p>
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: '500',
              color: '#374151'
            }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                boxSizing: 'border-box'
              }}
              placeholder="Create a password (min 6 characters)"
            />
          </div>

          <div>
            <label style={{ 
              display: 'block', 
              marginBottom: '0.5rem', 
              fontWeight: '500',
              color: '#374151'
            }}>
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '0.75rem',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '1rem',
                boxSizing: 'border-box'
              }}
              placeholder="Confirm your password"
            />
          </div>

          {address && (
            <div style={{
              padding: '0.75rem',
              backgroundColor: '#f0f9ff',
              border: '1px solid #bae6fd',
              borderRadius: '6px',
              fontSize: '0.875rem',
              color: '#0369a1'
            }}>
              <strong>Connected Wallet:</strong> {address.slice(0, 6)}...{address.slice(-4)}
            </div>
          )}

          {error && (
            <div style={{
              padding: '0.75rem',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '6px',
              color: '#dc2626',
              fontSize: '0.875rem'
            }}>
              {error}
            </div>
          )}

          {!address && (
            <button
              type="button"
              onClick={() => {
                setError('');
                const injected = connectors.find((c) => c.id === 'injected') || connectors[0];
                if (!injected) {
                  setError('No wallet connector available');
                  return;
                }
                try {
                  connect({ connector: injected });
                } catch (e) {
                  setError('Failed to start wallet connection');
                }
              }}
              style={{
                width: '100%',
                padding: '0.75rem',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '1rem',
                fontWeight: '500',
                cursor: (isPending || isConnecting || isReconnecting) ? 'not-allowed' : 'pointer',
                marginTop: '0.5rem'
              }}
              disabled={isPending || isConnecting || isReconnecting}
            >
              {(isPending || isConnecting || isReconnecting) ? 'Connecting…' : 'Connect Wallet'}
            </button>
          )}

          {connectError && !address && (
            <div style={{
              padding: '0.75rem',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '6px',
              color: '#dc2626',
              fontSize: '0.875rem',
              marginTop: '0.5rem'
            }}>
              {connectError.message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !address}
            style={{
              width: '100%',
              padding: '0.75rem',
              backgroundColor: (loading || !address) ? '#9ca3af' : '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '1rem',
              fontWeight: '500',
              cursor: (loading || !address) ? 'not-allowed' : 'pointer',
              marginTop: '0.5rem'
            }}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div style={{ 
          textAlign: 'center', 
          marginTop: '1.5rem',
          paddingTop: '1.5rem',
          borderTop: '1px solid #e5e7eb'
        }}>
          <p style={{ color: '#6b7280', margin: 0, marginBottom: '0.5rem' }}>
            Already have an account?
          </p>
          <button
            onClick={onSwitchToLogin}
            style={{
              color: '#3b82f6',
              backgroundColor: 'transparent',
              border: 'none',
              fontSize: '1rem',
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            Sign in instead
          </button>
        </div>
      </div>
    </div>
  );
}
