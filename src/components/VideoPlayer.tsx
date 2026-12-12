import React, { useRef, useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture,
  Settings,
  Check,
  AlertTriangle,
  RefreshCw,
  FastForward,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface VideoPlayerProps {
  videoUrl: string;
  serverUrls?: string[];
  title: string;
  animeTitle: string;
  animeMalId: number;
  episodeNumber: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  posterUrl?: string | null;
  thumbnailUrl?: string | null;
  subtitleUrl?: string | null;
  autoPlay?: boolean;
  autoNext?: boolean;
  autoSkip?: boolean;
  lightsOff?: boolean;
  activeServerIndex?: number;
  onServerIndexChange?: (index: number) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
}

export function checkIsIframeEmbed(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase().trim();

  if (
    lower.endsWith('.mp4') ||
    lower.endsWith('.m3u8') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.ogg') ||
    lower.includes('.m3u8?') ||
    lower.includes('.mp4?') ||
    lower.includes('mime_type=video')
  ) {
    return false;
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return true;
  }

  return (
    lower.includes('player') ||
    lower.includes('embed') ||
    lower.includes('iframe') ||
    lower.includes('abyss') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vidsrc') ||
    lower.includes('stackvid') ||
    lower.includes('streamtape') ||
    lower.includes('mixdrop') ||
    lower.includes('filemoon') ||
    lower.includes('doodstream') ||
    lower.includes('vidhide') ||
    lower.includes('streamwish') ||
    lower.includes('megacloud') ||
    lower.includes('vidstream') ||
    lower.includes('megaplay') ||
    lower.includes('zokoanime') ||
    lower.includes('megaplay.buzz') ||
    lower.includes('zokoanime.video') ||
    lower.includes('/stream/') ||
    lower.includes('/watch/') ||
    lower.includes('/v/') ||
    lower.includes('/e/') ||
    lower.includes('/player/')
  );
}

export function isAppleLikeDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1) return true;
  if (/AppleTV|Apple TV|TVOS|SmartTV|SMART-TV|Web0S|Tizen|Viera|NetCast/i.test(ua)) return true;
  return false;
}

// TEMP: restored base player. VAST integration in src/lib/vastAd.ts is ready.
// Full VAST pre-roll wiring will be applied in a follow-up commit.
export function VideoPlayer(props: VideoPlayerProps) {
  // Re-export will be replaced - this is emergency restore only
  throw new Error('VideoPlayer temporarily being restored - redeploy in progress');
}
