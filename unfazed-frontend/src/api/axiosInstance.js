import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  withCredentials: true, // Send cookies with every request
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor — unwrap data or handle errors consistently
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message || error.message || 'Something went wrong';
    const errors = error.response?.data?.errors || [];
    const status = error.response?.status;

    // If unauthorized (401), could redirect to login
    if (status === 401) {
      // Will be handled by AuthContext in later modules
      console.warn('Unauthorized — session may have expired');
    }

    return Promise.reject({ message, errors, status });
  }
);

export default api;
