# Google Drive Upload - React + Node.js POC

A secure Proof of Concept application that allows users to authenticate with Google Drive and automatically sync uploaded files to Google Drive using Google Drive API integration. The application demonstrates OAuth token persistence and background file synchronization. Built with React (Vite) frontend and Node.js (Express) backend.

## Features

- 🔐 **Secure OAuth2 Authentication** - Users authenticate with their Google account
- 📤 **Direct File Upload** - Files are uploaded directly to Google Drive without intermediate storage
- 🎨 **Modern UI** - Clean, responsive React interface with progress tracking
- 🔒 **Secure File Handling** - Temporary files are automatically cleaned up after upload
- ✅ **Error Handling** - Comprehensive error handling and user feedback
- 📁 **Session Management** - Secure session-based authentication
- 🔄 **Automatic Background Sync** - Files are automatically synced to Google Drive every 5 minutes
- 💾 **Token Persistence** - Access and refresh tokens are stored and reused after server restart

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Google Cloud Platform account with Drive API enabled
- Google OAuth2 credentials (Client ID and Client Secret)

## Google Cloud Setup

1. **Create a Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select an existing one

2. **Enable Google Drive API**
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Drive API"
   - Click "Enable"

3. **Create OAuth2 Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth client ID"
   - Choose "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3000` (for development)
     - Add your production URL when deploying
   - Save your **Client ID** and **Client Secret**

## Installation

1. **Clone or navigate to the project directory**

2. **Install backend dependencies**
   ```bash
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd client
   npm install
   cd ..
   ```

   Or install all at once:
   ```bash
   npm run install-all
   ```

4. **Set up Google OAuth credentials** (choose one)

   **Option A – Use credentials JSON file (recommended)**  
   - Place your Google client secret JSON as `server/credentials.json`.  
   - Make sure your Google Cloud Console OAuth 2.0 Client has **Authorized redirect URI** set to: `http://localhost:3000`  
   - Under **Authorized JavaScript origins**, add: `http://localhost:5173` and `http://localhost:3000`.

   **Option B – Use environment variables**  
   - Copy `.env.example` to `.env`
   ```bash
   cp .env.example .env
   ```
   - Edit `.env` and add your Google OAuth credentials:
   ```env
   PORT=3000
   CLIENT_URL=http://localhost:5173
   SESSION_SECRET=your-super-secret-session-key-change-this-in-production
   
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:3000
   ```
   If both `server/credentials.json` and env vars exist, the credentials file is used first.

## Running the Application

### Development Mode (Both Frontend and Backend)

Run both servers concurrently:
```bash
npm run dev
```

This will start:
- Backend server on `http://localhost:3000`
- Frontend development server on `http://localhost:5173`

### Run Servers Separately

**Backend only:**
```bash
npm run server
```

**Frontend only:**
```bash
npm run client
```

## Usage

1. **Start the application** (see above)

2. **Open your browser** and navigate to `http://localhost:5173`

3. **Authenticate with Google**
   - Click "Sign in with Google"
   - Select your Google account
   - Grant permissions to access Google Drive

4. **Upload a file**
   - Click the upload area or drag and drop a file
   - Select your file
   - Click "Upload to Google Drive"
   - Wait for the upload to complete
   - View your file in Google Drive using the provided link

## Automatic Sync Behaviour
After authenticating once with Google:

OAuth access and refresh tokens are saved securely in tokens.json.

Tokens are automatically loaded when the server restarts.

Files placed in the server/uploads directory are automatically uploaded to Google Drive.

Background sync runs every 5 minutes without user interaction.

Local files are removed after successful upload.

This demonstrates background processing and token reuse without requiring repeated authentication.

## Project Structure

```
drive-upload-server/
├── server/
│   ├── index.js          # Express server with Google Drive API integration
│   └── uploads/          # Temporary upload directory (auto-created)
├── client/
│   ├── src/
│   │   ├── App.jsx       # Main React component
│   │   ├── App.css      # Component styles
│   │   ├── main.jsx      # React entry point
│   │   └── index.css    # Global styles
│   ├── index.html        # HTML template
│   ├── package.json      # Frontend dependencies
│   └── vite.config.js    # Vite configuration
├── .env                  # Environment variables (create from .env.example)
├── .env.example          # Environment variables template
├── .gitignore           # Git ignore rules
├── package.json         # Backend dependencies and scripts
└── README.md            # This file
```

## API Endpoints

### `GET /api/auth/google`
Returns the Google OAuth authorization URL.

**Response:**
```json
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

### `GET /auth/google/callback`
OAuth callback endpoint. Redirects to frontend with auth status.

### `GET /api/auth/status`
Check authentication status.

**Response:**
```json
{
  "authenticated": true
}
```

### `POST /api/auth/logout`
Logout and clear session.

### `POST /api/upload`
Upload a file to Google Drive.

**Request:**
- Content-Type: `multipart/form-data`
- Body: `file` (file object)

**Response:**
```json
{
  "success": true,
  "file": {
    "id": "file-id",
    "name": "filename.ext",
    "mimeType": "application/pdf",
    "size": "12345",
    "webViewLink": "https://drive.google.com/...",
    "webContentLink": "https://drive.google.com/..."
  }
}
```

### `GET /api/folders`
Get list of user's Google Drive folders (optional).

### `GET /api/health`
Health check endpoint.

## Security Considerations

- **Session Secret**: Change the default session secret in production
- **HTTPS**: Use HTTPS in production for secure OAuth callbacks
- **File Size Limits**: Currently set to 100MB (configurable in `server/index.js`)
- **File Validation**: Add file type validation if needed
- **Rate Limiting**: Consider adding rate limiting for production use
- **Environment Variables**: Never commit `.env` file to version control

## Troubleshooting

### Authentication Issues
- Verify your Google OAuth credentials are correct in `.env`
- Ensure the redirect URI matches exactly in Google Cloud Console
- Check that Google Drive API is enabled in your Google Cloud project

### Upload Failures
- Check file size (current limit: 100MB)
- Verify you're authenticated (check auth status)
- Check server logs for detailed error messages
- Ensure you have sufficient Google Drive storage space

### CORS Issues
- Verify `CLIENT_URL` in `.env` matches your frontend URL
- Check that CORS is properly configured in `server/index.js`

## Production Deployment

1. **Update environment variables** for production:
   - Set `CLIENT_URL` to your production frontend URL
   - Set `GOOGLE_REDIRECT_URI` to your production callback URL
   - Use a strong `SESSION_SECRET`
   - Enable HTTPS

2. **Build the frontend:**
   ```bash
   npm run build
   ```

3. **Deploy backend** to your hosting service (Heroku, AWS, etc.)

4. **Deploy frontend** to a static hosting service (Vercel, Netlify, etc.)

5. **Update Google OAuth redirect URI** in Google Cloud Console to match production URL

## License

ISC

## Contributing

This is a Proof of Concept. Feel free to fork and modify for your needs.

## Support

For issues or questions, please check:
- [Google Drive API Documentation](https://developers.google.com/drive/api)
- [Google OAuth2 Documentation](https://developers.google.com/identity/protocols/oauth2)

  ## Google Drive API Limits and Cost

This application uses the Google Drive API for file uploads and periodic synchronization.

### Google Drive API Usage Limits

Google Drive API applies quota limits per user and per project:

- **Queries per 100 seconds per user:** 1,000 requests
- **Queries per 100 seconds per project:** 10,000 requests
- **Daily upload limit:** 750 GB per user per day
- **Maximum file size:** Up to 5 TB per file

Official documentation:
https://developers.google.com/drive/api/guides/limits

---

### Cost After Exceeding Limits

- Google Drive API usage is **free within default quota limits**.
- If quota limits are exceeded, requests may be **rate limited or rejected** (HTTP 403 / 429 errors).
- Google does **not charge per API request** under normal usage.
- Costs occur only if additional Google Cloud services or expanded quotas are enabled for the project.

Pricing reference:
https://cloud.google.com/pricing

