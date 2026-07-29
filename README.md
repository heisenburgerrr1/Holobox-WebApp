# Holobox Web App

A web-based ad submission platform with 3D model support. Clients can upload product images and 3D models for review.

## Features

- User authentication (signup/login)
- Multi-image upload for products
- 3D model upload and preview (GLB, GLTF, OBJ)
- Track submission status
- Analytics dashboard
- Same Firebase backend as mobile app

## Quick Start

### 1. Install Dependencies

```bash
cd holobox-web
npm install
```

### 2. Configure Firebase (REQUIRED)

You need to add a Web App to your Firebase project:

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project (holobox-b7d56)
3. Click the gear icon → **Project settings**
4. Scroll to "Your apps" section
5. Click **Add app** → Select **Web** (</> icon)
6. Enter app nickname: `Holobox Web`
7. Click **Register app**
8. Copy the `appId` value from the config shown

### 3. Update Firebase Config

Edit `src/main.js` and find this line:

```javascript
appId: "1:1058004726410:web:YOUR_WEB_APP_ID"
```

Replace `YOUR_WEB_APP_ID` with the actual appId you copied.

### 4. Run the App

```bash
npm run dev
```

The app will open at http://localhost:3000

## Firebase Setup Checklist

### Already Done (from mobile app):
- ✅ Firebase project created
- ✅ Authentication enabled (Email/Password)
- ✅ Firestore database created
- ✅ Storage bucket created
- ✅ Security rules configured

### You Need To Do:

#### Step 1: Add Web App to Firebase
1. Firebase Console → Project Settings → Your apps
2. Click "Add app" → Web
3. Register app name: "Holobox Web"
4. Copy the `appId` from config

#### Step 2: Update Authorized Domains
1. Firebase Console → Authentication → Settings
2. Go to "Authorized domains"
3. Add `localhost` (for development)
4. Add your production domain when deploying

#### Step 3: Update CORS for Storage (if needed)
If you get CORS errors when uploading, run this in Google Cloud Shell:

```bash
echo '[{"origin": ["*"], "method": ["GET", "PUT", "POST"], "maxAgeSeconds": 3600}]' > cors.json
gsutil cors set cors.json gs://holobox-b7d56.firebasestorage.app
```

## Project Structure

```
holobox-web/
├── index.html          # Main HTML with all pages
├── src/
│   ├── main.js         # App logic & Firebase
│   └── styles.css      # Styling
├── package.json        # Dependencies
└── vite.config.js      # Build config
```

## Screens

| Screen | Description |
|--------|-------------|
| Login/Signup | Authentication with email/password |
| Post Ad | Upload images, 3D models, set targeting |
| My Ads | View submitted ads and their status |
| Analytics | Performance stats for approved ads |

## Data Storage

All data is stored in the same Firebase project as the mobile app:

### Firestore Collections
- `clients/{uid}` - User profiles
- `pending_products/{id}` - Submitted ads
- `products/{id}` - Approved ads

### Storage Paths
- `pending_products/{id}.jpg` - Product images
- `pending_products/{id}.glb` - 3D models

## 3D Model Support

The app supports:
- **GLB** - Recommended, includes textures
- **GLTF** - Standard format
- **OBJ** - Mesh only (no textures)

Users can upload 3D models created from:
- Photogrammetry apps (Polycam, RealityScan)
- 3D modeling software (Blender, SketchUp)
- CAD exports

## Deployment

### Build for Production

```bash
npm run build
```

This creates a `dist/` folder ready to deploy.

### Deploy to Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
firebase deploy
```

### Deploy to Vercel

```bash
npm install -g vercel
vercel
```

### Deploy to Netlify

Drag and drop the `dist/` folder to Netlify.

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

unity

## Notes

- The web app shares the same Firebase backend as the mobile app
- Admins use a separate admin app to approve/reject submissions
- 3D model viewing uses Google's model-viewer component
