const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { google } = require('googleapis');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Middleware
app.use(cors({
  origin: CLIENT_URL,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, // development only
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept all file types for POC, but you can add filtering here
    cb(null, true);
  }
});

// Load Google OAuth credentials from JSON file or environment variables
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback';

function loadGoogleCredentials() {
  const credentialsPath =
    process.env.GOOGLE_CREDENTIALS_PATH ||
    path.join(__dirname, 'credentials.json');
  if (fs.existsSync(credentialsPath)) {
    const creds = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
    const web = creds.web || creds.installed;
    if (web && web.client_id && web.client_secret) {
      return {
        clientId: web.client_id,
        clientSecret: web.client_secret
      };
    }
  }
  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET
  };
}

const { clientId, clientSecret } = loadGoogleCredentials();

if (!clientId || !clientSecret) {
  console.warn(
    'Warning: Google OAuth credentials not found. Set GOOGLE_CREDENTIALS_PATH or place credentials.json in server/, or set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env'
  );
}

// Initialize Google OAuth2 Client
const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);

// In-memory fallback for saved tokens loaded at startup
let savedTokens = null;
// Scopes required for Google Drive API
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

// Routes

// Get auth URL
app.get('/api/auth/google', (req, res) => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent'
  });
  res.json({ authUrl });
});

// Root route - simple server info
app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
        <h1>Google Drive Upload Server</h1>
        <p>Server is running on port 3000.</p>
        <p>Use the React frontend at <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}">${process.env.CLIENT_URL || 'http://localhost:5173'}</a></p>
      </body>
    </html>
  `);
});

// OAuth callback - matches http://localhost:3000/auth/google/callback redirect URI
app.get('/auth/google/callback', async (req, res) => {
  const { code } = req.query;
  
  if (!code) {
    return res.status(400).json({ error: 'Authorization code not provided' });
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    req.session.tokens = tokens;
    // set oauth client credentials and persist tokens
    oauth2Client.setCredentials(tokens);
    savedTokens = tokens;
    const tokenPath = path.join(__dirname, "tokens.json");
    fs.writeFileSync(tokenPath, JSON.stringify(tokens, null, 2));
    console.log("Tokens saved to tokens.json");
    
    
    // Redirect to frontend with success message
    req.session.save(() => {
      res.redirect(`${CLIENT_URL}?auth=success`);
    });
  } catch (error) {
    console.error('Error getting tokens:', error);
    res.redirect(`${CLIENT_URL}?auth=error`);
  }
});

// Check authentication status
app.get('/api/auth/status', (req, res) => {
  if (req.session.tokens) {
    res.json({ authenticated: true });
  } else {
    res.json({ authenticated: false });
  }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to logout' });
    }
    res.json({ message: 'Logged out successfully' });
  });
});

// Upload file to Google Drive
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    // Allow using saved tokens loaded from tokens.json as a fallback
    if (!req.session.tokens && !savedTokens) {
      return res.status(401).json({ error: 'Not authenticated. Please authorize with Google Drive first.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Set credentials from session or fallback to savedTokens
    const creds = req.session.tokens || savedTokens;
    oauth2Client.setCredentials(creds);

    // Initialize Google Drive API
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    // File metadata
    const fileMetadata = {
      name: req.file.originalname,
      parents: req.body.folderId ? [req.body.folderId] : [] // Optional: specify folder ID
    };

    // File content
    const media = {
      mimeType: req.file.mimetype,
      body: fs.createReadStream(req.file.path)
    };

    // Upload file to Google Drive
    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: media,
      fields: 'id, name, mimeType, size, webViewLink, webContentLink'
    });

    // Clean up temporary file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      file: {
        id: response.data.id,
        name: response.data.name,
        mimeType: response.data.mimeType,
        size: response.data.size,
        webViewLink: response.data.webViewLink,
        webContentLink: response.data.webContentLink
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    
    // Clean up temporary file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    // Handle token refresh if needed
    if (error.code === 401) {
      return res.status(401).json({ 
        error: 'Authentication expired. Please re-authorize with Google Drive.',
        requiresAuth: true
      });
    }

    res.status(500).json({ 
      error: 'Failed to upload file to Google Drive',
      message: error.message 
    });
  }
});

// Get user's Google Drive folders (optional helper endpoint)
app.get('/api/folders', async (req, res) => {
  try {
    if (!req.session.tokens && !savedTokens) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const creds = req.session.tokens || savedTokens;
    oauth2Client.setCredentials(creds);
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    const response = await drive.files.list({
      q: "mimeType='application/vnd.google-apps.folder'",
      fields: 'files(id, name)',
      pageSize: 100
    });

    res.json({ folders: response.data.files || [] });
  } catch (error) {
    console.error('Error fetching folders:', error);
    res.status(500).json({ error: 'Failed to fetch folders' });
  }
});

// Load saved tokens from tokens.json if present
function loadSavedTokens() {
  try {
    const tokenPath = path.join(__dirname, 'tokens.json');
    if (fs.existsSync(tokenPath)) {
      const tokens = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
      if (tokens) {
        savedTokens = tokens;
        oauth2Client.setCredentials(tokens);
        console.log('Loaded tokens from tokens.json and set credentials');
      }
    }
  } catch (err) {
    console.error('Failed to load saved tokens:', err.message);
  }
}

// Sync files in uploads directory to Google Drive and remove them locally
async function syncFilesToDrive() {
  try {
    // Ensure we have credentials
    const creds = savedTokens || oauth2Client.credentials;
    if (!creds) {
      console.log('No saved credentials available; skipping sync');
      return;
    }

    oauth2Client.setCredentials(creds);
    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    const files = fs.readdirSync(uploadsDir);
    if (!files || files.length === 0) {
      // nothing to do
      return;
    }

    for (const fileName of files) {
      const filePath = path.join(uploadsDir, fileName);

      // skip directories
      if (fs.lstatSync(filePath).isDirectory()) continue;

      try {
        const fileMetadata = { name: fileName };
        const media = { body: fs.createReadStream(filePath) };

        const response = await drive.files.create({
          requestBody: fileMetadata,
          media: media,
          fields: 'id, name'
        });

        console.log(`Uploaded ${fileName} to Drive as ${response.data.id}`);

        // delete local file after successful upload
        fs.unlinkSync(filePath);
        console.log(`Deleted local file ${fileName}`);
      } catch (err) {
        console.error(`Failed to sync ${fileName}:`, err.message || err);
        // continue with next file
      }
    }
  } catch (err) {
    console.error('Error during syncFilesToDrive:', err.message || err);
  }
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`OAuth redirect URI: ${REDIRECT_URI}`);
  console.log(`Frontend URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  // Load tokens from disk if present so server can operate after restart
  loadSavedTokens();

  // Run an initial sync immediately, then every 5 minutes
  syncFilesToDrive().catch(err => console.error('Initial sync error:', err));
  setInterval(syncFilesToDrive, 5 * 60 * 1000);
});
