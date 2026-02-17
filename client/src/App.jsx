import { useState, useEffect } from 'react'
import axios from 'axios'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

// Ensure session cookie is sent with every request to the backend (cross-origin 5173 -> 3000)
axios.defaults.withCredentials = true

function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadResult, setUploadResult] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    checkAuthStatus()
    
    // Check for auth callback
    const params = new URLSearchParams(window.location.search)
    const authStatus = params.get('auth')
    if (authStatus === 'success') {
      setAuthenticated(true)
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname)
    } else if (authStatus === 'error') {
      setError('Authentication failed. Please try again.')
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [])

  const checkAuthStatus = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/auth/status`)
      setAuthenticated(response.data.authenticated)
    } catch (err) {
      console.error('Error checking auth status:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleAuth = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/auth/google`)
      window.location.href = response.data.authUrl
    } catch (err) {
      setError('Failed to initiate Google authentication')
      console.error('Auth error:', err)
    }
  }

  const handleLogout = async () => {
    try {
      await axios.post(`${API_BASE_URL}/api/auth/logout`)
      setAuthenticated(false)
      setUploadResult(null)
      setSelectedFile(null)
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedFile(file)
      setError(null)
      setUploadResult(null)
    }
  }

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a file first')
      return
    }

    setUploading(true)
    setError(null)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('file', selectedFile)

    try {
      const response = await axios.post(`${API_BASE_URL}/api/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        withCredentials: true,
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          )
          setUploadProgress(percentCompleted)
        },
      })

      setUploadResult(response.data)
      setSelectedFile(null)
      // Reset file input
      const fileInput = document.getElementById('file-input')
      if (fileInput) fileInput.value = ''
    } catch (err) {
      if (err.response?.data?.requiresAuth) {
        setAuthenticated(false)
        setError('Your session expired. Please authenticate again.')
      } else {
        setError(err.response?.data?.error || 'Upload failed. Please try again.')
      }
      console.error('Upload error:', err)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <div className="loading">Loading...</div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <h1>📁 Google Drive Upload</h1>
          <p className="subtitle">Securely upload files directly to your Google Drive</p>
        </div>

        {!authenticated ? (
          <div className="auth-section">
            <div className="auth-message">
              <p>🔐 Please authenticate with Google Drive to continue</p>
              <p className="auth-note">
                This application needs permission to upload files to your Google Drive.
              </p>
            </div>
            <button onClick={handleGoogleAuth} className="auth-button">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="upload-section">
            <div className="auth-status">
              <span className="status-badge">✓ Authenticated</span>
              <button onClick={handleLogout} className="logout-button">
                Logout
              </button>
            </div>

            <div className="upload-area">
              <input
                type="file"
                id="file-input"
                onChange={handleFileSelect}
                className="file-input"
                disabled={uploading}
              />
              <label htmlFor="file-input" className="file-label">
                {selectedFile ? (
                  <div className="file-selected">
                    <span className="file-icon">📄</span>
                    <div className="file-info">
                      <div className="file-name">{selectedFile.name}</div>
                      <div className="file-size">{formatFileSize(selectedFile.size)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="file-placeholder">
                    <span className="upload-icon">📤</span>
                    <span>Click to select a file</span>
                    <span className="file-hint">or drag and drop</span>
                  </div>
                )}
              </label>

              {selectedFile && !uploading && (
                <button onClick={handleUpload} className="upload-button">
                  Upload to Google Drive
                </button>
              )}

              {uploading && (
                <div className="progress-container">
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                  <div className="progress-text">{uploadProgress}%</div>
                </div>
              )}

              {uploadResult && (
                <div className="success-message">
                  <div className="success-icon">✅</div>
                  <div className="success-content">
                    <h3>Upload Successful!</h3>
                    <p>File: {uploadResult.file.name}</p>
                    {uploadResult.file.webViewLink && (
                      <a
                        href={uploadResult.file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="drive-link"
                      >
                        View in Google Drive →
                      </a>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div className="error-message">
                  <span className="error-icon">⚠️</span>
                  {error}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
