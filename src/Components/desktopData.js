// Shared data used across the desktop and its applications.

export const WALLPAPERS = [
  "https://images.unsplash.com/photo-1518770660439-4636190af475",
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb",
  "https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5",
  "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a",
];

// The file system now lives in src/Components/fileSystem.js — a shared,
// persistent store used by both the File Explorer and the Terminal.

// Time zones offered in Settings. "system" follows the host's local zone.
export const TIME_ZONES = [
  { id: "system", label: "System default" },
  { id: "UTC", label: "UTC" },
  { id: "America/Los_Angeles", label: "Los Angeles (PT)" },
  { id: "America/Denver", label: "Denver (MT)" },
  { id: "America/Chicago", label: "Chicago (CT)" },
  { id: "America/New_York", label: "New York (ET)" },
  { id: "America/Sao_Paulo", label: "São Paulo" },
  { id: "Europe/London", label: "London (GMT/BST)" },
  { id: "Europe/Paris", label: "Paris (CET)" },
  { id: "Africa/Cairo", label: "Cairo (EET)" },
  { id: "Asia/Dubai", label: "Dubai (GST)" },
  { id: "Asia/Kathmandu", label: "Kathmandu (NPT)" },
  { id: "Asia/Kolkata", label: "Kolkata (IST)" },
  { id: "Asia/Shanghai", label: "Shanghai (CST)" },
  { id: "Asia/Tokyo", label: "Tokyo (JST)" },
  { id: "Australia/Sydney", label: "Sydney (AET)" },
];

// Apply the persisted clock preferences (12/24h, time zone) when formatting.
// Falls back to the host locale defaults if a zone is invalid.
const zoneOpt = (prefs) =>
  prefs?.timeZone && prefs.timeZone !== "system" ? { timeZone: prefs.timeZone } : {};

export const formatTime = (date, prefs) => {
  try {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: !prefs?.clock24h,
      ...zoneOpt(prefs),
    });
  } catch {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
};

export const formatDate = (date, prefs) => {
  try {
    return date.toLocaleDateString([], zoneOpt(prefs));
  } catch {
    return date.toLocaleDateString();
  }
};
