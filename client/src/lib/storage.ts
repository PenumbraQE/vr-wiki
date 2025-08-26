import { UserRole } from "@shared/schema";

// User role management
export const getUserRole = (): UserRole => {
  const role = localStorage.getItem('vrwiki_user_role') as UserRole;
  return role || 'inspector';
};

export const setUserRole = (role: UserRole): void => {
  localStorage.setItem('vrwiki_user_role', role);
};

// User name (simulated for demo)
export const getUserName = (): string => {
  const role = getUserRole();
  const names = {
    inspector: 'Inspector J. Smith',
    engineer: 'Engineer M. Chen',
    admin: 'Admin K. Wilson'
  };
  return names[role];
};

// Storage event helpers
export const dispatchStorageEvent = (key: string, newValue: string | null): void => {
  window.dispatchEvent(new StorageEvent('storage', {
    key,
    newValue,
    oldValue: localStorage.getItem(key),
  }));
};

// VRWiki data persistence helpers
export const saveVRWikiData = (key: string, data: any): void => {
  localStorage.setItem(`vrwiki_${key}`, JSON.stringify(data));
  dispatchStorageEvent(`vrwiki_${key}`, JSON.stringify(data));
};

export const loadVRWikiData = (key: string): any => {
  const data = localStorage.getItem(`vrwiki_${key}`);
  return data ? JSON.parse(data) : null;
};

// Clear all VRWiki data
export const clearVRWikiData = (): void => {
  const keys = Object.keys(localStorage).filter(key => key.startsWith('vrwiki_'));
  keys.forEach(key => {
    localStorage.removeItem(key);
    dispatchStorageEvent(key, null);
  });
};
