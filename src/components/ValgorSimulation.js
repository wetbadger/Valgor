import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ValgorSimulation as Simulation } from '../simulation/ValgorSimulation.js';
import { FREEDOMS } from '../simulation/constants.js';
import AnalyticsChart from './AnalyticsChart.js';
import StatCard from './StatCard.js';
import { voronoi } from 'd3-voronoi';

const ValgorSimulationComponent = () => {
  const [simulation, setSimulation] = useState(null);
  const [stats, setStats] = useState({});
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(500);
  const [viewMode, setViewMode] = useState('voronoi'); // 'points' or 'voronoi'
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const newSimulation = new Simulation();
    setSimulation(newSimulation);
    updateStats(newSimulation);
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Effect for handling play/pause
  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        advanceRotation();
      }, speed);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPlaying, speed, simulation]);

  // Draw Voronoi diagram when simulation updates
  useEffect(() => {
    if (simulation && canvasRef.current && viewMode === 'voronoi') {
      drawVoronoiDiagram();
    }
  }, [simulation, viewMode]);

  const drawVoronoiDiagram = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Convert Valgorian positions to points for Voronoi
    const points = Array.from(simulation.valgorians.values()).map(valgorian => [
      (valgorian.x / 100) * width,
      (valgorian.y / 100) * height
    ]);

    // Create Voronoi diagram
    const voronoiDiagram = voronoi()
      .extent([[0, 0], [width, height]])
      (points);

    // Draw Voronoi cells colored by constituency
    voronoiDiagram.polygons().forEach((polygon, i) => {
      if (!polygon) return;
      
      const valgorian = Array.from(simulation.valgorians.values())[i];
      const constituency = simulation.getConstituency(valgorian.id);
      
      if (constituency) {
        ctx.fillStyle = constituency.color;
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 1;
        
        ctx.beginPath();
        polygon.forEach((point, j) => {
          if (j === 0) {
            ctx.moveTo(point[0], point[1]);
          } else {
            ctx.lineTo(point[0], point[1]);
          }
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    });

    // Draw Valgorians as dots on top
    Array.from(simulation.valgorians.values()).forEach(valgorian => {
      const x = (valgorian.x / 100) * width;
      const y = (valgorian.y / 100) * height;
      const constituency = simulation.getConstituency(valgorian.id);
      const isSeparatist = Array.isArray(simulation.separatistMovements) && 
        simulation.separatistMovements.some(movement => 
          movement.members && Array.isArray(movement.members) && 
          movement.members.some(m => m.id === valgorian.id)
        );

      // Draw Valgorian dot
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();

      // Draw separatist indicator
      if (isSeparatist) {
        ctx.strokeStyle = '#FF4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, 2 * Math.PI);
        ctx.stroke();
      }

      // Draw happiness indicator
      if (valgorian.happiness < 0.7) {
        ctx.strokeStyle = '#FF4444';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, 2 * Math.PI);
        ctx.stroke();
      }
    });
  };

  const updateStats = (sim) => {
    if (!sim) return;

    let totalHappiness = 0;
    let totalFreedoms = 0;
    let totalDeniedFreedoms = 0;
    let activeMovers = 0;
    const constituencySizes = [];

    sim.valgorians.forEach(valgorian => {
      totalHappiness += valgorian.happiness;
      totalFreedoms += valgorian.desiredFreedoms.size;
      totalDeniedFreedoms += valgorian.deniedFreedoms.size;
      
      // Count Valgorians who moved recently
      if (sim.rotation - valgorian.lastMoveAttempt <= 3) {
        activeMovers++;
      }
    });

    sim.constituencies.forEach(constituency => {
      constituencySizes.push(constituency.getSize());
    });

    const stability = calculateStability(sim);

    setStats({
      population: sim.valgorians.size,
      constituencies: sim.constituencies.size,
      avgHappiness: (totalHappiness / sim.valgorians.size).toFixed(3),
      avgFreedoms: (totalFreedoms / sim.valgorians.size).toFixed(2),
      freedomDenialRate: (totalDeniedFreedoms / totalFreedoms || 0).toFixed(3),
      avgConstituencySize: (constituencySizes.reduce((a, b) => a + b, 0) / constituencySizes.length || 0).toFixed(2),
      maxConstituencySize: Math.max(...constituencySizes, 0),
      rotation: sim.rotation,
      persistentConflicts: sim.persistentConflicts.size,
      separatistMovements: Array.isArray(sim.separatistMovements) ? sim.separatistMovements.length : 0,
      stability: stability,
      activeMovers: activeMovers,
      movementRate: (activeMovers / sim.valgorians.size).toFixed(3),
    });
  };

  const calculateStability = (sim) => {
    if (!sim.history || sim.history.length < 5) return 0;
    const recent = sim.history.slice(-5);
    const conflictChange = recent[recent.length-1].conflicts - recent[0].conflicts;
    const stability = Math.max(0, 100 - (Math.abs(conflictChange) * 10));
    return Math.round(stability);
  };

  const advanceRotation = useCallback(() => {
    if (simulation) {
      const newSimulation = Object.assign(Object.create(Object.getPrototypeOf(simulation)), simulation);
      newSimulation.simulateRotation();
      setSimulation(newSimulation);
      updateStats(newSimulation);
    }
  }, [simulation]);

  const advanceMultipleRotations = useCallback((count) => {
    if (simulation) {
      let currentSimulation = simulation;
      for (let i = 0; i < count; i++) {
        const newSimulation = Object.assign(Object.create(Object.getPrototypeOf(currentSimulation)), currentSimulation);
        newSimulation.simulateRotation();
        currentSimulation = newSimulation;
      }
      setSimulation(currentSimulation);
      updateStats(currentSimulation);
    }
  }, [simulation]);

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  const handleSpeedChange = (newSpeed) => {
    setSpeed(newSpeed);
    // Restart interval with new speed if currently playing
    if (isPlaying) {
      setIsPlaying(false);
      setTimeout(() => setIsPlaying(true), 100);
    }
  };

  const handleReset = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPlaying(false);
    const newSimulation = new Simulation();
    setSimulation(newSimulation);
    updateStats(newSimulation);
  };

  if (!simulation) {
    return <div>Initializing Valgor Society...</div>;
  }

  const separatistMovements = Array.isArray(simulation.separatistMovements) ? simulation.separatistMovements : [];

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h1>Valgor Society Simulation</h1>
      
      <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f5f5f5', borderRadius: '5px' }}>
        <h3>Society Statistics</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
          <StatCard title="Rotation" value={stats.rotation} />
          <StatCard title="Population" value={stats.population} />
          <StatCard title="Constituencies" value={stats.constituencies} />
          <StatCard title="Avg Happiness" value={stats.avgHappiness} />
          <StatCard title="Persistent Conflicts" value={stats.persistentConflicts} />
          <StatCard title="Freedom Denial Rate" value={stats.freedomDenialRate} />
          <StatCard title="Separatist Movements" value={stats.separatistMovements} />
          <StatCard title="Stability Score" value={stats.stability} />
          <StatCard title="Active Movers" value={stats.activeMovers} />
          <StatCard title="Movement Rate" value={stats.movementRate} />
        </div>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        {/* Play/Pause Button */}
        <button 
          onClick={handlePlayPause}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: isPlaying ? '#FF6B6B' : '#4ECDC4',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          {isPlaying ? (
            <>
              <span>⏸️</span> Pause
            </>
          ) : (
            <>
              <span>▶️</span> Play
            </>
          )}
        </button>
        
        {/* Speed Controls */}
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', color: '#666' }}>Speed:</span>
          <button 
            onClick={() => handleSpeedChange(1000)}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: speed === 1000 ? '#45B7D1' : '#e0e0e0',
              color: speed === 1000 ? 'white' : '#666',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Slow
          </button>
          <button 
            onClick={() => handleSpeedChange(500)}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: speed === 500 ? '#45B7D1' : '#e0e0e0',
              color: speed === 500 ? 'white' : '#666',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Medium
          </button>
          <button 
            onClick={() => handleSpeedChange(100)}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: speed === 100 ? '#45B7D1' : '#e0e0e0',
              color: speed === 100 ? 'white' : '#666',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Fast
          </button>
        </div>

        {/* Manual Controls */}
        <button 
          onClick={advanceRotation}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#45B7D1',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Advance 1 Rotation
        </button>
        
        <button 
          onClick={() => advanceMultipleRotations(5)}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#45B7D1',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Advance 5 Rotations
        </button>

        {/* Reset Button */}
        <button 
          onClick={handleReset}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#FF6B6B',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          🔄 Reset
        </button>

        {/* Analytics Toggle */}
        <button 
          onClick={() => setShowAnalytics(!showAnalytics)}
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#96CEB4',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          {showAnalytics ? '📊 Hide Analytics' : '📊 Show Analytics'}
        </button>
        {/* View Mode Toggle */}
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          <span style={{ fontSize: '14px', color: '#666' }}>View:</span>
          <button 
            onClick={() => setViewMode('points')}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: viewMode === 'points' ? '#45B7D1' : '#e0e0e0',
              color: viewMode === 'points' ? 'white' : '#666',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Points
          </button>
          <button 
            onClick={() => setViewMode('voronoi')}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              backgroundColor: viewMode === 'voronoi' ? '#45B7D1' : '#e0e0e0',
              color: viewMode === 'voronoi' ? 'white' : '#666',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Voronoi States
          </button>
        </div>
      </div>

      {/* Visualization Area */}
      <div style={{ 
        position: 'relative', 
        width: '100%', 
        height: '600px', 
        border: '1px solid #ccc', 
        backgroundColor: '#f9f9f9', 
        marginBottom: '20px',
        overflow: 'hidden'
      }}>
        {viewMode === 'points' ? (
          // Original points view
          Array.from(simulation.valgorians.values()).map(valgorian => {
            const constituency = simulation.getConstituency(valgorian.id);
            const isSeparatist = separatistMovements.some(movement => 
              movement.members && Array.isArray(movement.members) && movement.members.some(m => m.id === valgorian.id)
            );
            
            return (
              <div
                key={valgorian.id}
                style={{
                  position: 'absolute',
                  left: `${valgorian.x}%`,
                  top: `${valgorian.y}%`,
                  width: '8px',
                  height: '8px',
                  backgroundColor: constituency ? constituency.color : '#ccc',
                  borderRadius: '50%',
                  border: isSeparatist ? '2px solid #FF4444' : `1px solid ${valgorian.happiness > 0.7 ? 'transparent' : '#ff4444'}`,
                  opacity: valgorian.happiness,
                  transform: `scale(${0.8 + valgorian.happiness * 0.4})`,
                  boxShadow: isSeparatist ? '0 0 8px #FF4444' : 'none',
                  transition: isPlaying ? 'all 0.3s ease' : 'none'
                }}
                title={`Valgorian ${valgorian.id}
Happiness: ${(valgorian.happiness * 100).toFixed(1)}%
Freedoms: ${valgorian.getCurrentFreedoms().size}/${valgorian.desiredFreedoms.size}
Age: ${valgorian.age}
Constituency: ${valgorian.constituency}
${isSeparatist ? 'ACTIVE SEPARATIST' : ''}`}
              />
            );
          })
        ) : (
          // Voronoi view
          <canvas
            ref={canvasRef}
            width={800}
            height={600}
            style={{ width: '100%', height: '100%' }}
          />
        )}
      </div>

      {/* Status Indicator */}
      <div style={{ 
        marginBottom: '20px', 
        padding: '10px', 
        backgroundColor: isPlaying ? '#96CEB4' : '#FFEAA7',
        color: isPlaying ? 'white' : '#666',
        borderRadius: '5px',
        textAlign: 'center',
        fontWeight: 'bold'
      }}>
        {isPlaying ? `▶️ Simulation Running (Speed: ${speed}ms)` : '⏸️ Simulation Paused'}
      </div>

      {showAnalytics && simulation.history && simulation.history.length > 0 && (
        <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: 'white', border: '1px solid #ddd', borderRadius: '5px' }}>
          <h3>Society Evolution Analytics</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '15px' }}>
            <AnalyticsChart title="Persistent Conflicts" data={simulation.history} dataKey="conflicts" color="#FF6B6B" />
            <AnalyticsChart title="Constituencies" data={simulation.history} dataKey="constituencies" color="#4ECDC4" />
            <AnalyticsChart title="Avg Happiness" data={simulation.history} dataKey="avgHappiness" color="#96CEB4" />
            <AnalyticsChart title="Separatist Movements" data={simulation.history} dataKey="separatistMovements" color="#FFEAA7" />
          </div>
        </div>
      )}

      <div style={{ marginTop: '20px' }}>
        <h3>Freedom Key</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          {Object.entries(FREEDOMS).map(([key, freedom]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', marginRight: '15px' }}>
              <div style={{ width: '12px', height: '12px', backgroundColor: '#666', marginRight: '5px' }}></div>
              <span>{key}: {freedom.description} {freedom.conflicts.length > 0 && `(conflicts with ${freedom.conflicts.join(', ')})`}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: '20px' }}>
        <h3>Constituency Colors</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', maxHeight: '200px', overflowY: 'auto' }}>
          {Array.from(simulation.constituencies.values()).map(constituency => (
            <div key={constituency.id} style={{ display: 'flex', alignItems: 'center', marginRight: '15px' }}>
              <div 
                style={{ 
                  width: '15px', 
                  height: '15px', 
                  backgroundColor: constituency.color, 
                  marginRight: '5px',
                  border: '1px solid #999'
                }}
              ></div>
              <span>Constituency {constituency.id} ({constituency.getSize()} members)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ValgorSimulationComponent;
