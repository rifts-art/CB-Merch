import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_SETTINGS,
  fetchPublicSiteConfig,
} from '../services/catalogService';
import type { SiteContentMap, SiteSettingsMap } from '../types';

interface SiteContextValue {
  content: SiteContentMap;
  settings: SiteSettingsMap;
  configured: boolean;
  loading: boolean;
  refreshSiteConfig: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue | undefined>(undefined);

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [content, setContent] = useState<SiteContentMap>(DEFAULT_SITE_CONTENT);
  const [settings, setSettings] = useState<SiteSettingsMap>(DEFAULT_SITE_SETTINGS);
  const [configured, setConfigured] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const res = await fetchPublicSiteConfig();
      setContent(res.content);
      setSettings(res.settings);
      setConfigured(res.configured);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSiteConfig();
  }, [refreshSiteConfig]);

  return (
    <SiteContext.Provider value={{ content, settings, configured, loading, refreshSiteConfig }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used within SiteProvider');
  }
  return ctx;
}
