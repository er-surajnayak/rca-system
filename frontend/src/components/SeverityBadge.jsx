import React from 'react';

const SeverityBadge = ({ severity }) => {
  const getStyles = () => {
    switch (severity.toLowerCase()) {
      case 'critical':
        return { backgroundColor: '#ef4444', color: 'white' };
      case 'warning':
        return { backgroundColor: '#f59e0b', color: 'white' };
      case 'info':
        return { backgroundColor: '#3b82f6', color: 'white' };
      default:
        return { backgroundColor: '#94a3b8', color: 'white' };
    }
  };

  return (
    <span className="severity-badge" style={{
      padding: '4px 8px',
      borderRadius: '4px',
      fontSize: '0.75rem',
      fontWeight: '600',
      textTransform: 'uppercase',
      ...getStyles()
    }}>
      {severity}
    </span>
  );
};

export default SeverityBadge;
