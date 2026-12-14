const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'certverify_admin_token';

export function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login' && path !== '/auth/logout') {
      setStoredToken(null);
      window.dispatchEvent(new Event('certverify:unauthorized'));
    }

    const fallbackMessage =
      response.status >= 500 && !payload
        ? 'Unable to reach the backend API service. Please verify the backend server and MySQL are running.'
        : `Request failed with status ${response.status}`;

    const error = new Error(payload?.message || fallbackMessage);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export const api = {
  verifyCertificate(credentialId) {
    return apiRequest(`/certificates/${encodeURIComponent(credentialId.trim())}`);
  },

  getAiVerificationStatus() {
    return apiRequest('/certificates/ai-status');
  },

  verifyCertificateDocument(file) {
    const formData = new FormData();
    formData.append('document', file);
    return apiRequest('/certificates/verify-document', {
      method: 'POST',
      body: formData,
    });
  },

  login(credentials) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  logout() {
    return apiRequest('/auth/logout', {
      method: 'POST',
    });
  },

  getCurrentAdmin() {
    return apiRequest('/auth/me');
  },

  listCertificates(search = '', page = 1, limit = 50) {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    params.set('page', String(page));
    params.set('limit', String(limit));
    return apiRequest(`/certificates?${params.toString()}`);
  },

  generateCredentialId() {
    return apiRequest('/certificates/generate-id');
  },

  extractCertificateDocument(file) {
    const formData = new FormData();
    formData.append('document', file);
    return apiRequest('/certificates/extract', {
      method: 'POST',
      body: formData,
    });
  },

  createCertificate(data) {
    return apiRequest('/certificates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateCertificate(id, data) {
    return apiRequest(`/certificates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteCertificate(id) {
    return apiRequest(`/certificates/${id}`, {
      method: 'DELETE',
    });
  },

  getStatistics() {
    return apiRequest('/statistics');
  },
};
