import express from 'express';
import cors from 'cors';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Planet API configuration
const PLANET_API_KEY = process.env.PLANET_API_KEY || 'PLAK62fe8f50356148f38f4919ecbc530961';
const PLANET_API_URL = 'https://api.planet.com/data/v1/quick-search';

// Helper function to get date N days ago (returns YYYY-MM-DD)
function getNDaysAgoDate(n) {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return date.toISOString().split('T')[0];
}

// Get recent satellite images from last 2 weeks
app.post('/api/recent-images', async (req, res) => {
  try {
    const { coordinates, days } = req.body;
    // Validate days; default to 14, clamp to reasonable range (1 - 365)
    let daysNum = 14;
    if (typeof days !== 'undefined') {
      const parsed = parseInt(days, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        daysNum = Math.min(Math.max(parsed, 1), 365);
      }
    }
    const twoWeeksAgo = getNDaysAgoDate(daysNum); // start date based on requested days
     
    const requestData = {
      item_types: ["PSScene"],
      filter: {
        type: "AndFilter",
        config: [
          {
            type: "GeometryFilter",
            field_name: "geometry",
            config: {
              type: "Polygon",
              coordinates: [coordinates]
            }
          },
          {
            type: "DateRangeFilter",
            field_name: "acquired",
            config: {
              gte: `${twoWeeksAgo}T00:00:00Z`,
              lte: new Date().toISOString().split('T')[0] + 'T23:59:59Z'
            }
          },
          {
            type: "RangeFilter",
            field_name: "cloud_cover",
            config: {
              lte: 0.5 // Filter for images with less than 50% cloud cover
            }
          }
        ]
      },
      sort: {
        field: "acquired",
        order: "desc" // Sort by most recent first
      }
    };

    console.log('Fetching images from:', twoWeeksAgo, 'to today (days requested:', days, ')');
    console.log('Request data:', JSON.stringify(requestData, null, 2));

    const response = await axios.post(PLANET_API_URL, requestData, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `api-key ${PLANET_API_KEY}`
      },
      timeout: 30000 // 30 second timeout
    });

    const images = response.data.features || [];
    
    console.log(`Found ${images.length} images from last 2 weeks`);

    res.json({
      success: true,
      count: images.length,
      period: {
        start: twoWeeksAgo,
        end: new Date().toISOString().split('T')[0],
        days: typeof daysNum === 'number' ? daysNum : 14
      },
      images: images
    });
  } catch (error) {
    console.error('Error fetching recent images:', error.response?.data || error.message);
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch recent satellite images',
      details: error.response?.data || error.message 
    });
  }
});

// Get thumbnail for a specific image
app.get('/api/thumbnail/:imageId', async (req, res) => {
  try {
    const { imageId } = req.params;
    const thumbnailUrl = `https://tiles.planet.com/data/v1/item-types/PSScene/items/${imageId}/thumb`;
    
    // Proxy the thumbnail request
    const response = await axios.get(thumbnailUrl, {
      responseType: 'arraybuffer',
      headers: {
        'Authorization': `api-key ${PLANET_API_KEY}`
      },
      timeout: 10000
    });

    res.set('Content-Type', response.headers['content-type']);
    res.send(response.data);
  } catch (error) {
    console.error('Error fetching thumbnail:', error.message);
    // Fallback to redirect if proxy fails
    res.redirect(`https://tiles.planet.com/data/v1/item-types/PSScene/items/${req.params.imageId}/thumb`);
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    two_weeks_ago: getNDaysAgoDate(14)
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Server ready. Use POST /api/recent-images with { coordinates, days }`);
});