import React, { Suspense, lazy } from 'react';
import { useAuth } from '../contexts/AuthContext';

const SellerDashboard = lazy(() => import('./SellerDashboard'));
const LenderDashboard = lazy(() => import('./LenderDashboard'));
const Marketplace = lazy(() => import('./Marketplace'));

export default function Dashboard() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '50vh',
        fontSize: '1.2rem',
        color: '#6b7280'
      }}>
        Loading...
      </div>
    );
  }

  const renderDashboard = () => {
    switch (user.role) {
      case 'farmer':
        return <SellerDashboard userAddress={user.walletAddress} />;
      case 'lender':
        return <LenderDashboard userAddress={user.walletAddress} />;
      case 'buyer':
        return <Marketplace userRole={user.role} userAddress={user.walletAddress} />;
      default:
        return <Marketplace userRole={user.role} userAddress={user.walletAddress} />;
    }
  };

  return (
    <Suspense
      fallback={
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '50vh',
            fontSize: '1.2rem',
            color: '#6b7280'
          }}
        >
          Loading dashboard...
        </div>
      }
    >
      <div>{renderDashboard()}</div>
    </Suspense>
  );
}
