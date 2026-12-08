"use client";

import { createContext, useContext, ReactNode } from "react";
import { useBranding } from "@/context/BrandingContext";

export interface TenantConfig {
  name: string;
  accent: "indigo" | "blue" | "purple" | "green" | "red" | "orange";
  tagline: string;
  logo?: string;
}

export interface TenantContextType {
  tenant: TenantConfig;
}

const defaultTenant: TenantConfig = {
  name: "ORBIT",
  accent: "indigo",
  tagline: "Enterprise Workspace",
};

const TenantContext = createContext<TenantContextType>({
  tenant: defaultTenant,
});

interface TenantProviderProps {
  children: ReactNode;
  tenant?: Partial<TenantConfig>;
}

export function TenantProvider({ children, tenant }: TenantProviderProps) {
  const { displayBranding: branding } = useBranding();
  const brandingDefaults: Partial<TenantConfig> = {
    name: branding.product_name || defaultTenant.name,
    tagline: branding.tagline || defaultTenant.tagline,
    logo: branding.logos?.icon_mark || branding.logos?.full_logo_light,
  };

  const tenantConfig: TenantConfig = {
    ...defaultTenant,
    ...brandingDefaults,
    ...tenant,
  };

  return (
    <TenantContext.Provider value={{ tenant: tenantConfig }}>
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant(): TenantContextType {
  const context = useContext(TenantContext);
  return context;
}
