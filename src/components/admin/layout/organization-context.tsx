"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react";

type SidebarOrganizationValue = { id: string; name: string } | null;

const SidebarOrganizationContext = createContext<{
  organization: SidebarOrganizationValue;
  setOrganization: (organization: SidebarOrganizationValue) => void;
}>({ organization: null, setOrganization: () => {} });

export const OrganizationSidebarProvider = (props: { children: ReactNode }) => {
  const [organization, setOrganization] =
    useState<SidebarOrganizationValue>(null);

  return (
    <SidebarOrganizationContext value={{ organization, setOrganization }}>
      {props.children}
    </SidebarOrganizationContext>
  );
};

export const useSidebarOrganization = () =>
  useContext(SidebarOrganizationContext).organization;

export const SidebarOrganization = (props: {
  organization: { id: string; name: string };
}) => {
  const { id, name } = props.organization;
  const { setOrganization } = useContext(SidebarOrganizationContext);

  useLayoutEffect(() => {
    setOrganization({ id, name });
    return () => setOrganization(null);
  }, [id, name, setOrganization]);

  return null;
};
