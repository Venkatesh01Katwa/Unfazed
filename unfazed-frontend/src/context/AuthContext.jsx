import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosInstance';
import { AuthContext } from './authContextValue';

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null); // { role: 'therapist'|'client', data: ... }
  const [loading, setLoading] = useState(true);

  const applyMeResponse = (res) => {
    const role = res?.data?.role;
    if (role === 'client' && res?.data?.user) {
      setAccount({ role: 'client', data: res.data.user });
    } else if (res?.data?.therapist) {
      setAccount({ role: 'therapist', data: res.data.therapist });
    } else {
      setAccount(null);
    }
  };

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      applyMeResponse(response);
    } catch {
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    api
      .get('/auth/me')
      .then((response) => {
        if (mounted) applyMeResponse(response);
      })
      .catch(() => {
        if (mounted) setAccount(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const register = async (payload) => {
    const response = await api.post('/auth/register', payload);
    applyMeResponse(response);
    return response.data;
  };

  const login = async (payload) => {
    const response = await api.post('/auth/login', payload);
    applyMeResponse(response);
    return response.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccount(null);
    }
  };

  const role = account?.role || null;
  const user = account?.data || null;
  const therapist = role === 'therapist' ? account.data : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        therapist,
        role,
        isAuthenticated: Boolean(user),
        loading,
        register,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
