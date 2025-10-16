import React from 'react';

const StatCard = ({ title, value }) => (
  <div style={{ 
    padding: '10px', 
    backgroundColor: 'white', 
    borderRadius: '5px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
  }}>
    <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>{title}</div>
    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{value}</div>
  </div>
);

export default StatCard;
