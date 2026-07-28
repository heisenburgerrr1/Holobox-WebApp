// Firebase imports
import { initializeApp } from 'firebase/app';
import JSZip from 'jszip';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from 'firebase/storage';

// Firebase configuration - REPLACE WITH YOUR CONFIG
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "holobox-b7d56.firebaseapp.com",
  projectId: "holobox-b7d56",
  storageBucket: "holobox-b7d56.firebasestorage.app",
  messagingSenderId: "1058004726410",
  appId: "1:1058004726410:web:1:1058004726410:web:7dcb811340b183e8d6f373" // You'll need to add this
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// State
let currentUser = null;
let isSignUp = false;
let selectedImages = [];
let selectedModel = null;
let unsubscribeAds = null;

// DOM Elements
const screens = {
  loading: document.getElementById('loading-screen'),
  login: document.getElementById('login-screen'),
  main: document.getElementById('main-screen')
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initNavigation();
  initAuthForm();
  initAdForm();
  initImageUpload();
  initModelUpload();
});

// Auth State Listener
function initAuth() {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;

    if (user) {
      // Store/update user in Firestore
      try {
        await setDoc(doc(db, 'clients', user.uid), {
          email: user.email,
          lastLogin: serverTimestamp()
        }, { merge: true });
      } catch (e) {
        console.error('Error updating user:', e);
      }

      showScreen('main');
      loadMyAds();
      loadAnalytics();
    } else {
      showScreen('login');
    }
  });
}

// Show Screen
function showScreen(screenName) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[screenName].classList.add('active');
}

// Navigation
function initNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;

      navBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      tabPanels.forEach(p => p.classList.remove('active'));
      document.getElementById(`tab-${tab}`).classList.add('active');

      // Refresh data when switching tabs
      if (tab === 'ads') loadMyAds();
      if (tab === 'analytics') loadAnalytics();
    });
  });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await signOut(auth);
      showToast('Logged out successfully');
    } catch (e) {
      showToast('Error logging out', 'error');
    }
  });
}

// Auth Form
function initAuthForm() {
  const form = document.getElementById('auth-form');
  const toggleBtn = document.getElementById('toggle-auth');
  const nameField = document.getElementById('name-field');
  const authBtn = document.getElementById('auth-btn');
  const authBtnText = document.getElementById('auth-btn-text');
  const subtitle = document.getElementById('auth-subtitle');
  const toggleText = document.getElementById('toggle-text');
  const errorDiv = document.getElementById('auth-error');

  toggleBtn.addEventListener('click', () => {
    isSignUp = !isSignUp;
    nameField.classList.toggle('hidden', !isSignUp);
    authBtnText.textContent = isSignUp ? 'Sign Up' : 'Sign In';
    subtitle.textContent = isSignUp ? 'Create your account' : 'Sign in to continue';
    toggleText.textContent = isSignUp ? 'Already have an account?' : "Don't have an account?";
    toggleBtn.textContent = isSignUp ? 'Sign In' : 'Sign Up';
    errorDiv.classList.add('hidden');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const name = document.getElementById('name').value.trim();

    authBtn.disabled = true;
    authBtnText.classList.add('hidden');
    document.querySelector('#auth-btn .btn-spinner').classList.remove('hidden');
    errorDiv.classList.add('hidden');

    try {
      if (isSignUp) {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        if (name) {
          await updateProfile(credential.user, { displayName: name });
        }
        await setDoc(doc(db, 'clients', credential.user.uid), {
          email: email,
          displayName: name || '',
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp()
        });
        showToast('Account created successfully!', 'success');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Welcome back!', 'success');
      }
    } catch (error) {
      let message = 'An error occurred';
      switch (error.code) {
        case 'auth/email-already-in-use':
          message = 'Email is already registered';
          break;
        case 'auth/invalid-email':
          message = 'Invalid email address';
          break;
        case 'auth/weak-password':
          message = 'Password should be at least 6 characters';
          break;
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          message = 'Invalid email or password';
          break;
      }
      errorDiv.textContent = message;
      errorDiv.classList.remove('hidden');
    } finally {
      authBtn.disabled = false;
      authBtnText.classList.remove('hidden');
      document.querySelector('#auth-btn .btn-spinner').classList.add('hidden');
    }
  });
}

// Ad Form
function initAdForm() {
  const form = document.getElementById('ad-form');
  const genderBtns = document.querySelectorAll('.gender-btn');
  const genderInput = document.getElementById('ad-gender');
  const flashSaleCheckbox = document.getElementById('ad-flash-sale');
  const flashSaleGroup = document.getElementById('flash-sale-group');

  // Gender selection
  genderBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      genderBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      genderInput.value = btn.dataset.value;
    });
  });

  // Flash sale toggle
  flashSaleCheckbox.addEventListener('change', () => {
    flashSaleGroup.classList.toggle('hidden', !flashSaleCheckbox.checked);
    if (!flashSaleCheckbox.checked) {
      document.getElementById('ad-flash-price').value = '';
    }
  });

  // Form submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Get all form values
    const title = document.getElementById('ad-title').value.trim();
    const description = document.getElementById('ad-description').value.trim();
    const category = document.getElementById('ad-category').value;
    const price = parseFloat(document.getElementById('ad-price').value) || 0;
    const stock = parseInt(document.getElementById('ad-stock').value) || 0;
    const isFlashSale = flashSaleCheckbox.checked;
    const flashSalePrice = isFlashSale ? (parseFloat(document.getElementById('ad-flash-price').value) || 0) : 0;
    const deliveryDate = document.getElementById('ad-delivery-date').value || '';
    const gender = genderInput.value;
    const ethnicity = document.getElementById('ad-ethnicity').value;
    const ageGroup = document.getElementById('ad-age').value;
    const rating = parseFloat(document.getElementById('ad-rating').value) || 0;
    const reviewCount = parseInt(document.getElementById('ad-review-count').value) || 0;
    const satisfiedPercentage = parseInt(document.getElementById('ad-satisfied').value) || 0;

    // Validation
    if (!title) {
      showToast('Please enter a title', 'error');
      return;
    }
    if (!description) {
      showToast('Please enter a description', 'error');
      return;
    }
    if (!category) {
      showToast('Please select a category', 'error');
      return;
    }
    if (selectedImages.length === 0) {
      showToast('Please upload at least one image', 'error');
      return;
    }
    if (!gender || !ethnicity || !ageGroup) {
      showToast('Please fill all targeting fields', 'error');
      return;
    }

    const submitBtn = document.getElementById('submit-ad-btn');
    submitBtn.disabled = true;
    submitBtn.querySelector('span').classList.add('hidden');
    submitBtn.querySelector('.btn-spinner').classList.remove('hidden');

    try {
      const productId = generateId();

      // Upload images
      const imageUrls = [];
      const imageStoragePaths = [];
      for (let i = 0; i < selectedImages.length; i++) {
        const file = selectedImages[i];
        const path = `pending_products/${productId}_${i}.jpg`;
        const storageRef = ref(storage, path);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        imageUrls.push(url);
        imageStoragePaths.push(path);
      }

      // Upload 3D model if exists
      let modelUrl = null;
      let modelStoragePath = null;
      if (selectedModel) {
        // Determine file extension
        let ext = '.glb';
        if (selectedModel.name.toLowerCase().endsWith('.zip')) {
          ext = '.zip';
        } else if (selectedModel.name.toLowerCase().endsWith('.gltf')) {
          ext = '.gltf';
        } else if (selectedModel.name.toLowerCase().endsWith('.obj')) {
          ext = '.obj';
        }

        const modelPath = `pending_products/${productId}${ext}`;
        const modelRef = ref(storage, modelPath);
        await uploadBytes(modelRef, selectedModel);
        modelUrl = await getDownloadURL(modelRef);
        modelStoragePath = modelPath;
      }

      // Create Firestore document with ALL fields
      const productData = {
        // Basic Info
        name: title,
        description: description,
        category: category,

        // Pricing
        price: price,
        isFlashSale: isFlashSale,
        flashSalePrice: flashSalePrice,

        // Inventory
        availableStock: stock,
        deliveryDate: deliveryDate,

        // Targeting
        gender: gender,
        ethnicity: ethnicity,
        ageGroup: ageGroup,

        // Images
        imageUrl: imageUrls[0], // Primary image
        imageUrls: imageUrls,
        imageStoragePaths: imageStoragePaths,

        // Status & Metadata
        status: 'pending',
        submittedAt: serverTimestamp(),
        submittedBy: currentUser.uid,

        // User-entered ratings & reviews
        rating: rating,
        reviewCount: reviewCount,
        satisfiedPercentage: satisfiedPercentage,
        views: 0,
        sales: 0
      };

      // Add 3D model if exists
      if (modelUrl) {
        productData.modelUrl = modelUrl;
        productData.modelStoragePath = modelStoragePath;
      }

      await setDoc(doc(db, 'pending_products', productId), productData);

      // Reset form
      form.reset();
      selectedImages = [];
      selectedModel = null;
      document.getElementById('image-preview').innerHTML = '';
      document.getElementById('model-preview').classList.add('hidden');
      document.getElementById('model-upload').classList.remove('hidden');
      flashSaleGroup.classList.add('hidden');
      genderBtns.forEach(b => b.classList.remove('active'));
      genderInput.value = '';

      showToast('Ad submitted successfully!', 'success');

      // Switch to My Ads tab
      document.querySelector('[data-tab="ads"]').click();

    } catch (error) {
      console.error('Submission error:', error);
      showToast('Failed to submit ad', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.querySelector('span').classList.remove('hidden');
      submitBtn.querySelector('.btn-spinner').classList.add('hidden');
    }
  });
}

// Image Upload
function initImageUpload() {
  const uploadArea = document.getElementById('image-upload');
  const input = document.getElementById('image-input');
  const preview = document.getElementById('image-preview');

  uploadArea.addEventListener('click', () => input.click());

  uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = 'var(--primary-purple)';
  });

  uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '';
  });

  uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '';
    handleImageFiles(e.dataTransfer.files);
  });

  input.addEventListener('change', () => {
    handleImageFiles(input.files);
    input.value = '';
  });

  function handleImageFiles(files) {
    for (const file of files) {
      if (file.type.startsWith('image/') && selectedImages.length < 6) {
        selectedImages.push(file);
        addImagePreview(file, selectedImages.length - 1);
      }
    }
  }

  function addImagePreview(file, index) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const div = document.createElement('div');
      div.className = 'image-preview-item';
      div.innerHTML = `
        <img src="${e.target.result}" alt="Preview">
        <button type="button" class="remove-btn" data-index="${index}">&times;</button>
      `;
      div.querySelector('.remove-btn').addEventListener('click', () => {
        selectedImages.splice(index, 1);
        renderImagePreviews();
      });
      preview.appendChild(div);
    };
    reader.readAsDataURL(file);
  }

  function renderImagePreviews() {
    preview.innerHTML = '';
    selectedImages.forEach((file, index) => {
      addImagePreview(file, index);
    });
  }
}

// Model Upload
function initModelUpload() {
  const uploadArea = document.getElementById('model-upload');
  const input = document.getElementById('model-input');
  const preview = document.getElementById('model-preview');
  const viewer = document.getElementById('model-viewer');
  const removeBtn = document.getElementById('remove-model');

  uploadArea.addEventListener('click', () => input.click());

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (file) {
      // Check if it's a ZIP file
      if (file.name.toLowerCase().endsWith('.zip')) {
        await handleZipFile(file, viewer, preview, uploadArea);
      } else {
        selectedModel = file;
        const url = URL.createObjectURL(file);
        viewer.src = url;
        preview.classList.remove('hidden');
        uploadArea.classList.add('hidden');
      }
    }
    input.value = '';
  });

  removeBtn.addEventListener('click', () => {
    selectedModel = null;
    viewer.src = '';
    preview.classList.add('hidden');
    uploadArea.classList.remove('hidden');
  });
}

// Handle ZIP file from Polycam
async function handleZipFile(file, viewer, preview, uploadArea) {
  try {
    showToast('Processing ZIP file...');

    const zip = await JSZip.loadAsync(file);
    const files = Object.keys(zip.files);

    // Find the GLTF or GLB file
    let modelFile = files.find(f => f.toLowerCase().endsWith('.glb'));
    if (!modelFile) {
      modelFile = files.find(f => f.toLowerCase().endsWith('.gltf'));
    }

    if (!modelFile) {
      showToast('No 3D model found in ZIP', 'error');
      return;
    }

    // If it's a GLB, we can use it directly
    if (modelFile.toLowerCase().endsWith('.glb')) {
      const blob = await zip.files[modelFile].async('blob');
      const glbFile = new File([blob], modelFile, { type: 'model/gltf-binary' });
      selectedModel = glbFile;
      const url = URL.createObjectURL(blob);
      viewer.src = url;
      preview.classList.remove('hidden');
      uploadArea.classList.add('hidden');
      showToast('3D model loaded!', 'success');
      return;
    }

    // For GLTF, we need to handle multiple files
    // Create a blob URL map for all resources
    const urlMap = {};

    for (const fileName of files) {
      if (!zip.files[fileName].dir) {
        const blob = await zip.files[fileName].async('blob');
        urlMap[fileName] = URL.createObjectURL(blob);
      }
    }

    // Get the GLTF content and update resource paths
    const gltfContent = await zip.files[modelFile].async('text');
    let gltfJson = JSON.parse(gltfContent);

    // Update buffer and image URIs
    if (gltfJson.buffers) {
      gltfJson.buffers.forEach(buffer => {
        if (buffer.uri && urlMap[buffer.uri]) {
          buffer.uri = urlMap[buffer.uri];
        } else {
          // Try to find the file in the zip
          const bufferFile = files.find(f => f.endsWith(buffer.uri) || f.includes(buffer.uri));
          if (bufferFile && urlMap[bufferFile]) {
            buffer.uri = urlMap[bufferFile];
          }
        }
      });
    }

    if (gltfJson.images) {
      gltfJson.images.forEach(image => {
        if (image.uri && urlMap[image.uri]) {
          image.uri = urlMap[image.uri];
        } else {
          const imageFile = files.find(f => f.endsWith(image.uri) || f.includes(image.uri));
          if (imageFile && urlMap[imageFile]) {
            image.uri = urlMap[imageFile];
          }
        }
      });
    }

    // Create a new blob with updated GLTF
    const updatedGltf = JSON.stringify(gltfJson);
    const gltfBlob = new Blob([updatedGltf], { type: 'model/gltf+json' });
    const gltfUrl = URL.createObjectURL(gltfBlob);

    // Store original ZIP for upload
    selectedModel = file;

    viewer.src = gltfUrl;
    preview.classList.remove('hidden');
    uploadArea.classList.add('hidden');
    showToast('3D model loaded!', 'success');

  } catch (error) {
    console.error('Error processing ZIP:', error);
    showToast('Failed to process ZIP file', 'error');
  }
}

// Load My Ads
function loadMyAds() {
  if (!currentUser) return;

  const adsList = document.getElementById('ads-list');

  // Unsubscribe from previous listener
  if (unsubscribeAds) {
    unsubscribeAds();
  }

  const q = query(
    collection(db, 'pending_products'),
    where('submittedBy', '==', currentUser.uid),
    orderBy('submittedAt', 'desc')
  );

  unsubscribeAds = onSnapshot(q, (snapshot) => {
    if (snapshot.empty) {
      adsList.innerHTML = `
        <div class="empty-state">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
          </svg>
          <p>No ads submitted yet</p>
        </div>
      `;
      return;
    }

    adsList.innerHTML = '';
    snapshot.forEach((doc) => {
      const ad = doc.data();
      const date = ad.submittedAt?.toDate();
      const dateStr = date ? date.toLocaleDateString() : '';

      const card = document.createElement('div');
      card.className = 'ad-card';
      card.innerHTML = `
        ${ad.imageUrl ? `<img src="${ad.imageUrl}" class="ad-card-image" alt="${ad.name}">` : ''}
        <div class="ad-card-content">
          <div class="ad-card-header">
            <span class="ad-card-title">${ad.name}</span>
            <span class="ad-card-status ${ad.status}">${capitalizeFirst(ad.status)}</span>
          </div>
          <div class="ad-card-price">$${(ad.price || 0).toFixed(2)} ${ad.isFlashSale ? `<span class="flash-price">$${(ad.flashSalePrice || 0).toFixed(2)}</span>` : ''}</div>
          <div class="ad-card-meta">
            <span>${ad.category || ''}</span>
            <span>${ad.gender}</span>
            <span>${dateStr}</span>
          </div>
        </div>
      `;
      adsList.appendChild(card);
    });
  }, (error) => {
    console.error('Error loading ads:', error);
    adsList.innerHTML = `
      <div class="empty-state">
        <p>Error loading ads. Please try again.</p>
      </div>
    `;
  });
}

// Load Analytics
async function loadAnalytics() {
  if (!currentUser) return;

  try {
    // Get pending products
    const pendingQuery = query(
      collection(db, 'pending_products'),
      where('submittedBy', '==', currentUser.uid)
    );
    const pendingSnap = await getDocs(pendingQuery);

    let pendingCount = 0;
    pendingSnap.forEach((doc) => {
      if (doc.data().status === 'pending') pendingCount++;
    });

    // Get approved products
    const productsQuery = query(
      collection(db, 'products'),
      where('submittedBy', '==', currentUser.uid)
    );
    const productsSnap = await getDocs(productsQuery);

    let approvedCount = 0;
    let totalViews = 0;
    let totalSales = 0;
    const approvedProducts = [];

    productsSnap.forEach((doc) => {
      const data = doc.data();
      approvedCount++;
      totalViews += data.views || 0;
      totalSales += data.sales || 0;
      approvedProducts.push({ id: doc.id, ...data });
    });

    // Update stats
    document.getElementById('stat-pending').textContent = pendingCount;
    document.getElementById('stat-approved').textContent = approvedCount;
    document.getElementById('stat-views').textContent = totalViews;
    document.getElementById('stat-sales').textContent = totalSales;

    // Update approved products list
    const approvedList = document.getElementById('approved-list');
    if (approvedProducts.length === 0) {
      approvedList.innerHTML = '<p class="empty-state">No approved products yet</p>';
    } else {
      approvedList.innerHTML = '';
      approvedProducts.forEach((product) => {
        const item = document.createElement('div');
        item.className = 'approved-item';
        item.innerHTML = `
          ${product.imageUrl ? `<img src="${product.imageUrl}" alt="${product.name}">` : ''}
          <div class="approved-item-info">
            <div class="approved-item-name">${product.name}</div>
            <div class="approved-item-stats">
              <span>${product.views || 0} views</span>
              <span>${product.sales || 0} sales</span>
            </div>
          </div>
        `;
        approvedList.appendChild(item);
      });
    }
  } catch (error) {
    console.error('Error loading analytics:', error);
  }
}

// Utilities
function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function capitalizeFirst(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toast-message');

  toast.className = 'toast';
  if (type) toast.classList.add(type);
  toastMessage.textContent = message;

  setTimeout(() => toast.classList.add('hidden'), 3000);
}
