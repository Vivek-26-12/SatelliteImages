import React, { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [recentImages, setRecentImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [period, setPeriod] = useState({});
  const [days, setDays] = useState(14); // default duration in days

  // Default coordinates for the search
  const defaultCoordinates = [
    [78.0, 27.0],
    [78.1, 27.0],
    [78.1, 27.1],
    [78.0, 27.1],
    [78.0, 27.0]
  ];

  const fetchRecentImages = async (daysParam = days) => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch('http://localhost:5000/api/recent-images', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          coordinates: defaultCoordinates,
          days: Number(daysParam) // send requested duration to server
        })
      });

      if (!response.ok) {
        throw new Error('Failed to fetch recent images');
      }

      const data = await response.json();
      
      if (data.success) {
        setRecentImages(data.images || []);
        setPeriod(data.period);
        
        if (data.count === 0) {
          setError('No satellite images found for the last 2 weeks in this area');
        }
      } else {
        setError(data.message || 'Failed to fetch images');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getThumbnailUrl = (imageId) => {
    return `http://localhost:5000/api/thumbnail/${imageId}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDaysAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    // return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
  };

  useEffect(() => {
    fetchRecentImages(14); // initial fetch for 14 days
  }, []);

  const handleSubmitDuration = (e) => {
    e.preventDefault();
    const d = Number(days);
    if (!Number.isInteger(d) || d <= 0) {
      setError('Please enter a valid number of days (positive integer).');
      return;
    }
    setError('');
    fetchRecentImages(d);
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">
          <div className="loading-spinner"></div>
          Loading satellite images from last 2 weeks...
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Recent Satellite Images</h1>
          {period.start && (
            <p className="period-info">
              Showing images from {period.start} to {period.end}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <form onSubmit={handleSubmitDuration} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <label>
              Days:
              <input
                type="number"
                min="1"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                style={{ width: '80px', marginLeft: '6px' }}
              />
            </label>
            <button type="submit" className="refresh-btn">Fetch</button>
          </form>
          <button onClick={() => fetchRecentImages(days)} className="refresh-btn">
            Refresh Images
          </button>
        </div>
      </header>

      {error && (
        <div className="error">
          {error}
        </div>
      )}

      {recentImages.length > 0 && (
        <div className="images-summary">
          <p>Found {recentImages.length} images from the last 2 weeks</p>
        </div>
      )}

      <div className="images-grid">
        {recentImages.map((image, index) => (
          <div 
            key={image.id} 
            className={`image-card ${index === 0 ? 'most-recent' : ''}`}
            onClick={() => setSelectedImage(image)}
          >
            <div className="image-container">
              <img 
                src={getThumbnailUrl(image.id)} 
                alt={`Satellite image ${image.id}`}
                onError={(e) => {
                  e.target.src = 'https://via.placeholder.com/300x200?text=Image+Loading';
                }}
              />
              {index === 0 && <div className="recent-badge">Most Recent</div>}
              <div className="date-badge">{getDaysAgo(image.properties.acquired)}</div>
            </div>
            <div className="image-info">
              <h3>{image.id}</h3>
              <p><strong>Date:</strong> {formatDate(image.properties.acquired)}</p>
              <p><strong>Cloud Cover:</strong> {(image.properties.cloud_cover * 100).toFixed(1)}%</p>
              <p><strong>Resolution:</strong> {image.properties.gsd}m</p>
              <p><strong>Satellite:</strong> {image.properties.satellite_id}</p>
            </div>
          </div>
        ))}
      </div>

      {recentImages.length === 0 && !loading && !error && (
        <div className="no-images">
          No satellite images found for the last 2 weeks. Try refreshing or check your coordinates.
        </div>
      )}

      {selectedImage && (
        <div className="modal-overlay" onClick={() => setSelectedImage(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              className="close-btn"
              onClick={() => setSelectedImage(null)}
            >
              ×
            </button>
            
            <h2>Image Details</h2>
            <div className="modal-image">
              <img 
                src={getThumbnailUrl(selectedImage.id)} 
                alt={`Satellite image ${selectedImage.id}`}
                onError={(e) => {
                  e.target.src = 'https://via.placeholder.com/600x400?text=Image+Not+Available';
                }}
              />
            </div>
            
            <div className="modal-details">
              <h3>{selectedImage.id}</h3>
              <p><strong>Acquired:</strong> {formatDate(selectedImage.properties.acquired)}</p>
              <p><strong>Published:</strong> {formatDate(selectedImage.properties.published)}</p>
              <p><strong>Cloud Cover:</strong> {(selectedImage.properties.cloud_cover * 100).toFixed(1)}%</p>
              <p><strong>Resolution:</strong> {selectedImage.properties.gsd}m</p>
              <p><strong>Instrument:</strong> {selectedImage.properties.instrument}</p>
              <p><strong>Satellite ID:</strong> {selectedImage.properties.satellite_id}</p>
              <p><strong>Sun Elevation:</strong> {selectedImage.properties.sun_elevation}°</p>
              <p><strong>View Angle:</strong> {selectedImage.properties.view_angle}°</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;