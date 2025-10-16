import React from 'react';

const AnalyticsChart = ({ title, data, dataKey, color }) => {
  if (!data || data.length === 0) return null;
  
  const maxValue = Math.max(...data.map(d => d[dataKey] || 0));
  const chartHeight = 80;
  
  return (
    <div>
      <div style={{ fontSize: '14px', marginBottom: '5px', fontWeight: 'bold' }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', height: `${chartHeight}px`, gap: '2px' }}>
        {data.slice(-30).map((point, index) => (
          <div
            key={index}
            style={{
              flex: 1,
              height: `${((point[dataKey] || 0) / maxValue) * chartHeight}px`,
              backgroundColor: color,
              minWidth: '3px',
              opacity: 0.7
            }}
            title={`Rotation ${point.rotation}: ${point[dataKey] || 0}`}
          />
        ))}
      </div>
    </div>
  );
};

export default AnalyticsChart;
