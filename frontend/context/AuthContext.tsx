'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as SupabaseUser, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { fetchApi } from '@/lib/api';

export interface MongoUser {
  id: string;
  supabaseUserId: string;
  email: string;
  role: 'USER' | 'ADMIN';
  is_admin?: boolean;
  is_Admin?: boolean;
  isAdmin?: boolean;
  subscription?: {
    planId: string;
    status: string;
    currentPeriodEnd?: string | null;
    orderId?: string | null;
  };
  lastLoginAt: string;
  createdAt: string;
}

export interface UserProfile {
  _id?: string;
  userId?: string;
  fullName: string;
  profilePhoto?: string;
  headline?: string;
  location?: string;
  phone?: string;
  skills: string[];
  preferredLocations?: string[];
  preferredWorkMode?: string;
  experienceLevel?: string;
  experience: any[];
  education: any[];
  bio?: string;
  profileCompletion: number;
  resumeFileName?: string;
  resumeUploadedAt?: string;
  resumeKey?: string;
}

interface AuthContextType {
  user: SupabaseUser | null;
  mongoUser: MongoUser | null;
  profile: UserProfile | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<{ error: any; data: any }>;
  signup: (email: string, password: string, fullName: string) => Promise<{ error: any; data: any }>;
  signInWithOAuth: (
    provider: 'google' | 'linkedin_oidc',
    redirectTo?: string,
  ) => Promise<{ error: any; data: any }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  mongoUser: null,
  profile: null,
  session: null,
  isLoading: true,
  isAdmin: false,
  login: async () => ({ error: null, data: null }),
  signup: async () => ({ error: null, data: null }),
  signInWithOAuth: async () => ({ error: null, data: null }),
  logout: async () => {},
  refreshProfile: async () => {},
  refreshUser: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [mongoUser, setMongoUser] = useState<MongoUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncWithMongo = async (token: string, fallbackUser?: SupabaseUser | null) => {
    try {
      const response = await fetchApi('/auth/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response && response.user) {
        setMongoUser(response.user);
        setProfile(response.profile);
      }
    } catch (err) {
      console.warn('Could not sync user with MongoDB API:', err);
      if (fallbackUser) {
        setMongoUser({
          id: fallbackUser.id,
          supabaseUserId: fallbackUser.id,
          email: fallbackUser.email || '',
          role: 'USER',
          is_admin: false,
          lastLoginAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }
    }
  };

  const refreshProfile = async () => {
    try {
      const res = await fetchApi('/profile');
      if (res && res.profile) {
        setProfile(res.profile);
      }
    } catch (err) {
      console.warn('Error fetching profile:', err);
    }
  };

  const refreshUser = async () => {
    try {
      const res = await fetchApi('/auth/me');
      if (res && res.user) {
        setMongoUser(res.user);
        if (res.profile) setProfile(res.profile);
      }
    } catch (err) {
      console.warn('Error refreshing user:', err);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.access_token) {
        syncWithMongo(session.access_token, session.user);
      }
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.access_token) {
        await syncWithMongo(session.access_token, session.user);
      } else {
        setMongoUser(null);
        setProfile(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await supabase.auth.signInWithPassword({ email, password });
    return res;
  };

  const signup = async (email: string, password: string, fullName: string) => {
    const res = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    return res;
  };

  const signInWithOAuth = async (
    provider: 'google' | 'linkedin_oidc',
    redirectTo?: string,
  ) => {
    const callbackUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback${
            redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ''
          }`
        : undefined;

    const res = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callbackUrl,
        queryParams:
          provider === 'google'
            ? {
                access_type: 'offline',
                prompt: 'consent',
              }
            : undefined,
      },
    });
    return res;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setMongoUser(null);
    setProfile(null);
  };

  const isAdmin = Boolean(
    mongoUser?.is_admin === true ||
    mongoUser?.is_Admin === true ||
    mongoUser?.isAdmin === true ||
    mongoUser?.role === 'ADMIN'
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        mongoUser,
        profile,
        session,
        isLoading,
        isAdmin,
        login,
        signup,
        signInWithOAuth,
        logout,
        refreshProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
